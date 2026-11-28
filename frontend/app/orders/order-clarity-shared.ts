import type { Blocker, Readiness, Work } from "../fulfillment/model";
import { formatDate, localZone } from "../ui/format";

/** Who is looking. Every sentence on the banner depends on this. */
export type Role = "customer" | "booster" | "admin";
export type TurnChip =
  | "Your turn"
  | "PLAYORA's turn"
  | "Booster's turn"
  | "Customer's turn"
  | "In progress"
  | "Paused"
  | "Finished"
  | "Closed";

/** Where the one button goes. `focus` is an element to bring into view. */
export interface ClarityAction {
  label: string;
  section?: string;
  params?: Record<string, string>;
  href?: string;
  focus?: string;
  /** Leads into a staff decision: not offered on an admin phone (R-088). */
  edit?: boolean;
}

export interface Clarity {
  chip: TurnChip;
  headline: string;
  reason: string;
  action?: ClarityAction | undefined;
  /** Blocked states carry a champagne edge. */
  blocked: boolean;
}

/** The order facts a banner reads. Boosters have no order record, only work. */
export interface ClarityOrder {
  id: string;
  kind: "custom" | "package" | "account" | "shop";
  state: string;
  slug?: string | undefined;
  shop_resolution?: string | undefined;
  paid: boolean;
  /** When a quote expires, for "Accept it before {date}". */
  quote_expires_at?: string | undefined;
  /** The newest customer-visible explanation in the order's activity. */
  note?: string | undefined;
  /** Who wrote that explanation. */
  note_by?: string | undefined;
  /** Labels of the details asked for after a booster is assigned. */
  detail_fields?: string[] | undefined;
  /** State of the customer's open help request, if one is open. */
  case_state?: string | undefined;
  /** A required case read has not confirmed the next action. */
  case_check?: "pending" | "failed" | undefined;
  /**
   * Round 11 (J1): the work read failed (not "no work yet"), so who is
   * working is unknown; the banner must not guess "no booster".
   */
  work_unavailable?: boolean | undefined;
  /** Round 11 (J7): a finished order already has a review (not withdrawn). */
  reviewed?: boolean | undefined;
}

export type ClarityWork = Work | null | undefined;
export type ClarityReadiness = Readiness | null | undefined;

export function row(
  chip: TurnChip,
  headline: string,
  reason = "",
  action?: ClarityAction,
  blocked = false,
): Clarity {
  return { chip, headline, reason, action, blocked };
}

/** "6 Nov, 14:32", the one date format on order status text (R-006). */
export const shortDateTime = (value: string) =>
  formatDate(value, { style: "date-time", timeZone: localZone() });

/** "MLBB User ID and Zone ID". */
export function joinLabels(labels: readonly string[]) {
  if (labels.length < 2) return labels[0] ?? "details";
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1) ?? ""}`;
}

/** Labels never start a sentence, but aliases and fallbacks can be empty. */
export const reasonLine = (note: string | undefined) =>
  note?.trim() ? `Reason: ${note.trim()}` : "";

export const sentences = (...parts: (string | undefined)[]) =>
  parts
    .map((part) => part?.trim() ?? "")
    .filter(Boolean)
    .join(" ");

export const isBoost = (order: Pick<ClarityOrder, "kind">) =>
  order.kind === "custom" || order.kind === "package";

/** Work polls more often than the order, so it is the fresher state. */
export const liveState = (
  order: Pick<ClarityOrder, "state">,
  work: ClarityWork,
) => work?.state ?? order.state;

/** Start and resume checks only apply here. */
export const waitingToStart = (state: string) =>
  state === "queued" || state === "on_hold";

export const startVerb = (state: string) =>
  state === "on_hold" ? "resume" : "start";

export const wasSentBack = (work: ClarityWork) =>
  work?.last_change?.action === "return_completion";

export const wasReassigned = (work: ClarityWork) =>
  work?.last_change?.action === "reassigned";

/** Who paused this order, when the latest update says so. */
export function heldBy(work: ClarityWork) {
  const change = work?.last_change;
  return change && (change.action === "hold" || change.action === "reassigned")
    ? change.by_label
    : "PLAYORA";
}

export const payBlocker = (readiness: ClarityReadiness) =>
  readiness?.blockers.find(
    (blocker) => blocker.requirement === "pay_agreement",
  );

export const CHECKING = row(
  "PLAYORA's turn",
  "Checking what this order needs.",
);

/**
 * The blocker worth leading with. Unsettled pay comes first, because the form
 * and session steps wait on it. Otherwise, your own task goes ahead of waiting.
 */
export function primaryBlocker(
  blockers: readonly Blocker[],
  isYours: (blocker: Blocker) => boolean,
): Blocker | undefined {
  const pay = blockers.find(
    (blocker) => blocker.requirement === "pay_agreement",
  );
  if (pay) return pay;
  return blockers.find(isYours) ?? blockers[0];
}
