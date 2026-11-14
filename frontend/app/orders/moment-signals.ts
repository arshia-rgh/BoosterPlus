import { useEffect, useState } from "react";
import { get } from "../identity/api";
import { activePortal } from "../identity/portal";
import { caseListSchema, transfersSchema } from "../payments/cases-model";
import { builtInGame } from "../catalog/artwork";
import { optionsFor } from "../catalog/model";
import { rankArtwork } from "../catalog/rank-goal-fields";
import { momentPlate, tokenAtlas } from "../scenes/assets";
import type {
  MomentInput,
  MomentEvent,
  MomentReceipts,
} from "../scenes/moment-state";
import type { MomentScene } from "../scenes/moment-region";
import type { Detail } from "./model";

/**
 * Storefront-only projection of a customer order for the confirmation
 * moments (threejs-experience-spec §10.2, §14.6). The scene code never sees
 * the order: it gets kind, variant, target family and the plate URLs.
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

/** The ordered target rank's art family, from the order's own answers. */
function targetFamily(detail: Detail) {
  const config = detail.offer.configuration;
  const service = config.services.find(
    (item) => item.key === detail.order.service,
  );
  const rule = service?.rules.find((item) => item.kind === "progression");
  const field = service?.fields.find(
    (item) => item.key === rule?.to && item.type === "rank",
  );
  if (!field) return;
  const value = detail.answers[field.key];
  const option = optionsFor(field, config).find(
    (candidate) => candidate.key === value,
  );
  return option ? rankArtwork(detail.offer.slug, option.label) : undefined;
}

export function momentScene(detail: Detail): MomentScene {
  const game = builtInGame(detail.offer.configuration.asset)?.id ?? null;
  const kind = detail.order.kind;
  const target =
    kind === "custom" || kind === "package" ? targetFamily(detail) : undefined;
  return {
    variant: game === "mlbb" ? "mlbb" : "neutral",
    // The shop item's title is not on the order record, so §9.3's diamond
    // rule cannot be applied here: shop moments show the empty plinth.
    object:
      kind === "account"
        ? "frame"
        : kind === "shop"
          ? "empty"
          : target
            ? "token"
            : "path",
    target,
    // Live tiers only reach the scene; Light is the smaller plate.
    plate: momentPlate(game),
    atlas: tokenAtlas(),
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
  return enabled && clear?.key === key && clear.value;
}
