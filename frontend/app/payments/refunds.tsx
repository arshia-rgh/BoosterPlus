import { useRef, useState } from "react";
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
import { transferSchema, transfersSchema, type Transfer } from "./cases-model";
import { historySchema } from "./model";

import TransferHistory from "./transfer-history";
import { ManualPayoutEvidence } from "./manual-payout";
import { maximumMinor } from "../resale/market-price";
import { minorDisplay } from "../catalog/dynamic-form";
import "./workspace.css";
import { FieldValidation } from "../ui/form-validation";
import { boundedTextIssue, useEditorValidation } from "../ui/editor-validation";
import { refundProposalIssues } from "./transfer-validation";

export function TransferRecord({
  record,
  admin,
  owner,
  reload,
  refreshing,
}: {
  record: Transfer;
  admin: boolean;
  owner: boolean;
  reload: () => void;
  refreshing: boolean;
}) {
  const [reason, setReason] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [usd, setUSD] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [history, setHistory] = useState(false);
  const lock = useRef(false);
  const validation = useEditorValidation();
  const wallet =
    record.network === "wallet" && record.currency.toLowerCase() === "usd";
  const pending = ["recipient_pending", "verified"].includes(record.state);
  const seller = record.kind === "seller_payout";
  const conversion = record.wallet_conversion;
  const converted = !!conversion?.accepted_at;
  const credit = wallet
    ? record.amount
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
          { version: record.version, reason, code: "" },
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
  return (
    <FieldValidation value={validation.validation}>
      <article className="catalog-section transfer-record">
        <h3>
          {noun} · {record.amount} {record.currency.toUpperCase()} ·{" "}
          {destination}
        </h3>
        <p>{record.terms}</p>
        {record.seller_agreement && (
          <details>
            <summary>Accepted seller agreement</summary>
            <p>{record.seller_agreement.terms.proceeds_basis}</p>
            <p>{record.seller_agreement.terms.fees}</p>
            <p>{record.seller_agreement.terms.dispute_terms}</p>
          </details>
        )}
        {record.manual_receipt && <ManualPayoutEvidence record={record} />}
        {record.state === "confirmed" ? (
          wallet || converted ? (
            <>
              <p role="status">Credited to wallet · USD {credit}</p>
              {!admin && <Link to="/account/wallet">View wallet activity</Link>}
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
              Proposed wallet credit · USD{" "}
              {minorDisplay(conversion.amount_minor)}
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
        {pending &&
          admin &&
          (wallet || converted || record.may_convert || (owner && !seller)) && (
            <fieldset disabled={refreshing || busy}>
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
                    label={`I reviewed the eligibility and exact wallet credit of USD ${credit}`}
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
        {history && <TransferHistory record={record} admin={admin} />}
      </article>
    </FieldValidation>
  );
}

function Proposal({
  orderID,
  caseID,
  reload,
}: {
  orderID: string;
  caseID: string;
  reload: () => void;
}) {
  const history = useResource(
    `/admin/orders/${orderID}/payments`,
    historySchema,
  );
  const [receipt, setReceipt] = useState(""),
    [amount, setAmount] = useState(""),
    [terms, setTerms] = useState(""),
    [key, setKey] = useState(() => crypto.randomUUID()),
    [busy, setBusy] = useState(false),
    [pending, setPending] = useState(false),
    [error, setError] = useState<unknown>(null);
  const lock = useRef(false);
  const fields = useEditorValidation();
  async function propose() {
    if (lock.current || history.loading || !history.data) return;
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
        `/admin/cases/${caseID}/refunds`,
        { request_key: key, receipt_id: receipt, amount, terms },
        transferSchema,
      );
      setKey(crypto.randomUUID());
      setPending(false);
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
        <Action disabled={busy || history.loading} onClick={history.reload}>
          Refresh refund source evidence
        </Action>
        {history.loading && <p role="status">Checking refundable receipts…</p>}
        <fieldset disabled={busy || history.loading || !history.data}>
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
  caseID,
  admin,
  owner,
}: {
  orderID: string;
  caseID: string;
  admin: boolean;
  owner: boolean;
}) {
  const resource = useResource(
    `${admin ? "/admin" : ""}/orders/${orderID}/refunds`,
    transfersSchema,
  );
  return (
    <section aria-label="Refund history">
      <h3>Refund history</h3>
      <ErrorNotice error={resource.error} />
      <Action disabled={resource.loading} onClick={resource.reload}>
        Refresh refunds
      </Action>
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
              refreshing={resource.loading}
              admin={admin}
              owner={owner}
              reload={resource.reload}
            />
          ))}
          {admin && caseID && (
            <Proposal
              orderID={orderID}
              caseID={caseID}
              reload={resource.reload}
            />
          )}
        </>
      )}
    </section>
  );
}
