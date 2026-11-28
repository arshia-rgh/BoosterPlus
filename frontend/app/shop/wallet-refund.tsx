import { orderSectionPath } from "../orders/presentation";
import { PhoneEditNote } from "../admin/editor-lock";
import { Disclosure } from "../ui/primitives/disclosure";
import { LocalTime } from "../ui/local-time";
import { useRef, useState } from "react";
import { z } from "../validation";
import { useResource } from "../orders/resource";
import { Action, Check, ErrorNotice, Text } from "../catalog/controls";
import { Link } from "../portal-router";
import { APIError, post } from "../identity/api";
import { transferSchema } from "../payments/cases-model";
import { refreshWallet, usd } from "../wallet/model";
import { shopRefundSchema, type ShopRefund } from "./model";
import "../payments/workspace.css";
import "../orders/progressive-details.css";

export function CustomerFinancialOutcome({
  quote,
  order,
  failed,
}: {
  quote?: ShopRefund | undefined;
  order: string;
  failed: boolean;
}) {
  if (
    !quote?.financial_status ||
    (!failed && quote.financial_status === "none")
  )
    return null;
  return (
    <section className="order-financial-outcome" aria-label="Refund outcome">
      <h4>Financial outcome</h4>
      <p>
        <strong>
          {quote.financial_status === "none"
            ? "No refund issued"
            : `${quote.financial_status === "partial" ? "Partially refunded" : "Refunded"} ${usd(quote.total_refunded_minor ?? "0")} to your wallet`}
        </strong>
      </p>
      {quote.financial_status !== "none" && (
        <>
          <dl className="order-fact-grid">
            <div>
              <dt>Cash returned</dt>
              <dd className="money">{usd(quote.refunded_cash_minor ?? "0")}</dd>
            </div>
            <div>
              <dt>Spending credit restored</dt>
              <dd className="money">
                {usd(quote.refunded_promo_minor ?? "0")}
              </dd>
            </div>
          </dl>
          <p className="quiet">
            Spending credit keeps its original category restrictions and cannot
            be withdrawn.
          </p>
        </>
      )}
      {quote.last_refund_at && (
        <Disclosure className="order-detail-disclosure" summary="Refund record">
          <p>
            Latest credit{" "}
            <time dateTime={quote.last_refund_at}>
              <LocalTime value={quote.last_refund_at} />
            </time>
          </p>
        </Disclosure>
      )}
      <p>
        <Link to={orderSectionPath(order, "help")}>
          View refund history or request a review
        </Link>
        {quote.financial_status !== "none" && (
          <>
            {" "}
            ·{" "}
            <Link
              to={
                quote.last_refund_entry_id
                  ? "/account/wallet?entry=" +
                    encodeURIComponent(quote.last_refund_entry_id)
                  : "/account/wallet"
              }
            >
              {quote.last_refund_entry_id
                ? "View the latest wallet credit"
                : "Wallet activity"}
            </Link>
          </>
        )}
      </p>
    </section>
  );
}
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
  const resource = useResource(
    `/admin/orders/${order}/wallet-refund`,
    reviewSchema,
  );
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [accepted, setAccepted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState<Input | null>(null);
  const lock = useRef(false);
  const quote = resource.data?.quote;
  const reviewed = !!quote?.review_token && accepted === quote.review_token;
  async function submit() {
    if (lock.current || (!saved && (!reviewed || !resource.data?.eligible)))
      return;
    if (reason.trim().length < 10) {
      setNotice("Give the customer a reason of at least 10 characters.");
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
        "The reviewed refund was credited to the original wallet funding sources.",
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
      aria-label="Later refund review"
    >
      <h3>Review a later refund</h3>
      <p>
        Failing delivery does not issue another credit. This action deliberately
        returns only the reviewed remaining amount.
      </p>
      <ErrorNotice error={resource.error ?? error} />
      {notice && <p role="status">{notice}</p>}
      {resource.loading && <p role="status">Checking the remaining refund…</p>}
      {resource.data && !resource.data.eligible && (
        <p>
          {blocked[resource.data.blocked_reason] ??
            "This refund needs a separate Finance review."}{" "}
          {resource.data.active_case_id && (
            <Link to={`/admin/orders/${order}?section=payment`}>
              Open the order’s service case
            </Link>
          )}
        </p>
      )}
      <Action
        variant="secondary"
        disabled={resource.loading || busy}
        onClick={resource.reload}
      >
        Refresh refund review
      </Action>
      {/* Round 14 (S2): a refund is never decided from a phone (R-088);
          the remaining amount stays readable there. */}
      {resource.data?.eligible && (
        <div data-phone-only>
          <PhoneEditNote />
          <p>
            Remaining refundable:{" "}
            <span className="money">
              {usd(saved?.remaining_minor ?? quote?.remaining_minor ?? "0")}
            </span>
          </p>
        </div>
      )}
      {!open && !saved && resource.data?.eligible && (
        <span data-edit-entry>
          <Action
            onClick={() => {
              setOpen(true);
            }}
          >
            Review remaining {usd(quote?.remaining_minor ?? "0")}
          </Action>
        </span>
      )}
      {(open || saved) && (
        <fieldset disabled={busy} data-edit-entry>
          <legend>Confirm the remaining wallet refund</legend>
          <p>
            Beneficiary wallet {quote?.user_id} ·{" "}
            {usd(saved?.remaining_minor ?? quote?.remaining_minor ?? "0")}
          </p>
          <p>
            {usd(quote?.remaining_cash_minor ?? "0")} cash and{" "}
            {usd(quote?.remaining_promo_minor ?? "0")} spending credit. Credit
            keeps its original category restrictions.
          </p>
          {saved && (
            <p role="status">
              The previous submission is being checked with the same request. Do
              not create a second refund.
            </p>
          )}
          <fieldset disabled={!!saved}>
            <Text
              label="Reason shown to the customer"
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
            label="I reviewed the beneficiary, remaining amount and original funding split"
          />
          <div className="catalog-actions">
            {!saved && (
              <Action
                variant="secondary"
                onClick={() => {
                  setOpen(false);
                  setAccepted("");
                }}
              >
                Back
              </Action>
            )}
            <Action
              disabled={
                busy || (!saved && (!reviewed || !resource.data?.eligible))
              }
              onClick={() => void submit()}
            >
              {busy
                ? "Recording refund…"
                : saved
                  ? "Check this refund request"
                  : "Confirm wallet refund"}
            </Action>
          </div>
        </fieldset>
      )}
    </section>
  );
}
