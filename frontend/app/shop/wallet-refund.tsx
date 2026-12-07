import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { orderSectionPath } from "../orders/presentation";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { Link } from "../portal-router";
import { usd } from "../wallet/model";
import type { ShopRefund } from "./model";
import "../payments/workspace.css";
import "../orders/progressive-details.css";

export function CustomerFinancialOutcome({
  quote,
  order,
  failed,
}: {
  quote?: ShopRefund | undefined;
  order: string;
  failed: boolean;
}) {
  const { t, locale, i18n } = useI18n("shop");
  if (
    !quote?.financial_status ||
    (!failed && quote.financial_status === "none")
  )
    return null;
  return (
    <section
      className="order-financial-outcome"
      aria-label={t("walletRefund.refundOutcome", {
        defaultValue: "Refund outcome",
      })}
    >
      <h4>
        {t("walletRefund.financialOutcome", {
          defaultValue: "Financial outcome",
        })}
      </h4>
      <p>
        <strong>
          {quote.financial_status === "none"
            ? t("walletRefund.noRefundIssued", {
                defaultValue: "No refund issued",
              })
            : quote.financial_status === "partial"
              ? t("walletRefund.partialWalletRefund", {
                  defaultValue: "Partially refunded {{amount}} to your wallet",
                  amount: usd(quote.total_refunded_minor ?? "0", locale),
                })
              : t("walletRefund.fullWalletRefund", {
                  defaultValue: "Refunded {{amount}} to your wallet",
                  amount: usd(quote.total_refunded_minor ?? "0", locale),
                })}
        </strong>
      </p>
      {quote.financial_status !== "none" && (
        <>
          <dl className="order-fact-grid">
            <div>
              <dt>
                {t("walletRefund.cashReturned", {
                  defaultValue: "Cash returned",
                })}
              </dt>
              <dd className="money">
                {usd(quote.refunded_cash_minor ?? "0", locale)}
              </dd>
            </div>
            <div>
              <dt>
                {t("walletRefund.spendingCreditRestored", {
                  defaultValue: "Spending credit restored",
                })}
              </dt>
              <dd className="money">
                {usd(quote.refunded_promo_minor ?? "0", locale)}
              </dd>
            </div>
          </dl>
          <p className="quiet">
            {t(
              "walletRefund.spendingCreditKeepsItsOriginalCategoryRestrictions",
              {
                defaultValue:
                  "Spending credit keeps its original category restrictions and cannot be withdrawn.",
              },
            )}
          </p>
        </>
      )}
      {quote.last_refund_at && (
        <Disclosure
          className="order-detail-disclosure"
          summary={t("walletRefund.refundRecord", {
            defaultValue: "Refund record",
          })}
        >
          <p>
            <Trans
              i18n={i18n}
              ns="shop"
              i18nKey="walletRefund.latestCredit"
              defaults="Latest credit <time/>"
              components={{ time: <LocalTime value={quote.last_refund_at} /> }}
            />
          </p>
        </Disclosure>
      )}
      <p>
        <Link to={orderSectionPath(order, "help")}>
          {t("walletRefund.viewRefundHistoryOrRequestAReview", {
            defaultValue: "View refund history or request a review",
          })}
        </Link>
        {quote.financial_status !== "none" && (
          <>
            {" "}
            ·{" "}
            <Link
              to={
                quote.last_refund_entry_id
                  ? "/account/wallet?entry=" +
                    encodeURIComponent(quote.last_refund_entry_id)
                  : "/account/wallet"
              }
            >
              {quote.last_refund_entry_id
                ? t("walletRefund.viewTheLatestWalletCredit", {
                    defaultValue: "View the latest wallet credit",
                  })
                : t("walletRefund.walletActivity", {
                    defaultValue: "Wallet activity",
                  })}
            </Link>
          </>
        )}
      </p>
    </section>
  );
}
