/**
 * Finance › Order payments (AdmFinPayments board): the payment queue, the
 * unresolved provider records and the wallet top-up exceptions, each a card
 * with a ledger table, and one "Inspect evidence" dialog for an attempt.
 */
import { useRef, useState } from "react";
import { useI18n } from "../i18n/provider";
import { Link, useSearchParams } from "../portal-router";
import { useResource } from "../orders/resource";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { Icon } from "../ui/icon";
import { LocalTime } from "../ui/local-time";
import { Dialog } from "../ui/primitives/dialog";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { isAmount } from "../ui/money";
import { CardHead, Pill } from "../admin/staff-page";
import type { ListTone } from "../ui/list-rows";
import { paymentIssueLabel, paymentStateWords } from "./labels";
import { networkLabel } from "./routes";
import { staffPaymentLine, type IncomingEvidence } from "./model";
import type { financeSchema } from "./model";
import type { z } from "../validation";
import { TopupExceptions } from "../wallet/finance";
import { financeViewLink } from "./finance-views";
import "./finance.css";

type Queue = z.infer<typeof financeSchema>;
type Attempt = Queue["attempts"][number];
type ProviderRecord = Queue["records"][number];

const warnStates = new Set([
  "uncertain",
  "exception",
  "underpaid",
  "overpaid",
  "partially_paid",
  "review",
  "failed",
  "reversed",
]);
const doneStates = new Set(["settled", "allocated", "confirmed", "finished"]);
const closedStates = new Set(["closed", "expired", "cancelled", "canceled"]);

/**
 * A provider or attempt state's pill tone: the canvas `warn` is the amber
 * "action" tone, `info` the blue "working" one.
 */
export function paymentTone(state: string, issue = ""): ListTone {
  if (issue || warnStates.has(state)) return "action";
  if (doneStates.has(state)) return "done";
  if (closedStates.has(state)) return "closed";
  return "working";
}

/** The newest completed provider check among an attempt's evidence. */
function latestCheck(evidence: readonly IncomingEvidence[]) {
  return evidence
    .map((item) => item.checked_at)
    .filter((value): value is string => !!value)
    .sort()
    .at(-1);
}

