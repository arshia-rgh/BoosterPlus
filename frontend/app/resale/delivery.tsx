import { localizedText } from "../i18n/message";
import { AccountTerm } from "./owned-terms";
import { resaleStatus } from "./labels";
import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Link, useLocation, type Location } from "../portal-router";
import { PhoneEditNote } from "../ui/editor-lock";
import { LocalTime } from "../ui/local-time";
import { useEffect, useRef, useState } from "react";
import { Action, Check, ErrorNotice, Issues, Text } from "../catalog/controls";
import { useEvidenceClock } from "../catalog/public-metrics";
import { APIError, post } from "../identity/api";
import { FieldValidation, focusValidationTarget } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { useResource } from "../orders/resource";
import { deliverySchema } from "./model";
import { denied } from "../support/chat-state";
import { ProductTerms } from "./account-presentation";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";
import { Disclosure } from "../ui/primitives/disclosure";
import { sectionLocation } from "../ui/record-section";
import "../orders/progressive-details.css";

function deliverySummary(
  state: string,
  paid: boolean,
  paused: boolean,
  chatAccess: boolean,
  admin: boolean,
  t?: Translator,
) {
  if (paused)
    return [
      copy(t, "resale:delivery.accessPaused", "Access paused"),
      copy(
        t,
        "resale:delivery.accountAccessIsPausedWhilePLAYORAReviews",
        "Account access is paused while PLAYORA reviews the open case. Your recorded delivery and receipt remain unchanged.",
      ),
    ];
  if (!paid)
    return [
      copy(
        t,
        "resale:delivery.accountAccessUnavailable",
        "Account access unavailable",
      ),
      copy(
        t,
        "resale:delivery.paymentMustBeVerifiedAndHoldsResolved",
        "Access opens after your payment is verified and any hold is resolved.",
      ),
    ];
  switch (state) {
    case "pending":
      return [
        copy(
          t,
          "resale:delivery.preparingAccountAccess",
          "Preparing account access",
        ),
        copy(
          t,
          "resale:delivery.theTeamIsPreparingProtectedAccountAccess",
          "Our team is preparing your protected account access. Check back here when it’s ready.",
        ),
      ];
    case "acknowledged":
      return [
        copy(t, "resale:delivery.receiptConfirmed", "Receipt confirmed"),
        copy(
          t,
          "resale:delivery.youConfirmedReceiptYourAgreedSupportAnd",
          "You confirmed receipt. Your agreed support and dispute terms still apply.",
        ),
      ];
    case "delivered":
      return chatAccess || admin
        ? [
            copy(
              t,
              "resale:delivery.accountAccessReady",
              "Account access ready",
            ),
            copy(
              t,
              "resale:delivery.followTheHandoverStepsTestTheAccount",
              "Follow the handover steps, test the account, then confirm receipt.",
            ),
          ]
        : [
            copy(
              t,
              "resale:delivery.privateAccessUnavailable",
              "Private access unavailable",
            ),
            copy(
              t,
              "resale:delivery.ifYouStillNeedTheSignInDetails",
              "If you still need the sign-in details, ask PLAYORA in this order’s Messages.",
            ),
          ];
    default:
      return [
        copy(
          t,
          "resale:delivery.deliveryStatusUnavailable",
          "Delivery status unavailable",
        ),
        copy(
          t,
          "resale:delivery.askPLAYORAAboutThisDeliveryInYour",
          "Ask PLAYORA about this delivery in your order’s Messages.",
        ),
      ];
  }
}

