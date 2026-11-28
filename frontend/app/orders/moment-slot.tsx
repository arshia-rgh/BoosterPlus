import { createContext, useContext, useEffect, useState } from "react";
import type { Detail, OrderEvent } from "./model";
import type { PaymentHistoryState } from "../payments/checkout";
import { receiptPaid } from "../payments/receipt-state";
import { halfSeen, wholeSeen } from "../ui/first-view";
import { useBoostClearState } from "./moment-signals";

/**
 * BT-08 (interface I-5): the order moments are the status card's step-track
 * fill (payment, every order kind) and a completed boost's ladder fill. The
 * moment region and its scenes are retired (R-079); its loader went with
 * them, and moment-wiring.tsx is unimported.
 *
 * The customer order workspace is shared with the admin build, so it never
 * imports the played-flag code: the storefront root provides it through
 * OrderMomentContext and every other build plays nothing.
 */
/** Receipts as the Payment section loaded them (scene-free plain data). */
export type MomentReceiptsState =
  | { status: "loading" | "error" }
  | { status: "ready"; paid: string[]; uncertain: boolean };

/**
 * §10.1: the receipt and its confirmation text come first. Unloaded or
 * failed history, a receipt still being checked, or a wallet payment with no
 * receipt yet all mean "not ready" for the payment moment.
 */
export function summarizeReceipts(
  state: PaymentHistoryState | null,
): MomentReceiptsState {
  if (!state) return { status: "loading" };
  if (state.error && !state.data) return { status: "error" };
  if (!state.data) return { status: "loading" };
  const { receipts, attempts } = state.data;
  const paid = receipts.filter(receiptPaid);
  const unreceipted =
    attempts.some((attempt) => attempt.route.selection === "wallet") &&
    receipts.length === 0;
  return {
    status: "ready",
    paid: paid.map((receipt) => receipt.created_at),
    uncertain: unreceipted || paid.length !== receipts.length,
  };
}
/* ── BT-08 order moments (I-5) ─────────────────────────────────────────── */

export type OrderMomentKind = "payment" | "completed";

/** The longest a moment waits for its rank-up coin's first frame (P-3). */
export const coinWaitMs = 2500;

/** A moment plays within 24 hours of its record time (spec §10.2). */
const momentWindowMs = 24 * 60 * 60 * 1000;

/**
 * What the storefront root provides (orders/moment-runtime.ts). Other builds
 * provide nothing, so the shared workspace never plays a moment there and
 * never bundles the played-flag code.
 */
export type OrderMomentRuntime = {
  decide: (
    detail: Detail,
    events: OrderEvent[] | null,
    receipts: MomentReceiptsState,
    boostClear: boolean,
    now: number,
  ) => OrderMomentKind | null;
  /** Synchronous, so the render that decides a moment also knows its flag. */
  played: (orderId: string, kind: OrderMomentKind) => boolean;
  markPlayed: (orderId: string, kind: OrderMomentKind) => void;
};

export const OrderMomentContext = createContext<OrderMomentRuntime | null>(
  null,
);

export type OrderMoment = {
  kind: OrderMomentKind | null;
  /** True once per browser per order and kind, for the whole page view. */
  play: boolean;
  /**
   * A moment this browser has not seen is likely but not yet confirmed: a
   * completed boost whose refunds and cases are still being read. B holds
   * the fill empty only while this is true, so an unplayed moment never
   * draws full and then empties. Never true for an already played moment.
   */
  pending: boolean;
  /** The status card root: it holds the step track and a boost's ladder. */
  ref: (element: HTMLElement | null) => void;
  /**
   * P-3 (B): a completed, settled boost whose refunds and cases read clear
   * (D9, D17), whether or not its moment window is still open. The static
   * rank-up block shows on every such view; the coin turns only on `play`.
   */
  completedClear: boolean;
  /**
   * AG4 (B, agreed with A): a completed, settled boost whose refund and
   * case reads are still running. The rank-up block holds its place (its
   * rank hidden) so it never pushes the card down when the reads land.
   */
  completedChecking: boolean;
};

/** The moment's duration in ms, read from the motion tokens it animates with. */
export function momentDurationMs(element: Element, kind: OrderMomentKind) {
  // The token each fill takes, and its value if CSS has none.
  const [name, fallback] =
    kind === "payment" ? ["--dur-value", 320] : ["--dur-fill", 600];
  const raw = getComputedStyle(element).getPropertyValue(name).trim();
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return fallback;
  return raw.endsWith("ms")
    ? value
    : raw.endsWith("s")
      ? value * 1000
      : fallback;
}

/**
 * What must be in view for a moment to count as seen (R-078). Payment: at
 * least half of the "Paid" step. Completed: the whole ladder rail, the same
 * rule the ladder's own first fill uses (ui/first-view.ts). Without either
 * part, at least half of the card. AE11: a completed card with a rank-up coin
 * keys on the whole rank-up block, the moment's subject, so the coin turns in
 * view even where the rail is below the fold (1024 × 768); the fill then ends
 * there at its final state.
 */