export function PaymentsView({
  queue,
  filter,
  setFilter,
  after,
  setAfter,
  reconcile,
  financeSearch,
}: {
  queue: ReturnType<typeof useResource<Queue>>;
  filter: string;
  setFilter: (value: string) => void;
  after: string;
  setAfter: (value: string) => void;
  reconcile: (reference: string) => void;
  financeSearch: string;
}) {
  const { t, formatMoney } = useI18n("payments");
  const [params] = useSearchParams();
  const [inspected, setInspected] = useState<
    | { kind: "attempt"; attempt: Attempt }
    | { kind: "record"; record: ProviderRecord; attempt?: Attempt }
    | null
  >(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const data = queue.data;
  const loading = !data && !queue.error;
  const attemptHeads = [
    t("finance.attemptColumn", { defaultValue: "Attempt" }),
    t("finance.orderColumn", { defaultValue: "Order" }),
    t("finance.providerStateColumn", { defaultValue: "Provider state" }),
    t("finance.amountColumn", { defaultValue: "Amount" }),
    t("finance.checkedColumn", { defaultValue: "Checked" }),
  ];
  const recordHeads = [
    t("finance.providerPaymentColumn", { defaultValue: "Provider payment" }),
    attemptHeads[1] ?? "",
    attemptHeads[2] ?? "",
    t("finance.latestCheckColumn", { defaultValue: "Latest check" }),
  ];
  // The row's own reference tells the repeated buttons apart.
  const inspectButton = (reference: string, open: () => void) => (
    <button
      type="button"
      id={`inspect-${reference}`}
      aria-labelledby={`inspect-${reference} ${reference}`}
      className="btn"
      data-variant="secondary"
      data-size="sm"
      onClick={(event) => {
        opener.current = event.currentTarget;
        open();
      }}
    >
      {t("finance.inspectEvidence", { defaultValue: "Inspect evidence" })}
    </button>
  );
  const orderLink = (orderID: string) => (
    <Link
      to={`/admin/orders/${orderID}?section=payment`}
      state={{ financeSearch }}
      aria-label={t("finance.orderLink", {
        defaultValue: "Order {{id}}",
        id: orderID.slice(0, 8),
      })}
    >
      <bdi dir="ltr" className="staff-mono">
        {orderID.slice(0, 8)}
      </bdi>
    </Link>
  );
  return (
    <>
      <section
        className="ui-card finance-card"
        aria-labelledby="finance-queue-heading"
      >
        <CardHead
          id="finance-queue-heading"
          title={t("finance.paymentQueue", { defaultValue: "Payment queue" })}
        >
          <SegmentedControl
            label={t("finance.paymentFilter", {
              defaultValue: "Payment filter",
            })}
            value={filter ? "exceptions" : "all"}
            options={[
              {
                value: "exceptions",
                label: t("finance.needsAttention", {
                  defaultValue: "Needs attention",
                }),
              },
              {
                value: "all",
                label: t("finance.allAttempts", {
                  defaultValue: "All attempts",
                }),
              },
            ]}
            onChange={(value) => {
              setFilter(value === "exceptions" ? "exceptions" : "");
            }}
          />
          <Link
            to={financeViewLink("reconcile", params)}
            className="btn"
            data-variant="secondary"
          >
            {t("finance.openReconciliation", {
              defaultValue: "Open reconciliation",
            })}
          </Link>
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={queue.loading}
            onClick={queue.reload}
          >
            {t("finance.refreshPaymentQueue", {
              defaultValue: "Refresh payment queue",
            })}
          </button>
        </CardHead>
        {queue.error ? (
          <RegionError
            error={queue.error}
            message={t("finance.paymentsCouldNotLoad", {
              defaultValue: "We couldn't load the order payments.",
            })}
            retry={queue.reload}
            busy={queue.loading}
          />
        ) : loading ? (
          <p className="staff-panel-line finance-loading" role="status">
            <Icon name="hourglass-medium" />
            <span>
              {t("finance.loadingPaymentQueue", {
                defaultValue: "Loading payment queue…",
              })}
            </span>
          </p>
        ) : !data ? null : (
          <>
            {!data.attempts.length ? (
              <p className="staff-panel-line">
                {t("finance.noMatchingPaymentAttempts", {
                  defaultValue: "No matching payment attempts.",
                })}
              </p>
            ) : (
              <div className="staff-table-wrap">
                <table className="staff-t finance-t">
                  <caption>
                    {t("finance.paymentQueue", {
                      defaultValue: "Payment queue",
                    })}
                  </caption>
                  <thead>
                    <tr>
                      {attemptHeads.map((head, index) => (
                        <th
                          key={head}
                          scope="col"
                          data-w={["22", "16", "18", "14", "12"].at(index)}
                          data-end={index === 3 ? "" : undefined}
                        >
                          {head}
                        </th>
                      ))}
                      <th scope="col" data-w="18" data-end="">
                        <span className="visually-hidden">
                          {t("finance.actionsColumn", {
                            defaultValue: "Actions",
                          })}
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.attempts.map((attempt) => {
                      const checked = latestCheck(attempt.evidence);
                      return (
                        <tr key={attempt.id}>
                          <td data-label={attemptHeads[0]}>
                            <div className="finance-cell">
                              <span id={`attempt-${attempt.id}`}>
                                {t("finance.attemptLabel", {
                                  defaultValue: "Attempt",
                                })}{" "}
                                <bdi dir="ltr" className="staff-mono">
                                  {attempt.id.slice(0, 8)}
                                </bdi>
                              </span>
                              <span className="staff-small staff-subtle">
                                {attempt.route.selection === "provider"
                                  ? t("finance.hostedCheckout", {
                                      defaultValue: "Hosted checkout",
                                    })
                                  : attempt.route.label}
                              </span>
                            </div>
                          </td>
                          <td data-label={attemptHeads[1]}>
                            {orderLink(attempt.order_id)}
                          </td>
                          <td data-label={attemptHeads[2]}>
                            <Pill
                              tone={paymentTone(attempt.state, attempt.issue)}
                            >
                              {paymentStateWords(attempt.state, t)}
                            </Pill>
                          </td>
                          <td data-label={attemptHeads[3]} data-end="">
                            <span className="staff-money">
                              {formatMoney(
                                attempt.amount_minor,
                                attempt.currency,
                              )}
                            </span>
                          </td>
                          <td data-label={attemptHeads[4]}>
                            <span className="staff-small staff-subtle staff-num">
                              {checked ? (
                                <LocalTime value={checked} />
                              ) : (
                                t("incomingEvidence.noCompletedCheck", {
                                  defaultValue: "No completed check",
                                })
                              )}
                            </span>
                          </td>
                          <td data-label="" data-end="">
                            {inspectButton(`attempt-${attempt.id}`, () => {
                              setInspected({ kind: "attempt", attempt });
                            })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {/* Kept on an empty later page so staff can return to the first. */}
            {(after || data.next) && (
              <div className="staff-pager">
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!after}
                  onClick={() => {
                    setAfter("");
                  }}
                >
                  <Icon name="arrow-left" size="sm" directional />
                  {t("finance.latestPayments", {
                    defaultValue: "Latest payments",
                  })}
                </button>
                <button
                  type="button"
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  disabled={!data.next}
                  onClick={() => {
                    setAfter(data.next);
                  }}
                >
                  {t("finance.olderPayments", {
                    defaultValue: "Older payments",
                  })}
                  <Icon name="arrow-right" size="sm" directional />
                </button>
              </div>
            )}
          </>
        )}
      </section>
      {/* Both lower cards wait for the queue's first answer, so nothing
          paints and then moves (J4, round 11: no layout shift). */}
      {data && (
        <section
          className="ui-card finance-card"
          aria-labelledby="finance-records-heading"
        >
          <CardHead
            id="finance-records-heading"
            title={t("finance.providerRecordsRequiringAttention", {
              defaultValue: "Provider records requiring attention",
            })}
          />
          {!data.records.length ? (
            <p className="staff-panel-line">
              {t("finance.noUnresolvedProviderRecords", {
                defaultValue: "No unresolved provider records.",
              })}
            </p>
          ) : (
            <div className="staff-table-wrap">
              <table className="staff-t finance-t">
                <caption>
                  {t("finance.providerRecordsRequiringAttention", {
                    defaultValue: "Provider records requiring attention",
                  })}
                </caption>
                <thead>
                  <tr>
                    {recordHeads.map((head, index) => (
                      <th
                        key={head}
                        scope="col"
                        data-w={["24", "18", "20", "20"].at(index)}
                      >
                        {head}
                      </th>
                    ))}
                    <th scope="col" data-w="18" data-end="">
                      <span className="visually-hidden">
                        {t("finance.actionsColumn", {
                          defaultValue: "Actions",
                        })}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.records.map((record) => {
                    const attempt = data.attempts.find(
                      (item) => item.id === record.attempt_id,
                    );
                    const orderID = record.order_id || attempt?.order_id;
                    return (
                      <tr key={record.id}>
                        <td data-label={recordHeads[0]}>
                          <bdi
                            id={`record-${record.id}`}
                            dir="ltr"
                            className="staff-mono"
                          >
                            {record.payment_id}
                          </bdi>
                        </td>
                        <td data-label={recordHeads[1]}>
                          {orderID ? (
                            orderLink(orderID)
                          ) : (
                            <span className="staff-small staff-subtle">
                              {t("finance.noOrderLinked", {
                                defaultValue: "No order linked",
                              })}
                            </span>
                          )}
                        </td>
                        <td data-label={recordHeads[2]}>
                          <Pill tone={paymentTone(record.state, record.issue)}>
                            {record.issue
                              ? paymentIssueLabel(record.issue, t)
                              : paymentStateWords(record.state, t)}
                          </Pill>
                        </td>
                        <td data-label={recordHeads[3]}>
                          <span className="staff-small staff-subtle staff-num">
                            <LocalTime value={record.checked_at} />
                          </span>
                        </td>
                        <td data-label="" data-end="">
                          {inspectButton(`record-${record.id}`, () => {
                            setInspected(
                              attempt
                                ? { kind: "record", record, attempt }
                                : { kind: "record", record },
                            );
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      {data && <TopupExceptions />}
      {inspected && (
        <EvidenceDialog
          inspected={inspected}
          financeSearch={financeSearch}
          close={() => {
            setInspected(null);
          }}
          reconcile={(reference) => {
            setInspected(null);
            reconcile(reference);
          }}
        />
      )}
    </>
  );
}

function EvidenceDialog({
  inspected,
  financeSearch,
  close,
  reconcile,
}: {
  inspected:
    | { kind: "attempt"; attempt: Attempt }
    | { kind: "record"; record: ProviderRecord; attempt?: Attempt };
  financeSearch: string;
  close: () => void;
  reconcile: (reference: string) => void;
}) {
  const { t } = useI18n("payments");
  const attempt = inspected.attempt;
  const evidence =
    inspected.kind === "record"
      ? (attempt?.evidence.filter(
          (item) => item.payment_id === inspected.record.payment_id,
        ) ?? [])
      : inspected.attempt.evidence;
  const single = evidence.length === 1 ? evidence[0] : undefined;
  const reference =
    inspected.kind === "record"
      ? inspected.record.payment_id
      : single?.payment_id;
  const orderID =
    (inspected.kind === "record" ? inspected.record.order_id : "") ||
    attempt?.order_id;
  const title = reference
    ? t("incomingEvidence.providerPayment", {
        defaultValue: "Provider payment {{reference}}",
        reference,
      })
    : t("finance.attemptEvidence", {
        defaultValue: "Attempt {{id}} evidence",
        id: attempt?.id.slice(0, 8) ?? "",
      });
  return (
    <Dialog
      size="lg"
      money
      className="staff-dialog finance-evidence-dialog"
      title={title}
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      initialFocus="heading"
      returnFocus
      onCancel={close}
    >
      {attempt && (
        <p className="staff-muted">
          {staffPaymentLine(attempt.state, attempt.issue, attempt.evidence, t)}
        </p>
      )}
      {!evidence.length &&
        (inspected.kind === "record" ? (
          <dl className="finance-facts">
            <Fact
              label={t("incomingEvidence.providerState", {
                defaultValue: "Provider state",
              })}
            >
              <Pill
                tone={paymentTone(
                  inspected.record.state,
                  inspected.record.issue,
                )}
              >
                {inspected.record.issue
                  ? paymentIssueLabel(inspected.record.issue, t)
                  : paymentStateWords(inspected.record.state, t)}
              </Pill>
            </Fact>
            <Fact
              label={t("incomingEvidence.latestCheck", {
                defaultValue: "Latest check",
              })}
            >
              <LocalTime value={inspected.record.checked_at} />
            </Fact>
          </dl>
        ) : (
          <p className="staff-panel-line">
            {t("incomingEvidence.noLinkedProviderObservationYetThisDoes", {
              defaultValue:
                "No linked provider observation yet. This does not confirm receipt of funds.",
            })}
          </p>
        ))}
      {evidence.map((item) => (
        <EvidenceFacts
          key={item.payment_id}
          item={item}
          heading={!single}
          reconcile={reconcile}
        />
      ))}
      {inspected.kind === "attempt" && inspected.attempt.more_evidence && (
        <p className="staff-small staff-subtle">
          {t("incomingEvidence.onlyTheLatestTenLinkedProviderRecords", {
            defaultValue:
              "Only the latest ten linked provider records are shown here. Additional records are not included in this view.",
          })}
        </p>
      )}
      {!evidence.length && reference && (
        <button
          type="button"
          className="finance-link-button"
          onClick={() => {
            reconcile(reference);
          }}
        >
          {t("incomingEvidence.usePaymentForReconciliation", {
            defaultValue: "Use payment {{paymentId}} for reconciliation",
            paymentId: reference,
          })}
        </button>
      )}
      <div className="staff-dialog-foot">
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          onClick={close}
        >
          {t("ui:detailDialog.close", { defaultValue: "Close" })}
        </button>
        {orderID && (
          <Link
            to={`/admin/orders/${orderID}?section=payment`}
            state={{ financeSearch }}
            className="btn"
            data-variant="primary"
          >
            {t("finance.openOrder", { defaultValue: "Open order" })}
          </Link>
        )}
      </div>
    </Dialog>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function EvidenceFacts({
  item,
  heading,
  reconcile,
}: {
  item: IncomingEvidence;
  heading: boolean;
  reconcile: (reference: string) => void;
}) {
  const { t, formatDecimal } = useI18n("payments");
  const amount = (value: string) =>
    value ? (
      <span className={isAmount(value) ? "staff-money" : undefined}>
        <bdi dir="ltr">
          {item.currency.toUpperCase()}{" "}
          {isAmount(value) ? formatDecimal(value) : value}
        </bdi>
      </span>
    ) : (
      t("incomingEvidence.noMatchingAmountEvidence", {
        defaultValue: "No matching amount evidence",
      })
    );
  return (
    <div className="finance-evidence-item">
      {heading && (
        <h3 className="staff-label">
          {t("incomingEvidence.providerPayment", {
            defaultValue: "Provider payment {{reference}}",
            reference: item.payment_id,
          })}
        </h3>
      )}
      <dl className="finance-facts">
        <Fact
          label={t("incomingEvidence.providerExpectedAmount", {
            defaultValue: "Provider expected amount",
          })}
        >
          {amount(item.expected_amount)}
        </Fact>
        <Fact
          label={t("incomingEvidence.providerObservedReceived", {
            defaultValue: "Provider observed received",
          })}
        >
          {amount(item.received_amount)}
        </Fact>
        <Fact
          label={t("incomingEvidence.observedNetwork", {
            defaultValue: "Observed network",
          })}
        >
          {item.network
            ? networkLabel(item.network)
            : t("incomingEvidence.notReported", {
                defaultValue: "Not reported",
              })}
        </Fact>
        <Fact
          label={t("incomingEvidence.providerState", {
            defaultValue: "Provider state",
          })}
        >
          <Pill tone={paymentTone(item.state, item.issue)}>
            {item.issue
              ? t("incomingEvidence.needsReview", {
                  defaultValue: "Needs review",
                })
              : paymentStateWords(item.state, t)}
          </Pill>
        </Fact>
        <Fact
          label={t("incomingEvidence.latestCheck", {
            defaultValue: "Latest check",
          })}
        >
          {item.checked_at ? (
            <LocalTime value={item.checked_at} />
          ) : (
            t("incomingEvidence.noCompletedCheck", {
              defaultValue: "No completed check",
            })
          )}
        </Fact>
        <Fact
          label={t("incomingEvidence.shownObservation", {
            defaultValue: "Shown observation",
          })}
        >
          {item.observed_at ? (
            <LocalTime value={item.observed_at} />
          ) : (
            t("incomingEvidence.noObservationRecorded", {
              defaultValue: "No observation recorded",
            })
          )}
        </Fact>
      </dl>
      {item.reading && (
        <Note tone="info">
          {t("incomingEvidence.aProviderReadIsInProgressRefresh", {
            defaultValue:
              "A provider read is in progress. Refresh to check its result.",
          })}
        </Note>
      )}
      {item.issue && (
        <Note tone="warning">
          {item.issue === "provider_unavailable"
            ? t("incomingEvidence.theLatestProviderCheckFailedAnyAmounts", {
                defaultValue:
                  "The latest provider check failed. Any amounts shown are from the earlier observation above.",
              })
            : t("incomingEvidence.evidenceRequiresReview", {
                defaultValue: "Evidence requires review: {{value}}.",
                value: paymentIssueLabel(item.issue, t),
              })}
        </Note>
      )}
      <Note tone="info">
        {t("incomingEvidence.observedAmountsAreSeparateFromOrderPricing", {
          defaultValue:
            "Observed amounts are separate from order pricing and settlement. Check the order payment history for allocated receipts.",
        })}
      </Note>
      <button
        type="button"
        className="finance-link-button"
        onClick={() => {
          reconcile(item.payment_id);
        }}
      >
        {t("incomingEvidence.usePaymentForReconciliation", {
          defaultValue: "Use payment {{paymentId}} for reconciliation",
          paymentId: item.payment_id,
        })}
      </button>
    </div>
  );
}
