import type { z } from "../validation";
import type { summarySchema } from "./model";
import { usd } from "../wallet/model";
import { Link } from "../portal-router";
import "./progressive-details.css";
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
      className="order-shop-outcome"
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
        <>
          <dl className="order-fact-grid">
            <div>
              <dt>Cash returned</dt>
              <dd className="money">{usd(order.shop_refund.cash_minor)}</dd>
            </div>
            <div>
              <dt>Spending credit restored</dt>
              <dd className="money">{usd(order.shop_refund.promo_minor)}</dd>
            </div>
          </dl>
          <p className="quiet">
            Spending credit keeps its original restrictions and cannot be
            withdrawn.
          </p>
        </>
      )}
      <Link to={`/orders/${order.id}/delivery`}>
        View delivery and financial details
      </Link>
      {" · "}
      <Link to={`/orders/${order.id}/help`}>Ask for a review</Link>
    </section>
  );
}
