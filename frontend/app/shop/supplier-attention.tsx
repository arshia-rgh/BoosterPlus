import { attentionExplanation } from "./attention-explanation";
import { makeMessage, type Message } from "./messages";
import { translatedLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { joinSeparators } from "../ui/separators";
import { separator } from "../ui/separators";
import { pillText } from "../ui/list-rows";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "../validation";
import { APIError, post } from "../identity/api";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { Button } from "../ui/primitives";
import { ErrorNotice } from "../catalog/controls";
import "./supplier-attention.css";
import { SupplierResolution, resolutionSchema } from "./supplier-resolution";
import {
  procurementSchema,
  ProcurementSummary,
  supplierName,
} from "./procurement-summary";

const attemptSchema = z.object({
  id: z.string(),
  number: z.number(),
  state: z.string(),
  provider_id: z.string().optional(),
  error_code: z.string(),
  http_status: z.number(),
  disposition: z.string(),
  has_details: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});
const attentionSchema = z.object({
  needed: z.boolean(),
  classification: z.string(),
  explanation: z.string(),
  customer_status: z.string(),
  create_claimed: z.boolean(),
  create_claimed_at: z.string().optional(),
  outcome_known: z.boolean(),
  duplicate_risk: z.boolean(),
  provider_order_id: z.string().optional(),
  provider_status: z.string().optional(),
  error_code: z.string().optional(),
  http_status: z.number().optional(),
  updated_at: z.string(),
});
export const staffPurchaseSchema = z.object({
  resolution: resolutionSchema.optional(),
  procurement: procurementSchema.optional(),
  attention: attentionSchema,
  version: z.number(),
  state: z.string(),
  connection: z.string(),
  disposition: z.string(),
  error_code: z.string(),
  issue: z.string(),
  attempts: z.array(attemptSchema),
  next_before: z.number(),
});
const diagnosticSchema = z.object({
  attempt_id: z.string(),
  responses: z.array(z.unknown()),
  unavailable: z.boolean(),
});
const acceptedSchema = z.object({ accepted: z.literal(true) });
const headings = new Map(
  Object.entries({
    supplier_rejected: "Supplier refused the purchase",
    insufficient_balance: "Supplier balance was too low",
    supplier_failed: "Supplier reports a failed order",
    outcome_uncertain: "Purchase outcome unknown",
    partial_delivery: "Partly delivered",
    delivery_evidence_review: "Delivery evidence doesn’t match",
    evidence_conflict: "Conflicting supplier evidence",
    after_staff_resolution: "New evidence after staff decision",
    price_review: "Price above this order’s limit",
    supplier_cost_review: "Supplier charged above the limit",
    product_review: "Offer couldn’t be confirmed",
    eligibility_review: "Customer eligibility not proven",
    no_eligible_source: "No offer available",
    payment_or_case_review: "Payment or case hold",
    not_submitted: "Purchase request not sent",
    internal_error: "Order couldn’t be prepared",
    submission_already_claimed: "Purchase already claimed",
  }),
);
const customerStatus = new Map(
  Object.entries({
    awaiting_payment: "Awaiting payment",
    processing: "Processing",
    on_hold: "On hold",
    completed: "Completed",
    failed: "Failed (staff decision)",
    closed: "Closed",
  }),
);

type Props = {
  orderID: string;
  onNotice: (text: Message) => void;
  refresh: () => void;
};
function RequestLabel({ value }: { value: z.infer<typeof attentionSchema> }) {
  const { t, i18n } = useI18n("shop");
  const at = value.create_claimed_at ? (
    <>
      {" · "}
      <LocalTime value={value.create_claimed_at} />
    </>
  ) : null;
  if (!value.create_claimed)
    return t("supplierAttention.requestUnused", { defaultValue: "Not used" });
  if (value.classification === "not_submitted")
    return (
      <>
        <Trans
          i18n={i18n}
          ns="shop"
          i18nKey="supplierAttention.requestStopped"
          defaults="Claimed, stopped before sending<time/>"
          components={{ time: <>{at}</> }}
        />
      </>
    );
  return (
    <>
      <Trans
        i18n={i18n}
        ns="shop"
        i18nKey="supplierAttention.requestUsed"
        defaults="Used once<time/> · can’t be sent again"
        components={{ time: <>{at}</> }}
      />
    </>
  );
}

/** Staff-only supplier exception view. There is no purchase retry: each paid
 * obligation sends at most one supplier order-creation request. */
export function SupplierAttention({ orderID, onNotice, refresh }: Props) {
  const { t, i18n, formatNumber } = useI18n("shop");
  const path = `/admin/orders/${orderID}/shop/supplier`;
  const resource = useResource(path, staffPurchaseSchema);
  const reload = resource.reload;
  const [accessChanged, setAccessChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [diagnostic, setDiagnostic] = useState<z.infer<
    typeof diagnosticSchema
  > | null>(null);
  const [older, setOlder] = useState<z.infer<typeof attemptSchema>[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const lock = useRef(false),
    alive = useRef(true),
    generation = useRef(0);
  const errorFeedback = useRef<HTMLDivElement>(null);
  const hideDetails = useCallback(() => {
    generation.current++;
    setDiagnostic(null);
  }, []);
  useEffect(() => {
    alive.current = true;
    const session = (event: Event) => {
      if (sessionEventMatches(event, "admin")) {
        hideDetails();
        setAccessChanged(true);
      }
    };
    window.addEventListener("blur", hideDetails);
    document.addEventListener("visibilitychange", hideDetails);
    window.addEventListener("boosterplus:session-changed", session);
    return () => {
      alive.current = false;
      hideDetails();
      window.removeEventListener("blur", hideDetails);
      document.removeEventListener("visibilitychange", hideDetails);
      window.removeEventListener("boosterplus:session-changed", session);
    };
  }, [hideDetails, reload]);
  useEffect(() => {
    if (!diagnostic) return;
    const timer = setTimeout(hideDetails, 60000);
    return () => {
      clearTimeout(timer);
    };
  }, [diagnostic, hideDetails]);
  const state = resource.data;
  const attention = state?.attention;
  const resolved = ["completed", "failed"].includes(
    state?.resolution?.state ?? "",
  );
  async function perform(action: "check" | "diagnostics", attemptID?: string) {
    if (!state || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    onNotice("");
    const epoch = generation.current;
    try {
      if (action === "diagnostics") {
        const result = await post(
          `${path}/diagnostics`,
          { attempt_id: attemptID },
          diagnosticSchema,
          "admin",
          () => alive.current && generation.current === epoch,
        );
        if (alive.current && generation.current === epoch)
          setDiagnostic(result);
      } else {
        await post(
          `${path}/check`,
          {},
          acceptedSchema,
          "admin",
          () => alive.current,
        );
        if (alive.current) {
          onNotice(
            makeMessage(
              "shop:supplierAttention.statusCheckRequestedThisOnlyReadsThe",
              {
                defaultValue:
                  "Status check requested. This only reads the supplier’s status; refresh shortly for the result.",
              },
            ),
          );
          reload();
          refresh();
        }
      }
    } catch (cause) {
      if (alive.current) {
        setError(cause);
        requestAnimationFrame(() =>
          errorFeedback.current?.focus({ preventScroll: true }),
        );
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function loadOlder() {
    const before = nextBefore ?? state?.next_before ?? 0;
    if (!before || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const { get } = await import("../identity/api");
      const result = await get(
        `${path}?before=${String(before)}`,
        staffPurchaseSchema,
        "admin",
      );
      if (alive.current) {
        setOlder((rows) => [...rows, ...result.attempts]);
        setNextBefore(result.next_before);
      }
    } catch (cause) {
      if (alive.current) setError(cause);
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <section
      className="supplier-staff-review"
      aria-label={t("supplierAttention.staffDeliveryControls", {
        defaultValue: "Staff delivery controls",
      })}
    >
      <p className="eyebrow">
        {t("supplierAttention.staffOnly", { defaultValue: "Staff only" })}
      </p>
      {!accessChanged && resource.loading && (
        <p role="status">
          {t("supplierAttention.checkingDeliveryControls", {
            defaultValue: "Checking delivery controls…",
          })}
        </p>
      )}
      {accessChanged ||
      (resource.error instanceof APIError && resource.error.status === 403) ? (
        <p role="alert">
          {t("supplierAttention.yourAccountCanTManageThisDeliveryAsk", {
            defaultValue:
              "Your account can’t manage this delivery. Ask an administrator or owner to review this order.",
          })}
        </p>
      ) : (
        <ErrorNotice error={resource.error} />
      )}
      {state && !accessChanged && (
        <>
          {attention && (
            <section
              className="supplier-attention"
              aria-labelledby={`${orderID}-attention`}
              data-tone={attention.needed ? "attention" : "neutral"}
              data-risk={
                attention.needed && attention.duplicate_risk
                  ? "duplicate"
                  : undefined
              }
            >
              <h4 id={`${orderID}-attention`}>
                {attention.needed
                  ? t("supplierAttention.needsAttentionReason", {
                      defaultValue: "Needs attention \u00b7 {{reason}}",
                      reason:
                        translatedLabel(
                          headings,
                          attention.classification,
                          "shop:supplierAttention.heading",
                          t,
                        ) ??
                        t("supplierAttention.reviewDelivery", {
                          defaultValue: "Review delivery",
                        }),
                    })
                  : resolved
                    ? t("supplierAttention.resolvedByStaff", {
                        defaultValue: "Resolved by staff",
                      })
                    : t("supplierAttention.supplierDeliveryStatus", {
                        defaultValue: "Supplier delivery status",
                      })}
              </h4>
              <p>
                {attentionExplanation(
                  attention.classification,
                  attention.explanation,
                  t,
                )}
              </p>
              {attention.needed && attention.duplicate_risk && (
                <p className="supplier-duplicate-risk" role="note">
                  <strong>
                    {t("supplierAttention.duplicateDeliveryRisk", {
                      defaultValue: "Duplicate delivery risk.",
                    })}
                  </strong>{" "}
                  {attention.outcome_known
                    ? t("supplierAttention.someOrAllOfThisOrderMay", {
                        defaultValue:
                          "Some or all of this order may already have reached the customer. Confirm exactly what was delivered before delivering anything manually. PLAYORA never buys this order again.",
                      })
                    : t("supplierAttention.aPurchaseRequestWasSentAndThe", {
                        defaultValue:
                          "A purchase request was sent and the supplier may still deliver it. Don’t deliver manually until the supplier confirms nothing was delivered. PLAYORA never buys this order again.",
                      })}
                </p>
              )}
              <dl className="order-fact-grid">
                <div>
                  <dt>
                    {t("supplierAttention.customerSees", {
                      defaultValue: "Customer sees",
                    })}
                  </dt>
                  <dd>
                    {translatedLabel(
                      customerStatus,
                      attention.customer_status,
                      "shop:supplierAttention.customerStatus",
                      t,
                    ) ??
                      t("supplierAttention.processing", {
                        defaultValue: "Processing",
                      })}
                  </dd>
                </div>
                <div>
                  <dt>
                    {t("supplierAttention.purchaseRequest", {
                      defaultValue: "Purchase request",
                    })}
                  </dt>
                  <dd>
                    <RequestLabel value={attention} />
                  </dd>
                </div>
                <div>
                  <dt>
                    {t("supplierAttention.outcome", {
                      defaultValue: "Outcome",
                    })}
                  </dt>
                  <dd>
                    {!attention.create_claimed
                      ? t("supplierAttention.nothingPurchased", {
                          defaultValue: "Nothing purchased",
                        })
                      : attention.outcome_known
                        ? t("supplierAttention.known", {
                            defaultValue: "Known",
                          })
                        : t("supplierAttention.unknownMayStillBeDelivered", {
                            defaultValue: "Unknown · may still be delivered",
                          })}
                  </dd>
                </div>
              </dl>
              <p className="quiet">
                {t(
                  "supplierAttention.checkingSupplierStatusOnlyReadsDeliveryEvidence",
                  {
                    defaultValue:
                      "Checking supplier status only reads delivery evidence. To issue a wallet refund when failing this order, select the exact credit under Resolve delivery.",
                  },
                )}
              </p>
            </section>
          )}
          {(state.procurement || attention) && (
            <Disclosure
              className="order-detail-disclosure"
              summary={t("supplierAttention.supplierEvidenceAndReferences", {
                defaultValue: "Supplier evidence and references",
              })}
            >
              {state.procurement && (
                <ProcurementSummary
                  value={state.procurement}
                  connection={state.connection}
                />
              )}
              {attention && (
                <dl>
                  <div>
                    <dt>
                      {t("supplierAttention.supplier", {
                        defaultValue: "Supplier",
                      })}
                    </dt>
                    <dd>
                      {state.connection
                        ? supplierName(state.connection, t)
                        : t("supplierAttention.notSelectedYet", {
                            defaultValue: "Not selected yet",
                          })}
                    </dd>
                  </div>
                  {!state.procurement && (
                    <div>
                      <dt>
                        {t("supplierAttention.offer", {
                          defaultValue: "Offer",
                        })}
                      </dt>
                      <dd>
                        {t("supplierAttention.notRecorded", {
                          defaultValue: "Not recorded",
                        })}
                      </dd>
                    </div>
                  )}
                  {attention.provider_order_id && (
                    <div>
                      <dt>
                        {t("supplierAttention.supplierOrder", {
                          defaultValue: "Supplier order",
                        })}
                      </dt>
                      <dd>
                        <code>{attention.provider_order_id}</code>
                        {attention.provider_status
                          ? ` · ${attention.provider_status}`
                          : ""}
                      </dd>
                    </div>
                  )}
                  {(attention.error_code || !!attention.http_status) && (
                    <div>
                      <dt>
                        {t("supplierAttention.supplierResponse", {
                          defaultValue: "Supplier response",
                        })}
                      </dt>
                      <dd>
                        {[
                          attention.error_code,
                          attention.http_status
                            ? `HTTP ${String(attention.http_status)}`
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>
                      {t("supplierAttention.lastUpdate", {
                        defaultValue: "Last update",
                      })}
                    </dt>
                    <dd>
                      <time dateTime={attention.updated_at}>
                        <LocalTime value={attention.updated_at} />
                      </time>
                    </dd>
                  </div>
                </dl>
              )}
            </Disclosure>
          )}
          {state.resolution && (
            <SupplierResolution
              key={`${orderID}:${String(state.version)}:${String(state.resolution.version)}:${String(state.resolution.order_version)}`}
              orderID={orderID}
              version={state.version}
              value={state.resolution}
              disabled={busy || resource.loading}
              refresh={() => {
                reload();
                refresh();
              }}
              notice={onNotice}
              localizedNotice={onNotice}
              lateEvidence={
                attention?.classification === "after_staff_resolution"
              }
            />
          )}
          {busy && (
            <p role="status">
              {t("supplierAttention.checkingTheRequestedAction", {
                defaultValue: "Checking the requested action…",
              })}
            </p>
          )}
          <div ref={errorFeedback} tabIndex={-1}>
            <ErrorNotice error={error} />
          </div>
          <div className="button-row">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                hideDetails();
                reload();
                refresh();
                setError(null);
                setOlder([]);
                setNextBefore(null);
              }}
            >
              {t("supplierAttention.refreshDeliveryControls", {
                defaultValue: "Refresh delivery controls",
              })}
            </Button>
            {state.state === "unresolved" && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void perform("check")}
              >
                {t("supplierAttention.checkSupplierStatus", {
                  defaultValue: "Check supplier status",
                })}
              </Button>
            )}
          </div>
          <Disclosure
            className="supplier-diagnostics"
            summary={t("supplierAttention.supplierDiagnosticsAndHistory", {
              defaultValue: "Supplier diagnostics and history",
            })}
          >
            <p>
              {t("supplierAttention.sourceName", {
                defaultValue: "Source: {{name}}",
                name: state.connection
                  ? supplierName(state.connection, t)
                  : t("supplierAttention.notSelectedYet", {
                      defaultValue: "Not selected yet",
                    }),
              })}
            </p>
            {state.issue && (
              <p>
                <Trans
                  i18n={i18n}
                  ns="shop"
                  i18nKey="supplierAttention.internalReason"
                  defaults="Internal reason code: <code>{{reason}}</code>"
                  values={{ reason: state.issue }}
                  components={{ code: <code /> }}
                />
              </p>
            )}
            <ol className="supplier-attempt-list">
              {[...state.attempts, ...older].map((entry) => (
                <li key={entry.id}>
                  <h5>
                    {joinSeparators(
                      entry.number > 1
                        ? t("supplierAttention.earlierRequest", {
                            defaultValue:
                              "Earlier release · request {{number}}",
                            number: formatNumber(entry.number),
                          })
                        : t("supplierAttention.purchaseRequest", {
                            defaultValue: "Purchase request",
                          }),
                    )}
                    {separator}
                    {pillText(entry.state)}
                  </h5>
                  <dl>
                    <div>
                      <dt>
                        {t("supplierAttention.started", {
                          defaultValue: "Started",
                        })}
                      </dt>
                      <dd>
                        <time dateTime={entry.created_at}>
                          <LocalTime value={entry.created_at} />
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t("supplierAttention.lastChecked", {
                          defaultValue: "Last checked",
                        })}
                      </dt>
                      <dd>
                        <time dateTime={entry.updated_at}>
                          <LocalTime value={entry.updated_at} />
                        </time>
                      </dd>
                    </div>
                    <div>
                      <dt>
                        {t("supplierAttention.requestReference", {
                          defaultValue: "Request reference",
                        })}
                      </dt>
                      <dd>
                        <code>{entry.id}</code>
                      </dd>
                    </div>
                    {entry.provider_id && (
                      <div>
                        <dt>
                          {t("supplierAttention.supplierOrder", {
                            defaultValue: "Supplier order",
                          })}
                        </dt>
                        <dd>{entry.provider_id}</dd>
                      </div>
                    )}
                    {entry.error_code && (
                      <div>
                        <dt>
                          {t("supplierAttention.errorCode", {
                            defaultValue: "Error code",
                          })}
                        </dt>
                        <dd>
                          <code>{entry.error_code}</code>
                        </dd>
                      </div>
                    )}
                    {entry.http_status > 0 && (
                      <div>
                        <dt>
                          {t("supplierAttention.hTTPResponse", {
                            defaultValue: "HTTP response",
                          })}
                        </dt>
                        <dd>{entry.http_status}</dd>
                      </div>
                    )}
                  </dl>
                  {entry.has_details ? (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void perform("diagnostics", entry.id)}
                    >
                      {t("supplierAttention.showSupplierResponse", {
                        defaultValue: "Show supplier response",
                      })}
                    </Button>
                  ) : (
                    <p className="quiet">
                      {t(
                        "supplierAttention.noSupplierResponseWasRetainedForThis",
                        {
                          defaultValue:
                            "No supplier response was retained for this request.",
                        },
                      )}
                    </p>
                  )}
                  {diagnostic?.attempt_id === entry.id && (
                    <div className="supplier-error-response">
                      <p>
                        {t(
                          "supplierAttention.protectedResponseHidesAfterOneMinute",
                          {
                            defaultValue:
                              "Protected response · hides after one minute or when you leave this window. Credentials are removed.",
                          },
                        )}
                      </p>
                      <Button variant="text" onClick={hideDetails}>
                        {t("supplierAttention.hideResponse", {
                          defaultValue: "Hide response",
                        })}
                      </Button>
                      {diagnostic.unavailable && (
                        <p>
                          {t(
                            "supplierAttention.someResponseDetailsAreUnavailableOrTheir",
                            {
                              defaultValue:
                                "Some response details are unavailable or their retention period has ended.",
                            },
                          )}
                        </p>
                      )}
                      {diagnostic.responses.map((response, index) => (
                        <pre
                          key={index}
                          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- This bounded diagnostic region needs focus for native keyboard scrolling.
                          tabIndex={0}
                          role="region"
                          aria-label={t(
                            "supplierAttention.supplierErrorResponse",
                            { defaultValue: "Supplier error response" },
                          )}
                        >
                          {JSON.stringify(response, null, 2)}
                        </pre>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
            {(nextBefore ?? state.next_before) > 0 && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void loadOlder()}
              >
                {t("supplierAttention.loadEarlierRequests", {
                  defaultValue: "Load earlier requests",
                })}
              </Button>
            )}
          </Disclosure>
        </>
      )}
    </section>
  );
}
