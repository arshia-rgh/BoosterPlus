import {
  paymentIssueWords,
  paymentStateWords,
  transferEventWords,
} from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { separator } from "../ui/separators";
import { networkLabel } from "./routes";
import { useEffect, useState } from "react";
import { LocalTime } from "../ui/local-time";
import { Link, useSearchParams } from "../portal-router";
import { financeViewLink } from "./finance-views";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { transferHistorySchema, type Transfer } from "./cases-model";
import { walletAmount } from "./amount";

export default function TransferHistory({
  record,
  admin,
  orderVersion,
  refreshing = false,
  visible = true,
}: {
  record: Transfer;
  admin: boolean;
  orderVersion?: number | undefined;
  refreshing?: boolean;
  visible?: boolean;
}) {
  const { t, i18n, formatMinor, locale } = useI18n("payments");
  const [params] = useSearchParams();
  const [after, setAfter] = useState(0);
  const noun = record.kind === "seller_payout" ? "payouts" : "refunds";
  const resource = useResource(
    `${admin ? "/admin" : ""}/${noun}/${record.id}/history?after=${String(after)}`,
    transferHistorySchema,
  );
  const reloadHistory = resource.reload;
  useEffect(() => {
    if (orderVersion !== undefined && visible && !refreshing) reloadHistory();
  }, [orderVersion, visible, refreshing, reloadHistory]);
  return (
    <section
      aria-label={t("transferHistory.transferEvidenceAndHistory", {
        defaultValue: "Transfer evidence and history",
      })}
    >
      <h4>
        {t("transferHistory.transferEvidenceAndHistory", {
          defaultValue: "Transfer evidence and history",
        })}
      </h4>
      <p>
        {t("transferHistory.transfer", {
          defaultValue: "Transfer {{id}}.",
          id: record.id,
        })}
      </p>
      <ErrorNotice error={resource.error} />
      <Action
        variant="secondary"
        onClick={resource.reload}
        disabled={resource.loading}
      >
        {t("transferHistory.refreshTransferEvidence", {
          defaultValue: "Refresh transfer evidence",
        })}
      </Action>
      {resource.loading && (
        <p role="status">
          {t("transferHistory.checkingTransferEvidence", {
            defaultValue: "Checking transfer evidence…",
          })}
        </p>
      )}
      {resource.data && (
        <>
          <ol className="case-timeline">
            {resource.data.events.map((event) => (
              <li key={event.version}>
                <strong>
                  {t("transferHistory.revisionNumber", {
                    defaultValue: "Revision {{version}}",
                    version: event.version,
                  })}
                  {separator}
                  {transferEventWords(event.action, t)}
                </strong>
                <time dateTime={event.created_at}>
                  <LocalTime value={event.created_at} />
                </time>
                {event.snapshot ? (
                  <>
                    <p>
                      {/* AB1/AB2: amount in money style, then plain words. */}
                      <span className="money">
                        {event.snapshot.network === "wallet"
                          ? [
                              "USD",
                              walletAmount(event.snapshot.amount, locale),
                            ].join("\u00a0")
                          : `${event.snapshot.amount} ${event.snapshot.currency.toUpperCase()}`}
                      </span>
                      {separator}
                      {networkLabel(event.snapshot.network)}
                      {separator}
                      {paymentStateWords(event.snapshot.state, t)}
                    </p>
                    {event.snapshot.wallet_credit && (
                      <p>
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="transferHistory.actualWalletCreditUSDCashUSD"
                          defaults={
                            "Actual wallet credit: <money>USD\u00a0{{amount}}</money> · Cash: <money>USD\u00a0{{amount1}}</money> · Restricted credit: <money>USD\u00a0{{amount2}}</money>."
                          }
                          values={{
                            amount: formatMinor(
                              event.snapshot.wallet_credit.amount_minor,
                            ),
                            amount1: formatMinor(
                              event.snapshot.wallet_credit.cash_minor,
                            ),
                            amount2: formatMinor(
                              event.snapshot.wallet_credit.promo_minor,
                            ),
                          }}
                          components={{ money: <span className="money" /> }}
                        />
                      </p>
                    )}
                    {event.snapshot.seller_settlement?.decision_id && (
                      <p>
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="transferHistory.reviewedSellerPayableUSDOriginalAccepted"
                          defaults={
                            "Reviewed seller payable: <money>USD\u00a0{{amount}}</money>. Original accepted net: <money>USD\u00a0{{amount1}}</money>."
                          }
                          values={{
                            amount: formatMinor(
                              event.snapshot.seller_settlement.payable_minor,
                            ),
                            amount1: formatMinor(
                              event.snapshot.seller_settlement.original_minor,
                            ),
                          }}
                          components={{ money: <span className="money" /> }}
                        />
                      </p>
                    )}
                    {event.snapshot.manual_receipt && (
                      <p className="payment-policy">
                        <Trans
                          i18n={i18n}
                          t={t}
                          i18nKey="transferHistory.staffRecordedTransactionCompletedNotAutomatically"
                          defaults="Staff-recorded transaction: {{transactionHash}} · Completed <time/>. Not automatically verified on-chain."
                          values={{
                            transactionHash:
                              event.snapshot.manual_receipt.transaction_hash,
                          }}
                          components={{
                            time: (
                              <LocalTime
                                value={
                                  event.snapshot.manual_receipt.completed_at
                                }
                              />
                            ),
                          }}
                        />
                      </p>
                    )}
                    <p className="payment-policy">
                      {event.snapshot.network === "wallet"
                        ? t("transferHistory.destinationPLAYORAWallet", {
                            defaultValue: "Destination: PLAYORA wallet",
                          })
                        : event.snapshot.recipient.address
                          ? t("transferHistory.destinationAtThisRevision", {
                              defaultValue:
                                "Destination at this revision: {{address}}",
                              address: event.snapshot.recipient.address,
                            })
                          : t(
                              "transferHistory.noDestinationConfirmedAtThisRevision",
                              {
                                defaultValue:
                                  "No destination confirmed at this revision.",
                              },
                            )}
                      {event.snapshot.recipient.memo
                        ? t("transferHistory.memo", {
                            defaultValue: " · Memo: {{memo}}",
                            memo: event.snapshot.recipient.memo,
                          })
                        : ""}
                    </p>
                  </>
                ) : (
                  <p>
                    {t(
                      "transferHistory.noDestinationSnapshotWasRecordedForThis",
                      {
                        defaultValue:
                          "No destination snapshot was recorded for this historical event.",
                      },
                    )}
                  </p>
                )}
              </li>
            ))}
          </ol>
          {after > 0 && (
            <Action
              onClick={() => {
                setAfter(0);
              }}
            >
              {t("transferHistory.firstTransferEvents", {
                defaultValue: "First transfer events",
              })}
            </Action>
          )}
          {resource.data.next > 0 && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? 0);
              }}
            >
              {t("transferHistory.moreTransferEvents", {
                defaultValue: "More transfer events",
              })}
            </Action>
          )}
          {record.manual_receipt && (
            <p>
              {t("transferHistory.manualCompletionIsRecordedByStaffNo", {
                defaultValue:
                  "Manual completion is recorded by staff. No provider attempt is created for that external transfer.",
              })}
            </p>
          )}
          {record.network !== "wallet" &&
            (!record.manual_receipt || resource.data.attempts.length > 0) && (
              <h4>
                {t("transferHistory.providerAttempts", {
                  defaultValue: "Provider attempts",
                })}
              </h4>
            )}
          {record.network !== "wallet" &&
            !record.manual_receipt &&
            !resource.data.attempts.length && (
              <p>
                {t("transferHistory.noOutgoingAttemptRecorded", {
                  defaultValue: "No outgoing attempt recorded.",
                })}
              </p>
            )}
          {resource.data.attempts.map((attempt) => (
            <article key={attempt.id}>
              <p>
                {t("transferHistory.attemptId", {
                  defaultValue: "Attempt {{id}}",
                  id: attempt.id,
                })}
                {separator}
                {paymentStateWords(attempt.state, t)}
              </p>
              <p>
                {attempt.provider_id
                  ? t("transferHistory.providerReference", {
                      defaultValue: "Provider reference {{providerId}}",
                      providerId: attempt.provider_id,
                    })
                  : t("transferHistory.noProviderReferenceConfirmed", {
                      defaultValue: "No provider reference confirmed.",
                    })}
              </p>
              <p>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="transferHistory.lastMatchedProviderCheck"
                  defaults="Last matched provider check: <content/>"
                  values={{}}
                  components={{
                    content: (
                      <>
                        {" "}
                        {attempt.checked_at ? (
                          <LocalTime value={attempt.checked_at} />
                        ) : (
                          t("transferHistory.notRecorded", {
                            defaultValue: "Not recorded",
                          })
                        )}{" "}
                      </>
                    ),
                  }}
                />
              </p>
              {attempt.issue && (
                <p>
                  {t("transferHistory.evidenceRequiresReview", {
                    defaultValue: "Evidence requires review: {{value}}.",
                    value: paymentIssueWords(attempt.issue, t),
                  })}
                </p>
              )}
              {admin && attempt.provider_id && (
                <Link
                  to={financeViewLink("reconcile", params, {
                    direction: "outgoing",
                    reference: attempt.provider_id,
                  })}
                >
                  {t("transferHistory.inspectOutgoingReference", {
                    defaultValue: "Inspect outgoing reference {{providerId}}",
                    providerId: attempt.provider_id,
                  })}
                </Link>
              )}
            </article>
          ))}
          {resource.data.more_attempts && (
            <p>
              {t("transferHistory.onlyTheLatestTenAttemptsAreShown", {
                defaultValue:
                  "Only the latest ten attempts are shown; earlier attempts remain in retained records.",
              })}
            </p>
          )}
        </>
      )}
    </section>
  );
}
