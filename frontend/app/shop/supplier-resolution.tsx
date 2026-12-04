import { localizedText } from "../i18n/message";
import { makeMessage, resolveMessage, type Message } from "./messages";
import { createTranslator, type Translator } from "../i18n/runtime";
import { translatedLabel } from "./labels";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { PhoneEditNote } from "../admin/editor-lock";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { z } from "../validation";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { Link } from "../portal-router";
import {
  ActionFields,
  rejectInvalidFields,
  requireText,
} from "../ui/action-fields";
import { useRecordDraft } from "../ui/record-drafts";
import { SupplierRecipient } from "./supplier-recipient";
import { EvidenceChoice } from "./delivery-evidence";
import { WorkspaceDialog } from "../ui/detail-dialog";
import "../orders/progressive-details.css";

import {
  FailureCredit,
  RefundDecision,
  NoRefundReview,
} from "./refund-decision";
import { shopRefundSchema } from "./model";
export const resolutionSchema = z.object({
  wallet_refund: shopRefundSchema.optional(),
  state: z.enum(["", "processing", "completed", "failed"]),
  version: z.number().int(),
  order_version: z.number().int(),
  can_claim_manual: z.boolean(),
  can_complete: z.boolean(),
  can_fail: z.boolean(),
  blocked: z.string(),
  proof_message_id: z.string(),
  note: z.string(),
  customer_message: z.string(),
  uncertain_outcome: z.boolean(),
});
type Resolution = z.infer<typeof resolutionSchema>;
type ResolutionAction = "claim_manual" | "complete" | "fail";
const acceptedSchema = z.object({ accepted: z.literal(true) });
const headings = new Map<ResolutionAction, string>([
  ["claim_manual", "Take over delivery"],
  ["complete", "Record completed delivery"],
  ["fail", "Mark order failed"],
]);
const descriptions = new Map<ResolutionAction, string>([
  [
    "claim_manual",
    "Deliver this order yourself. Offered only when the supplier can no longer deliver it. No new supplier order is submitted and the customer is not charged again.",
  ],
  [
    "complete",
    "Record delivery here once the customer has received the full order. For example, the supplier may have confirmed delivery or staff may have delivered it. Select internal staff proof from this order’s Messages. Recording delivery makes no purchase and does not charge the customer again.",
  ],
  [
    "fail",
    "Explain the failure to the customer. Select the refund box to credit the remaining paid amount to their wallet.",
  ],
]);
function blockedGuidance(
  blocked: string,
  t: Translator = createTranslator("en", undefined, "shop"),
) {
  switch (blocked) {
    case "order_completed":
      return t(
        "shop:supplierResolution.thisOrderIsCompleteNoDeliveryDecisionIs",
        {
          defaultValue:
            "This order is complete. No delivery decision is needed.",
        },
      );
    case "order_closed":
      return t(
        "shop:supplierResolution.thisOrderIsClosedReviewItsRefundHistory",
        {
          defaultValue:
            "This order is closed. Review its refund history to check approved credits.",
        },
      );
    case "checking":
      return t(
        "shop:supplierResolution.aSupplierStatusCheckIsRunningRefreshIn",
        {
          defaultValue:
            "A supplier status check is running. Refresh in a moment to see the available actions.",
        },
      );
    case "payment_or_order_hold":
      return t("shop:supplierResolution.aPaymentHoldOrServiceCaseAffectsThis", {
        defaultValue:
          "A payment hold or service case affects this order. Resolve it first.",
      });
    case "awaiting_payment":
      return t(
        "shop:supplierResolution.waitingForVerifiedPaymentNothingHasBeenPurchased",
        {
          defaultValue:
            "Waiting for verified payment. Nothing has been purchased.",
        },
      );
    default:
      return t(
        "shop:supplierResolution.noStaffDecisionIsAvailableYetUseCheck",
        {
          defaultValue:
            "No staff decision is available yet. Use Check supplier status, or open Supplier diagnostics and history.",
        },
      );
  }
}

