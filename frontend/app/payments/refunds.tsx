import { useRefreshOnReturn } from "../ui/refresh-on-return";
import { Disclosure } from "../ui/primitives/disclosure";
import { PhoneEditNote } from "../admin/editor-lock";
import { useEffect, useRef, useState } from "react";
import {
  Action,
  Check,
  ErrorNotice,
  Issues,
  Select,
  Text,
} from "../catalog/controls";
import { Link } from "../portal-router";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import {
  refundApprovalReviewSchema,
  transferSchema,
  transfersSchema,
  type Transfer,
} from "./cases-model";
import { historySchema } from "./model";

import TransferHistory from "./transfer-history";
import { ManualPayoutEvidence } from "./manual-payout";
import { maximumMinor } from "../resale/market-price";
import { minorDisplay } from "../catalog/dynamic-form";
import "./workspace.css";
import { FieldValidation } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { refundProposalIssues } from "./transfer-validation";
import { SellerSettlementReview } from "../resale/seller-settlement";
import { walletAmount } from "./amount";
import { separator } from "../ui/separators";
import { WorkspaceDialog } from "../ui/detail-dialog";
import { useRecordDraft } from "../ui/record-drafts";
import { denied } from "../support/chat-state";

export type TransferReviewState = { dirty: boolean; busy: boolean };

