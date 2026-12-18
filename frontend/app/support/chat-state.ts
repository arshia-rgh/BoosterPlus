import { createTranslator, type Translator } from "../i18n/runtime";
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
export function senderLabel(
  message: Message,
  t: Translator = createTranslator("en"),
) {
  if (message.mine)
    return { name: t("support:copy.you", { defaultValue: "You" }), role: "" };
  const name = message.sender_label;
  const kind = senderKind(message);
  const originalRole =
    kind === "customer"
      ? "customer"
      : kind === "booster"
        ? "booster"
        : "support";
  const role =
    kind === "customer"
      ? t("support:copy.customer", { defaultValue: "Customer" })
      : kind === "booster"
        ? t("support:copy.booster", { defaultValue: "Booster" })
        : t("support:copy.support", { defaultValue: "Support" });
  // Hide the chip only for the generic label of the sender's own kind: staff see
  // customers' own display names, so a customer named "PLAYORA support" keeps the Customer chip.
  const generic =
    name.toLowerCase() === originalRole ||
    (kind === "support" && name === "PLAYORA support");
  return { name, role: generic ? "" : role };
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
  t: Translator = createTranslator("en"),
) {
  if (viewer === "admin")
    return thread.kind === "fulfillment" && thread.booster_shared
      ? t("support:copy.customerAssignedBoosterAndPLAYORAStaff", {
          defaultValue: "Customer, assigned booster and PLAYORA staff",
        })
      : thread.kind === "submission"
        ? t("support:copy.sellerAndPLAYORAStaff", {
            defaultValue: "Seller and PLAYORA staff",
          })
        : t("support:copy.customerAndPLAYORASupport", {
            defaultValue: "Customer and PLAYORA support",
          });
  if (viewer === "booster")
    return t("support:chatState.thecustomerandPLAYORAsupport", {
      defaultValue: "the customer and PLAYORA support",
    });
  if (thread.kind !== "fulfillment" || !thread.booster_shared)
    return t("support:copy.pLAYORASupport", {
      defaultValue: "PLAYORA support",
    });
  const alias = boosterAlias(messages);
  return t("support:chatState.audienceWithBooster", {
    defaultValue: "{{booster}} and PLAYORA support",
    booster: alias
      ? t("support:chatState.boosterAlias", {
          defaultValue: "{{alias}} (booster)",
          alias: alias,
        })
      : t("support:chatState.yourBooster", {
          defaultValue: t("support:chatState.yourbooster", {
            defaultValue: "your booster",
          }),
        }),
  });
}
/** Who can read this thread, as far as this viewer may know: "You, Alex (booster), PLAYORA support". */
export function participantsLabel(
  thread: Pick<Conversation, "kind" | "booster_shared">,
  messages: Message[],
  viewer: ChatViewer,
  t: Translator = createTranslator("en"),
) {
  const people = [t("support:copy.you", { defaultValue: "You" })];
  if (viewer !== "customer")
    people.push(
      thread.kind === "submission"
        ? t("support:copy.seller", { defaultValue: "Seller" })
        : t("support:copy.customer", { defaultValue: "Customer" }),
    );
  if (viewer !== "booster" && thread.kind === "fulfillment") {
    if (thread.booster_shared) {
      const alias = boosterAlias(messages);
      people.push(
        alias
          ? t("support:chatState.boosterAlias", {
              defaultValue: "{{alias}} (booster)",
              alias: alias,
            })
          : viewer === "customer"
            ? t("support:chatState.yourbooster", {
                defaultValue: "your booster",
              })
            : t("support:chatState.assignedbooster", {
                defaultValue: "assigned booster",
              }),
      );
    }
  }
  if (viewer !== "admin")
    people.push(
      t("support:copy.pLAYORASupport", { defaultValue: "PLAYORA support" }),
    );
  return people.join(", ");
}
export function kindLabel(
  kind: string,
  t: Translator = createTranslator("en"),
) {
  return kind === "fulfillment"
    ? t("support:copy.sharedOrderChat", { defaultValue: "Shared order chat" })
    : kind === "submission"
      ? t("support:copy.privateSellerReview", {
          defaultValue: "Private seller review",
        })
      : kind === "order"
        ? t("support:copy.orderSupport", { defaultValue: "Order support" })
        : t("support:copy.preSalesSupport", {
            defaultValue: "Pre-sales support",
          });
}
/** Customers see their next action; boosters must not inherit the customer's turn. */
export function viewerStateLabel(
  state: string,
  viewer: ChatViewer,
  t: Translator = createTranslator("en"),
) {
  if (viewer === "customer") return customerStateLabel(state, t);
  return viewer === "admin" || state !== "open" ? stateLabel(state, t) : "";
}
/** Customer wording, never staff queue words. */
export function customerStateLabel(
  state: string,
  t: Translator = createTranslator("en"),
) {
  // Card #568 (board Messages): Open, Answered, Closed.
  return state === "waiting"
    ? t("support:status.answered", { defaultValue: "Answered" })
    : state === "open"
      ? t("support:status.open", { defaultValue: "Open" })
      : t("support:status.closed", { defaultValue: "Closed" });
}
export function stateLabel(
  state: string,
  t: Translator = createTranslator("en"),
) {
  return state === "open"
    ? t("support:copy.needsStaffReply", { defaultValue: "Needs staff reply" })
    : state === "waiting"
      ? t("support:copy.waitingForCustomer", {
          defaultValue: "Waiting for customer",
        })
      : t("support:copy.resolved", { defaultValue: "Resolved" });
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
