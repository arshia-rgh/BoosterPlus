import { activePortal, sessionEventMatches } from "../identity/portal";
import { APIError } from "../identity/api";
import type { z } from "../validation";
import { messageSchema, type Conversation } from "./model";

export type Message = z.infer<typeof messageSchema>;
export function denied(error: unknown) {
  return (
    error instanceof APIError &&
    ([401, 403, 404].includes(error.status) ||
      [
        "sign_in_required",
        "permission_denied",
        "not_found",
        "mfa_required",
        "terms_required",
      ].includes(error.code))
  );
}
export function uncertain(error: unknown) {
  return (
    !(error instanceof APIError) ||
    !error.status ||
    error.status >= 500 ||
    error.status === 408
  );
}
/** Returns `current` itself when nothing changed, so a no-op poll renders nothing. */
export function mergeMessages(current: Message[], incoming: Message[]) {
  const rows = new Map(current.map((item) => [item.id, item]));
  let changed = false;
  for (const item of incoming) {
    const known = rows.get(item.id);
    if (known && JSON.stringify(known) === JSON.stringify(item)) continue;
    rows.set(item.id, item);
    changed = true;
  }
  return changed
    ? [...rows.values()].sort((a, b) => a.sequence - b.sequence)
    : current;
}
/** Within this distance of the end, a reader counts as pinned and as having read. */
export const bottomSlop = 24;
function senderKind(message: Message) {
  return (
    message.sender_kind ??
    (message.sender_role === "customer" ? "customer" : "support")
  );
}
/** Name and role chip. Sides and grouping never depend on this text. */
export function senderLabel(message: Message) {
  if (message.mine) return { name: "You", role: "" };
  const name = message.sender_label;
  const kind = senderKind(message);
  const role =
    kind === "customer"
      ? "Customer"
      : kind === "booster"
        ? "Booster"
        : "Support";
  return {
    name,
    role:
      name.toLowerCase() === role.toLowerCase() || name === "PLAYORA support"
        ? ""
        : role,
  };
}
/** Identity for grouping. `sender_id` reaches staff only; others see one label per person. */
export function senderIdentity(message: Message) {
  return [
    message.mine,
    message.sender_id ?? "",
    senderKind(message),
    message.sender_label,
  ].join("|");
}
export type ChatViewer = "customer" | "booster" | "admin";
function boosterAlias(messages: Message[]) {
  return messages.findLast(
    (message) => !message.mine && senderKind(message) === "booster",
  )?.sender_label;
}
/** Who a reply reaches, in the viewer's own words. */
export function composerAudience(
  thread: Pick<Conversation, "kind" | "booster_shared">,
  messages: Message[],
  viewer: ChatViewer,
) {
  if (viewer === "admin")
    return thread.kind === "fulfillment" && thread.booster_shared
      ? "Customer, assigned booster and PLAYORA staff"
      : thread.kind === "submission"
        ? "Seller and PLAYORA staff"
        : "Customer and PLAYORA support";
  if (viewer === "booster") return "the customer and PLAYORA support";
  if (thread.kind !== "fulfillment" || !thread.booster_shared)
    return "PLAYORA support";
  const alias = boosterAlias(messages);
  return `${alias ? `${alias} (booster)` : "your booster"} and PLAYORA support`;
}
/** Who can read this thread, as far as this viewer may know: "You, Alex (booster), PLAYORA support". */
export function participantsLabel(
  thread: Pick<Conversation, "kind" | "booster_shared">,
  messages: Message[],
  viewer: ChatViewer,
) {
  const people = ["You"];
  if (viewer !== "customer")
    people.push(thread.kind === "submission" ? "Seller" : "Customer");
  if (viewer !== "booster" && thread.kind === "fulfillment") {
    if (thread.booster_shared) {
      const alias = boosterAlias(messages);
      people.push(
        alias
          ? `${alias} (booster)`
          : viewer === "customer"
            ? "your booster"
            : "assigned booster",
      );
    }
  }
  if (viewer !== "admin") people.push("PLAYORA support");
  return people.join(", ");
}
export function kindLabel(kind: string) {
  return kind === "fulfillment"
    ? "Shared order chat"
    : kind === "submission"
      ? "Private seller review"
      : kind === "order"
        ? "Order support"
        : "Pre-sales support";
}
/** Customers see their next action; boosters must not inherit the customer's turn. */
export function viewerStateLabel(state: string, viewer: ChatViewer) {
  if (viewer === "customer") return customerStateLabel(state);
  return viewer === "admin" || state !== "open" ? stateLabel(state) : "";
}
/** Customer wording: whose move it is, never staff queue words. */
export function customerStateLabel(state: string) {
  return state === "waiting"
    ? "Waiting for you"
    : state === "open"
      ? "With support"
      : "Resolved";
}
export function stateLabel(state: string) {
  return state === "open"
    ? "Needs staff reply"
    : state === "waiting"
      ? "Waiting for customer"
      : "Resolved";
}

// Sequence/offset reading anchors only. Drafts and messages never enter this cache.
export type ReadingPosition = { sequence: number; offset: number };
const positions = new Map<string, ReadingPosition>();
let owner = "";
export function readingPosition(
  user: string,
  thread: string,
  next?: ReadingPosition,
) {
  const identity = `${activePortal()}:${user}`;
  if (owner !== identity) {
    positions.clear();
    owner = identity;
  }
  if (next !== undefined) {
    positions.set(thread, next);
    if (positions.size > 30) {
      const first = positions.keys().next().value;
      if (first) positions.delete(first);
    }
  }
  return positions.get(thread);
}
if (typeof window !== "undefined") {
  window.addEventListener("boosterplus:session-changed", (event) => {
    if (sessionEventMatches(event, activePortal())) positions.clear();
  });
}
