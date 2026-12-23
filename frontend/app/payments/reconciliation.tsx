import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { paymentStateLabel, paymentIssueLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { LocalTime } from "../ui/local-time";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { ErrorNotice, Issues, Text } from "../catalog/controls";
import { CardHead, Pill } from "../admin/staff-page";
import { Note } from "../ui/note";
import { RegionError } from "../ui/feedback";
import { Icon } from "../ui/icon";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { paymentTone } from "./finance-payments";
import "./finance.css";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { FieldValidation } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { Button } from "../ui/primitives";
const reviewSchema = z.object({
  direction: z.string(),
  payment_id: z.string(),
  found: z.boolean(),
  state: z.string(),
  issue: z.string(),
  order_id: z.string(),
  case_id: z.string(),
  transfer_id: z.string(),
  submission_id: z.string(),
  checked_at: z.string().nullable(),
  observed_at: z.string().nullable(),
  reading: z.boolean(),
  job: z
    .object({ id: z.string(), state: z.string(), attempts: z.number().int() })
    .nullable(),
});
export default function Reconciliation({
  paymentID,
  change,
  done,
  direction,
  setDirection,
  request,
}: {
  paymentID: string;
  change: (value: string) => void;
  done: () => void;
  direction: string;
  setDirection: (value: string) => void;
  request: number;
}) {
  const { t, locale } = useI18n("payments");
  const [selected, setSelected] = useState<{
    direction: string;
    id: string;
  } | null>(() =>
    /^[1-9][0-9]{0,31}$/.test(paymentID) ? { direction, id: paymentID } : null,
  );
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<LocalizedText>("");
  const lock = useRef(false);
  const [seenRequest, setSeenRequest] = useState(request);
  const [revision, setRevision] = useState(0);
  if (seenRequest !== request) {
    setSeenRequest(request);
    setSelected(
      /^[1-9][0-9]{0,31}$/.test(paymentID)
        ? { direction, id: paymentID }
        : null,
    );
    setReason("");
    setNotice("");
    setError(null);
  }
  const fields = useEditorValidation();
  const valid = /^[1-9][0-9]{0,31}$/.test(paymentID);
  function inspect() {
    if (
      fields.check(
        valid
          ? []
          : [
              {
                path: "payment_id",
                message: localizedText(
                  "payments:reconciliation.enterTheProviderPaymentOrPayoutID",
                  {
                    defaultValue:
                      "Enter the provider payment or payout ID using 1–32 digits, starting with a non-zero digit.",
                  },
                ),
              },
            ],
      )
    ) {
      setSelected({ direction, id: paymentID });
      setError(null);
      setNotice("");
    }
  }
  async function queue() {
    if (
      lock.current ||
      !selected ||
      selected.id !== paymentID ||
      selected.direction !== direction
    )
      return;
    if (
      !fields.check(boundedTextIssue("reason", reason, 10, 2000, localizedText))
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await post(
        `/admin/finance/${direction === "outgoing" ? "outgoing/" : ""}reconcile`,
        { payment_id: paymentID, reason },
        z.object({ queued: z.boolean() }),
      );
      setNotice(
        localizedText(
          "payments:reconciliation.providerCheckRequestedPendingChecksAreReused",
          {
            defaultValue:
              "Provider check requested. Pending checks are reused; inspect its status before requesting another.",
          },
        ),
      );
      done();
      setRevision((value) => value + 1);
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={fields.validation}>
      <section
        className="ui-card finance-card"
        aria-labelledby="reconcile-heading"
      >
        <CardHead
          id="reconcile-heading"
          title={t("reconciliation.inspectAndReconcileProviderEvidence", {
            defaultValue: "Inspect and reconcile provider evidence",
          })}
          note={t(
            "reconciliation.aFreshCheckReadsAuthoritativeProviderEvidence",
            {
              defaultValue:
                "A new check reads the payment provider’s records. It cannot approve a transfer or manually settle an order. You need recent staff verification to queue a check.",
            },
          )}
        />
        <ErrorNotice error={error} hideIssues />
        <Issues issues={fields.issues} />
        <fieldset
          className="finance-form reconcile-find-panel"
          disabled={busy}
          aria-labelledby="reconcile-find-heading"
        >
          <h3 className="staff-h4" id="reconcile-find-heading">
            {t("reconciliation.findProviderRecord", {
              defaultValue: "Find provider record",
            })}
          </h3>
          <div className="finance-cell">
            <span className="finance-label">
              {t("reconciliation.transferDirection", {
                defaultValue: "Transfer direction",
              })}
            </span>
            <SegmentedControl
              label={t("reconciliation.transferDirection", {
                defaultValue: "Transfer direction",
              })}
              value={direction === "outgoing" ? "outgoing" : "incoming"}
              onChange={(value) => {
                setDirection(value);
                setReason("");
                setSelected(null);
                setNotice("");
              }}
              options={[
                {
                  value: "incoming",
                  label: t("reconciliation.incomingCustomerPayment", {
                    defaultValue: "Incoming customer payment",
                  }),
                },
                {
                  value: "outgoing",
                  label: t("reconciliation.outgoingRefundOrSellerPayout", {
                    defaultValue: "Outgoing refund or seller payout",
                  }),
                },
              ]}
            />
          </div>
          <div className="reconcile-find">
            <Text
              name="payment_id"
              dir="ltr"
              label={t("reconciliation.providerPaymentID", {
                defaultValue: "Provider payment ID",
              })}
              value={paymentID}
              change={(value) => {
                change(value);
                setReason("");
                setSelected(null);
                setNotice("");
              }}
              help={t("reconciliation.useTheProviderPaymentOrPayoutID", {
                defaultValue:
                  "Use the provider payment or payout ID, not an invoice ID.",
              })}
            />
            <div className="finance-actions">
              {/* The view's one primary (§6.1, §13.3). */}
              <button
                type="button"
                className="btn"
                data-variant="primary"
                onClick={inspect}
              >
                {t("reconciliation.inspectProviderReference", {
                  defaultValue: "Inspect provider reference",
                })}
              </button>
            </div>
          </div>
        </fieldset>
      </section>
      {selected && (
        <Inspection
          key={`${selected.direction}:${selected.id}`}
          selected={selected}
          revision={revision}
          busy={busy}
          reason={reason}
          setReason={setReason}
          queue={() => void queue()}
          notice={notice && resolveLocalizedText(notice, t, locale)}
        />
      )}
    </FieldValidation>
  );
}
function Inspection({
  selected,
  revision,
  busy,
  reason,
  setReason,
  queue,
  notice,
}: {
  selected: { direction: string; id: string };
  revision: number;
  busy: boolean;
  reason: string;
  setReason: (value: string) => void;
  queue: () => void;
  notice: string;
}) {
  const { t, i18n } = useI18n("payments");
  const [params] = useSearchParams();
  const financeSearch = new URLSearchParams({
    ...Object.fromEntries(params),
    view: "reconcile",
    direction: selected.direction,
    reference: selected.id,
  }).toString();
  const resource = useResource(
    `/admin/finance/reconciliation?direction=${selected.direction}&payment_id=${encodeURIComponent(selected.id)}`,
    reviewSchema,
  );
  const [lastRevision, setLastRevision] = useState(revision);
  if (lastRevision !== revision) {
    setLastRevision(revision);
    resource.reload();
  }
  const value = resource.data;
  const pending =
    value?.reading ||
    value?.job?.state === "pending" ||
    value?.job?.state === "running";
  const none = t("reconciliation.none", { defaultValue: "None" });
  const refresh = (
    <button
      type="button"
      className="btn"
      data-variant="secondary"
      data-size="sm"
      disabled={resource.loading || busy}
      onClick={resource.reload}
    >
      {t("reconciliation.refreshProviderCheck", {
        defaultValue: "Refresh provider check",
      })}
    </button>
  );
  return (
    <>
      {value && !value.found ? (
        <Note tone="info" action={refresh}>
          {t("reconciliation.noAccessibleRecordMatchesThisReferenceYet", {
            defaultValue:
              "No accessible record matches this reference yet. An authorized check can look it up with the provider; it cannot assign funds to a guessed order.",
          })}
        </Note>
      ) : (
        <section
          className="ui-card finance-card"
          aria-labelledby="reconcile-inspection-heading"
        >
          <CardHead
            id="reconcile-inspection-heading"
            title={t("reconciliation.providerCheckInspection", {
              defaultValue: "Provider check inspection",
            })}
          >
            {refresh}
          </CardHead>
          {resource.error ? (
            <RegionError
              error={resource.error}
              message={t("reconciliation.providerCheckUnavailable", {
                defaultValue: "We couldn't load this provider check.",
              })}
            />
          ) : !value ? (
            <p className="staff-panel-line finance-loading" role="status">
              <Icon name="hourglass-medium" />
              <span>
                {t("reconciliation.checkingRetainedEvidence", {
                  defaultValue: "Checking retained evidence…",
                })}
              </span>
            </p>
          ) : (
            <>
              <dl className="staff-facts reconcile-facts">
                <div>
                  <dt>
                    {t("reconciliation.referenceLabel", {
                      defaultValue: "Reference",
                    })}
                  </dt>
                  <dd>
                    {selected.direction === "outgoing"
                      ? t("reconciliation.outgoingReference", {
                          defaultValue: "Outgoing reference",
                        })
                      : t("reconciliation.incomingReference", {
                          defaultValue: "Incoming reference",
                        })}{" "}
                    <bdi dir="ltr" className="staff-mono">
                      {selected.id}
                    </bdi>
                  </dd>
                </div>
                <div>
                  <dt>
                    {t("reconciliation.providerStateLabel", {
                      defaultValue: "Provider state",
                    })}
                  </dt>
                  <dd className="finance-cell">
                    <span>
                      <Pill tone={paymentTone(value.state, value.issue)}>
                        {value.issue
                          ? paymentIssueLabel(value.issue, t)
                          : paymentStateLabel(value.state, t)}
                      </Pill>
                    </span>
                    {value.issue && (
                      <span className="staff-small staff-subtle">
                        {paymentStateLabel(value.state, t)}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    {t("reconciliation.linkedOrderLabel", {
                      defaultValue: "Linked order",
                    })}
                  </dt>
                  <dd>
                    {value.order_id ? (
                      <Link
                        className="staff-link"
                        to={`/admin/orders/${value.order_id}?section=payment`}
                        state={{ financeSearch }}
                      >
                        <span>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="reconciliation.reviewLinkedOrder"
                            defaults="Review linked order <id/>"
                            components={{
                              id: (
                                <bdi dir="ltr" className="staff-mono">
                                  {value.order_id.slice(0, 8)}
                                </bdi>
                              ),
                            }}
                          />
                        </span>
                      </Link>
                    ) : (
                      none
                    )}
                    {value.submission_id && (
                      <>
                        <br />
                        <Link
                          className="staff-link"
                          to={`/admin/submissions/${value.submission_id}?section=payout`}
                          state={{ financeSearch }}
                        >
                          {t("reconciliation.reviewLinkedSellerAgreement", {
                            defaultValue: "Review linked seller agreement",
                          })}
                        </Link>
                      </>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    {t("reconciliation.linkedCaseLabel", {
                      defaultValue: "Linked case",
                    })}
                  </dt>
                  <dd>
                    {value.case_id ? (
                      <bdi dir="ltr" className="staff-mono">
                        {value.case_id}
                      </bdi>
                    ) : (
                      none
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    {t("reconciliation.linkedTransferLabel", {
                      defaultValue: "Linked transfer",
                    })}
                  </dt>
                  <dd>
                    {value.transfer_id ? (
                      <bdi dir="ltr" className="staff-mono">
                        {value.transfer_id}
                      </bdi>
                    ) : (
                      none
                    )}
                  </dd>
                </div>
                <div>
                  <dt>
                    {t("reconciliation.latestCheckLabel", {
                      defaultValue: "Latest check",
                    })}
                  </dt>
                  <dd>
                    {value.checked_at ? (
                      <LocalTime value={value.checked_at} />
                    ) : (
                      t("reconciliation.noCompletedCheck", {
                        defaultValue: "No completed check",
                      })
                    )}
                    {" · "}
                    {t("reconciliation.lastRecordedObservation", {
                      defaultValue: "Last recorded observation:",
                    })}{" "}
                    {value.observed_at ? (
                      <LocalTime value={value.observed_at} />
                    ) : (
                      t("reconciliation.noObservation", {
                        defaultValue: "No observation",
                      })
                    )}
                  </dd>
                </div>
              </dl>
              <Note tone="info">
                {t("reconciliation.completedJobNotProof", {
                  defaultValue:
                    "A completed job is not proof of settlement; inspect the matched evidence above.",
                })}
              </Note>
            </>
          )}
        </section>
      )}
      <section
        className="ui-card finance-card"
        aria-labelledby="reconcile-request-heading"
      >
        <CardHead
          id="reconcile-request-heading"
          title={t("reconciliation.requestAProviderRead", {
            defaultValue: "Request a provider read",
          })}
          note={t("reconciliation.youNeedRecentStaffVerification", {
            defaultValue:
              "You need recent staff verification to queue a check.",
          })}
        />
        {value && (
          <p className="staff-small staff-subtle finance-plain" role="status">
            {value.job ? (
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="reconciliation.manualCheckStatus"
                defaults="Manual check <id/>: {{value}} · {{attempts, number}} worker attempts."
                values={{
                  value: paymentStateLabel(value.job.state, t),
                  attempts: value.job.attempts,
                }}
                components={{
                  id: (
                    <bdi dir="ltr" className="staff-mono">
                      {value.job.id}
                    </bdi>
                  ),
                }}
              />
            ) : (
              t("reconciliation.noRetainedManualCheckIsAvailable", {
                defaultValue: "No retained manual check is available.",
              })
            )}
          </p>
        )}
        {pending ? (
          <Note tone="warning">
            {t("reconciliation.aCheckIsPendingOrRunningRefresh", {
              defaultValue:
                "A check is pending or running. Refresh its status before requesting another.",
            })}
          </Note>
        ) : (
          <fieldset
            className="finance-form"
            disabled={resource.loading || !!resource.error || !value}
            aria-labelledby="reconcile-request-heading"
          >
            <fieldset className="busy-fields" disabled={busy}>
              <Text
                name="reason"
                label={t("reconciliation.reasonForReconciliation", {
                  defaultValue: "Reason for reconciliation",
                })}
                multiline
                value={reason}
                change={setReason}
              />
            </fieldset>
            <div className="finance-actions">
              <Button
                className="btn"
                onClick={queue}
                busy={busy}
                busyLabel={t("reconciliation.requesting", {
                  defaultValue: "Requesting…",
                })}
              >
                {t("reconciliation.reconcilePayment", {
                  defaultValue: "Reconcile payment",
                })}
              </Button>
            </div>
          </fieldset>
        )}
        {notice && <Note>{notice}</Note>}
      </section>
    </>
  );
}
