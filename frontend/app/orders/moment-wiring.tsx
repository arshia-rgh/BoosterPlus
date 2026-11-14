import { useState } from "react";
import { MomentRegion } from "../scenes/moment-region";
import { momentFor } from "../scenes/moment-state";
import { momentInput, momentScene, useBoostClear } from "./moment-signals";
import type { CustomerMomentProps } from "./moment-slot";

/**
 * Storefront-only moment wiring (threejs-experience-spec §10), loaded by the
 * shared customer order workspace through MomentRegionsContext. Derived only
 * from the server record and its complete activity; `now` is this page
 * view's. Every region computes the same most-advanced decision (§10.2).
 */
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