export function SupplierResolution({
  orderID,
  version,
  value,
  disabled,
  refresh,
  notice,
  localizedNotice,
  lateEvidence = false,
}: {
  lateEvidence?: boolean;
  orderID: string;
  version: number;
  value: Resolution;
  disabled: boolean;
  refresh: () => void;
  notice: (value: string) => void;
  localizedNotice?: (value: Message) => void;
}) {
  const { t, i18n, locale } = useI18n("shop");
  const identity = useContext(AuthorizedIdentity);
  const user = identity?.session.user;
  const allowed =
    identity?.session.portal === "admin" &&
    !identity.session.mfa_required &&
    !!user &&
    ["owner", "administrator"].includes(user.role);
  const emitNotice = (message: Message) => {
    if (localizedNotice) localizedNotice(message);
    else notice(resolveMessage(message, t, locale));
  };
  const [reviewOpen, setReviewOpen] = useState(false);
  const [action, setAction] = useState<ResolutionAction | null>(null),
    [note, setNote] = useState(""),
    [message, setMessage] = useState(""),
    [confirmed, setConfirmed] = useState(false),
    [accepted, setAccepted] = useState(false),
    [refund, setRefund] = useState(""),
    [refundToken, setRefundToken] = useState(""),
    [noRefundReviewed, setNoRefundReviewed] = useState(false),
    [proof, setProof] = useState(""),
    [error, setError] = useState<unknown>(null),
    [busy, setBusy] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [lost, setLost] = useState(false);
  const generation = useRef(0);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  const alive = useRef(true),
    lock = useRef(false),
    requestID = useRef(""),
    sectionHeading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const identityKey = `${identity?.session.portal ?? ""}:${user?.id ?? ""}:${user?.role ?? ""}`;
  const initialIdentity = useRef(identityKey);
  useRecordDraft(!!action && (!!note || !!message || !!proof), busy);
  useLayoutEffect(() => {
    if (identityKey !== initialIdentity.current) {
      generation.current++;
      setLost(true);
      setNote("");
      setMessage("");
      setProof("");
    }
  }, [identityKey]);
  useEffect(() => {
    alive.current = true;
    const changed = (event: Event) => {
      if (sessionEventMatches(event, "admin")) {
        generation.current++;
        setLost(true);
        setAction(null);
        setNote("");
        setMessage("");
        setProof("");
        setError(null);
      }
    };
    window.addEventListener("boosterplus:session-changed", changed);
    return () => {
      invalidate();
      alive.current = false;
      window.removeEventListener("boosterplus:session-changed", changed);
    };
  }, [invalidate]);
  if (!allowed || lost) return null;
  const choices: ResolutionAction[] = [
    ...(value.can_claim_manual ? ["claim_manual" as const] : []),
    ...(value.can_complete ? ["complete" as const] : []),
    ...(value.can_fail ? ["fail" as const] : []),
  ];
  function close() {
    setAction(null);
    setReviewOpen(false);
    setNote("");
    setMessage("");
    setConfirmed(false);
    setAccepted(false);
    setRefund("");
    setRefundToken("");
    setNoRefundReviewed(false);
    setProof("");
    setError(null);
    requestID.current = "";
  }
  async function save() {
    if (
      !action ||
      !reviewOpen ||
      lock.current ||
      disabled ||
      uncertain ||
      !choices.includes(action)
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const epoch = generation.current;
    try {
      // Validate in the on-screen order so focus lands on the first field.
      if (action === "fail")
        requireText("customer_message", message, 10, 600, t);
      requireText("note", note, 10, 2000, t);
      if (action === "fail" && !refund && !noRefundReviewed)
        rejectInvalidFields(
          [
            {
              path: "no_refund_review",
              message: localizedText(
                "shop:supplierResolution.reviewTheCustomerFacingExplanationForIssuingNo",
                {
                  defaultValue:
                    "Review the customer-facing explanation for issuing no refund.",
                },
              ),
            },
          ],
          t,
        );
      if (action === "complete")
        requireText("proof_message_id", proof, 1, 100, t);
      if (action === "complete" && !confirmed)
        rejectInvalidFields(
          [
            {
              path: "confirm_delivered",
              message: localizedText(
                "shop:supplierResolution.confirmTheCustomerReceivedTheFullOrder",
                {
                  defaultValue: "Confirm the customer received the full order.",
                },
              ),
            },
          ],
          t,
        );
      if (action === "fail" && value.uncertain_outcome && !accepted)
        rejectInvalidFields(
          [
            {
              path: "accept_uncertain",
              message: localizedText(
                "shop:supplierResolution.confirmYouUnderstandTheSupplierMayStill",
                {
                  defaultValue:
                    "Confirm you understand the supplier may still deliver.",
                },
              ),
            },
          ],
          t,
        );
      if (
        action === "fail" &&
        refund &&
        (value.wallet_refund?.remaining_minor !== refund ||
          value.wallet_refund.review_token !== refundToken)
      )
        rejectInvalidFields(
          [
            {
              path: "refund",
              message: localizedText(
                "shop:supplierResolution.reviewTheUpdatedRefundAmountBeforeConfirming",
                {
                  defaultValue:
                    "Review the updated refund amount before confirming.",
                },
              ),
            },
          ],
          t,
        );
      if (!requestID.current) requestID.current = crypto.randomUUID();
      await post(
        `/admin/orders/${orderID}/shop/supplier/resolve`,
        {
          version,
          order_version: value.order_version,
          request_id: requestID.current,
          action,
          note: note.trim(),
          customer_message: action === "fail" ? message.trim() : "",
          confirm_delivered: action === "complete" && confirmed,
          accept_uncertain: action === "fail" && accepted,
          refund: action === "fail" && !!refund,
          ...(action === "fail" && refund
            ? { refund_minor: refund, refund_token: refundToken }
            : {}),
          proof_message_id: action === "complete" ? proof : "",
        },
        acceptedSchema,
        "admin",
        () => alive.current && epoch === generation.current,
      );
      if (!alive.current || epoch !== generation.current) return;
      emitNotice(
        action === "claim_manual"
          ? makeMessage(
              "shop:supplierResolution.deliveryIsNowManagedByStaffAutomated",
              {
                defaultValue:
                  "Delivery is now managed by staff. Automated purchasing is stopped for this order.",
              },
            )
          : action === "complete"
            ? makeMessage("shop:supplierResolution.completedDeliveryRecorded", {
                defaultValue: "Completed delivery recorded.",
              })
            : refund
              ? makeMessage(
                  "shop:supplierResolution.theDeliveryWasMarkedFailedTheApproved",
                  {
                    defaultValue:
                      "The delivery was marked failed. The approved refund was credited to the customer’s wallet.",
                  },
                )
              : makeMessage(
                  "shop:supplierResolution.theDeliveryWasMarkedFailedWithoutA",
                  {
                    defaultValue:
                      "The delivery was marked failed without a refund.",
                  },
                ),
      );
      close();
      refresh();
    } catch (cause) {
      if (!alive.current || epoch !== generation.current) return;
      setError(cause);
      const known =
        cause instanceof APIError &&
        ((cause.status >= 400 && cause.status < 500) ||
          cause.code === "verification_cancelled" ||
          cause.issues.length > 0);
      if (!known) setUncertain(true);
    } finally {
      lock.current = false;
      if (alive.current && epoch === generation.current) setBusy(false);
    }
  }
  return (
    <section
      className="supplier-resolution"
      aria-labelledby={`${id}-resolution`}
    >
      <h4 ref={sectionHeading} tabIndex={-1} id={`${id}-resolution`}>
        {t("supplierResolution.resolveDelivery", {
          defaultValue: "Resolve delivery",
        })}
      </h4>
      {value.state === "processing" && (
        <>
          <p>
            {t(
              "supplierResolution.staffAreManagingThisDeliveryAutomatedPurchasing",
              {
                defaultValue:
                  "Staff are managing this delivery. Automated purchasing is stopped.",
              },
            )}
          </p>
          {value.can_complete && (
            <SupplierRecipient orderID={orderID} disabled={disabled || busy} />
          )}
        </>
      )}
      {(value.state === "completed" || value.state === "failed") && (
        <p>
          {value.state === "completed"
            ? t("supplierResolution.completedDeliveryRecordedByStaff", {
                defaultValue: "Completed delivery recorded by staff.",
              })
            : t("supplierResolution.deliveryMarkedFailedByStaff", {
                defaultValue: "Delivery marked failed by staff.",
              })}
        </p>
      )}
      {value.state === "failed" && (
        <FailureCredit quote={value.wallet_refund} />
      )}
      {lateEvidence && (
        <p>
          {t("supplierResolution.thisDecisionStandsIfTheCustomerReceived", {
            defaultValue:
              "This decision stands. If the customer received more than expected, follow up in Messages. Review the wallet credit recorded with the failure before approving any additional refund.",
          })}
        </p>
      )}
      {value.note && (
        <Disclosure
          className="order-detail-disclosure"
          summary={t("supplierResolution.internalDecisionNote", {
            defaultValue: "Internal decision note",
          })}
        >
          <p className="supplier-resolution-note">{value.note}</p>
        </Disclosure>
      )}
      {value.customer_message && (
        <p className="supplier-resolution-note">
          <strong>
            {value.state === "failed"
              ? t("supplierResolution.reasonShownToCustomer", {
                  defaultValue: "Reason shown to customer:",
                })
              : t("supplierResolution.shownToCustomer", {
                  defaultValue: "Shown to customer:",
                })}
          </strong>{" "}
          {value.customer_message}
        </p>
      )}
      {!choices.length && !value.state && (
        <p className="quiet">{blockedGuidance(value.blocked, t)}</p>
      )}
      {/* Round 14 (S2): not offered on a phone (R-088). */}
      {choices.length > 0 && (
        <div data-phone-only>
          <PhoneEditNote />
        </div>
      )}
      {choices.length > 0 && (
        <div className="button-row" data-edit-entry>
          {choices.map((choice) => (
            <button
              key={choice}
              type="button"
              className="button secondary"
              disabled={disabled || busy || (uncertain && action !== choice)}
              aria-haspopup="dialog"
              onClick={() => {
                if (action !== choice) {
                  setAction(choice);
                  setError(null);
                  requestID.current = "";
                }
                setReviewOpen(true);
              }}
            >
              {translatedLabel(
                headings,
                choice,
                "shop:supplierResolution.heading",
                t,
              )}
            </button>
          ))}
        </div>
      )}
      {uncertain && !reviewOpen && (
        <p role="alert">
          {t(
            "supplierResolution.couldnTConfirmTheUpdateRefreshDeliveryBefore",
            {
              defaultValue:
                "Couldn’t confirm the update. Refresh delivery before trying another action.",
            },
          )}
        </p>
      )}
      <WorkspaceDialog
        money={action === "fail"}
        open={reviewOpen && !!action}
        title={
          translatedLabel(
            headings,
            action ?? "claim_manual",
            "shop:supplierResolution.heading",
            t,
          ) ??
          t("supplierResolution.deliveryDecision", {
            defaultValue: "Delivery decision",
          })
        }
        description={
          <p className="order-record-reference">
            <Trans
              i18n={i18n}
              ns="shop"
              i18nKey="supplierResolution.orderReference"
              defaults="Order <code>{{id}}</code>"
              values={{ id: orderID }}
              components={{ code: <code /> }}
            />
          </p>
        }
        onClose={() => {
          setReviewOpen(false);
        }}
        busy={busy}
        fallbackFocus={sectionHeading}
      >
        {action && (
          <ActionFields error={error} busy={busy}>
            <form
              id={id}
              className="supplier-resolution-form"
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <p>
                {translatedLabel(
                  descriptions,
                  action,
                  "shop:supplierResolution.description",
                  t,
                )}
              </p>
              <fieldset
                disabled={
                  disabled || busy || uncertain || !choices.includes(action)
                }
              >
                {action === "fail" && (
                  <Text
                    name="customer_message"
                    label={t("supplierResolution.reasonShownToTheCustomer", {
                      defaultValue: "Reason shown to the customer",
                    })}
                    value={message}
                    change={(text) => {
                      setMessage(text);
                      setNoRefundReviewed(false);
                      requestID.current = "";
                    }}
                    multiline
                    maxLength={600}
                    help={t(
                      "supplierResolution.10600CharactersShownExactlyAsWrittenDonT",
                      {
                        defaultValue:
                          "10–600 characters, shown exactly as written. Don’t mention suppliers, balances, costs or internal errors.",
                      },
                    )}
                  />
                )}
                <Text
                  name="note"
                  label={t("supplierResolution.internalNoteStaffOnly", {
                    defaultValue: "Internal note (staff only)",
                  })}
                  value={note}
                  change={(text) => {
                    setNote(text);
                    requestID.current = "";
                  }}
                  multiline
                  maxLength={2000}
                  help={t(
                    "supplierResolution.102000CharactersNeverShownToTheCustomer",
                    {
                      defaultValue:
                        "10–2,000 characters. Never shown to the customer. Keep credentials out.",
                    },
                  )}
                />
                {action === "fail" && (
                  <RefundDecision
                    quote={value.wallet_refund}
                    selected={refund}
                    selectedToken={refundToken}
                    change={(minor, token) => {
                      setRefund(minor);
                      setRefundToken(token);
                      setNoRefundReviewed(false);
                      requestID.current = "";
                    }}
                    refresh={refresh}
                  />
                )}
                {action === "fail" && !refund && (
                  <NoRefundReview
                    value={noRefundReviewed}
                    change={setNoRefundReviewed}
                  />
                )}
                {action === "fail" && value.uncertain_outcome && (
                  <Check
                    name="accept_uncertain"
                    label={t("supplierResolution.iUnderstandSomeOrAllOfThis", {
                      defaultValue:
                        "I understand some or all of this order may still reach the customer",
                    })}
                    value={accepted}
                    change={(next) => {
                      setAccepted(next);
                      requestID.current = "";
                    }}
                  />
                )}
                {action === "complete" && (
                  <>
                    <EvidenceChoice
                      id={orderID}
                      user={user.id}
                      chosen={proof}
                      choose={(value) => {
                        setProof(value);
                        requestID.current = "";
                      }}
                    />
                    <Link to={`/admin/orders/${orderID}?section=messages`}>
                      {t("supplierResolution.openOrderMessages", {
                        defaultValue: "Open order messages",
                      })}
                    </Link>
                    <Check
                      name="confirm_delivered"
                      label={t(
                        "supplierResolution.iConfirmedTheCustomerReceivedTheFull",
                        {
                          defaultValue:
                            "I confirmed the customer received the full order",
                        },
                      )}
                      value={confirmed}
                      change={(next) => {
                        setConfirmed(next);
                        requestID.current = "";
                      }}
                    />
                  </>
                )}
              </fieldset>
              {uncertain ? (
                <p role="alert">
                  {t(
                    "supplierResolution.couldnTConfirmTheUpdateRefreshDeliveryBefore",
                    {
                      defaultValue:
                        "Couldn’t confirm the update. Refresh delivery before trying another action.",
                    },
                  )}
                </p>
              ) : (
                <ErrorNotice error={error} hideIssues />
              )}
              <div className="button-row">
                <button
                  type="submit"
                  className="button"
                  data-variant={action === "fail" ? "destructive" : undefined}
                  disabled={
                    disabled || busy || uncertain || !choices.includes(action)
                  }
                >
                  {busy
                    ? t("supplierResolution.savingDecision", {
                        defaultValue: "Saving decision…",
                      })
                    : t("supplierResolution.confirmDecision", {
                        defaultValue: "Confirm: {{action}}",
                        action: (
                          translatedLabel(
                            headings,
                            action,
                            "shop:supplierResolution.heading",
                            t,
                          ) ??
                          t("supplierResolution.deliveryDecisionLower", {
                            defaultValue: "delivery decision",
                          })
                        ).toLocaleLowerCase(locale),
                      })}
                </button>
                <Action
                  disabled={busy}
                  onClick={() => {
                    setReviewOpen(false);
                  }}
                  variant="secondary"
                >
                  {t("supplierResolution.closeReview", {
                    defaultValue: "Close review",
                  })}
                </Action>
              </div>
            </form>
          </ActionFields>
        )}
      </WorkspaceDialog>
    </section>
  );
}