function seenTargets(element: HTMLElement, kind: OrderMomentKind) {
  const rankUp = element.querySelector(".rank-up");
  if (
    kind === "completed" &&
    rankUp?.querySelector(".rank-up-coin[data-medallion]")
  )
    return { targets: [rankUp], seen: wholeSeen };
  const parts = [
    ...element.querySelectorAll(
      kind === "payment" ? '[data-step="paid"]' : ".rank-ladder-rail",
    ),
  ];
  if (!parts.length) return { targets: [element], seen: halfSeen };
  return { targets: parts, seen: kind === "payment" ? halfSeen : wholeSeen };
}

/**
 * Fixed bars along the bottom edge that cover the page: the customer
 * workspace's tab bar below 768 (`.workspace-nav`, account.css) and the
 * mobile action bar below 1024 (ui/mobile-action-bar.css).
 */
const bottomBars = ".workspace-nav, .mobile-action-bar";

/**
 * Round 12, L5 (threejs F2): the height of the band such bars cover at the
 * bottom of the viewport, read from layout (0 when none is shown: desktop,
 * tablet). A part behind the bar is not seen, so the moment measures
 * visibility against the area above it.
 */
export function bottomBarInset() {
  const viewport = window.innerHeight;
  let inset = 0;
  for (const bar of document.querySelectorAll<HTMLElement>(bottomBars)) {
    const style = getComputedStyle(bar);
    if (
      style.position !== "fixed" ||
      style.display === "none" ||
      style.visibility === "hidden"
    )
      continue;
    const box = bar.getBoundingClientRect();
    // Only a bar resting on the bottom edge (not one that stepped aside).
    if (box.height <= 0 || box.bottom < viewport - 1 || box.top >= viewport)
      continue;
    inset = Math.max(inset, Math.ceil(viewport - Math.max(0, box.top)));
  }
  return inset;
}

/**
 * The order record's one moment (I-5). `events` is the complete order
 * activity, or null while it is loading or failed; `receipts` is the Payment
 * section's, from `summarizeReceipts`.
 *
 * The moment is decided only on server-confirmed state, then the played flag
 * is read: `play` is true only if this browser has not seen it. `pending`
 * covers a completed boost whose refunds and cases are still being read. A sets
 * `data-moment-seen` on the card when the moment is first in view on a
 * visible page; the CSS holds the fill until then. The flag is written only
 * after the moment has stayed in view for its full duration (R-078). A fill
 * that drops below that rule while part of it is still on screen keeps
 * running, but that run can no longer write the flag (round 9, threejs
 * N-1: nothing snaps back while it can be seen). Leaving the view entirely
 * or hiding the tab removes `data-moment-seen`, which holds the fill again
 * (round 8, threejs F-2), so on return it replays from the start, and only
 * a whole, uninterrupted, in-view fill writes the flag. "In view" means
 * above any fixed bottom bar (round 12, L5): the observer's bottom
 * rootMargin is the bar's height, re-read when the viewport or a bar
 * resizes.
 */
