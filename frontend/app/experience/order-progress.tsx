import type { Detail } from "../orders/model";

// A fixed package (and a shop or account purchase) is bought at a known price,
// so it has no agreement step. A custom request is priced by PLAYORA first.
const packageLabels = ["Ordered", "Paid", "In progress", "Done"];
const customLabels = ["Requested", "Price accepted", "Paid", "Done"];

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
  return (
    <ol className="order-steps" aria-label="Order steps">
      {(custom ? customLabels : packageLabels).map((label, index) => (
        <li
          key={label}
          data-reached={index <= current}
          aria-current={index === current ? "step" : undefined}
        >
          {label}
        </li>
      ))}
    </ol>
  );
}
