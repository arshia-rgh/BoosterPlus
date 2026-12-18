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
import { Action, ErrorNotice, Issues, Select, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { FieldValidation } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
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
      <h2>
        {t("reconciliation.inspectAndReconcileProviderEvidence", {
          defaultValue: "Inspect and reconcile provider evidence",
        })}
      </h2>
      <p>
        {t("reconciliation.aFreshCheckReadsAuthoritativeProviderEvidence", {
          defaultValue:
            "A new check reads the payment provider’s records. It cannot approve a transfer or manually settle an order. You need recent staff verification to queue a check.",
        })}
      </p>
      <ErrorNotice error={error} hideIssues />
      <Issues issues={fields.issues} />
      <fieldset disabled={busy}>
        <legend>
          {t("reconciliation.findProviderRecord", {
            defaultValue: "Find provider record",
          })}
        </legend>
        <Select
          label={t("reconciliation.transferDirection", {
            defaultValue: "Transfer direction",
          })}
          value={direction}
          change={(value) => {
            setDirection(value);
            setReason("");
            setSelected(null);
            setNotice("");
          }}
          options={[
            [
              "incoming",
              t("reconciliation.incomingCustomerPayment", {
                defaultValue: "Incoming customer payment",
              }),
            ],
            [
              "outgoing",
              t("reconciliation.outgoingRefundOrSellerPayout", {
                defaultValue: "Outgoing refund or seller payout",
              }),
            ],
          ]}
        />
        <Text
          name="payment_id"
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
        {/* The view's one primary (§6.1, §13.3). */}
        <Action variant="primary" onClick={inspect}>
          {t("reconciliation.inspectProviderReference", {
            defaultValue: "Inspect provider reference",
          })}
        </Action>
      </fieldset>
      {selected && (
        <Inspection
          key={`${selected.direction}:${selected.id}`}
          selected={selected}
          revision={revision}
          busy={busy}
          reason={reason}
          setReason={setReason}
          queue={() => void queue()}
        />
      )}
      {notice && <p role="status">{resolveLocalizedText(notice, t, locale)}</p>}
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
}: {
  selected: { direction: string; id: string };
  revision: number;
  busy: boolean;
  reason: string;
  setReason: (value: string) => void;
  queue: () => void;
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
  return (
    <section
      aria-label={t("reconciliation.providerCheckInspection", {
        defaultValue: "Provider check inspection",
      })}
    >
      <h3>
        {t("reconciliation.reference", {
          defaultValue: "{{value}} reference {{id}}",
          value:
            selected.direction === "outgoing"
              ? t("reconciliation.outgoing", { defaultValue: "Outgoing" })
              : t("reconciliation.incoming", { defaultValue: "Incoming" }),
          id: selected.id,
        })}
      </h3>
      <ErrorNotice error={resource.error} />
      <Action
        variant="secondary"
        disabled={resource.loading || busy}
        onClick={resource.reload}
      >
        {t("reconciliation.refreshProviderCheck", {
          defaultValue: "Refresh provider check",
        })}
      </Action>
      {resource.loading && (
        <p role="status">
          {t("reconciliation.checkingRetainedEvidence", {
            defaultValue: "Checking retained evidence…",
          })}
        </p>
      )}
      {value && (
        <>
          {!value.found ? (
            <p>
              {t("reconciliation.noAccessibleRecordMatchesThisReferenceYet", {
                defaultValue:
                  "No accessible record matches this reference yet. An authorized check can look it up with the provider; it cannot assign funds to a guessed order.",
              })}
            </p>
          ) : (
            <>
              <p>
                {t("reconciliation.providerState", {
                  defaultValue: "Provider state: {{value}} {{value1}}",
                  value: paymentStateLabel(value.state, t),
                  value1: value.issue
                    ? t("reconciliation.requiresReview", {
                        defaultValue: " · Requires review: {{issue}}",
                        issue: paymentIssueLabel(value.issue, t),
                      })
                    : "",
                })}
              </p>
              <p>
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="reconciliation.latestCheckLastRecordedObservation"
                  defaults="Latest check: <content/>. Last recorded observation: <content1/>."
                  values={{}}
                  components={{
                    content: (
                      <>
                        {" "}
                        {value.checked_at ? (
                          <LocalTime value={value.checked_at} />
                        ) : (
                          t("reconciliation.noCompletedCheck", {
                            defaultValue: "No completed check",
                          })
                        )}{" "}
                      </>
                    ),
                    content1: (
                      <>
                        {" "}
                        {value.observed_at ? (
                          <LocalTime value={value.observed_at} />
                        ) : (
                          t("reconciliation.noObservation", {
                            defaultValue: "No observation",
                          })
                        )}{" "}
                      </>
                    ),
                  }}
                />
              </p>
              <div className="catalog-actions">
                {value.order_id && (
                  <Link
                    to={`/admin/orders/${value.order_id}?section=payment`}
                    state={{ financeSearch }}
                  >
                    {t("reconciliation.reviewLinkedOrder", {
                      defaultValue: "Review linked order {{value}}",
                      value: value.order_id.slice(0, 8),
                    })}
                  </Link>
                )}
                {value.submission_id && (
                  <Link
                    to={`/admin/submissions/${value.submission_id}?section=payout`}
                    state={{ financeSearch }}
                  >
                    {t("reconciliation.reviewLinkedSellerAgreement", {
                      defaultValue: "Review linked seller agreement",
                    })}
                  </Link>
                )}
              </div>
              {value.case_id && (
                <p>
                  {t("reconciliation.linkedCase", {
                    defaultValue: "Linked case {{caseId}}",
                    caseId: value.case_id,
                  })}
                </p>
              )}
              {value.transfer_id && (
                <p>
                  {t("reconciliation.linkedTransfer", {
                    defaultValue: "Linked transfer {{transferId}}",
                    transferId: value.transfer_id,
                  })}
                </p>
              )}
            </>
          )}
          {value.job ? (
            <p role="status">
              {t("reconciliation.manualCheckWorkerAttempts", {
                defaultValue:
                  "Manual check {{id}}: {{value}} · {{attempts, number}} worker attempts. {{value1}}",
                id: value.job.id,
                value: paymentStateLabel(value.job.state, t),
                attempts: value.job.attempts,
                value1:
                  value.job.state === "done"
                    ? t("reconciliation.completedJobNotProof", {
                        defaultValue:
                          "A completed job is not proof of settlement; inspect the matched evidence above.",
                      })
                    : "",
              })}
            </p>
          ) : (
            <p>
              {t("reconciliation.noRetainedManualCheckIsAvailable", {
                defaultValue: "No retained manual check is available.",
              })}
            </p>
          )}
          {pending && (
            <p role="status">
              {t("reconciliation.aCheckIsPendingOrRunningRefresh", {
                defaultValue:
                  "A check is pending or running. Refresh its status before requesting another.",
              })}
            </p>
          )}
          <fieldset
            disabled={busy || resource.loading || !!resource.error || pending}
          >
            <legend>
              {t("reconciliation.requestAProviderRead", {
                defaultValue: "Request a provider read",
              })}
            </legend>
            <Text
              name="reason"
              label={t("reconciliation.reasonForReconciliation", {
                defaultValue: "Reason for reconciliation",
              })}
              multiline
              value={reason}
              change={setReason}
            />
            <Action variant="primary" onClick={queue}>
              {t("reconciliation.reconcilePayment", {
                defaultValue: "Reconcile payment",
              })}
            </Action>
          </fieldset>
        </>
      )}
    </section>
  );
}