export function useOrderMoment(
  detail: Detail,
  /**
   * The complete order activity; `undefined` while it is still loading,
   * `null` after a failed read. (Passing `null` while loading still works,
   * but a completed boost is then not held as pending until it loads.)
   */
  events: OrderEvent[] | null | undefined,
  receipts: MomentReceiptsState,
): OrderMoment {
  const runtime = useContext(OrderMomentContext);
  const { order, contract } = detail;
  const boostCompleted =
    (order.kind === "custom" || order.kind === "package") &&
    order.state === "completed" &&
    contract?.payment_state === "settled";
  const boostClear = useBoostClearState(
    order.id,
    order.version,
    !!runtime && boostCompleted,
  );
  const [viewedAt] = useState(() => Date.now());
  // While the boost's refunds and cases are still being read, the decision
  // is made as if they were clear: that is the candidate moment, held as
  // pending. Only the answered read makes it final.
  const candidate = runtime
    ? runtime.decide(
        detail,
        events ?? null,
        receipts,
        boostClear.checking || boostClear.clear,
        viewedAt,
      )
    : null;
  const decided =
    candidate === "completed" && boostClear.checking ? null : candidate;
  // Round 8 (uxpro N-1): a completed boost that could still earn its moment
  // is undecided until its activity, then its refund and case reads, are in.
  // It counts as pending meanwhile, so the done step's check is held (as
  // the ladder is) instead of showing for a frame and then hiding. Only an
  // order last updated inside the moment window can qualify: its completion
  // event is never later than its last update.
  const updated = Date.parse(order.updated_at);
  const undecided =
    boostCompleted &&
    Number.isFinite(updated) &&
    viewedAt - updated <= momentWindowMs &&
    // Once the activity is in, the candidate above covers the refund read.
    events === undefined;
  // Kept for the page view once decided, so a later re-read of the activity
  // or receipts never takes the moment away halfway through its fill. The
  // flag is read in this render (it is synchronous), so `kind` and `play`
  // arrive together and an already played moment never flickers.
  const [latched, setLatched] = useState<{
    order: string;
    kind: OrderMomentKind;
    play: boolean;
  } | null>(null);
  let current = latched?.order === order.id ? latched : null;
  if (runtime && decided && current?.kind !== decided) {
    current = {
      order: order.id,
      kind: decided,
      play: !runtime.played(order.id, decided),
    };
    setLatched(current);
  }
  const kind = current?.kind ?? null;
  const play = current?.play ?? false;
  const pending =
    !current &&
    !!runtime &&
    ((candidate !== null && decided === null) || undecided) &&
    !runtime.played(order.id, candidate ?? "completed");

  const [element, setElement] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!runtime || !element || !kind || !play) return;
    const show = () => {
      element.setAttribute("data-moment-seen", "");
    };
    // No way to tell visibility: show the final state now and leave the
    // flag unwritten, so nothing is marked as seen that may not have been.
    if (typeof IntersectionObserver !== "function") {
      show();
      return;
    }
    let { targets, seen } = seenTargets(element, kind);
    const inView = new Map<Element, boolean>();
    const onScreen = new Map<Element, boolean>();
    let timer = 0;
    let marked = false;
    // P-3: a rank-up coin still loading ([data-medallion="loading"], set by
    // MedallionSlot) holds the moment until its first frame, so the coin's
    // turn and the fill share t = 0; at most `coinWaitMs` once in view.
    let coinTimer = 0;
    let coinWaitOver = false;
    const coinLoading = () =>
      !coinWaitOver && !!element.querySelector('[data-medallion="loading"]');
    // The fill now running was interrupted, so it cannot write the flag.
    let interrupted = false;
    const visible = () => document.visibilityState === "visible";
    const watched = () => visible() && [...inView.values()].some(Boolean);
    const update = () => {
      if (marked) return;
      const running = element.hasAttribute("data-moment-seen");
      if (!watched()) {
        window.clearTimeout(timer);
        timer = 0;
        if (running) interrupted = true;
        // Round 9 (threejs N-1): while part of it is still on screen, a
        // started fill keeps going; it only loses the flag.
        if (visible() && [...onScreen.values()].some(Boolean)) return;
        // Round 8 (threejs F-2): out of view or a hidden tab holds the
        // fill again, so it replays from the start on return. The flag is
        // written only after one uninterrupted, in-view, complete fill.
        element.removeAttribute("data-moment-seen");
        interrupted = false;
        return;
      }
      if (!running) {
        if (coinLoading()) {
          coinTimer ||= window.setTimeout(() => {
            coinWaitOver = true;
            update();
          }, coinWaitMs);
          return;
        }
        interrupted = false;
        show();
      }
      if (timer || interrupted) return;
      timer = window.setTimeout(
        () => {
          timer = 0;
          if (marked || !watched()) return;
          marked = true;
          stop();
          runtime.markPlayed(order.id, kind);
        },
        momentDurationMs(element, kind),
      );
    };
    // Round 12, L5: one observer per bottom inset; a new inset (rotation,
    // crossing 768, text zoom) replaces it, and its first entries re-report
    // every target against the new area.
    let observer: IntersectionObserver | null = null;
    let inset = -1;
    const connect = () => {
      if (marked) return;
      const next = bottomBarInset();
      if (observer && next === inset) return;
      inset = next;
      observer?.disconnect();
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            inView.set(entry.target, seen(entry));
            onScreen.set(entry.target, entry.isIntersecting);
          }
          update();
        },
        {
          threshold: [0, 0.5, 0.99, 1],
          rootMargin: `0px 0px ${String(-inset)}px 0px`,
        },
      );
      for (const target of targets) observer.observe(target);
    };
    const bars =
      typeof ResizeObserver === "function" ? new ResizeObserver(connect) : null;
    for (const bar of document.querySelectorAll(bottomBars)) bars?.observe(bar);
    // AE11: the coin's slot marks its box after this effect starts, so the
    // first mark (or its removal on refusal) re-picks the target before the
    // moment has started, and the new observer re-reports it.
    const coins = new MutationObserver(() => {
      const next = seenTargets(element, kind);
      if (
        next.targets[0] !== targets[0] &&
        !element.hasAttribute("data-moment-seen")
      ) {
        ({ targets, seen } = next);
        inView.clear();
        onScreen.clear();
        observer?.disconnect();
        observer = null;
        connect();
      }
      update();
    });
    coins.observe(element, {
      subtree: true,
      attributeFilter: ["data-medallion"],
    });
    const stop = () => {
      observer?.disconnect();
      bars?.disconnect();
      coins.disconnect();
      window.removeEventListener("resize", connect);
      document.removeEventListener("visibilitychange", update);
    };
    connect();
    window.addEventListener("resize", connect);
    document.addEventListener("visibilitychange", update);
    return () => {
      stop();
      window.clearTimeout(timer);
      window.clearTimeout(coinTimer);
    };
  }, [runtime, element, kind, play, order.id]);

  return {
    kind,
    play,
    pending,
    ref: setElement,
    completedClear: boostCompleted && !boostClear.checking && boostClear.clear,
    completedChecking: boostCompleted && boostClear.checking,
  };
}
