import { useI18n } from "../i18n/provider";
import type { ReactNode } from "react";
import { ClarityLink } from "./clarity-link";
import { useLocation } from "../portal-router";
import { readSection } from "../ui/record-section";
import { LatestUpdate } from "./latest-update";
import type { OrderUpdate } from "./order-activity";
import type { Clarity, Role } from "./order-clarity";
import "./order-workspace.css";
// After the status card's own CSS (interface I-5, A's file).
import "./order-moment.motion.css";
import { Icon } from "../ui/icon";
import { turnLabel } from "./order-clarity-shared";

/** Says whose turn it is, why, the one next action, and what just changed. */
export function OrderStatusBanner({
  clarity,
  viewer,
  orderID,
  update,
  progress,
  steps,
  ladder,
  moment,
  rankUp,
  compact = false,
}: {
  clarity: Clarity;
  viewer: Role;
  orderID: string;
  update: OrderUpdate | null;
  progress?: number | undefined;
  steps?: ReactNode;
  /** A boost's read-only Rank Ladder, beside its steps (R-079). */
  ladder?: ReactNode;
  /**
   * P-3: a completed boost's rank-up block, which takes the card's heading
   * and reason into its text column.
   */
  rankUp?: ((text: ReactNode) => ReactNode) | undefined;
  /**
   * R-092: a staff record's turn card as one 56 px action strip: the turn,
   * the headline, any reason and the one action in a row.
   */
  compact?: boolean;
  /** The order moment (I-5): the card root is the moment's region. */
  moment?:
    | {
        kind: string | null;
        play: boolean;
        /** Undecided: the done check is held until it is (H-BT08-3). */
        pending?: boolean;
        ref: (element: HTMLElement | null) => void;
      }
    | undefined;
}) {
  const { t } = useI18n("orders");
  const location = useLocation();
  // Y6 (L8): on the section the action leads to, that section's own control
  // is the primary, so the banner's way in steps back. On a staff record's
  // other working sections, a banner link that only goes elsewhere (not a
  // decision, `edit`) steps back too: the section's own decision leads.
  const current = readSection(location.pathname, location.search) ?? "overview";
  const here =
    !!clarity.action &&
    !clarity.action.href &&
    (current === (clarity.action.section ?? "overview") ||
      (viewer === "admin" && current !== "overview" && !clarity.action.edit));
  return (
    <section
      className="order-status-banner"
      aria-label={t("orderStatusBanner.orderStatus", {
        defaultValue: "Order status",
      })}
      data-blocked={clarity.blocked || undefined}
      data-compact={compact || undefined}
      ref={moment?.ref}
      data-moment={moment?.kind ?? undefined}
      data-moment-play={moment?.play || undefined}
      data-moment-pending={moment?.pending || undefined}
    >
      {/* R-077, round 8 (F3): the customer record states its status once,
          in the pill by the h1, coloured by whose move it is; the banner
          carries no chip of its own there. Round 9 (threejs F-3): on a
          staff record the chip shows only when it names a turn ("Your
          turn", "Customer's turn"); "Finished", "Closed", "Paused" and "In
          progress" would repeat the status pill. */}
      {viewer !== "customer" && /turn$/.test(clarity.chip) && (
        <p
          className="order-turn-chip"
          data-mine={clarity.chip === "Your turn" || undefined}
        >
          {clarity.chip === "Your turn" && (
            <Icon name="hand-pointing" size="sm" />
          )}
          {turnLabel(clarity.chip, t)}
        </p>
      )}
      {(rankUp ?? ((text: ReactNode) => text))(
        <>
          <h2>{clarity.headline}</h2>
          {clarity.reason && (
            <p className="order-status-reason preserve-lines">
              {clarity.reason}
            </p>
          )}
        </>,
      )}
      {clarity.action && (
        // Round 14 (S2): a decision's way in is hidden on an admin phone.
        <p
          className="order-status-action"
          data-edit-entry={clarity.action.edit ? "" : undefined}
        >
          <ClarityLink
            className={here ? "button secondary" : "button"}
            action={clarity.action}
          />
        </p>
      )}
      {update && (
        <LatestUpdate
          update={update}
          viewer={viewer}
          orderID={orderID}
          progress={progress}
          noteShown={!!update.note && clarity.reason.includes(update.note)}
        />
      )}
      {ladder}
      {steps}
    </section>
  );
}
