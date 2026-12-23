import { makeMessage, resolveMessage, type Message } from "./messages";
import { useI18n } from "../i18n/provider";
import { PhoneEditNote } from "../ui/editor-lock";
import { useRef, useState } from "react";
import { z } from "../validation";
import { useResource } from "../orders/resource";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import { Link } from "../portal-router";
import { APIError, post } from "../identity/api";
import { transferSchema } from "../payments/cases-model";
import { refreshWallet, usd } from "../wallet/model";
import { shopRefundSchema } from "./model";
import "../payments/workspace.css";
import "../orders/progressive-details.css";

/** Staff only (#344): the admin app supplies it through StaffSlots. */
const reviewSchema = z.object({
  order_id: z.string(),
  order_version: z.number().int(),
  delivery_version: z.number().int(),
  active_case_id: z.string(),
  eligible: z.boolean(),
  blocked_reason: z.string(),
  quote: shopRefundSchema.nullable(),
});
const blocked: Record<string, string> = {
  delivery_not_failed: "This delivery is not recorded as failed.",
  active_service_case:
    "A service case already owns this refund review. Continue in the existing case.",
  historical_payment_review:
    "This payment requires a historical payment review in Finance.",
  nothing_remaining: "No unreserved refundable amount remains.",
};
type Input = {
  request_key: string;
  order_version: number;
  delivery_version: number;
  remaining_minor: string;
  review_token: string;
  reason: string;
};
export function LaterShopRefund({
  order,
  changed,
}: {
  order: string;
  changed: () => void;
}) {
  const { t, locale } = useI18n("shop");
  const resource = useResource(
    `/admin/orders/${order}/wallet-refund`,
    reviewSchema,
  );
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [accepted, setAccepted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<Message>("");
  const [saved, setSaved] = useState<Input | null>(null);
  const lock = useRef(false);
  const quote = resource.data?.quote;
  const reviewed = !!quote?.review_token && accepted === quote.review_token;
  async function submit() {
    if (lock.current || (!saved && (!reviewed || !resource.data?.eligible)))
      return;
    if (reason.trim().length < 10) {
      setNotice(
        makeMessage("shop:walletRefund.giveTheCustomerAReasonOfAt", {
          defaultValue: "Give the customer a reason of at least 10 characters.",
        }),
      );
      return;
    }
    const input = saved ?? {
      request_key: crypto.randomUUID(),
      order_version: resource.data?.order_version ?? 0,
      delivery_version: resource.data?.delivery_version ?? 0,
      remaining_minor: quote?.remaining_minor ?? "",
      review_token: quote?.review_token ?? "",
      reason: reason.trim(),
    };
    setSaved(input);
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await post(`/admin/orders/${order}/wallet-refund`, input, transferSchema);
      setSaved(null);
      setOpen(false);
      setAccepted("");
      setReason("");
      setNotice(
        makeMessage("shop:walletRefund.theReviewedRefundWasCreditedToThe", {
          defaultValue:
            "The reviewed refund was credited to the original wallet funding sources.",
        }),
      );
      refreshWallet();
      resource.reload();
      changed();
    } catch (cause) {
      setError(cause);
      if (
        cause instanceof APIError &&
        cause.status < 500 &&
        !["recent_auth_required", "mfa_required"].includes(cause.code)
      ) {
        setSaved(null);
        setAccepted("");
        resource.reload();
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="catalog-section wallet-financial-review"
      aria-label={t("walletRefund.laterRefundReview", {
        defaultValue: "Later refund review",
      })}
    >
      <h3>
        {t("walletRefund.reviewALaterRefund", {
          defaultValue: "Review a later refund",
        })}
      </h3>
      <p>
        {t("walletRefund.failingDeliveryDoesNotIssueAnotherCredit", {
          defaultValue:
            "Failing delivery does not issue another credit. This action deliberately returns only the reviewed remaining amount.",
        })}
      </p>
      <ErrorNotice error={resource.error ?? error} />
      {notice && <p role="status">{resolveMessage(notice, t, locale)}</p>}
      {resource.loading && (
        <p role="status">
          {t("walletRefund.checkingTheRemainingRefund", {
            defaultValue: "Checking the remaining refund…",
          })}
        </p>
      )}
      {resource.data && !resource.data.eligible && (
        <p>
          {(blocked[resource.data.blocked_reason]
            ? t(`walletRefund.blocked.${resource.data.blocked_reason}`, {
                defaultValue: blocked[resource.data.blocked_reason],
              })
            : undefined) ??
            t("walletRefund.thisRefundNeedsASeparateFinanceReview", {
              defaultValue: "This refund needs a separate Finance review.",
            })}{" "}
          {resource.data.active_case_id && (
            <Link to={`/admin/orders/${order}?section=payment`}>
              {t("walletRefund.openTheOrderSServiceCase", {
                defaultValue: "Open the order’s service case",
              })}
            </Link>
          )}
        </p>
      )}
      <Action
        variant="secondary"
        disabled={resource.loading || busy}
        onClick={resource.reload}
      >
        {t("walletRefund.refreshRefundReview", {
          defaultValue: "Refresh refund review",
        })}
      </Action>
      {/* Round 14 (S2): a refund is never decided from a phone (R-088);
          the remaining amount stays readable there. */}
      {resource.data?.eligible && (
        <div data-phone-only>
          <PhoneEditNote />
          <p>
            {t("walletRefund.remainingRefundable", {
              defaultValue: "Remaining refundable:",
            })}{" "}
            <span className="money">
              {usd(saved?.remaining_minor ?? quote?.remaining_minor ?? "0")}
            </span>
          </p>
        </div>
      )}
      {!open && !saved && resource.data?.eligible && (
        <span data-edit-entry>
          <Action
            variant="primary"
            onClick={() => {
              setOpen(true);
            }}
          >
            {t("walletRefund.reviewRemaining", {
              defaultValue: "Review remaining {{amount}}",
              amount: usd(quote?.remaining_minor ?? "0", locale),
            })}
          </Action>
        </span>
      )}
      {(open || saved) && (
        <fieldset data-edit-entry>
          <legend>
            {t("walletRefund.confirmTheRemainingWalletRefund", {
              defaultValue: "Confirm the remaining wallet refund",
            })}
          </legend>
          <p>
            {t("walletRefund.beneficiaryWallet", {
              defaultValue: "Beneficiary wallet {{id}} \u00b7 {{amount}}",
              id: quote?.user_id,
              amount: usd(
                saved?.remaining_minor ?? quote?.remaining_minor ?? "0",
                locale,
              ),
            })}
          </p>
          <p>
            {t("walletRefund.remainingCreditSplit", {
              defaultValue:
                "{{cash}} cash and {{credit}} spending credit. Credit keeps its original category restrictions.",
              cash: usd(quote?.remaining_cash_minor ?? "0", locale),
              credit: usd(quote?.remaining_promo_minor ?? "0", locale),
            })}
          </p>
          {saved && (
            <p role="status">
              {t("walletRefund.thePreviousSubmissionIsBeingCheckedWith", {
                defaultValue:
                  "The previous submission is being checked with the same request. Do not create a second refund.",
              })}
            </p>
          )}
          <fieldset className="busy-fields" disabled={busy}>
            <fieldset disabled={!!saved}>
              <Text
                label={t("walletRefund.reasonShownToTheCustomer", {
                  defaultValue: "Reason shown to the customer",
                })}
                multiline
                value={reason}
                change={setReason}
                maxLength={2000}
              />
            </fieldset>
            <Check
              name="confirm_later_refund"
              value={reviewed}
              change={(value) => {
                setAccepted(value ? (quote?.review_token ?? "") : "");
              }}
              disabled={!!saved}
              label={t(
                "walletRefund.iReviewedTheBeneficiaryRemainingAmountAnd",
                {
                  defaultValue:
                    "I reviewed the beneficiary, remaining amount and original funding split",
                },
              )}
            />
          </fieldset>
          <div className="catalog-actions">
            {!saved && (
              <Action
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setOpen(false);
                  setAccepted("");
                }}
              >
                {t("walletRefund.back", { defaultValue: "Back" })}
              </Action>
            )}
            <Action
              variant="primary"
              disabled={!saved && (!reviewed || !resource.data?.eligible)}
              onClick={() => void submit()}
              busy={busy}
              busyLabel={t("walletRefund.recordingRefund", {
                defaultValue: "Recording refund…",
              })}
            >
              {saved
                ? t("walletRefund.checkThisRefundRequest", {
                    defaultValue: "Check this refund request",
                  })
                : t("walletRefund.confirmWalletRefund", {
                    defaultValue: "Confirm wallet refund",
                  })}
            </Action>
          </div>
        </fieldset>
      )}
    </section>
  );
}
