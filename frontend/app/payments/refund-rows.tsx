import type { Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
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

export function refundChip(state: string, t?: Translator) {
  if (state === "confirmed")
    return t
      ? t("payments:refundRows.sentToWallet", {
          defaultValue: "Sent to your wallet",
        })
      : "Sent to your wallet";
  if (state === "cancelled")
    return t
      ? t("payments:refundRows.cancelled", { defaultValue: "Cancelled" })
      : "Cancelled";
  return t
    ? t("payments:refundRows.waitingForApproval", {
        defaultValue: "Waiting for approval",
      })
    : "Waiting for approval";
}

function walletLink(record: Transfer) {
  return record.wallet_credit?.entry_id
    ? `/account/wallet?entry=${encodeURIComponent(record.wallet_credit.entry_id)}`
    : "/account/wallet";
}

function WalletRefundRow({ record }: { record: Transfer }) {
  const { t, i18n, locale } = useI18n("payments");
  const minor = refundMinor(record);
  const credit = record.wallet_credit;
  const sent = record.state === "confirmed";
  return (
    <li className="case-refund-row">
      <div className="case-refund-head">
        <strong>
          <Trans
            i18n={i18n}
            t={t}
            i18nKey="payments:refundRows.toYourWalletRich"
            defaults="<amount/> to your wallet"
            values={{}}
            components={{
              amount: (
                <span className="money">
                  {minor ? usd(minor, locale) : `USD ${record.amount}`}
                </span>
              ),
            }}
          />
        </strong>
        <span
          className="order-turn-chip"
          data-neutral={record.state === "cancelled" || undefined}
        >
          {refundChip(record.state, t)}
        </span>
      </div>
      {sent && (
        <>
          {credit && (
            <p>
              {credit.promo_minor !== "0"
                ? t("refundRows.cashAndCreditBack", {
                    defaultValue: "{{cash}} cash and {{credit}} credit back.",
                    cash: usd(credit.cash_minor, locale),
                    credit: usd(credit.promo_minor, locale),
                  })
                : t("refundRows.cashBackOnly", {
                    defaultValue: "{{cash}} cash back.",
                    cash: usd(credit.cash_minor, locale),
                  })}
            </p>
          )}
          <Link to={walletLink(record)}>
            {t("refundRows.seeItInYourWallet", {
              defaultValue: "See it in your wallet",
            })}
          </Link>
        </>
      )}
      <Disclosure
        className="order-detail-disclosure"
        summary={t("refundRows.refundTerms", { defaultValue: "Refund terms" })}
      >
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
  const { t } = useI18n("payments");
  const heading = useId();
  if (!records.length) return null;
  return (
    <section className="case-refunds" aria-labelledby={heading}>
      <h3 id={heading}>
        {t("refundRows.refunds", { defaultValue: "Refunds" })}
      </h3>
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
