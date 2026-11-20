import { useI18n } from "../i18n/provider";
import type { ReactNode } from "react";
import { ClarityLink } from "./clarity-link";
import { LatestUpdate } from "./latest-update";
import type { OrderUpdate } from "./order-activity";
import type { Clarity, Role } from "./order-clarity";
import "./order-workspace.css";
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
}: {
  clarity: Clarity;
  viewer: Role;
  orderID: string;
  update: OrderUpdate | null;
  progress?: number | undefined;
  steps?: ReactNode;
}) {
  const { t } = useI18n("orders");
  return (
    <section
      className="order-status-banner"
      aria-label={t("orderStatusBanner.orderStatus", {
        defaultValue: "Order status",
      })}
      data-blocked={clarity.blocked || undefined}
    >
      <p
        className="order-turn-chip"
        data-mine={clarity.chip === "Your turn" || undefined}
        data-neutral={
          clarity.chip === "Paused" ||
          clarity.chip === "In progress" ||
          undefined
        }
      >
        {clarity.chip === "Your turn" && (
          <Icon name="hand-pointing" size="sm" />
        )}
        {turnLabel(clarity.chip, t)}
      </p>
      <h2>{clarity.headline}</h2>
      {clarity.reason && (
        <p className="order-status-reason preserve-lines">{clarity.reason}</p>
      )}
      {clarity.action && (
        <p className="order-status-action">
          <ClarityLink className="button" action={clarity.action} />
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
      {steps}
    </section>
  );
}
