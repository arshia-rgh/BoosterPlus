import { useI18n } from "../i18n/provider";
import { Action, Check } from "../catalog/controls";
import type { ShopRefund } from "./model";

export function NoRefundReview({
  value,
  change,
}: {
  value: boolean;
  change: (value: boolean) => void;
}) {
  const { t } = useI18n("shop");
  return (
    <section>
      <p>
        {t("refundDecision.theCustomerFacingUpdateMustExplainTheDelivery", {
          defaultValue:
            "The customer-facing update must explain the delivery outcome and why this action issues no wallet refund. State the current decision without implying that a further review is unavailable.",
        })}
      </p>
      <Check
        name="no_refund_review"
        value={value}
        change={change}
        label={t("refundDecision.iCheckedThatTheCustomerFacingUpdateExplains", {
          defaultValue:
            "I checked that the customer-facing update explains why this action issues no wallet refund",
        })}
      />
    </section>
  );
}

export function RefundDecision({
  quote,
  selected,
  selectedToken,
  change,
  refresh,
}: {
  quote?: ShopRefund | undefined;
  selected: string;
  selectedToken?: string;
  change: (minor: string, token: string) => void;
  refresh: () => void;
}) {
  const { t, formatMoney } = useI18n("shop");
  if (!quote || quote.remaining_minor === "0")
    return (
      <section>
        <p>
          {quote
            ? t("refundDecision.noUnreservedAmountRemainsForThisPayment", {
                defaultValue: "No unreserved amount remains for this payment.",
              })
            : t("refundDecision.aWalletRefundAmountIsUnavailableReview", {
                defaultValue:
                  "A wallet refund amount is unavailable. Review the payment history before issuing a credit.",
              })}
        </p>
        <Action variant="secondary" onClick={refresh}>
          {t("refundDecision.refreshRefundAmount", {
            defaultValue: "Refresh refund amount",
          })}
        </Action>
        {selected && (
          <Action
            onClick={() => {
              change("", "");
            }}
          >
            {t("refundDecision.continueWithoutARefund", {
              defaultValue: "Continue without a refund",
            })}
          </Action>
        )}
      </section>
    );
  return (
    <section>
      <p>
        {t("refundDecision.customerWallet", {
          defaultValue: "Customer wallet · {{user}}",
          user: quote.user_id,
        })}
      </p>
      {!quote.review_token && (
        <p role="status">
          {t("refundDecision.refreshTheRefundReviewBeforeSelectingA", {
            defaultValue:
              "Refresh the refund review before selecting a credit.",
          })}
        </p>
      )}
      {quote.remaining_cash_minor !== undefined &&
        quote.remaining_promo_minor !== undefined && (
          <p>
            {t("refundDecision.restoreSplit", {
              defaultValue:
                "If you select the refund, it will restore {{cash}} cash and {{credit}} spending credit. Credit keeps its original category restrictions.",
              cash: formatMoney(quote.remaining_cash_minor, "USD"),
              credit: formatMoney(quote.remaining_promo_minor, "USD"),
            })}
          </p>
        )}
      <Check
        name="refund"
        label={t("refundDecision.refundRemaining", {
          defaultValue:
            "Refund the remaining paid amount of {{amount}} to this wallet",
          amount: formatMoney(quote.remaining_minor, "USD"),
        })}
        value={
          selected === quote.remaining_minor &&
          selectedToken === quote.review_token
        }
        disabled={!quote.review_token}
        change={(v) => {
          change(
            v ? quote.remaining_minor : "",
            v ? (quote.review_token ?? "") : "",
          );
        }}
      />
      {selected &&
        (selected !== quote.remaining_minor ||
          selectedToken !== quote.review_token) && (
          <p role="alert">
            {t("refundDecision.theRemainingAmountChangedReviewItAnd", {
              defaultValue:
                "The remaining amount changed. Review it and select the credit again, or choose to continue without a refund.",
            })}
          </p>
        )}
      {selected &&
        (selected !== quote.remaining_minor ||
          selectedToken !== quote.review_token) && (
          <Action
            onClick={() => {
              change("", "");
            }}
          >
            {t("refundDecision.continueWithoutARefund", {
              defaultValue: "Continue without a refund",
            })}
          </Action>
        )}
    </section>
  );
}

export function FailureCredit({ quote }: { quote?: ShopRefund | undefined }) {
  const { t, formatMoney } = useI18n("shop");
  return (
    <p>
      {!quote
        ? t("refundDecision.walletCreditInformationIsUnavailableCheckFinance", {
            defaultValue:
              "Wallet credit information is unavailable. Check Finance.",
          })
        : quote.credited_minor !== "0"
          ? t("refundDecision.failureCredited", {
              defaultValue:
                "This failure credited {{amount}} to customer wallet {{user}}.",
              amount: formatMoney(quote.credited_minor, "USD"),
              user: quote.user_id,
            })
          : t("refundDecision.thisFailureIncludedNoWalletCredit", {
              defaultValue: "This failure included no wallet credit.",
            })}
    </p>
  );
}
