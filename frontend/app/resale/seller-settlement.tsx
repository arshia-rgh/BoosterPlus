import { localizedText } from "../i18n/message";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useEffect, useId, useRef, useState } from "react";
import { LocalTime } from "../ui/local-time";
import { z } from "../validation";
import { Action, ErrorNotice, Issues, Select, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { sellerSettlementSchema, type Transfer } from "../payments/cases-model";
import { FieldValidation } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { maximumMinor } from "./market-price";
import { Link } from "../portal-router";
import { denied } from "../support/chat-state";
import { Disclosure } from "../ui/primitives/disclosure";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { PhoneEditNote } from "../ui/editor-lock";
import { consentMissing } from "../orders/consent-issue";

const reviewSchema = sellerSettlementSchema.extend({
  beneficiary: z.object({ id: z.string(), display_name: z.string() }),
  transfer_id: z.string(),
  seller_offer_id: z.string(),
  transfer_version: z.number().int(),
  refunded_minor: z.string(),
  review_token: z.string(),
  may_decide: z.boolean(),
  history: z.array(
    z.object({
      id: z.string(),
      decision: z.string(),
      original_minor: z.string(),
      payable_minor: z.string(),
      refunded_minor: z.string(),
      reason: z.string(),
      basis: z.string(),
      evidence: z.string(),
      seller_response: z.string(),
      created_at: z.string(),
    }),
  ),
});

export function SellerSettlementReview({
  transfer,
  reload,
  refreshing,
  visible = true,
  onStateChange,
}: {
  transfer: Transfer;
  reload: () => void;
  refreshing: boolean;
  visible?: boolean;
  onStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const { t } = useI18n("resale");
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [state, setState] = useState({ dirty: false, busy: false });
  const panelID = useId();
  useEffect(() => {
    onStateChange?.(state);
  }, [state, onStateChange]);
  return (
    <section className="catalog-section">
      <h4>
        {t("sellerSettlement.sellerSettlementReview", {
          defaultValue: "Seller settlement review",
        })}
      </h4>
      <p>
        {t("sellerSettlement.buyerRefundsDoNotDecideSellerLiability", {
          defaultValue:
            "Buyer refunds do not decide seller liability. Review the accepted agreement and evidence separately. This review never debits already released seller funds.",
        })}
      </p>
      <button
        className="button secondary"
        type="button"
        aria-expanded={open}
        aria-controls={panelID}
        disabled={state.busy}
        onClick={() => {
          setVisited(true);
          setOpen(!open);
        }}
      >
        {open
          ? t("sellerSettlement.closeSettlementReview", {
              defaultValue: "Close settlement review",
            })
          : t("sellerSettlement.reviewSellerSettlement", {
              defaultValue: "Review seller settlement",
            })}
      </button>
      <div id={panelID} hidden={!open}>
        {visited && (
          <SettlementDetail
            transfer={transfer}
            reload={reload}
            refreshing={refreshing}
            visible={visible && open}
            onStateChange={setState}
          />
        )}
      </div>
    </section>
  );
}

function SettlementDetail({
  transfer,
  reload,
  refreshing,
  visible,
  onStateChange,
}: {
  transfer: Transfer;
  reload: () => void;
  refreshing: boolean;
  visible: boolean;
  onStateChange: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const { t, i18n, formatMinor } = useI18n("resale");
  const [state, setState] = useState({ dirty: false, busy: false });
  useEffect(() => {
    onStateChange(state);
  }, [state, onStateChange]);
  const resource = useResource(
    `/admin/finance/seller-settlements/${transfer.id}`,
    reviewSchema,
  );
  const reloadEvidence = resource.reload;
  const previous = useRef({ visible, refreshing, version: transfer.version });
  useEffect(() => {
    const before = previous.current;
    previous.current = { visible, refreshing, version: transfer.version };
    // Initial mount already reads. Retain the draft on close, then refresh its
    // authority when reopened or when the containing transfer refreshes.
    if (
      visible &&
      !refreshing &&
      (!before.visible ||
        before.refreshing ||
        before.version !== transfer.version)
    )
      reloadEvidence();
  }, [visible, refreshing, transfer.version, reloadEvidence]);
  const [snapshot, setSnapshot] = useState<{
    transferID: string;
    data: z.infer<typeof reviewSchema>;
  } | null>(null);
  const accessDenied = denied(resource.error);
  if (accessDenied && snapshot) setSnapshot(null);
  else if (
    !accessDenied &&
    resource.data &&
    (snapshot?.transferID !== transfer.id || snapshot.data !== resource.data)
  )
    setSnapshot({ transferID: transfer.id, data: resource.data });
  const data = accessDenied
    ? null
    : (resource.data ??
      (snapshot?.transferID === transfer.id ? snapshot.data : null));
  const stale =
    !data ||
    data.transfer_id !== transfer.id ||
    data.transfer_version < transfer.version;
  return (
    <>
      {resource.loading && (
        <p role="status">
          {t("sellerSettlement.loadingTheCurrentSettlementEvidence", {
            defaultValue: "Loading the current settlement evidence…",
          })}
        </p>
      )}
      <ErrorNotice error={resource.error} />
      {!!resource.error && data && (
        <p role="status">
          {t("sellerSettlement.yourSettlementDraftIsKeptRefreshThe", {
            defaultValue:
              "Your settlement draft is kept. Refresh the evidence before recording a decision.",
          })}
        </p>
      )}
      <Action
        variant="secondary"
        onClick={resource.reload}
        disabled={!visible || resource.loading || refreshing || state.busy}
      >
        {t("sellerSettlement.refreshSettlementEvidence", {
          defaultValue: "Refresh settlement evidence",
        })}
      </Action>
      {data && (
        <>
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="sellerSettlement.beneficiary"
              defaults="Beneficiary: <link/>"
              values={{}}
              components={{
                link: (
                  <Link to={`/admin/finance/wallets/${data.beneficiary.id}`}>
                    {t("sellerSettlement.wallet", {
                      defaultValue: "{{value}} · Wallet {{id}}",
                      value:
                        data.beneficiary.display_name ||
                        t("sellerSettlement.customer", {
                          defaultValue: "Customer",
                        }),
                      id: data.beneficiary.id,
                    })}
                  </Link>
                ),
              }}
            />
          </p>
          <p>
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="sellerSettlement.acceptedWalletAmountUSDConfirmedBuyer"
              defaults={
                "Accepted wallet amount: <money>USD\u00a0{{amount}}</money> · Confirmed buyer wallet refunds: <money>USD\u00a0{{amount1}}</money>."
              }
              values={{
                amount: formatMinor(data.original_minor),
                amount1: formatMinor(data.refunded_minor),
              }}
              components={{ money: <span className="money" /> }}
            />
          </p>
          {data.may_decide ? (
            <DecisionForm
              key={data.review_token}
              review={data}
              disabled={
                !visible ||
                stale ||
                refreshing ||
                resource.loading ||
                !!resource.error
              }
              onStateChange={setState}
              done={() => {
                resource.reload();
                reload();
              }}
            />
          ) : (
            <p>
              {data.required
                ? t("sellerSettlement.thisObligationCannotBeChangedInIts", {
                    defaultValue:
                      "This obligation cannot be changed in its current state. Review its payment evidence.",
                  })
                : t(
                    "sellerSettlement.noOutstandingSellerSettlementDecisionReleasingEligible",
                    {
                      defaultValue:
                        "No outstanding seller settlement decision. Releasing eligible proceeds remains a separate action.",
                    },
                  )}
            </p>
          )}
          <Disclosure
            summary={t("sellerSettlement.historyCount", {
              defaultValue: "Previous settlement decisions ({{count, number}})",
              count: data.history.length,
            })}
          >
            {!data.history.length && (
              <p>
                {t("sellerSettlement.noSettlementDecisionsRecorded", {
                  defaultValue: "No settlement decisions recorded.",
                })}
              </p>
            )}
            {data.history.map((item) => (
              <article key={item.id}>
                <h5>
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey="sellerSettlement.uSD"
                    defaults={"{{value}} · <money>USD\u00a0{{amount}}</money>"}
                    values={{
                      value:
                        item.decision === "cancel"
                          ? t("sellerSettlement.cancelled", {
                              defaultValue: "Cancelled",
                            })
                          : item.decision === "reduce"
                            ? t("sellerSettlement.reduced", {
                                defaultValue: "Reduced",
                              })
                            : t("sellerSettlement.preserved", {
                                defaultValue: "Preserved",
                              }),
                      amount: formatMinor(item.payable_minor),
                    }}
                    components={{ money: <span className="money" /> }}
                  />
                </h5>
                <p>
                  <LocalTime value={item.created_at} /> · {item.reason}
                </p>
                <p>
                  {t("sellerSettlement.acceptedBasis", {
                    defaultValue: "Accepted basis: {{basis}}",
                    basis: item.basis,
                  })}
                </p>
                <p>
                  {t("sellerSettlement.evidence", {
                    defaultValue: "Evidence: {{evidence}}",
                    evidence: item.evidence,
                  })}
                </p>
                <p>
                  {t("sellerSettlement.sellerResponse", {
                    defaultValue: "Seller response: {{sellerResponse}}",
                    sellerResponse: item.seller_response,
                  })}
                </p>
              </article>
            ))}
          </Disclosure>
        </>
      )}
    </>
  );
}

function DecisionForm({
  review,
  disabled,
  done,
  onStateChange,
}: {
  review: z.infer<typeof reviewSchema>;
  disabled: boolean;
  done: () => void;
  onStateChange: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const { t, i18n, formatMinor } = useI18n("resale");
  const [decision, setDecision] = useState("preserve");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [basis, setBasis] = useState("");
  const [evidence, setEvidence] = useState("");
  const [sellerResponse, setSellerResponse] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const request = useRef({ key: crypto.randomUUID(), digest: "" });
  const lock = useRef(false);
  const validation = useEditorValidation();
  const dirty = !!(
    decision !== "preserve" ||
    amount ||
    reason ||
    basis ||
    evidence ||
    sellerResponse ||
    confirmed
  );
  useEffect(() => {
    onStateChange({ dirty, busy });
  }, [dirty, busy, onStateChange]);
  useEffect(
    () => () => {
      onStateChange({ dirty: false, busy: false });
    },
    [onStateChange],
  );
  const payable =
    decision === "cancel"
      ? "0"
      : decision === "preserve"
        ? review.original_minor
        : maximumMinor(amount);
  function changed(change: () => void) {
    change();
    setConfirmed(false);
  }
  async function submit() {
    if (lock.current || disabled) return;
    const issues = [
      ...boundedTextIssue("reason", reason, 10, 2000, localizedText),
      ...boundedTextIssue("basis", basis, 10, 2000, localizedText),
      ...boundedTextIssue("evidence", evidence, 10, 2000, localizedText),
      ...boundedTextIssue(
        "seller_response",
        sellerResponse,
        10,
        2000,
        localizedText,
      ),
    ];
    if (
      !payable ||
      (decision === "reduce" &&
        (payable === "0" || BigInt(payable) >= BigInt(review.original_minor)))
    )
      issues.push({
        path: "amount",
        message: localizedText(
          "resale:sellerSettlement.enterAPositiveAmountBelowTheOriginal",
          {
            defaultValue:
              "Enter a positive amount below the original accepted net, with up to two decimal places.",
          },
        ),
      });
    if (!confirmed)
      issues.push({
        path: "confirm",
        message: consentMissing(),
      });
    if (!validation.check(issues)) return;
    const input = {
      review_token: review.review_token,
      decision,
      payable_minor: payable,
      reason,
      basis,
      evidence,
      seller_response: sellerResponse,
    };
    const digest = JSON.stringify(input);
    if (request.current.digest && request.current.digest !== digest)
      request.current.key = crypto.randomUUID();
    request.current.digest = digest;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/finance/seller-settlements/${review.transfer_id}`,
        { ...input, request_key: request.current.key },
        reviewSchema,
      );
      done();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) validation.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation.validation}>
      <PhoneEditNote />
      <fieldset disabled={disabled || busy} data-edit-entry>
        <legend>
          {t("sellerSettlement.recordAReviewedSellerSettlement", {
            defaultValue: "Record a reviewed seller settlement",
          })}
        </legend>
        <Select
          name="decision"
          label={t("sellerSettlement.settlementDecision", {
            defaultValue: "Settlement decision",
          })}
          value={decision}
          change={(value) => {
            changed(() => {
              setDecision(value);
            });
          }}
          options={[
            [
              "preserve",
              t("sellerSettlement.preserveTheAcceptedSellerNet", {
                defaultValue: "Preserve the accepted seller net",
              }),
            ],
            [
              "reduce",
              t("sellerSettlement.reduceWithAcceptedBasisAndEvidence", {
                defaultValue: "Reduce with accepted basis and evidence",
              }),
            ],
            [
              "cancel",
              t("sellerSettlement.cancelTheUnpaidObligation", {
                defaultValue: "Cancel the unpaid obligation",
              }),
            ],
          ]}
        />
        {decision === "reduce" && (
          <Text
            name="amount"
            label={t("sellerSettlement.reviewedPayableAmountUSD", {
              defaultValue: "Reviewed payable amount (USD)",
            })}
            inputMode="decimal"
            value={amount}
            change={(value) => {
              changed(() => {
                setAmount(value);
              });
            }}
          />
        )}
        <Text
          name="reason"
          label={t("sellerSettlement.decisionReasonStaffOnly", {
            defaultValue: "Decision reason (staff only)",
          })}
          multiline
          value={reason}
          change={(value) => {
            changed(() => {
              setReason(value);
            });
          }}
        />
        <Text
          name="basis"
          label={t("sellerSettlement.acceptedAgreementBasisStaffOnly", {
            defaultValue: "Accepted agreement basis (staff only)",
          })}
          multiline
          value={basis}
          change={(value) => {
            changed(() => {
              setBasis(value);
            });
          }}
          help={t(
            "sellerSettlement.identifyTheAcceptedClauseOrSeparateAgreement",
            {
              defaultValue:
                "Identify the accepted clause or separate agreement supporting this decision. A buyer refund alone is not the basis.",
            },
          )}
        />
        <Text
          name="evidence"
          label={t("sellerSettlement.evidenceAndReferencesStaffOnly", {
            defaultValue: "Evidence and references (staff only)",
          })}
          multiline
          value={evidence}
          change={(value) => {
            changed(() => {
              setEvidence(value);
            });
          }}
        />
        <Text
          name="seller_response"
          label={t(
            "sellerSettlement.sellerResponseOrOpportunityToRespondStaff",
            {
              defaultValue:
                "Seller response or opportunity to respond (staff only)",
            },
          )}
          multiline
          value={sellerResponse}
          change={(value) => {
            changed(() => {
              setSellerResponse(value);
            });
          }}
        />
        <p>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="sellerSettlement.acceptedWalletAmountUSDReviewedPayable"
            defaults={
              "Accepted wallet amount: <money>USD\u00a0{{amount}}</money> → Reviewed payable: <payable>{{value}}</payable>."
            }
            values={{
              amount: formatMinor(review.original_minor),
              value: payable
                ? ["USD", formatMinor(payable)].join("\u00a0")
                : t("sellerSettlement.enterAnAmount", {
                    defaultValue: "Enter an amount",
                  }),
            }}
            components={{
              money: <span className="money" />,
              payable: <span className={payable ? "money" : undefined} />,
            }}
          />
        </p>
        <p>
          {decision === "cancel"
            ? t("sellerSettlement.savingCancelsThisUnpaidObligationNoFunds", {
                defaultValue:
                  "Saving cancels this unpaid obligation. No funds are moved or recovered from the seller.",
              })
            : t("sellerSettlement.savingRecordsThisDecisionOnlyStaffMust", {
                defaultValue:
                  "Saving records this decision only. Staff must separately release the proceeds once all sale conditions are met.",
              })}
        </p>
        <ConsentCheckbox
          name="confirm"
          label={t("sellerSettlement.iReviewedTheAcceptedTermsEvidenceSeller", {
            defaultValue:
              "I reviewed the accepted terms, evidence, seller response and exact payable amount for {{value}} (wallet {{id}})",
            value: review.beneficiary.display_name || "this customer",
            id: review.beneficiary.id,
          })}
          checked={confirmed}
          onChange={setConfirmed}
        />
        {/* A missing tick is named at its box alone (DESIGN §6.9). */}
        <Issues
          issues={validation.issues.filter(({ path }) => path !== "confirm")}
        />
        <ErrorNotice error={error} hideIssues />
        <Action
          variant="primary"
          onClick={() => void submit()}
          busy={busy}
          busyLabel={t("sellerSettlement.recordingDecision", {
            defaultValue: "Recording decision…",
          })}
        >
          {t("sellerSettlement.recordSettlementDecision", {
            defaultValue: "Record settlement decision",
          })}
        </Action>
      </fieldset>
    </FieldValidation>
  );
}