export function TransferRecord({
  record,
  orderVersion,
  admin,
  owner,
  reload,
  refreshing,
  compactReview = false,
  visible = true,
  onReviewChange,
}: {
  record: Transfer;
  orderVersion?: number | undefined;
  admin: boolean;
  owner: boolean;
  reload: () => void;
  refreshing: boolean;
  compactReview?: boolean;
  visible?: boolean;
  onReviewChange?: (state: TransferReviewState) => void;
}) {
  const [reason, setReason] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [usd, setUSD] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [history, setHistory] = useState(false);
  const [settlementState, setSettlementState] = useState<TransferReviewState>({
    dirty: false,
    busy: false,
  });
  const draft = !!reason || reviewed || !!usd || settlementState.dirty;
  const pendingAction = busy || settlementState.busy;
  useRecordDraft(!!onReviewChange && draft, !!onReviewChange && pendingAction);
  useEffect(() => {
    onReviewChange?.({ dirty: draft, busy: pendingAction });
  }, [draft, pendingAction, onReviewChange]);
  useEffect(
    () => () => {
      onReviewChange?.({ dirty: false, busy: false });
    },
    [onReviewChange],
  );
  const lock = useRef(false);
  const validation = useEditorValidation();
  const wallet =
    record.network === "wallet" && record.currency.toLowerCase() === "usd";
  const pending = ["recipient_pending", "verified"].includes(record.state);
  const seller = record.kind === "seller_payout";
  const conversion = record.wallet_conversion;
  const converted = !!conversion?.accepted_at;
  const settlement = record.seller_settlement;
  const credit = record.wallet_credit
    ? minorDisplay(record.wallet_credit.amount_minor)
    : (wallet || converted) && settlement?.decision_id
      ? minorDisplay(settlement.payable_minor)
      : wallet
        ? walletAmount(record.amount)
        : conversion
          ? minorDisplay(conversion.amount_minor)
          : "";
  const noun = seller ? "Seller proceeds" : "Refund";
  const destination =
    wallet || converted ? "PLAYORA wallet" : "Historical agreement";
  async function act(action: "offer" | "accept" | "approve" | "cancel") {
    if (lock.current || refreshing) return;
    const amount = maximumMinor(usd);
    const issues =
      action === "accept"
        ? []
        : boundedTextIssue(
            "reason",
            reason,
            action === "offer" ? 20 : 10,
            2000,
          );
    if (action === "offer" && (!amount || amount === "0"))
      issues.push({
        path: "usd",
        message: "Enter a positive USD amount with up to two decimal places.",
      });
    if ((action === "accept" || action === "approve") && !reviewed)
      issues.push({
        path: "accept",
        message: "Review and confirm the amount first.",
      });
    if (!validation.check(issues)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const endpoint = seller ? "payouts" : "refunds";
      if (action === "offer")
        await post(
          `/admin/transfers/${record.id}/wallet-conversion`,
          { version: record.version, amount_minor: amount, terms: reason },
          transferSchema,
        );
      else if (action === "accept" && conversion)
        await post(
          `/transfers/${record.id}/wallet-conversion`,
          {
            version: record.version,
            quote_version: conversion.version,
            amount_minor: conversion.amount_minor,
            accept: true,
          },
          transferSchema,
        );
      else
        await post(
          `/admin/${endpoint}/${record.id}/${action}`,
          {
            version: record.version,
            reason,
            code: "",
            ...(seller && settlement?.decision_id
              ? {
                  settlement_id: settlement.decision_id,
                  payable_minor: settlement.payable_minor,
                }
              : {}),
          },
          transferSchema,
        );
      setReviewed(false);
      reload();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) validation.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (compactReview && pending && admin && wallet && !seller) {
    return (
      <article className="finance-review-summary finance-wallet-refund">
        <div className="order-section-heading">
          <h3>
            Refund{separator}
            <span className="money">USD {walletAmount(record.amount)}</span>
          </h3>
          <strong className="order-state-label">Awaiting approval</strong>
        </div>
        <WalletRefundApproval
          record={record}
          orderVersion={orderVersion}
          owner={owner}
          reload={reload}
          refreshing={refreshing}
          compact
          visible={visible}
        />
        <Disclosure
          className="order-detail-disclosure"
          summary="Refund terms and transfer history"
        >
          <p>{record.terms}</p>
          <p>Awaiting staff approval for wallet credit.</p>
          <Action
            onClick={() => {
              setHistory(!history);
            }}
          >
            {history ? "Hide transfer history" : "Review transfer history"}
          </Action>
          {history && (
            <TransferHistory
              record={record}
              admin={admin}
              orderVersion={orderVersion}
              refreshing={refreshing}
              visible={visible}
            />
          )}
        </Disclosure>
      </article>
    );
  }
  return (
    <FieldValidation value={validation.validation}>
      <article className="catalog-section transfer-record">
        <h3>
          {/* Z3: no wrapped line starts with "·". */}
          {noun}
          {separator}
          <span className="money">
            {wallet ? walletAmount(record.amount) : record.amount}{" "}
            {record.currency.toUpperCase()}
          </span>
          {separator}
          {destination}
        </h3>
        {compactReview ? (
          <Disclosure
            className="order-detail-disclosure"
            summary="Refund proposal terms"
          >
            <p>{record.terms}</p>
          </Disclosure>
        ) : (
          <p>{record.terms}</p>
        )}
        {admin && record.beneficiary_id && (
          <p>
            Beneficiary:{" "}
            <Link to={`/admin/finance/wallets/${record.beneficiary_id}`}>
              Wallet {record.beneficiary_id}
            </Link>
          </p>
        )}
        {seller && settlement?.decision_id && (
          <p>
            Accepted wallet amount: USD{" "}
            {minorDisplay(settlement.original_minor)}. Reviewed settlement: USD{" "}
            {minorDisplay(settlement.payable_minor)}
            {settlement.decision === "cancel"
              ? " · Cancelled after review."
              : "."}
          </p>
        )}
        {seller && settlement?.required && (
          <p role="status">
            Seller settlement needs a separate staff review before proceeds can
            be released. Buyer refunds are handled independently.
          </p>
        )}
        {record.seller_agreement && (
          <Disclosure summary="Accepted seller agreement">
            <p>{record.seller_agreement.terms.proceeds_basis}</p>
            <p>{record.seller_agreement.terms.fees}</p>
            <p>{record.seller_agreement.terms.dispute_terms}</p>
          </Disclosure>
        )}
        {record.manual_receipt && <ManualPayoutEvidence record={record} />}
        {record.state === "confirmed" ? (
          wallet || converted ? (
            <>
              <p role="status">Credited to wallet · USD {credit}</p>
              {!seller && record.wallet_credit && (
                <p>
                  Cash restored: USD{" "}
                  {minorDisplay(record.wallet_credit.cash_minor)} · Restricted
                  spending credit restored: USD{" "}
                  {minorDisplay(record.wallet_credit.promo_minor)}. Spending
                  credit keeps its original category restrictions.
                </p>
              )}
              {!admin && (
                <Link
                  to={
                    record.wallet_credit?.entry_id
                      ? `/account/wallet?entry=${encodeURIComponent(record.wallet_credit.entry_id)}`
                      : "/account/wallet"
                  }
                >
                  View wallet credit
                </Link>
              )}
            </>
          ) : (
            <p role="status">Historical transfer completed.</p>
          )
        ) : record.state === "cancelled" ? (
          <p role="status">This proposal was cancelled.</p>
        ) : (
          <p role="status">
            {pending
              ? wallet
                ? "Awaiting staff approval for wallet credit."
                : "Staff review this historical obligation under its accepted terms."
              : "Staff are reviewing earlier external payment evidence."}
          </p>
        )}
        {conversion && (
          <section>
            <h4>
              {/* Round 14 (S5): money is champagne (D1); value unchanged. */}
              Proposed wallet credit ·{" "}
              <span className="money">
                USD {minorDisplay(conversion.amount_minor)}
              </span>
            </h4>
            <p>{conversion.terms}</p>
            <p>
              {converted
                ? "Beneficiary accepted this amount."
                : "The beneficiary must accept this exact amount before staff can credit the wallet."}
            </p>
          </section>
        )}
        <ErrorNotice error={error} hideIssues />
        <Issues issues={validation.issues} />
        {admin && seller && settlement && (
          <SellerSettlementReview
            transfer={record}
            reload={reload}
            refreshing={refreshing}
            visible={visible}
            onStateChange={setSettlementState}
          />
        )}
        {pending && admin && wallet && !seller && (
          <WalletRefundApproval
            record={record}
            orderVersion={orderVersion}
            owner={owner}
            reload={reload}
            refreshing={refreshing}
            compact={compactReview}
            visible={visible}
          />
        )}
        {pending &&
          admin &&
          !(wallet && !seller) &&
          !settlement?.required &&
          (wallet || converted || record.may_convert || (owner && !seller)) && (
            <fieldset disabled={refreshing || busy} data-edit-entry>
              <legend>
                {wallet || converted
                  ? "Review wallet credit"
                  : "Review historical obligation"}
              </legend>
              {!wallet && !converted && record.may_convert && (
                <Text
                  name="usd"
                  label="Proposed wallet credit (USD)"
                  value={usd}
                  change={setUSD}
                  help="Quote the exact amount to credit in place of the original obligation."
                />
              )}
              <Text
                name="reason"
                label={
                  wallet || converted
                    ? "Approval reason"
                    : "Terms and valuation"
                }
                multiline
                value={reason}
                change={setReason}
              />
              {wallet || converted ? (
                <>
                  <Check
                    name="accept"
                    label={`I reviewed the eligibility and exact credit of USD ${credit} to wallet ${record.beneficiary_id ?? "shown in this record"}`}
                    value={reviewed}
                    change={setReviewed}
                  />
                  <Action
                    disabled={!reviewed}
                    onClick={() => void act("approve")}
                  >
                    Credit {seller ? "seller" : "customer"} wallet
                  </Action>
                </>
              ) : (
                record.may_convert && (
                  <Action onClick={() => void act("offer")}>
                    Offer USD wallet credit
                  </Action>
                )
              )}
              {!seller && owner && (
                <Action onClick={() => void act("cancel")}>
                  Cancel refund proposal
                </Action>
              )}
            </fieldset>
          )}
        {pending &&
          !admin &&
          conversion &&
          record.may_convert &&
          !converted && (
            <fieldset disabled={busy || refreshing}>
              <legend>Review the proposed wallet credit</legend>
              <Check
                name="accept"
                label={`I agree to receive USD ${credit} in my PLAYORA wallet for the original ${record.amount} ${record.currency.toUpperCase()} obligation`}
                value={reviewed}
                change={setReviewed}
              />
              <Action disabled={!reviewed} onClick={() => void act("accept")}>
                Accept exact wallet credit
              </Action>
              <p>
                You can leave this proposal unaccepted and contact support about
                your original agreement.
              </p>
            </fieldset>
          )}
        <Action
          onClick={() => {
            setHistory(!history);
          }}
        >
          {history ? "Hide transfer history" : "Review transfer history"}
        </Action>
        {history && (
          <TransferHistory
            record={record}
            admin={admin}
            orderVersion={orderVersion}
            refreshing={refreshing}
            visible={visible}
          />
        )}
      </article>
    </FieldValidation>
  );
}

function WalletRefundApproval({
  record,
  orderVersion,
  owner,
  reload,
  refreshing,
  compact = false,
  visible = true,
}: {
  record: Transfer;
  orderVersion?: number | undefined;
  owner: boolean;
  reload: () => void;
  refreshing: boolean;
  compact?: boolean;
  visible?: boolean;
}) {
  const review = useResource(
    `/admin/refunds/${record.id}/wallet-review`,
    refundApprovalReviewSchema,
  );
  const reloadReview = review.reload;
  useEffect(() => {
    if (orderVersion !== undefined && visible && !refreshing) reloadReview();
  }, [orderVersion, visible, refreshing, reloadReview]);
  const [reason, setReason] = useState("");
  const [reviewedToken, setReviewedToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const validation = useEditorValidation();
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const accessDenied = denied(review.error) || denied(error);
  const quote = !review.error && !accessDenied ? review.data : null;
  useRecordDraft(compact && !!reason, compact && busy);
  if (open && (!visible || accessDenied)) setOpen(false);
  if (accessDenied && (reason || reviewedToken)) {
    setReason("");
    setReviewedToken("");
  }
  const confirmed = !!quote && reviewedToken === quote.review_token;
  const stale =
    !quote ||
    quote.transfer_id !== record.id ||
    quote.version !== record.version;
  async function act(action: "approve" | "cancel") {
    if (
      lock.current ||
      refreshing ||
      review.loading ||
      !visible ||
      accessDenied
    )
      return;
    const issues = boundedTextIssue("reason", reason, 10, 2000);
    if (action === "approve" && (!quote?.eligible || stale || !confirmed))
      issues.push({
        path: "accept",
        message:
          "Refresh and review the exact cash and spending-credit restoration first.",
      });
    if (!validation.check(issues)) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      await post(
        `/admin/refunds/${record.id}/${action}`,
        {
          version: record.version,
          reason,
          code: "",
          ...(action === "approve" && quote
            ? {
                refund_review_token: quote.review_token,
                refund_beneficiary_id: quote.beneficiary.id,
                refund_amount_minor: quote.amount_minor,
                refund_cash_minor: quote.cash_minor,
                refund_promo_minor: quote.promo_minor,
              }
            : {}),
        },
        transferSchema,
      );
      setReviewedToken("");
      setReason("");
      setOpen(false);
      reload();
    } catch (cause) {
      setError(cause);
      setReviewedToken("");
      if (cause instanceof APIError) {
        validation.check(cause.issues);
        if (cause.status === 409) {
          review.reload();
          reload();
        }
      }
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const approvalForm = (
    <fieldset
      disabled={
        refreshing || busy || review.loading || !visible || accessDenied
      }
    >
      <legend>Approve the reviewed refund</legend>
      {busy && (
        <p role="status">
          Submitting the refund decision… Wait for the result before leaving
          this review.
        </p>
      )}
      <Text
        name="reason"
        label="Approval reason"
        multiline
        value={reason}
        change={setReason}
      />
      {quote && (
        <Check
          name="accept"
          label={`I reviewed USD ${minorDisplay(quote.cash_minor)} cash and USD ${minorDisplay(quote.promo_minor)} spending credit for ${quote.beneficiary.display_name || "this customer"} (wallet ${quote.beneficiary.id})`}
          value={confirmed}
          change={(value) => {
            setReviewedToken(value ? quote.review_token : "");
          }}
        />
      )}
      <Issues issues={validation.issues} />
      <ErrorNotice error={error} hideIssues />
      <Action
        disabled={!confirmed || !quote.eligible || stale}
        onClick={() => void act("approve")}
      >
        Credit customer wallet
      </Action>
      {owner && (
        <Action onClick={() => void act("cancel")}>
          Cancel refund proposal
        </Action>
      )}
    </fieldset>
  );
  return (
    <FieldValidation value={validation.validation}>
      <section
        className={compact ? "finance-refund-sources" : "catalog-section"}
        aria-label="Review refund sources"
      >
        <h4
          ref={heading}
          tabIndex={-1}
          className={compact ? "sr-only" : undefined}
        >
          {compact ? "Refund sources" : "Review wallet refund"}
        </h4>
        {review.loading && (
          <p role="status">Checking the exact refund sources…</p>
        )}
        <ErrorNotice error={review.error} />
        {compact && !open && <ErrorNotice error={error} hideIssues />}
        {(!compact || !!review.error || accessDenied) && (
          <Action
            variant="secondary"
            onClick={() => {
              setReviewedToken("");
              setError(null);
              review.reload();
            }}
            disabled={review.loading || busy || refreshing}
          >
            Refresh refund review
          </Action>
        )}
        {quote && (
          <>
            <p>
              Beneficiary:{" "}
              <Link to={`/admin/finance/wallets/${quote.beneficiary.id}`}>
                {quote.beneficiary.display_name || "Customer"} · Wallet{" "}
                {quote.beneficiary.id}
              </Link>
            </p>
            <p>
              Total refund: USD {minorDisplay(quote.amount_minor)} · Cash
              restored: USD {minorDisplay(quote.cash_minor)} · Spending credit
              restored: USD {minorDisplay(quote.promo_minor)}.
            </p>
            <p>
              Spending credit keeps its original category restrictions and
              cannot be withdrawn.
              {!compact &&
                " The amount and sources are checked again when you approve."}
            </p>
            {!quote.eligible && (
              <p role="status">
                Decide the active service case before approving this refund.
              </p>
            )}
            {stale && (
              <p role="status">
                This refund changed. Refresh the order before approving.
              </p>
            )}
          </>
        )}
        {compact ? (
          <>
            <button
              data-edit-entry
              className="button"
              type="button"
              aria-haspopup="dialog"
              disabled={
                refreshing || review.loading || !visible || accessDenied
              }
              onClick={() => {
                if (orderVersion !== undefined) review.reload();
                setOpen(true);
              }}
            >
              Review wallet refund
            </button>
            <WorkspaceDialog
              money
              open={open && visible && !accessDenied}
              title="Approve wallet refund"
              busy={busy}
              onClose={() => {
                setOpen(false);
              }}
              fallbackFocus={heading}
            >
              {review.loading && (
                <p role="status">Checking the exact refund sources…</p>
              )}
              <ErrorNotice error={review.error} />
              <Action
                variant="secondary"
                disabled={review.loading || busy || refreshing}
                onClick={() => {
                  setReviewedToken("");
                  setError(null);
                  review.reload();
                }}
              >
                Refresh refund review
              </Action>
              {quote && (
                <>
                  <p>
                    Beneficiary: {quote.beneficiary.display_name || "Customer"}{" "}
                    · Wallet {quote.beneficiary.id}
                  </p>
                  <dl className="payment-facts">
                    <div>
                      <dt>Total refund</dt>
                      <dd>USD {minorDisplay(quote.amount_minor)}</dd>
                    </div>
                    <div>
                      <dt>Cash restored</dt>
                      <dd>USD {minorDisplay(quote.cash_minor)}</dd>
                    </div>
                    <div>
                      <dt>Spending credit restored</dt>
                      <dd>USD {minorDisplay(quote.promo_minor)}</dd>
                    </div>
                  </dl>
                  <p>
                    Spending credit keeps its original category restrictions and
                    cannot be withdrawn. The amount and sources are checked
                    again when you approve.
                  </p>
                  {!quote.eligible && (
                    <p role="status">
                      Decide the active service case before approving this
                      refund.
                    </p>
                  )}
                  {stale && (
                    <p role="status">
                      This refund changed. Refresh the order before approving.
                    </p>
                  )}
                </>
              )}
              {approvalForm}
            </WorkspaceDialog>
          </>
        ) : (
          approvalForm
        )}
      </section>
    </FieldValidation>
  );
}

function Proposal({
  orderID,
  orderVersion,
  caseID,
  reload,
  disabled = false,
}: {
  orderID: string;
  orderVersion?: number | undefined;
  caseID: string;
  reload: () => void;
  disabled?: boolean;
}) {
  const history = useResource(
    `/admin/orders/${orderID}/payments`,
    historySchema,
  );
  const reloadHistory = history.reload;
  useEffect(() => {
    if (orderVersion !== undefined && !disabled) reloadHistory();
  }, [orderVersion, disabled, reloadHistory]);
  const [receipt, setReceipt] = useState(""),
    [amount, setAmount] = useState(""),
    [terms, setTerms] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [boundCase, setBoundCase] = useState(caseID);
  const caseChanged = boundCase !== caseID;
  if (!pending && !receipt && !amount && !terms && caseChanged)
    setBoundCase(caseID);
  const lock = useRef(false);
  const fields = useEditorValidation();
  useRecordDraft(!!receipt || !!amount || !!terms, busy || pending);
  async function propose() {
    if (
      lock.current ||
      disabled ||
      history.loading ||
      !history.data ||
      !boundCase ||
      (caseChanged && !pending)
    )
      return;
    if (
      !fields.check(
        refundProposalIssues(
          history.data.receipts.some(
            (value) => value.id === receipt && value.state === "confirmed",
          ),
          amount,
          terms,
        ),
      )
    )
      return;
    lock.current = true;
    setBusy(true);
    setPending(true);
    setError(null);
    try {
      await post(
        `/admin/cases/${boundCase}/refunds`,
        { request_key: key, receipt_id: receipt, amount, terms },
        transferSchema,
      );
      setKey(crypto.randomUUID());
      setPending(false);
      setReceipt("");
      setAmount("");
      setTerms("");
      history.reload();
      reload();
    } catch (cause) {
      if (cause instanceof APIError && cause.status === 422) setPending(false);
      setError(cause);
      if (cause instanceof APIError) fields.check(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={fields.validation}>
      <section aria-label="Refund proposal">
        <ErrorNotice error={history.error ?? error} hideIssues />
        <Issues issues={fields.issues} />
        <Action
          variant="secondary"
          disabled={busy || history.loading}
          onClick={history.reload}
        >
          Refresh refund source evidence
        </Action>
        {history.loading && <p role="status">Checking refundable receipts…</p>}
        {caseChanged && (
          <p role="status">
            This proposal belongs to case <code>{boundCase}</code>.{" "}
            {pending
              ? "Retry keeps that original case, receipt, amount and request identity."
              : "The active case changed. Discard this draft before starting a proposal for another case."}
          </p>
        )}
        {!caseID && !pending && (
          <p>No active service case is available for a new refund proposal.</p>
        )}
        {caseChanged && !pending && (
          <Action
            disabled={busy}
            onClick={() => {
              setReceipt("");
              setAmount("");
              setTerms("");
              setBoundCase(caseID);
              setKey(crypto.randomUUID());
              setError(null);
              fields.check([]);
            }}
          >
            Discard refund draft
          </Action>
        )}
        <fieldset
          disabled={
            disabled ||
            busy ||
            history.loading ||
            !history.data ||
            (!pending && (!boundCase || caseChanged))
          }
        >
          <legend>Propose a refund from received funds</legend>
          <p>
            Select the paid receipt and enter the exact amount in its currency.
            For wallet purchases, a separate staff approval credits the
            customer’s USD wallet. The combined refunds cannot exceed the paid
            amount.
          </p>
          {pending && (
            <p role="status">
              Checking this exact refund proposal. Its amount, receipt and terms
              stay locked while the response is uncertain. Retry sends the same
              request; refresh refund history to inspect a recorded proposal.
            </p>
          )}
          <fieldset disabled={pending}>
            <legend>Exact proposal details</legend>
            <Select
              name="receipt_id"
              label="Refund source receipt"
              value={receipt}
              change={(value) => {
                setReceipt(value);
                setKey(crypto.randomUUID());
              }}
              options={[
                ["", "Choose a confirmed receipt"],
                ...(history.data?.receipts
                  .filter((value) => value.state === "confirmed")
                  .map(
                    (value) =>
                      [
                        value.id,
                        `${value.amount} ${value.currency.toUpperCase()} · ${value.network}`,
                      ] as const,
                  ) ?? []),
              ]}
            />
            {receipt && (
              <p role="status">
                Remaining refundable amount:{" "}
                {history.data?.receipts.find((value) => value.id === receipt)
                  ?.refundable_amount ??
                  "Unavailable; refresh payment evidence before proceeding"}
                . This read is a snapshot; the server checks current
                reservations again when saving.
              </p>
            )}
            <Text
              name="amount"
              label="Exact refund amount"
              value={amount}
              change={(value) => {
                setAmount(value);
                setKey(crypto.randomUUID());
              }}
            />
            <Text
              name="terms"
              label="Refund proposal terms"
              multiline
              value={terms}
              change={(value) => {
                setTerms(value);
                setKey(crypto.randomUUID());
              }}
            />
          </fieldset>
          <Action onClick={() => void propose()}>
            {pending ? "Retry exact refund proposal" : "Propose refund"}
          </Action>
        </fieldset>
      </section>
    </FieldValidation>
  );
}
export default function Refunds({
  orderID,
  orderVersion,
  caseID,
  admin,
  owner,
  compact = false,
  layered = false,
  visible = true,
  disabled = false,
}: {
  orderID: string;
  orderVersion?: number;
  caseID: string;
  admin: boolean;
  owner: boolean;
  compact?: boolean;
  layered?: boolean;
  visible?: boolean;
  disabled?: boolean;
}) {
  const [hadCase, setHadCase] = useState(!!caseID);
  if (caseID && !hadCase) setHadCase(true);
  const resource = useResource(
    `${admin ? "/admin" : ""}/orders/${orderID}/refunds`,
    transfersSchema,
  );
  useRefreshOnReturn(resource.reload);
  const reloadRefunds = resource.reload;
  useEffect(() => {
    // The order workspace keeps proposal drafts mounted across refreshes.
    if (orderVersion !== undefined && visible && !disabled) reloadRefunds();
  }, [orderVersion, caseID, visible, disabled, reloadRefunds]);
  const [snapshot, setSnapshot] = useState<{
    orderID: string;
    data: ReturnType<typeof transfersSchema.parse>;
  } | null>(null);
  const sourceDenied = denied(resource.error);
  if (sourceDenied && snapshot) setSnapshot(null);
  else if (
    !sourceDenied &&
    layered &&
    admin &&
    resource.data &&
    (snapshot?.orderID !== orderID || snapshot.data !== resource.data)
  )
    setSnapshot({ orderID, data: resource.data });
  if (layered && admin) {
    const data = sourceDenied
      ? null
      : (resource.data ??
        (snapshot?.orderID === orderID ? snapshot.data : null));
    const blocked = resource.loading || disabled || !!resource.error;
    const transfers = data?.transfers ?? [];
    const pending = transfers.filter(
      (record) => !["confirmed", "cancelled"].includes(record.state),
    );
    const past = transfers.filter((record) =>
      ["confirmed", "cancelled"].includes(record.state),
    );
    return (
      <section
        className="finance-refund-review"
        aria-label="Refund history"
        id={`order-refunds-${orderID}`}
      >
        <div className="order-section-heading">
          <h3 tabIndex={-1}>Refunds</h3>
          {/* The section's quiet Refresh reloads refunds; retry only on failure. */}
          {!!resource.error && (
            <Action
              variant="secondary"
              disabled={resource.loading || disabled}
              onClick={resource.reload}
            >
              Refresh refunds
            </Action>
          )}
        </div>
        <ErrorNotice error={resource.error} />
        {resource.loading && <p role="status">Checking refunds…</p>}
        {!!resource.error && data && (
          <p role="status">
            Your refund draft is kept. Refresh refunds before approving or
            submitting.
          </p>
        )}
        {data && (
          <>
            {pending.length === 0 && <p>No pending refund proposals.</p>}
            {pending.map((record) => (
              <TransferRecord
                key={`${record.id}:${String(record.version)}`}
                record={record}
                orderVersion={orderVersion}
                refreshing={blocked}
                admin
                owner={owner}
                reload={resource.reload}
                compactReview
                visible={visible}
              />
            ))}
            {hadCase && (
              <>
                <PhoneEditNote />
                <Disclosure
                  className="order-detail-disclosure"
                  id={`refund-proposal-${orderID}`}
                  summary="Propose another refund"
                  data-edit-entry
                >
                  <Proposal
                    orderID={orderID}
                    orderVersion={orderVersion}
                    caseID={caseID}
                    reload={resource.reload}
                    disabled={blocked || !visible}
                  />
                </Disclosure>
              </>
            )}
            <Disclosure
              className="order-detail-disclosure"
              summary={
                <>
                  Refund history · {past.length}{" "}
                  {past.length === 1 ? "record" : "records"}
                </>
              }
            >
              {past.length === 0 && (
                <p>No completed or cancelled refund proposals recorded.</p>
              )}
              {past.map((record) => (
                <TransferRecord
                  key={`${record.id}:${String(record.version)}`}
                  record={record}
                  orderVersion={orderVersion}
                  refreshing={blocked}
                  admin
                  owner={owner}
                  reload={resource.reload}
                  visible={visible}
                />
              ))}
            </Disclosure>
          </>
        )}
      </section>
    );
  }
  const contents = (
    <section aria-label="Refund history">
      {!compact && <h3>Refund history</h3>}
      <ErrorNotice error={resource.error} />
      {/* R-013: no standing Refresh; a retry only after a failed read. The
          history re-reads when the visitor returns to the page. */}
      {!!resource.error && (
        <Action
          variant="secondary"
          disabled={resource.loading}
          onClick={resource.reload}
        >
          Refresh refunds
        </Action>
      )}
      {!resource.data ? (
        resource.loading ? (
          <p role="status">Loading refunds…</p>
        ) : null
      ) : (
        <>
          {resource.data.transfers.length === 0 && (
            <p>No refund proposals or outgoing payments recorded.</p>
          )}
          {resource.data.transfers.map((record) => (
            <TransferRecord
              key={`${record.id}:${String(record.version)}`}
              record={record}
              orderVersion={orderVersion}
              refreshing={
                resource.loading ||
                (orderVersion !== undefined && (disabled || !!resource.error))
              }
              admin={admin}
              owner={owner}
              reload={resource.reload}
              visible={visible}
            />
          ))}
          {admin && caseID && (
            <Proposal
              orderID={orderID}
              orderVersion={orderVersion}
              caseID={caseID}
              reload={resource.reload}
              disabled={
                orderVersion !== undefined &&
                (resource.loading || disabled || !!resource.error || !visible)
              }
            />
          )}
        </>
      )}
    </section>
  );
  if (!compact || admin) return contents;
  const pending =
    resource.data?.transfers.filter(
      (record) => !["confirmed", "cancelled"].includes(record.state),
    ).length ?? 0;
  return (
    <div className="order-refund-summary">
      {pending > 0 && (
        <p role="status">
          {pending} refund {pending === 1 ? "is" : "are"} still open. Open
          Refund history for the status and any wallet credit offered to you.
        </p>
      )}
      {!!resource.error && <ErrorNotice error={resource.error} />}
      <Disclosure
        className="order-detail-disclosure"
        summary={
          <>
            Refund history
            {resource.data
              ? ` · ${String(resource.data.transfers.length)} ${resource.data.transfers.length === 1 ? "record" : "records"}`
              : ""}
          </>
        }
      >
        {contents}
      </Disclosure>
    </div>
  );
}
