import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import { earningsPageSchema, type Earnings } from "../earnings/model";
import { usd } from "../wallet/model";
import { Icon } from "../ui/icon";
import { moneyText } from "../ui/money-text";
import { transfersSchema, type Transfer } from "./cases-model";
import { refundMinor, walletRefund } from "./refund-rows";

type CaseRecord = { id: string; state: string; outcome: string };

function sum(records: readonly Transfer[]) {
  let total = 0n;
  for (const record of records) {
    const minor = walletRefund(record) ? refundMinor(record) : null;
    if (!minor) return `${record.currency.toUpperCase()} ${record.amount}`;
    total += BigInt(minor);
  }
  return usd(total.toString());
}

function Row({
  label,
  status,
  done = false,
  children,
}: {
  label: string;
  status: string;
  done?: boolean;
  children?: ReactNode;
}) {
  return (
    <li className="case-checklist-row" data-done={done || undefined}>
      <span className="case-checklist-label">{label}</span>
      <span className="case-checklist-status">
        {/* AC5: Done is the success status (icon and word); amounts are money. */}
        {done && <Icon name="check-circle" className="case-checklist-done" />}
        <span>{moneyText(status)}</span>
      </span>
      {children && <span className="case-checklist-action">{children}</span>}
    </li>
  );
}

function boosterRow(share: Earnings, many: boolean, primary: boolean) {
  const label = many
    ? `Booster pay · ${share.booster_name || "Booster"}`
    : "Booster pay";
  const link = `/admin/finance/booster-earnings/${share.id}`;
  if (share.released)
    return share.released.net_minor === "0" ? (
      <Row key={share.id} label={label} status="Closed with no pay" done />
    ) : (
      <Row
        key={share.id}
        label={label}
        status={`Paid ${usd(share.released.net_minor)}`}
        done
      />
    );
  if (share.final)
    return (
      <Row
        key={share.id}
        label={label}
        status={`Set to ${usd(share.agreement.net_minor)}, waiting for refund`}
      >
        <Link to={link}>Open booster pay</Link>
      </Row>
    );
  return (
    <Row key={share.id} label={label} status="Not set">
      <Link
        className={primary ? "button compact" : "button compact secondary"}
        to={link}
      >
        Set final pay
      </Link>
    </Row>
  );
}

/**
 * What staff still have to do after a cancellation: the case decision, the
 * customer refund, then the booster's final pay.
 */
export function AfterCancellation({
  orderID,
  orderState,
  cases,
  activeCaseID,
  revision,
  openCase,
  showRefunds,
}: {
  orderID: string;
  orderState: string;
  cases: readonly CaseRecord[];
  activeCaseID: string;
  revision: number;
  openCase: (id: string) => void;
  showRefunds: (propose: boolean) => void;
}) {
  const refunds = useResource(
    `/admin/orders/${orderID}/refunds`,
    transfersSchema,
  );
  const earnings = useResource(
    `/admin/finance/booster-earnings?after=&order_id=${encodeURIComponent(orderID)}`,
    earningsPageSchema,
  );
  const first = useRef(revision);
  const reloadRefunds = refunds.reload,
    reloadEarnings = earnings.reload;
  useEffect(() => {
    if (first.current === revision) return;
    first.current = revision;
    reloadRefunds();
    reloadEarnings();
  }, [revision, reloadRefunds, reloadEarnings]);
  const transfers = (refunds.data?.transfers ?? []).filter(
    (record) => record.kind !== "seller_payout",
  );
  const shown =
    orderState === "cancelled" ||
    cases.some((record) => record.outcome === "cancel") ||
    transfers.length > 0;
  if (!shown) return null;
  const live = transfers.filter((record) => record.state !== "cancelled");
  const pending = live.filter((record) => record.state !== "confirmed");
  const sent = live.filter((record) => record.state === "confirmed");
  const decision =
    cases.find((record) => record.state !== "closed") ??
    cases.find((record) => record.outcome === "cancel") ??
    cases[0];
  const shares = earnings.error ? [] : (earnings.data?.earnings ?? []);
  // One primary action: the first step still waiting on staff, in order.
  const caseOpen = !!decision && decision.state !== "closed";
  const refundOpen =
    !!refunds.data && !refunds.error && (pending.length > 0 || !sent.length);
  const refundPrimary = !caseOpen;
  const payPrimary = !caseOpen && !refundOpen;
  return (
    <section className="case-checklist" aria-label="After cancellation">
      <h3>After cancellation</h3>
      <ul>
        {decision &&
          (decision.state === "closed" ? (
            <Row label="Case decision" status="Done" done />
          ) : (
            <Row
              label="Case decision"
              status={
                decision.state === "decided"
                  ? "Waiting for the customer"
                  : "Not decided yet"
              }
            >
              <button
                type="button"
                className="button compact secondary"
                onClick={() => {
                  openCase(decision.id);
                }}
              >
                Open case
              </button>
            </Row>
          ))}
        {refunds.error ? (
          <Row label="Customer refund" status="We couldn't load refunds." />
        ) : !refunds.data ? (
          <Row label="Customer refund" status="Checking…" />
        ) : pending.length ? (
          <Row
            label="Customer refund"
            status={`${sum(pending)} waiting for approval`}
          >
            <button
              type="button"
              className={
                refundPrimary ? "button compact" : "button compact secondary"
              }
              onClick={() => {
                showRefunds(false);
              }}
            >
              Review refund
            </button>
          </Row>
        ) : sent.length ? (
          <Row label="Customer refund" status={`${sum(sent)} sent`} done />
        ) : (
          <Row label="Customer refund" status="Not proposed">
            {activeCaseID ? (
              <button
                data-edit-entry
                type="button"
                className={
                  refundPrimary ? "button compact" : "button compact secondary"
                }
                onClick={() => {
                  showRefunds(true);
                }}
              >
                Propose refund
              </button>
            ) : null}
          </Row>
        )}
        {shares.map((share) =>
          boosterRow(share, shares.length > 1, payPrimary),
        )}
      </ul>
    </section>
  );
}
