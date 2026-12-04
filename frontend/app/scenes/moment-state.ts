import type { MomentKind } from "./types";

/**
 * Confirmation-moment gating (threejs-experience-spec §10.2, §10.4). Pure
 * functions over a plain projection of the order record: this module imports
 * no order, payment, wallet, identity or API code (§14.6). The storefront
 * order route builds `MomentInput` from data it already has.
 *
 * Findings recorded while implementing S6 and its source review
 * (13 November 2026), from the backend serializers (read-only):
 * - Every paid kind passes through `queued`: payment settlement
 *   (backend/internal/payments/settlement.go) moves custom, package, shop and
 *   account orders to `queued`, or to `on_hold` when a service case is open,
 *   and writes a system event with action `payment_verified`.
 * - Customer order events (backend/internal/orders/model.go `Event`) carry
 *   `from_state`/`to_state` only when `orderstate.Replay` settles them, and
 *   only for custom and package orders; `payment_verified` never gets one,
 *   and shop events never do. Eligibility therefore reads only the `action`
 *   and `created_at` every serialized event has, never `to_state`.
 * - Every completion path (booster approval, shop delivery approval and
 *   supplier completion) writes action `approve_completion`; for shop
 *   customers its action is kept and only the message is reworded.
 * - The payment moment also needs the order's receipts as the shared
 *   Checkout loaded them (backend `payments.History`): loaded, at least one
 *   paid (`allocated`, `settled` or `confirmed`) and none still being
 *   checked. Its record time is the latest paid receipt's `created_at`.
 * - Boosts (custom, package): the order record has no refund field
 *   (`shop_refund` is shop-only). The completed moment is enabled only when
 *   the route has read the order's refunds and help cases for the current
 *   order revision and both are empty (`boostClear: true`); any failed or
 *   outdated read, refund or case — open, decided or closed — means no
 *   moment (D-3D-4).
 */

/** The fields every serialized order event has (orders/model.go `Event`). */
export type MomentEvent = {
  action: string;
  created_at: string;
};

/** The order's receipts as Checkout loaded them; never fetched again here. */
export type MomentReceipts =
  | { status: "loading" | "error" }
  | {
      status: "ready";
      /** `created_at` of each paid receipt. */
      paid: string[];
      /** A receipt or wallet payment is still being checked. */
      uncertain: boolean;
    };

export type MomentInput = {
  kind: "custom" | "package" | "account" | "shop";
  state: string;
  createdAt: string;
  hasContract: boolean;
  paymentState?: string | undefined;
  shopResolution?: string | undefined;
  shopRefund?: string | undefined;
  /** Order activity, complete; `null` while unread or after a read error. */
  events: MomentEvent[] | null;
  /** Payment receipts; absent or not ready means no payment moment. */
  receipts?: MomentReceipts | undefined;
  /** Boosts only: refunds and cases were read for this revision and are empty. */
  boostClear?: boolean | undefined;
};

export type MomentDecision = { kind: MomentKind; recordTime: string };

const dayMs = 24 * 60 * 60 * 1000;

function latest(events: MomentEvent[], match: (event: MomentEvent) => boolean) {
  let found: string | undefined;
  for (const event of events)
    if (
      match(event) &&
      (!found || Date.parse(event.created_at) > Date.parse(found))
    )
      found = event.created_at;
  return found;
}

const ended = (input: MomentInput) =>
  ["rejected", "cancelled", "expired"].includes(input.state) ||
  input.shopResolution === "failed" ||
  (input.shopRefund !== undefined && input.shopRefund !== "none");

function completed(input: MomentInput): string | undefined {
  if (input.state !== "completed" || !input.events) return;
  if (input.kind === "account") return;
  if (input.kind === "shop") {
    if (input.shopResolution !== "completed" || input.shopRefund !== "none")
      return;
  } else if (input.boostClear !== true) return;
  return latest(input.events, (event) => event.action === "approve_completion");
}

function payment(input: MomentInput): string | undefined {
  if (!input.hasContract || input.paymentState !== "settled") return;
  if (input.state !== "queued" || !input.events) return;
  if (
    input.events.some(
      (event) => event.action === "assigned" || event.action === "reassigned",
    )
  )
    return;
  if (input.kind === "shop") {
    if (!["", "processing", undefined].includes(input.shopResolution)) return;
    if (input.shopRefund !== "none") return;
  }
  if (!input.events.some((event) => event.action === "payment_verified"))
    return;
  // The receipt and its confirmation text render first: loading, failed or
  // uncertain receipts mean no moment (§10.1).
  const receipts = input.receipts;
  if (receipts?.status !== "ready" || receipts.uncertain) return;
  let paidAt: string | undefined;
  for (const time of receipts.paid)
    if (!paidAt || Date.parse(time) > Date.parse(paidAt)) paidAt = time;
  return paidAt;
}

function request(input: MomentInput): string | undefined {
  if (input.kind !== "custom" || input.hasContract) return;
  if (input.state !== "submitted") return;
  return input.createdAt;
}

/**
 * The one moment this page view may show: the most advanced state whose own
 * conditions hold (completed > payment > request), within 24 h of its record
 * time. Failed, cancelled, expired, rejected and refunded orders get none.
 */
export function momentFor(
  input: MomentInput,
  now: number,
): MomentDecision | null {
  if (ended(input)) return null;
  const candidates: [MomentKind, string | undefined][] = [
    ["completed", completed(input)],
    ["payment", payment(input)],
    ["request", request(input)],
  ];
  for (const [kind, time] of candidates) {
    if (!time) continue;
    const at = Date.parse(time);
    if (!Number.isFinite(at)) return null;
    // Only the most advanced qualifying state; an old one does not fall back.
    if (now - at > dayMs || at - now > 5 * 60 * 1000) return null;
    return { kind, recordTime: time };
  }
  return null;
}

/* ── Played flag (§10.4 "Once"), fail closed ─────────────────────────────── */

const prefix = "playora.moment.";

/**
 * The played-flag key for one order and kind. No order id is stored in
 * clear. Exported for the order record's step-track moments (BT-08,
 * `orders/moment-runtime.ts`), which keep the same keys so a moment already
 * played under the old region is not played again.
 */
export async function momentFlagKey(orderId: string, kind: MomentKind) {
  const bytes = new TextEncoder().encode(`${orderId}:${kind}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return (
    prefix +
    [...new Uint8Array(digest)]
      .slice(0, 12)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
  );
}

type FlagStore = Pick<Storage, "getItem" | "setItem">;

function localStore(): FlagStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * True only for the first observation in this browser: the flag is written
 * and read back **before** playback. Any storage or crypto failure → false.
 * No order id is stored in clear.
 */
export async function claimMoment(
  orderId: string,
  kind: MomentKind,
  store: FlagStore | null = localStore(),
): Promise<boolean> {
  try {
    if (!store) return false;
    const key = await momentFlagKey(orderId, kind);
    if (store.getItem(key) !== null) return false;
    store.setItem(key, "1");
    return store.getItem(key) === "1";
  } catch {
    return false;
  }
}
