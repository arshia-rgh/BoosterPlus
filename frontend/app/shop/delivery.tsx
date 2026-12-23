import { localizedText } from "../i18n/message";
import { OwnedTerm } from "../i18n/owned-term";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { PhoneEditNote } from "../ui/editor-lock";
import {
  SupplierDelivery,
  SupplierFeedback,
  type SupplierNotice,
} from "./supplier-delivery";
import {
  ActionFields,
  requireText,
  rejectInvalidFields,
} from "../ui/action-fields";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, type Location } from "../portal-router";
import { sectionLocation } from "../ui/record-section";
import { useRecordDraft } from "../ui/record-drafts";
import { Action, ErrorNotice, Text } from "../catalog/controls";
import { APIError, post, sessionSchema } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  FailureCredit,
  RefundDecision,
  NoRefundReview,
} from "./refund-decision";
import { deliverySchema, recipientSchema, type ShopDelivery } from "./model";
import { EvidenceChoice } from "./delivery-evidence";
import { sessionEventMatches } from "../identity/portal";
import { CustomerFinancialOutcome } from "./wallet-refund";
import { useStaffSlots } from "../portal/staff-slots";

function DeliveryWork({
  data,
  id,
  changed,
  owner,
  user,
  unavailable,
}: {
  unavailable: boolean;
  data: ShopDelivery;
  id: string;
  changed: () => void;
  owner: boolean;
  user: string;
}) {
  const { t } = useI18n("shop");
  const [note, setNote] = useState("");
  const [proof, setProof] = useState("");
  const [refund, setRefund] = useState("");
  const [refundToken, setRefundToken] = useState("");
  const [noRefundReviewed, setNoRefundReviewed] = useState(false);
  const [action, setAction] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  useRecordDraft(!!note || !!action, busy);
  const [revision, setRevision] = useState(
    `${String(data.version)}:${String(data.order_version)}`,
  );
  const stale =
    revision !== `${String(data.version)}:${String(data.order_version)}`;
  if (stale && !note && !action && !busy)
    setRevision(`${String(data.version)}:${String(data.order_version)}`);
  const assigned = data.assigned_id === user;
  const active = ["queued", "in_progress", "on_hold"].includes(
    data.order_state,
  );
  const actions =
    data.version === 0 && data.order_state === "queued"
      ? ["claim", "fail"]
      : data.state === "submitted"
        ? ["approve", "return", "fail"]
        : data.state === "held"
          ? ["resume", "fail"]
          : data.state === "processing"
            ? ["hold", "fail", ...(assigned ? ["submit"] : [])]
            : [];
  const labels: Record<string, string> = {
    claim: t("delivery.claimDelivery", { defaultValue: "Claim delivery" }),
    hold: t("delivery.placeDeliveryOnHold", {
      defaultValue: "Place delivery on hold",
    }),
    fail: t("delivery.markDeliveryFailed", {
      defaultValue: "Mark delivery failed",
    }),
    resume: t("delivery.resumeDelivery", { defaultValue: "Resume delivery" }),
    submit: t("delivery.submitDeliveryForReview", {
      defaultValue: "Submit delivery for review",
    }),
    approve: t("delivery.approveCompletedDelivery", {
      defaultValue: "Approve completed delivery",
    }),
    return: t("delivery.returnForCorrection", {
      defaultValue: "Return for correction",
    }),
    take_over: t("delivery.takeOverDelivery", {
      defaultValue: "Take over delivery",
    }),
  };
  const label = (key: string) =>
    Object.entries(labels).find(([name]) => name === key)?.[1] ?? key;
  async function save() {
    if (
      lock.current ||
      unavailable ||
      stale ||
      (action === "fail" &&
        refund &&
        (refund !== data.wallet_refund?.remaining_minor ||
          refundToken !== data.wallet_refund.review_token))
    )
      return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      requireText("note", note, 10, 2000, t);
      if (action === "fail" && !refund && !noRefundReviewed)
        rejectInvalidFields(
          [
            {
              path: "no_refund_review",
              message: localizedText(
                "shop:delivery.reviewTheCustomerFacingExplanationForIssuingNo",
                {
                  defaultValue:
                    "Review the customer-facing explanation for issuing no refund.",
                },
              ),
            },
          ],
          t,
        );
      if (action === "submit")
        requireText("proof_message_id", proof, 1, 100, t);
      await post(
        `/admin/orders/${id}/shop/${action}`,
        {
          version: data.version,
          order_version: data.order_version,
          note,
          proof_message_id: action === "submit" ? proof : "",
          refund: action === "fail" && !!refund,
          ...(action === "fail" && refund
            ? { refund_minor: refund, refund_token: refundToken }
            : {}),
        },
        deliverySchema,
      );
      setNote("");
      setProof("");
      setAction("");
      changed();
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <ActionFields error={error} busy={busy}>
      <section
        aria-label={t("delivery.staffDeliveryActions", {
          defaultValue: "Staff delivery actions",
        })}
      >
        <h4>
          {t("delivery.nextDeliveryAction", {
            defaultValue: "Next delivery action",
          })}
        </h4>
        {stale && (
          <div role="alert">
            <p>
              {t("delivery.deliveryChangedYourUpdateIsRetainedReview", {
                defaultValue:
                  "Delivery changed. Your update is retained; review the current status before choosing an action again.",
              })}
            </p>
            <Action
              disabled={unavailable}
              onClick={() => {
                setRevision(
                  `${String(data.version)}:${String(data.order_version)}`,
                );
                setAction("");
                setProof("");
              }}
            >
              {t("delivery.reviewCurrentDelivery", {
                defaultValue: "Review current delivery",
              })}
            </Action>
          </div>
        )}

        <p>
          {assigned
            ? t("delivery.assignedToYou", { defaultValue: "Assigned to you." })
            : data.assigned_id
              ? t("delivery.claimedByAnotherStaffMember", {
                  defaultValue: "Claimed by another staff member.",
                })
              : t("delivery.unclaimedDelivery", {
                  defaultValue: "Unclaimed delivery.",
                })}
        </p>
        <ErrorNotice error={error} />
        {/* Round 14 (S2): a delivery decision is never taken from a phone
            (R-088); the delivery's state above stays readable. */}
        {active && (
          <div data-phone-only>
            <PhoneEditNote />
          </div>
        )}
        {active ? (
          <fieldset
            className="catalog-item"
            disabled={unavailable || stale}
            data-edit-entry
          >
            <legend className="ui-visually-hidden">
              {t("delivery.deliveryAction", {
                defaultValue: "Delivery action",
              })}
            </legend>
            <fieldset className="busy-fields" disabled={busy}>
              <label className="catalog-label">
                {t("delivery.action", { defaultValue: "Action" })}
                <select
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value);
                    setRefund("");
                    setNoRefundReviewed(false);
                  }}
                >
                  <option value="">
                    {t("delivery.chooseAnAction", {
                      defaultValue: "Choose an action",
                    })}
                  </option>
                  {actions
                    .filter(
                      (a) =>
                        data.version === 0 ||
                        assigned ||
                        owner ||
                        ["approve", "return"].includes(a),
                    )
                    .map((a) => (
                      <option key={a} value={a}>
                        {label(a)}
                      </option>
                    ))}
                  {owner &&
                    !assigned &&
                    ["processing", "held"].includes(data.state) && (
                      <option value="take_over">
                        {t("delivery.takeOverDelivery", {
                          defaultValue: "Take over delivery",
                        })}
                      </option>
                    )}
                </select>
              </label>
              {action && (
                <>
                  <Text
                    name="note"
                    label={t("delivery.customerVisibleUpdate", {
                      defaultValue: "Customer-visible update",
                    })}
                    value={note}
                    change={(value) => {
                      setNote(value);
                      setNoRefundReviewed(false);
                    }}
                    multiline
                    help={t(
                      "delivery.use102000CharactersExplainTheOutcomeAnd",
                      {
                        defaultValue:
                          "Use 10–2,000 characters. Explain the outcome and next step, without private identifiers or credentials.",
                      },
                    )}
                  />
                  {action === "fail" && (
                    <RefundDecision
                      quote={data.wallet_refund}
                      selectedToken={refundToken}
                      selected={refund}
                      change={(minor, token) => {
                        setRefund(minor);
                        setRefundToken(token);
                        setNoRefundReviewed(false);
                      }}
                      refresh={changed}
                    />
                  )}
                  {action === "fail" && !refund && (
                    <NoRefundReview
                      value={noRefundReviewed}
                      change={setNoRefundReviewed}
                    />
                  )}
                  {action === "submit" && (
                    <EvidenceChoice
                      id={id}
                      chosen={proof}
                      choose={setProof}
                      user={user}
                    />
                  )}
                  <p>
                    {action === "approve"
                      ? t(
                          "delivery.approvalCompletesThisDeliveryAndNotifiesThe",
                          {
                            defaultValue:
                              "Approval completes this delivery and notifies the customer. Verify the internal staff proof in Messages before confirming.",
                          },
                        )
                      : t("delivery.thisChangeIsRecordedInOrderHistory", {
                          defaultValue:
                            "This change is recorded in order history and sent to the customer.",
                        })}
                  </p>
                </>
              )}
            </fieldset>
            {action && (
              <Action
                variant="primary"
                onClick={() => void save()}
                busy={busy}
                busyLabel={t("delivery.saving", { defaultValue: "Saving…" })}
              >
                {t("delivery.confirmAction", {
                  defaultValue: "Confirm: {{action}}",
                  action: label(action),
                })}
              </Action>
            )}
          </fieldset>
        ) : (
          <p>
            {t("delivery.deliveryActionsAreUnavailableForTheCurrent", {
              defaultValue:
                "Delivery actions are unavailable for the current order state.",
            })}
          </p>
        )}
      </section>
    </ActionFields>
  );
}
export default function ShopDeliveryPanel({
  id,
  admin = false,
  visible = true,
  changed,
}: {
  id: string;
  admin?: boolean;
  visible?: boolean;
  changed: () => void;
}) {
  const { t, i18n, formatNumber, formatMoney } = useI18n("shop");
  const { LaterShopRefund } = useStaffSlots();
  const [accessChanged, setAccessChanged] = useState(false);
  const [notice, setNotice] = useState<
    (NonNullable<SupplierNotice> & { orderID: string; userID: string }) | null
  >(null);
  const base = `${admin ? "/admin" : ""}/orders/${id}/shop`;
  const resource = useResource(base, deliverySchema);
  const session = useResource("/auth/session", sessionSchema);
  const location: Location<unknown> = useLocation();
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [revealing, setRevealing] = useState(false);
  const epoch = useRef(0);
  const revealLock = useRef(false);
  const clear = useCallback(() => {
    epoch.current++;
    revealLock.current = false;
    setValues(null);
    setRevealing(false);
  }, []);
  const refreshSession = session.reload;
  useEffect(() => {
    const generation = epoch;
    const sessionChanged = (event: Event) => {
      if (sessionEventMatches(event, admin ? "admin" : "customer")) {
        clear();
        setNotice(null);
        setAccessChanged(true);
        refreshSession();
      }
    };
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    window.addEventListener("boosterplus:session-changed", sessionChanged);
    return () => {
      generation.current++;
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      window.removeEventListener("boosterplus:session-changed", sessionChanged);
    };
  }, [visible, id, clear, refreshSession, admin]);
  const scope = `${id}:${String(visible)}:${String(resource.loading)}:${String(!!resource.error)}:${String(session.loading)}:${String(!!session.error)}:${session.data?.user?.id ?? ""}`;
  const [priorScope, setPriorScope] = useState(scope);
  if (scope !== priorScope) {
    setPriorScope(scope);
    setValues(null);
    setRevealing(false);
  }
  useEffect(() => {
    const generation = epoch;
    return () => {
      generation.current++;
      revealLock.current = false;
    };
  }, [scope]);
  useEffect(() => {
    if (!values) return;
    const timer = window.setTimeout(clear, 60000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [values, clear]);
  const [saved, setSaved] = useState<ShopDelivery | null>(null);
  const denied =
    resource.error instanceof APIError &&
    [401, 403, 404].includes(resource.error.status);
  if (denied && saved) setSaved(null);
  else if (resource.data && resource.data !== saved) setSaved(resource.data);
  const data = denied || saved?.order_id !== id ? null : saved;
  const unavailable =
    accessChanged ||
    resource.loading ||
    !!resource.error ||
    session.loading ||
    !!session.error;
  const feedback = (
    <SupplierFeedback
      notice={
        notice?.orderID === id && notice.userID === session.data?.user?.id
          ? notice
          : null
      }
      ready={admin && visible && !unavailable && !denied}
    />
  );
  const mayReveal =
    !!data &&
    !unavailable &&
    (!admin ||
      (["in_progress", "on_hold"].includes(data.order_state) &&
        ["processing", "held", "submitted"].includes(data.state) &&
        (data.assigned_id === session.data?.user?.id ||
          session.data?.user?.role === "owner")));
  async function reveal() {
    if (revealLock.current || !mayReveal || !visible) return;
    revealLock.current = true;
    const request = epoch.current;
    setRevealing(true);
    setError(null);
    try {
      const out = await post(base + "/recipient", {}, recipientSchema);
      if (request === epoch.current) setValues(out.values);
    } catch (cause) {
      if (request === epoch.current) setError(cause);
    } finally {
      if (request === epoch.current) {
        revealLock.current = false;
        setRevealing(false);
      }
    }
  }
  if (data?.supplier && visible && !unavailable && session.data?.user)
    return (
      <>
        {feedback}
        <SupplierDelivery
          key={`${id}:${session.data.user.id}`}
          data={data}
          admin={admin}
          onNotice={(text) => {
            setNotice(
              text
                ? { text, orderID: id, userID: session.data?.user?.id ?? "" }
                : null,
            );
          }}
          refresh={() => {
            resource.reload();
            changed();
          }}
        />
      </>
    );
  const params = new URLSearchParams(location.search);
  params.set("section", "messages");
  params.set("channel", "support");
  return (
    <>
      {feedback}
      <section
        className="catalog-section"
        aria-label={t("delivery.shopDelivery", {
          defaultValue: "Shop delivery",
        })}
      >
        <h3>{t("delivery.shopDelivery", { defaultValue: "Shop delivery" })}</h3>
        {accessChanged && (
          <p role="alert">
            {admin
              ? t("delivery.staffAccessChanged", {
                  defaultValue:
                    "Delivery access changed. Check access again or sign in to an administrator or owner account.",
                })
              : t("delivery.customerAccessChanged", {
                  defaultValue:
                    "Delivery access changed. Check access again or sign in to your customer account.",
                })}
          </p>
        )}
        <ErrorNotice error={resource.error} />
        <ErrorNotice error={error} />
        <Action
          variant="secondary"
          onClick={() => {
            clear();
            setAccessChanged(false);
            refreshSession();
            resource.reload();
            changed();
          }}
        >
          {t("delivery.refreshDelivery", { defaultValue: "Refresh delivery" })}
        </Action>
        {resource.loading && (
          <p role="status">
            {t("delivery.loadingDelivery", {
              defaultValue: "Loading delivery…",
            })}
          </p>
        )}
        {data && !data.supplier && (
          <>
            <h4>{data.purchase.product.title}</h4>
            <p>
              <Trans
                i18n={i18n}
                t={t}
                ns="shop"
                i18nKey="delivery.purchaseSummary"
                defaults={
                  "{{variant}}\u00a0· Quantity {{quantity}}\u00a0· <money>{{amount}}</money>"
                }
                values={{
                  variant: data.purchase.variant.label,
                  quantity: formatNumber(data.purchase.quantity),
                  amount: formatMoney(
                    data.purchase.payable_minor ?? data.purchase.amount_minor,
                    data.purchase.variant.currency,
                  ),
                }}
                // AB2 (D1): the amount takes the money style.
                components={{ money: <span className="money" /> }}
              />
            </p>
            {/* K7 (round 11): no Order or Delivery tile; they repeated the
                one status pill, in lower case. */}
            <dl className="account-attributes">
              <div>
                <dt>
                  {t("delivery.compatibility", {
                    defaultValue: "Compatibility",
                  })}
                </dt>
                <dd>
                  {data.purchase.variant.region}
                  {"\u00a0· "}
                  {data.purchase.variant.platform}
                  {"\u00a0· "}
                  {data.purchase.variant.server}
                </dd>
              </div>
            </dl>
            {admin && data.state === "failed" && (
              <FailureCredit quote={data.wallet_refund} />
            )}
            {!admin && (
              <CustomerFinancialOutcome
                quote={data.wallet_refund}
                order={id}
                failed={data.state === "failed"}
              />
            )}
            {admin && data.state === "failed" && LaterShopRefund && (
              <LaterShopRefund
                order={id}
                changed={() => {
                  resource.reload();
                  changed();
                }}
              />
            )}
            {data.note && <p className="payment-policy">{data.note}</p>}
            <p>
              {t("delivery.estimatedDelivery", {
                defaultValue:
                  "Estimated delivery: {{minimum}}\u2013{{maximum}} hours after verified payment.",
                minimum: formatNumber(
                  data.purchase.product.policy.delivery_min_hours,
                ),
                maximum: formatNumber(
                  data.purchase.product.policy.delivery_max_hours,
                ),
              })}
            </p>
            <p className="payment-policy">
              <OwnedTerm
                value={data.purchase.product.policy.delivery_terms}
                accepted
              />
            </p>
            <Disclosure
              summary={t("delivery.acceptedCancellationAndRefundTerms", {
                defaultValue: "Accepted cancellation and refund terms",
              })}
            >
              <p>
                <OwnedTerm
                  value={data.purchase.product.policy.cancellation_terms}
                  accepted
                />
              </p>
              <p>
                <OwnedTerm
                  value={data.purchase.product.policy.refund_terms}
                  accepted
                />
              </p>
              <p>
                <OwnedTerm value={data.purchase.product.policy.fees} accepted />
              </p>
            </Disclosure>
            <section
              aria-label={t("delivery.privateRecipient", {
                defaultValue: "Private recipient",
              })}
            >
              <h4>
                {t("delivery.deliveryRecipient", {
                  defaultValue: "Delivery recipient",
                })}
              </h4>
              <p>
                {data.recipient_provided
                  ? t("delivery.recipientDetailsAreOnFileAndHidden", {
                      defaultValue:
                        "Recipient details are on file and hidden here.",
                    })
                  : t(
                      "delivery.recipientDetailsNeedReviewContactSupportBefore",
                      {
                        defaultValue:
                          "Recipient details need review. Contact support before delivery.",
                      },
                    )}
              </p>
              {values && visible ? (
                <>
                  <dl>
                    {Object.entries(values).map(([key, value]) => (
                      <div key={key}>
                        <dt>
                          {data.purchase.product.recipient.find(
                            (f) => f.key === key,
                          )?.label ?? key}
                        </dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <Action onClick={clear}>
                    {t("delivery.hideRecipientDetails", {
                      defaultValue: "Hide recipient details",
                    })}
                  </Action>
                </>
              ) : (
                <Action
                  // K7: the status card holds the one primary.
                  variant="secondary"
                  disabled={!visible || !data.recipient_provided || !mayReveal}
                  onClick={() => void reveal()}
                  busy={revealing}
                  busyLabel={t("delivery.verifyingAccess", {
                    defaultValue: "Verifying access…",
                  })}
                >
                  {t("delivery.viewMyAuthorizedRecipientDetails", {
                    defaultValue: "View my authorized recipient details",
                  })}
                </Action>
              )}
              {admin && !mayReveal && (
                <p>
                  {t(
                    "delivery.recipientAccessRequiresPaidActiveDeliveryAssigned",
                    {
                      defaultValue:
                        "Recipient access requires paid active delivery assigned to you, or an owner account. Claim or take over eligible work first.",
                    },
                  )}
                </p>
              )}
              <p className="quiet">
                {t("delivery.recentVerificationIsRequiredDetailsHideWhen", {
                  defaultValue:
                    "Recent verification is required. Details hide when you leave this section, switch windows, or after one minute.",
                })}
              </p>
            </section>
            <Link
              className="button secondary"
              preventScrollReset
              state={location.state}
              // Round 36 (AK1): a customer order's sections are paths (03
              // §3.1); sectionLocation keeps ?section= for staff only.
              to={sectionLocation(
                location.pathname,
                "?" + params.toString(),
                "messages",
              )}
            >
              {data.proof_message_id
                ? t("delivery.viewDeliveryProofInMessages", {
                    defaultValue: "View delivery proof in Messages",
                  })
                : t("delivery.openOrderMessages", {
                    defaultValue: "Open order Messages",
                  })}
            </Link>
            {admin && session.data?.user && (
              <DeliveryWork
                key={id}
                data={data}
                id={id}
                unavailable={unavailable || !visible}
                changed={() => {
                  resource.reload();
                  changed();
                }}
                owner={session.data.user.role === "owner"}
                user={session.data.user.id}
              />
            )}
          </>
        )}
      </section>
    </>
  );
}
