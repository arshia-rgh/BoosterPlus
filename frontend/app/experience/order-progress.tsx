import type { Detail } from "../orders/model";

const labels = ["Request received", "Review agreement", "Paid", "Completed"];

/** Where an order sits in its four steps. Null once it has ended early. */
export function orderStep(detail: Detail): number | null {
  const { order, contract, quote } = detail;
  if (
    (order.kind === "shop" && order.shop_resolution === "failed") ||
    ["rejected", "cancelled", "expired"].includes(order.state)
  )
    return null;
  if (order.state === "completed") return 3;
  if (contract?.payment_state === "settled") return 2;
  return contract || quote ? 1 : 0;
}

export function OrderSteps({ current }: { current: number }) {
  return (
    <ol className="order-steps" aria-label="Order steps">
      {labels.map((label, index) => (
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
