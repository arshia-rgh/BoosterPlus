import { paymentStateLabel, paymentIssueLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { Action } from "../catalog/controls";
import type { IncomingEvidence } from "./model";

export default function IncomingPaymentEvidence({
  evidence,
  more,
  reconcile,
}: {
  evidence: IncomingEvidence[];
  more: boolean;
  reconcile: (reference: string) => void;
}) {
  const { t } = useI18n("payments");
  return (
    <div className="finance-evidence">
      {!evidence.length && (
        <p>
          {t("incomingEvidence.noLinkedProviderObservationYetThisDoes", {
            defaultValue:
              "No linked provider observation yet. This does not confirm receipt of funds.",
          })}
        </p>
      )}
      {evidence.map((item) => (
        <Disclosure
          key={item.payment_id}
          summary={t("incomingEvidence.providerPaymentSummary", {
            defaultValue: "Provider payment {{reference}} \u00b7 {{status}}",
            reference: item.payment_id,
            status: item.issue
              ? t("incomingEvidence.needsReview", {
                  defaultValue: "Needs review",
                })
              : paymentStateLabel(item.state, t),
          })}
        >
          <p>
            {t("incomingEvidence.observedAmountsAreSeparateFromOrderPricing", {
              defaultValue:
                "Observed amounts are separate from order pricing and settlement. Check the order payment history for allocated receipts.",
            })}
          </p>
          <dl className="account-attributes">
            <div>
              <dt>
                {t("incomingEvidence.providerExpectedAmount", {
                  defaultValue: "Provider expected amount",
                })}
              </dt>
              <dd>
                {item.expected_amount
                  ? `${item.expected_amount} ${item.currency.toUpperCase()}`
                  : t("incomingEvidence.noMatchingAmountEvidence", {
                      defaultValue: "No matching amount evidence",
                    })}
              </dd>
            </div>
            <div>
              <dt>
                {t("incomingEvidence.providerObservedReceived", {
                  defaultValue: "Provider observed received",
                })}
              </dt>
              <dd>
                {item.received_amount
                  ? `${item.received_amount} ${item.currency.toUpperCase()}`
                  : t("incomingEvidence.noMatchingAmountEvidence", {
                      defaultValue: "No matching amount evidence",
                    })}
              </dd>
            </div>
            <div>
              <dt>
                {t("incomingEvidence.observedNetwork", {
                  defaultValue: "Observed network",
                })}
              </dt>
              <dd>
                {item.network ||
                  t("incomingEvidence.notReported", {
                    defaultValue: "Not reported",
                  })}
              </dd>
            </div>
            <div>
              <dt>
                {t("incomingEvidence.providerState", {
                  defaultValue: "Provider state",
                })}
              </dt>
              <dd>{paymentStateLabel(item.state, t)}</dd>
            </div>
            <div>
              <dt>
                {t("incomingEvidence.latestCheck", {
                  defaultValue: "Latest check",
                })}
              </dt>
              <dd>
                {item.checked_at ? (
                  <time dateTime={item.checked_at}>
                    <LocalTime value={item.checked_at} />
                  </time>
                ) : (
                  t("incomingEvidence.noCompletedCheck", {
                    defaultValue: "No completed check",
                  })
                )}
              </dd>
            </div>
            <div>
              <dt>
                {t("incomingEvidence.shownObservation", {
                  defaultValue: "Shown observation",
                })}
              </dt>
              <dd>
                {item.observed_at ? (
                  <time dateTime={item.observed_at}>
                    <LocalTime value={item.observed_at} />
                  </time>
                ) : (
                  t("incomingEvidence.noObservationRecorded", {
                    defaultValue: "No observation recorded",
                  })
                )}
              </dd>
            </div>
          </dl>
          {item.reading && (
            <p role="status">
              {t("incomingEvidence.aProviderReadIsInProgressRefresh", {
                defaultValue:
                  "A provider read is in progress. Refresh to check its result.",
              })}
            </p>
          )}
          {item.issue && (
            <p>
              {item.issue === "provider_unavailable"
                ? t("incomingEvidence.theLatestProviderCheckFailedAnyAmounts", {
                    defaultValue:
                      "The latest provider check failed. Any amounts shown are from the earlier observation above.",
                  })
                : t("incomingEvidence.evidenceRequiresReview", {
                    defaultValue: "Evidence requires review: {{value}}.",
                    value: paymentIssueLabel(item.issue, t),
                  })}
            </p>
          )}
          <Action
            onClick={() => {
              reconcile(item.payment_id);
            }}
          >
            {t("incomingEvidence.usePaymentForReconciliation", {
              defaultValue: "Use payment {{paymentId}} for reconciliation",
              paymentId: item.payment_id,
            })}
          </Action>
        </Disclosure>
      ))}
      {more && (
        <p>
          {t("incomingEvidence.onlyTheLatestTenLinkedProviderRecords", {
            defaultValue:
              "Only the latest ten linked provider records are shown here. Additional records are not included in this view.",
          })}
        </p>
      )}
    </div>
  );
}
