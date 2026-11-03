import type { z } from "../validation";
import type { summarySchema } from "./model";
import { usd } from "../wallet/model";
import { Link } from "../portal-router";
type Order = z.infer<typeof summarySchema>;
export function shopRefundText(order: Order) {
  if (order.kind !== "shop" || !order.shop_refund) return "";
  const result = order.shop_refund;
  if (result.status === "none")
    return order.shop_resolution === "failed" ? "No refund issued" : "";
  return `${result.status === "partial" ? "Partially refunded" : "Refunded"} ${usd(result.refunded_minor)} to wallet`;
}
export default function ShopOutcome({ order }: { order: Order }) {
  if (
    order.kind !== "shop" ||
    (order.shop_resolution !== "failed" &&
      (!order.shop_refund || order.shop_refund.status === "none"))
  )
    return null;
  return (
    <section
      className="catalog-section"
      aria-label="Delivery and refund outcome"
    >
      <h3>
        {order.shop_resolution === "failed"
          ? "Delivery failed"
          : "Wallet refund"}
      </h3>
      {order.shop_failure_reason && <p>{order.shop_failure_reason}</p>}
      <p>
        <strong>
          {shopRefundText(order) ||
            "Review Payment & receipts for any approved refund."}
        </strong>
      </p>
      {order.shop_refund && order.shop_refund.status !== "none" && (
        <p>
          {usd(order.shop_refund.cash_minor)} cash returned ·{" "}
          {usd(order.shop_refund.promo_minor)} spending credit restored with its
          original restrictions.
        </p>
      )}
      <Link to={`/orders/${order.id}?section=delivery`}>
        View delivery and financial details
      </Link>
      {" · "}
      <Link to={`/orders/${order.id}?section=help`}>Ask for a review</Link>
    </section>
  );
}
