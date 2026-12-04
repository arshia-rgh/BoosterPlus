import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { activePortal } from "../identity/portal";
import { caseListSchema, transfersSchema } from "../payments/cases-model";
import type {
  MomentInput,
  MomentEvent,
  MomentReceipts,
} from "../scenes/moment-state";
import type { Detail } from "./model";

/**
 * Projection of a customer order for the confirmation moments
 * (threejs-experience-spec §10.2, §14.6). BT-08: the moments are the status
 * card's step-track and ladder fills (orders/moment-runtime.ts); the scene
 * projection that fed the retired moment region now lives in
 * moment-wiring.tsx, which nothing imports once the root switches.
 */
export function momentInput(
  detail: Detail,
  events: MomentEvent[] | null,
  boostClear: boolean,
  receipts?: MomentReceipts,
): MomentInput {
  const { order, contract } = detail;
  return {
    kind: order.kind,
    state: order.state,
    createdAt: order.created_at,
    hasContract: !!contract,
    paymentState: contract?.payment_state,
    shopResolution: order.shop_resolution,
    shopRefund:
      order.shop_refund?.status ?? (order.kind === "shop" ? undefined : "none"),
    // Only the fields every serialized event has (orders/model.go Event).
    events:
      events?.map(({ action, created_at }) => ({ action, created_at })) ?? null,
    receipts,
    boostClear,
  };
}

/**
 * D-3D-4: a completed boost earns its moment only when this view has read
 * the order's refunds and help cases **for the current order revision** and
 * both are empty. Results are keyed by order id and version; a revision
 * change aborts the outdated reads and discards their answers, and any
 * failed read, refund or case (open, decided or closed) keeps it off.
 */
export function useBoostClear(
  orderID: string,
  revision: number,
  enabled: boolean,
) {
  return useBoostClearState(orderID, revision, enabled).clear;
}

/**
 * The same read, also saying whether it is still in flight for this
 * revision (`checking`), so the order moment can hold a completed boost's
 * ladder until the answer is in (BT-08).
 */
export function useBoostClearState(
  orderID: string,
  revision: number,
  enabled: boolean,
) {
  const key = `${orderID}@${String(revision)}`;
  const [clear, setClear] = useState<{ key: string; value: boolean } | null>(
    null,
  );
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const portal = activePortal();
    Promise.all([
      get(
        `/orders/${orderID}/refunds`,
        transfersSchema,
        portal,
        controller.signal,
      ),
      get(
        `/orders/${orderID}/cases`,
        caseListSchema,
        portal,
        controller.signal,
      ),
    ])
      .then(([refunds, cases]) => {
        if (!controller.signal.aborted)
          setClear({
            key,
            value: refunds.transfers.length === 0 && cases.cases.length === 0,
          });
      })
      .catch(() => {
        if (!controller.signal.aborted) setClear({ key, value: false });
      });
    return () => {
      controller.abort();
    };
  }, [orderID, key, enabled]);
  return {
    clear: enabled && clear?.key === key && clear.value,
    checking: enabled && clear?.key !== key,
  };
}
