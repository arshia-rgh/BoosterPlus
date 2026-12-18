import { useI18n } from "../i18n/provider";
import type { z } from "../validation";
import type { summarySchema } from "./model";
import { usd } from "../wallet/model";
import { Link } from "../portal-router";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import "./progressive-details.css";
type Order = z.infer<typeof summarySchema>;
export function shopRefundText(
  order: Order,
  t: Translator = createTranslator(),
  locale: Locale = "en",
) {
  if (order.kind !== "shop" || !order.shop_refund) return "";
  const result = order.shop_refund;
  if (result.status === "none")
    return order.shop_resolution === "failed"
      ? t("orders:shopOutcome.noRefund", { defaultValue: "No refund issued" })
      : "";
  return result.status === "partial"
    ? t("orders:shopOutcome.partialRefund", {
        defaultValue: "Partially refunded {{amount}} to wallet",
        amount: usd(result.refunded_minor, locale),
      })
    : t("orders:shopOutcome.refunded", {
        defaultValue: "Refunded {{amount}} to wallet",
        amount: usd(result.refunded_minor, locale),
      });
}
export default function ShopOutcome({ order }: { order: Order }) {
  const { t, locale } = useI18n("orders");
  if (
    order.kind !== "shop" ||
    (order.shop_resolution !== "failed" &&
      (!order.shop_refund || order.shop_refund.status === "none"))
  )
    return null;
  return (
    <section
      className="order-shop-outcome"
      aria-label={t("shopOutcome.deliveryAndRefundOutcome", {
        defaultValue: "Delivery and refund outcome",
      })}
    >
      {/* Card #713: an h2 under the record's h1 (D2); it keeps its h3 look. */}
      <h2 className="section-heading">
        {order.shop_resolution === "failed"
          ? t("shopOutcome.deliveryFailed", { defaultValue: "Delivery failed" })
          : t("shopOutcome.walletRefund", { defaultValue: "Wallet refund" })}
      </h2>
      {order.shop_failure_reason && <p>{order.shop_failure_reason}</p>}
      <p>
        <strong>
          {shopRefundText(order, t, locale) ||
            t("shopOutcome.reviewPaymentReceiptsForAnyApprovedRefund", {
              defaultValue:
                "Review Payment & receipts for any approved refund.",
            })}
        </strong>
      </p>
      {order.shop_refund && order.shop_refund.status !== "none" && (
        <>
          <dl className="order-fact-grid">
            <div>
              <dt>
                {t("shopOutcome.cashReturned", {
                  defaultValue: "Cash returned",
                })}
              </dt>
              <dd className="money">
                {usd(order.shop_refund.cash_minor, locale)}
              </dd>
            </div>
            <div>
              <dt>
                {t("shopOutcome.spendingCreditRestored", {
                  defaultValue: "Spending credit restored",
                })}
              </dt>
              <dd className="money">
                {usd(order.shop_refund.promo_minor, locale)}
              </dd>
            </div>
          </dl>
          <p className="quiet">
            {t("shopOutcome.spendingCreditKeepsItsOriginalRestrictionsAnd", {
              defaultValue:
                "Spending credit keeps its original restrictions and cannot be withdrawn.",
            })}
          </p>
        </>
      )}
      <Link to={`/orders/${order.id}/delivery`}>
        {t("shopOutcome.viewDeliveryAndFinancialDetails", {
          defaultValue: "View delivery and financial details",
        })}
      </Link>
      {" · "}
      <Link to={`/orders/${order.id}/help`}>
        {t("shopOutcome.askForAReview", { defaultValue: "Ask for a review" })}
      </Link>
    </section>
  );
}
