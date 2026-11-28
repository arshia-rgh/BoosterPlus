import { Disclosure } from "../ui/primitives/disclosure";
import { useId } from "react";
import { Link } from "../portal-router";
import { maximumMinor } from "../resale/market-price";
import { usd } from "../wallet/model";
import type { Transfer } from "./cases-model";
import { TransferRecord } from "./refunds";
import "./cases.css";

/** A buyer refund paid into the PLAYORA wallet in USD. */
export function walletRefund(record: Transfer) {
  return (
    record.kind !== "seller_payout" &&
    record.network === "wallet" &&
    record.currency.toLowerCase() === "usd"
  );
}

/** Exact minor units of a wallet refund, or null when it is not exact cents. */
export function refundMinor(record: Transfer) {
  if (record.wallet_credit) return record.wallet_credit.amount_minor;
  return maximumMinor(record.amount.replace(/(\.\d{2})0+$/, "$1")) || null;
}

/** The sum of the live wallet refunds proposed under one case. */
export function caseRefundMinor(records: readonly Transfer[], caseID: string) {
  let total = 0n,
    found = false;
  for (const record of records) {
    if (record.case_id !== caseID || record.state === "cancelled") continue;
    if (!walletRefund(record)) continue;
    const minor = refundMinor(record);
    if (!minor) continue;
    total += BigInt(minor);
    found = true;
  }
  return found ? total.toString() : "";
}

export function refundChip(state: string) {
  if (state === "confirmed") return "Sent to your wallet";
  if (state === "cancelled") return "Cancelled";
  return "Waiting for approval";
}

function walletLink(record: Transfer) {
  return record.wallet_credit?.entry_id
    ? `/account/wallet?entry=${encodeURIComponent(record.wallet_credit.entry_id)}`
    : "/account/wallet";
}

function WalletRefundRow({ record }: { record: Transfer }) {
  const minor = refundMinor(record);
  const credit = record.wallet_credit;
  const sent = record.state === "confirmed";
  return (
    <li className="case-refund-row">
      <div className="case-refund-head">
        <strong>
          <span className="money">
            {minor ? usd(minor) : `USD ${record.amount}`}
          </span>{" "}
          to your wallet
        </strong>
        <span
          className="order-turn-chip"
          data-neutral={record.state === "cancelled" || undefined}
        >
          {refundChip(record.state)}
        </span>
      </div>
      {sent && (
        <>
          {credit && (
            <p>
              {usd(credit.cash_minor)} cash
              {credit.promo_minor !== "0"
                ? ` and ${usd(credit.promo_minor)} credit`
                : ""}{" "}
              back.
            </p>
          )}
          <Link to={walletLink(record)}>See it in your wallet</Link>
        </>
      )}
      <Disclosure className="order-detail-disclosure" summary="Refund terms">
        <p className="payment-policy">{record.terms}</p>
      </Disclosure>
    </li>
  );
}

/**
 * The customer's refunds, open and one row each. Earlier non-wallet records
 * keep their full record so any wallet-credit offer can still be accepted.
 */
export function CustomerRefunds({
  records,
  orderVersion,
  reload,
  refreshing,
  visible,
}: {
  records: readonly Transfer[];
  orderVersion: number | undefined;
  reload: () => void;
  refreshing: boolean;
  visible: boolean;
}) {
  const heading = useId();
  if (!records.length) return null;
  return (
    <section className="case-refunds" aria-labelledby={heading}>
      <h3 id={heading}>Refunds</h3>
      <ul className="case-refund-list">
        {records.map((record) =>
          walletRefund(record) ? (
            <WalletRefundRow key={record.id} record={record} />
          ) : (
            <li key={`${record.id}:${String(record.version)}`}>
              <TransferRecord
                record={record}
                orderVersion={orderVersion}
                admin={false}
                owner={false}
                reload={reload}
                refreshing={refreshing}
                compactReview
                visible={visible}
              />
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
