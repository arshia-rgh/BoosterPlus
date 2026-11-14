import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import type { Detail, OrderEvent } from "./model";
import type { PaymentHistoryState } from "../payments/checkout";
import { receiptPaid } from "../payments/receipt-state";

/**
 * The confirmation-moment slot (threejs-experience-spec §10.4, §14.6,
 * §15.5). The customer order workspace is shared with the admin build, so it
 * never imports scene code: the storefront root provides a loader for the
 * wiring and every other build renders nothing. Moments are client-only
 * (their played flag lives in this browser), so nothing renders on the
 * server either.
 */
export type MomentKind = "request" | "payment" | "completed";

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
export type CustomerMomentProps = {
  detail: Detail;
  /** Complete order activity, or null while it is loading or failed. */
  events: OrderEvent[] | null;
  /** A paid custom/package boost that is completed (refund check needed). */
  boostCompleted: boolean;
  /** The Payment section's receipts; loading while it has not loaded them. */
  receipts: MomentReceiptsState;
  kind: MomentKind;
  focusTarget: () => HTMLElement | null;
};
type MomentModule = { CustomerMoment: ComponentType<CustomerMomentProps> };
const resolved = new WeakMap<() => Promise<MomentModule>, MomentModule>();

export const MomentRegionsContext = createContext<
  (() => Promise<MomentModule>) | null
>(null);

function LazyMoment({
  load,
  props,
}: {
  load: () => Promise<MomentModule>;
  props: CustomerMomentProps;
}) {
  // Resolved once per loader, so a remount never flashes back to the shell.
  const [loaded, setLoaded] = useState<MomentModule | null>(
    () => resolved.get(load) ?? null,
  );
  useEffect(() => {
    let active = true;
    load()
      .then((module) => {
        resolved.set(load, module);
        if (active) setLoaded(module);
      })
      .catch(() => {
        /* The confirmation text is complete without the moment. */
      });
    return () => {
      active = false;
    };
  }, [load]);
  return loaded ? <loaded.CustomerMoment {...props} /> : null;
}

/** Returns a region renderer for the workspace's confirmation blocks. */
export function useMomentRegions(
  input: Omit<CustomerMomentProps, "kind" | "focusTarget">,
) {
  const load = useContext(MomentRegionsContext);
  return (
    kind: MomentKind,
    focusTarget: () => HTMLElement | null,
  ): ReactNode =>
    load ? (
      <LazyMoment
        load={load}
        props={{
          ...input,
          boostCompleted: kind === "completed" && input.boostCompleted,
          kind,
          focusTarget,
        }}
      />
    ) : null;
}
