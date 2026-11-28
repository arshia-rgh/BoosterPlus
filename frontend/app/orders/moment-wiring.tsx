import { useState } from "react";
import { MomentRegion } from "../scenes/moment-region";
import { momentFor } from "../scenes/moment-state";
import { builtInGame } from "../catalog/artwork";
import { optionsFor } from "../catalog/model";
import { rankArtwork } from "../catalog/rank-emblem";
import { momentPlate, tokenAtlas } from "../scenes/assets";
import type { MomentScene } from "../scenes/moment-region";
import { momentInput, useBoostClear } from "./moment-signals";
import type { Detail } from "./model";
import type { OrderEvent } from "./model";
import type { MomentReceiptsState } from "./moment-slot";

/**
 * Retired in BT-08 (R-079: no moment region): unimported once root.tsx
 * provides OrderMomentContext, kept on disk until the owner's deletion list.
 *
 * Storefront-only moment wiring (threejs-experience-spec §10), loaded by the
 * shared customer order workspace through MomentRegionsContext. Derived only
 * from the server record and its complete activity; `now` is this page
 * view's. Every region computes the same most-advanced decision (§10.2).
 */
/** The retired region's kinds and props (BT-08 moved them here). */
export type MomentKind = "request" | "payment" | "completed";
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
export function CustomerMoment({
  detail,
  events,
  boostCompleted,
  receipts,
  kind,
  focusTarget,
}: CustomerMomentProps) {
  const [viewedAt] = useState(() => Date.now());
  const boostClear = useBoostClear(
    detail.order.id,
    detail.order.version,
    boostCompleted,
  );
  const decision = momentFor(
    momentInput(detail, events, boostClear, receipts),
    viewedAt,
  );
  return (
    <MomentRegion
      orderId={detail.order.id}
      kind={kind}
      decision={decision}
      scene={momentScene(detail)}
      focusTarget={focusTarget}
    />
  );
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
