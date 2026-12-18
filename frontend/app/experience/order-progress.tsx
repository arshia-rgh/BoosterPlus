import { useI18n } from "../i18n/provider";
import type { Detail } from "../orders/model";
import { Icon } from "../ui/icon";

// A fixed package (and a shop or account purchase) is bought at a known price,
// so it has no agreement step. A custom request is priced by PLAYORA first.
// orderStep indexes these; the customer order head (card #566) draws them.
export const packageSteps = ["ordered", "paid", "in-progress", "done"] as const;
export const customSteps = [
  "requested",
  "price-accepted",
  "paid",
  "done",
] as const;

/** Where an order sits in its four steps. Null once it has ended early. */
export function orderStep(detail: Detail): number | null {
  const { order, contract } = detail;
  if (
    (order.kind === "shop" && order.shop_resolution === "failed") ||
    ["rejected", "cancelled", "expired"].includes(order.state)
  )
    return null;
  if (order.state === "completed") return 3;
  const paid = contract?.payment_state === "settled";
  if (order.kind === "custom") return paid ? 2 : contract ? 1 : 0;
  if (!paid) return 0;
  return ["in_progress", "on_hold"].includes(order.state) ? 2 : 1;
}

export function OrderSteps({
  current,
  custom = false,
}: {
  current: number;
  /** A custom request's steps include accepting its price. */
  custom?: boolean;
}) {
  const { t } = useI18n("experience");
  const labels = new Map<string, string>([
    ["ordered", t("experience:copy.ordered", { defaultValue: "Ordered" })],
    ["paid", t("experience:copy.paid", { defaultValue: "Paid" })],
    [
      "in-progress",
      t("experience:copy.inProgress", { defaultValue: "In progress" }),
    ],
    ["done", t("experience:copy.done", { defaultValue: "Done" })],
    [
      "requested",
      t("experience:copy.requested", { defaultValue: "Requested" }),
    ],
    [
      "price-accepted",
      t("experience:copy.priceAccepted", { defaultValue: "Price accepted" }),
    ],
  ]);
  // Interface I-5: each step names itself (data-step) and its state, and
  // holds its jade segment and its check mark as their own elements, so the
  // order moment (A, order-moment.motion.css) can fill the one segment and
  // reveal its check. Here both are static. Every step before the current
  // one is finished and carries the check. The current step carries it too
  // when it names something finished (Ordered, Paid, Price accepted, Done);
  // a current "In progress" doesn't, since the work isn't finished
  // (round 12, L2: a completed boost showed "In progress" unchecked).
  return (
    <ol
      className="order-steps"
      aria-label={t("orderProgress.orderSteps", {
        defaultValue: "Order steps",
      })}
    >
      {(custom ? customSteps : packageSteps).map((key, index) => (
        <li
          key={key}
          data-step={key}
          data-state={
            index < current ? "done" : index === current ? "current" : "todo"
          }
          data-reached={index <= current}
          aria-current={index === current ? "step" : undefined}
        >
          <span className="order-step-fill" aria-hidden="true" />
          {(index < current ||
            (index === current && key !== "in-progress")) && (
            <span className="order-step-check" aria-hidden="true">
              <Icon name="check" size="sm" />
            </span>
          )}
          {labels.get(key)}
        </li>
      ))}
    </ol>
  );
}