export default function AccountDelivery({
  id,
  admin,
  owner = false,
  paid,
  changed,
  visible = true,
}: {
  visible?: boolean;
  id: string;
  admin: boolean;
  owner?: boolean;
  paid: boolean;
  changed: () => void;
}) {
  const { t, i18n } = useI18n("resale");
  const location: Location<unknown> = useLocation();
  // Build-38 run: customer order sections are paths (03 §3.1), staff
  // records keep ?section=. A bare "?section=…" link left the buyer on
  // Delivery, so every section link goes through sectionLocation.
  const sectionTo = (section: string, channel?: string) => {
    const next = sectionLocation(location.pathname, "", section);
    if (!channel) return next;
    const search = `${next.search ? `${next.search}&` : "?"}channel=${channel}`;
    return { ...next, search };
  };
  const base = `${admin ? "/admin" : ""}/account-orders/${id}`,
    resource = useResource(`${base}/delivery`, deliverySchema);
  const wasVisible = useRef(visible);
  const reloadDelivery = resource.reload;
  useEffect(() => {
    if (visible && !wasVisible.current) reloadDelivery();
    wasVisible.current = visible;
  }, [visible, reloadDelivery]);
  const [note, setNote] = useState(""),
    [accept, setAccept] = useState(false),
    [busy, setBusy] = useState(false),
    [completed, setCompleted] = useState<{ path: string; text: string } | null>(
      null,
    ),
    [error, setError] = useState<unknown>(null);
  const [review, setReview] = useState<"handover" | "receipt" | null>(null);
  const receiptTrigger = useRef<HTMLButtonElement>(null);
  const sectionHeading = useRef<HTMLHeadingElement>(null);
  useRecordDraft(!!note || accept, busy);
  const lock = useRef(false);
  const fields = useEditorValidation();
  const resultPanel = useRef<HTMLElement>(null),
    focusResult = useRef(false);
  const completion = completed?.path === base ? completed.text : "";
  const accessDenied = denied(resource.error) || denied(error);
  const acceptanceContext = `${base}:${String(resource.data?.version)}:${String(resource.data?.secret.version)}:${String(paid)}:${String(resource.data?.active_case)}`;
  const [reviewedContext, setReviewedContext] = useState(acceptanceContext);
  if (reviewedContext !== acceptanceContext) {
    setReviewedContext(acceptanceContext);
    if (accept) setAccept(false);
  }
  if (
    review &&
    (!visible ||
      accessDenied ||
      resource.error ||
      (review === "receipt" &&
        (!paid ||
          resource.data?.active_case ||
          resource.data?.state !== "delivered")))
  ) {
    setReview(null);
  }
  useEffect(() => {
    if (
      visible &&
      !busy &&
      !resource.loading &&
      !accessDenied &&
      completion &&
      focusResult.current
    ) {
      focusResult.current = false;
      focusValidationTarget(resultPanel.current);
    }
  }, [visible, busy, resource.loading, accessDenied, completion]);
  if (accessDenied && (note || accept || completed)) {
    setNote("");
    setAccept(false);
    setCompleted(null);
  }
  async function act(action = admin ? "deliver" : "acknowledge") {
    if (
      !visible ||
      !resource.data ||
      resource.data.active_case ||
      !!resource.error ||
      denied(error) ||
      resource.loading ||
      lock.current ||
      !paid ||
      (admin && !accept) ||
      (!admin && review !== "receipt") ||
      (admin
        ? resource.data.state !== "pending"
        : resource.data.state !== "delivered") ||
      (admin &&
        action === "deliver" &&
        resource.data.secret.state !== "active") ||
      (action === "takeover" &&
        (!admin || !owner || resource.data.version <= 0))
    )
      return;
    const issues = boundedTextIssue(
      "instructions",
      note,
      10,
      4000,
      localizedText,
    );
    if (!admin && !accept) {
      issues.push({
        path: "accept",
        message: localizedText(
          "resale:delivery.confirmYouReceivedAndTestedAccessBefore",
          {
            defaultValue:
              "Confirm you received and tested access before acknowledging receipt.",
          },
        ),
      });
    }
    if (!fields.check(issues)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setCompleted(null);
    try {
      await post(
        `${base}/delivery/${action}`,
        {
          version: resource.data.version,
          secret_version: resource.data.secret.version,
          instructions: note,
          accept,
        },
        deliverySchema,
      );
      setAccept(false);
      setNote("");
      setReview(null);
      focusResult.current = true;
      setCompleted({
        path: base,
        text:
          action === "acknowledge"
            ? t("delivery.yourReceiptAcknowledgmentWasSaved", {
                defaultValue: "Your receipt acknowledgment was saved.",
              })
            : action === "takeover"
              ? t("delivery.thePendingTransferTakeoverWasSaved", {
                  defaultValue: "The pending transfer takeover was saved.",
                })
              : t("delivery.accountAccessWasMarkedAsDelivered", {
                  defaultValue: "Account access was marked as delivered.",
                }),
      });
      resource.reload();
      changed();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const row = resource.error || denied(error) ? null : resource.data;
  const expires = row?.secret.expires_at ?? "";
  const clock = useEvidenceClock(expires ? [expires] : []);
  const delivered = row?.state === "delivered" || row?.state === "acknowledged";
  const chatAccess =
    paid &&
    !row?.active_case &&
    delivered &&
    !!row.form_id &&
    row.secret.state === "active" &&
    clock > 0 &&
    Date.parse(expires) > clock;
  const needsAccessHelp = paid && !row?.active_case && delivered && !chatAccess;
  const [status, nextStep] = deliverySummary(
    row?.state ?? "",
    paid,
    !!row?.active_case,
    chatAccess,
    admin,
    t,
  );
  return (
    <FieldValidation value={fields.validation}>
      <section
        className={admin ? undefined : "order-layered-section"}
        aria-label={t("delivery.accountOwnershipDelivery", {
          defaultValue: "Account ownership delivery",
        })}
      >
        {admin ? (
          <h2 ref={sectionHeading} tabIndex={-1}>
            {t("delivery.accountOwnershipDelivery", {
              defaultValue: "Account ownership delivery",
            })}
          </h2>
        ) : (
          <div className="order-section-heading">
            <h2 ref={sectionHeading} tabIndex={-1}>
              {t("delivery.accountDelivery", {
                defaultValue: "Account delivery",
              })}
            </h2>
            <Action
              variant="secondary"
              disabled={resource.loading || busy}
              onClick={() => {
                setError(null);
                fields.check([]);
                resource.reload();
              }}
            >
              {t("delivery.refreshAccountDelivery", {
                defaultValue: "Refresh account delivery",
              })}
            </Action>
          </div>
        )}
        {completion && !accessDenied && (
          <section
            aria-label={t("delivery.accountTransferResult", {
              defaultValue: "Account transfer result",
            })}
            ref={resultPanel}
            tabIndex={-1}
          >
            <p role="status">{completion}</p>
            <p>
              {resource.loading
                ? t("delivery.checkingTheLatestDeliveryStatus", {
                    defaultValue: "Checking the latest delivery status…",
                  })
                : resource.error
                  ? t(
                      "delivery.theRefreshedDeliveryStatusIsUnavailableRefresh",
                      {
                        defaultValue:
                          "The refreshed delivery status is unavailable. Refresh account delivery to check it.",
                      },
                    )
                  : t("delivery.theLatestTransferDetailsAreShownBelow", {
                      defaultValue:
                        "The latest transfer details are shown below. Your agreed support and dispute terms remain available.",
                    })}
            </p>
          </section>
        )}
        {admin && (
          <p>
            <Link
              to={sectionTo("messages", "support")}
              state={location.state}
              preventScrollReset
            >
              {t("delivery.addDeliveryEvidenceOrMessageTheBuyer", {
                defaultValue: "Add delivery evidence or message the buyer",
              })}
            </Link>
          </p>
        )}
        {!review && (
          <>
            <ErrorNotice error={resource.error ?? error} hideIssues />
            <Issues issues={fields.issues} />
          </>
        )}
        {admin && (
          <Action
            variant="secondary"
            disabled={resource.loading}
            onClick={() => {
              setError(null);
              fields.check([]);
              resource.reload();
            }}
          >
            {t("delivery.refreshAccountDelivery", {
              defaultValue: "Refresh account delivery",
            })}
          </Action>
        )}
        {resource.loading && (
          <p role="status">
            {t("delivery.checkingAccountTransfer", {
              defaultValue: "Checking account transfer…",
            })}
          </p>
        )}
        {row && (
          <>
            <p className="order-state-label" role="status">
              {admin
                ? t("delivery.transferStatus", {
                    defaultValue: "Transfer: {{state}}",
                    state: resaleStatus(row.state, t),
                  })
                : status}
            </p>
            <p className="seller-next-step">{nextStep}</p>
            {row.active_case && (
              <p>
                <Link
                  className="button compact secondary"
                  to={sectionTo(admin ? "payment" : "help")}
                  state={location.state}
                  preventScrollReset
                >
                  {admin
                    ? t("delivery.reviewPaymentCases", {
                        defaultValue: "Review payment & cases",
                      })
                    : t("delivery.viewYourCase", {
                        defaultValue: "View your case",
                      })}
                </Link>
              </p>
            )}
            {admin && (
              <Disclosure
                summary={t("delivery.acceptedAccountAndSaleTerms", {
                  defaultValue: "Accepted account and sale terms",
                })}
              >
                <ProductTerms listing={row.listing} accepted />
              </Disclosure>
            )}
            {!paid && admin && (
              <p>
                {t("delivery.verifiedPaymentAndAnOrderWithoutAn", {
                  defaultValue:
                    "Verified payment and an order without an active hold are required for protected transfer.",
                })}
              </p>
            )}
            {admin && <p className="payment-policy">{row.instructions}</p>}
            {admin && (
              <Disclosure
                summary={t("delivery.buyerViewPreview", {
                  defaultValue: "Buyer view preview",
                })}
              >
                <section
                  aria-label={t("delivery.privateBuyerDeliveryPreview", {
                    defaultValue: "Private buyer delivery preview",
                  })}
                >
                  <h3>
                    {t("delivery.customerViewThisOrder", {
                      defaultValue: "Customer view · this order",
                    })}
                  </h3>
                  <p>
                    {t("delivery.thisPreviewStaysInsideTheAdminWorkspace", {
                      defaultValue:
                        "This preview stays inside the admin workspace. Protected credentials are never included.",
                    })}
                  </p>
                  <p>
                    {row.active_case
                      ? t("delivery.accountAccessIsPausedWhileYourOpen", {
                          defaultValue:
                            "Account access is paused while your open case is reviewed. Your recorded delivery remains available.",
                        })
                      : row.state === "pending"
                        ? t("delivery.yourAccountIsBeingPreparedForSecure", {
                            defaultValue:
                              "Your account is being prepared for secure delivery.",
                          })
                        : row.state === "delivered"
                          ? t(
                              "delivery.yourAccountAccessIsReadyVerifyOwnership",
                              {
                                defaultValue:
                                  "Your account access is ready. Verify ownership and acknowledge receipt after testing it.",
                              },
                            )
                          : t(
                              "delivery.receiptIsRecordedYourPublishedSupportAnd",
                              {
                                defaultValue:
                                  "Receipt is recorded. Your published support and dispute terms still apply.",
                              },
                            )}
                  </p>
                  <p>{row.instructions}</p>
                </section>
              </Disclosure>
            )}
            {row.dispute_until && (
              <>
                <p>
                  {row.listing.product.commission
                    ? t("delivery.initialInspectionEnds", {
                        defaultValue: "Initial inspection ends",
                      })
                    : t("delivery.disputeDeadline", {
                        defaultValue: "Dispute deadline",
                      })}
                  : <LocalTime value={row.dispute_until} />
                </p>
                {row.listing.product.commission && (
                  <p>
                    {t("delivery.yourProtectedRefundAndSupportRightsContinue", {
                      defaultValue:
                        "Your protected refund and support rights continue under your accepted terms after this initial inspection period.",
                    })}
                  </p>
                )}
              </>
            )}
            {admin && paid && !row.active_case && !resource.loading && (
              <p>
                <Link
                  className="button compact secondary"
                  to={sectionTo("messages", "support")}
                  state={location.state}
                  preventScrollReset
                >
                  {t("delivery.prepareOrViewAccessInChat", {
                    defaultValue: "Prepare or view access in chat",
                  })}
                </Link>
              </p>
            )}
            {!admin && (
              <section className="order-access-step">
                <h3 className="order-step-heading">
                  {chatAccess && row.state === "delivered" && (
                    <span className="order-step-number" aria-hidden="true">
                      1
                    </span>
                  )}
                  <span>
                    {chatAccess
                      ? t("delivery.openYourPrivateAccountAccess", {
                          defaultValue: "Open your private account access",
                        })
                      : t("delivery.accountHandover", {
                          defaultValue: "Account handover",
                        })}
                  </span>
                </h3>
                <div className="button-row">
                  {(chatAccess || needsAccessHelp) &&
                    visible &&
                    !resource.loading && (
                      <Link
                        className={chatAccess ? "button" : "button secondary"}
                        to={sectionTo("messages", "support")}
                        state={location.state}
                        preventScrollReset
                      >
                        {chatAccess
                          ? t("delivery.viewAccountAccessInChat", {
                              defaultValue: "View account access in chat",
                            })
                          : t("delivery.askAboutAccountAccess", {
                              defaultValue: "Ask about account access",
                            })}
                      </Link>
                    )}
                  <button
                    className="button secondary"
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      setReview("handover");
                    }}
                  >
                    {t("delivery.readHandoverSteps", {
                      defaultValue: "Read handover steps",
                    })}
                  </button>
                </div>
              </section>
            )}
            {/* Round 14 (S2): a transfer is never confirmed from a phone
                (R-088); the transfer state above stays readable. */}
            {paid && !row.active_case && admin && row.state === "pending" && (
              <div data-phone-only>
                <PhoneEditNote />
              </div>
            )}
            {paid && !row.active_case && admin && row.state === "pending" && (
              <fieldset
                disabled={busy || resource.loading || !visible}
                data-edit-entry
              >
                <legend>
                  {t("delivery.confirmProtectedTransfer", {
                    defaultValue: "Confirm protected transfer",
                  })}
                </legend>
                <Text
                  name="instructions"
                  label={t("delivery.buyerOwnershipChecklist", {
                    defaultValue: "Buyer ownership checklist",
                  })}
                  value={note}
                  change={setNote}
                  multiline
                  help={t(
                    "delivery.use104000CharactersOrdinaryInstructionsOnlyNever",
                    {
                      defaultValue:
                        "Use 10–4,000 characters. Ordinary instructions only; never include credentials here.",
                    },
                  )}
                />
                <Check
                  name="accept"
                  label={t("delivery.iVerifiedTheBuyerBundleAndOwnership", {
                    defaultValue:
                      "I verified the buyer bundle and ownership checklist",
                  })}
                  value={accept}
                  change={setAccept}
                />
                <Action
                  variant="primary"
                  disabled={!accept || row.secret.state !== "active"}
                  onClick={() => void act()}
                >
                  {t("delivery.deliverAccountAccess", {
                    defaultValue: "Deliver account access",
                  })}
                </Action>
                {owner && row.version > 0 && (
                  <Action
                    disabled={!accept}
                    onClick={() => void act("takeover")}
                  >
                    {t("delivery.takeOverPendingTransferAndRevokePrior", {
                      defaultValue:
                        "Take over pending transfer and revoke prior bundle",
                    })}
                  </Action>
                )}
              </fieldset>
            )}
            {paid &&
              !row.active_case &&
              !admin &&
              row.state === "delivered" && (
                <div className="order-next-action">
                  <h3 className="order-step-heading">
                    {chatAccess && (
                      <span className="order-step-number" aria-hidden="true">
                        2
                      </span>
                    )}
                    <span>
                      {t("delivery.confirmReceiptWhenAccessWorks", {
                        defaultValue: "Confirm receipt when access works",
                      })}
                    </span>
                  </h3>
                  <p>
                    {t("delivery.testTheAccountAndFollowTheHandover", {
                      defaultValue:
                        "Test the account and follow the handover steps before confirming.",
                    })}
                  </p>
                  {row.listing.product.commission && (
                    <p>
                      {t(
                        "delivery.yourAcceptedHourInspectionPeriodStartsAfter",
                        {
                          defaultValue:
                            "Your accepted {{disputeHours}}-hour inspection period starts after acknowledgement. Any later existing deadline is preserved.",
                          disputeHours: row.listing.product.dispute_hours,
                        },
                      )}
                    </p>
                  )}
                  <button
                    ref={receiptTrigger}
                    type="button"
                    className="button"
                    aria-haspopup="dialog"
                    disabled={busy || resource.loading || !visible}
                    onClick={() => {
                      setReview("receipt");
                    }}
                  >
                    {t("delivery.reviewConfirmReceipt", {
                      defaultValue: "Review & confirm receipt",
                    })}
                  </button>
                </div>
              )}
            {!admin && (
              <Disclosure
                className="order-detail-disclosure"
                summary={t("delivery.acceptedAccountAndSaleTerms", {
                  defaultValue: "Accepted account and sale terms",
                })}
              >
                <ProductTerms listing={row.listing} accepted />
              </Disclosure>
            )}
            {!admin && (
              <>
                <WorkspaceDialog
                  open={review === "handover" && visible}
                  title={t("delivery.handoverSteps", {
                    defaultValue: "Handover steps",
                  })}
                  onClose={() => {
                    setReview(null);
                  }}
                  fallbackFocus={sectionHeading}
                >
                  <p className="payment-policy">{row.instructions}</p>
                  <Disclosure
                    className="order-detail-disclosure"
                    summary={t(
                      "delivery.acceptedOwnershipAndTransferRequirements",
                      {
                        defaultValue:
                          "Accepted ownership and transfer requirements",
                      },
                    )}
                  >
                    <p className="payment-policy">
                      <AccountTerm
                        value={row.listing.product.transfer_requirements}
                        original
                      />
                    </p>
                  </Disclosure>
                  <Link
                    className="button secondary"
                    to={sectionTo("messages", "support")}
                    state={location.state}
                    preventScrollReset
                  >
                    {t("delivery.openThisOrderSMessages", {
                      defaultValue: "Open this order’s Messages",
                    })}
                  </Link>
                </WorkspaceDialog>
                <WorkspaceDialog
                  open={
                    review === "receipt" &&
                    visible &&
                    paid &&
                    !row.active_case &&
                    row.state === "delivered"
                  }
                  title={t("delivery.confirmAccountReceipt", {
                    defaultValue: "Confirm account receipt",
                  })}
                  description={
                    <p className="order-record-reference">
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey="delivery.order"
                        defaults="Order <code/>"
                        values={{}}
                        components={{ code: <code>{id}</code> }}
                      />
                    </p>
                  }
                  onClose={() => {
                    setReview(null);
                  }}
                  busy={busy}
                  returnFocus={receiptTrigger}
                  fallbackFocus={sectionHeading}
                >
                  <p>
                    {t("delivery.confirmOnlyAfterYouCanAccessThe", {
                      defaultValue:
                        "Confirm only after you can access the purchased account.",
                    })}
                  </p>
                  {row.listing.product.commission && (
                    <p className="order-notice">
                      {t(
                        "delivery.yourAcceptedHourInspectionPeriodStartsAfter",
                        {
                          defaultValue:
                            "Your accepted {{disputeHours}}-hour inspection period starts after acknowledgement. Any later existing deadline is preserved.",
                          disputeHours: row.listing.product.dispute_hours,
                        },
                      )}
                    </p>
                  )}
                  {row.dispute_until && (
                    <p>
                      <Trans
                        i18n={i18n}
                        t={t}
                        i18nKey={
                          row.listing.product.commission
                            ? "delivery.existingInspectionDeadline"
                            : "delivery.existingDisputeDeadline"
                        }
                        defaults={
                          row.listing.product.commission
                            ? "Existing inspection deadline: <time/>."
                            : "Existing dispute deadline: <time/>."
                        }
                        components={{
                          time: <LocalTime value={row.dispute_until} />,
                        }}
                      />
                    </p>
                  )}
                  <p className="payment-policy">
                    <AccountTerm
                      value={row.listing.product.acknowledgement_terms}
                      original
                    />
                  </p>
                  <Disclosure
                    className="order-detail-disclosure"
                    summary={t("delivery.readTheFullAcceptedAgreement", {
                      defaultValue: "Read the full accepted agreement",
                    })}
                  >
                    <ProductTerms listing={row.listing} accepted />
                  </Disclosure>
                  <ErrorNotice error={error} hideIssues />
                  <Issues issues={fields.issues} />
                  <fieldset disabled={busy || resource.loading || !visible}>
                    <legend className="sr-only">
                      {t("delivery.confirmYouReceivedOwnership", {
                        defaultValue: "Confirm you received ownership",
                      })}
                    </legend>
                    <Text
                      name="instructions"
                      label={t("delivery.yourAcknowledgementNote", {
                        defaultValue: "Your acknowledgement note",
                      })}
                      value={note}
                      change={setNote}
                      multiline
                      help={t(
                        "delivery.use104000CharactersOrdinaryInstructionsOnlyNever",
                        {
                          defaultValue:
                            "Use 10–4,000 characters. Ordinary instructions only; never include credentials here.",
                        },
                      )}
                    />
                    <Check
                      name="accept"
                      label={t("delivery.iReceivedAndTestedAccountAccessAnd", {
                        defaultValue:
                          "I received and tested account access and accept the acknowledgement terms",
                      })}
                      value={accept}
                      change={setAccept}
                    />
                    <Action variant="primary" onClick={() => void act()}>
                      {t("delivery.acknowledgeAccountReceived", {
                        defaultValue: "Acknowledge account received",
                      })}
                    </Action>
                  </fieldset>
                </WorkspaceDialog>
              </>
            )}
            {!admin && (
              <p className="order-secondary-links">
                {!needsAccessHelp && (
                  <Link
                    to={sectionTo("messages", "support")}
                    state={location.state}
                    preventScrollReset
                  >
                    {t("delivery.askAboutThisDelivery", {
                      defaultValue: "Ask about this delivery",
                    })}
                  </Link>
                )}
                {!needsAccessHelp && " · "}
                <Link
                  to={sectionTo("help")}
                  state={location.state}
                  preventScrollReset
                >
                  {t("delivery.reportADeliveryIssue", {
                    defaultValue: "Report a delivery issue",
                  })}
                </Link>
              </p>
            )}
          </>
        )}
      </section>
    </FieldValidation>
  );
}
