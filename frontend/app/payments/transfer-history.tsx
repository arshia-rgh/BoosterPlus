import { separator } from "../ui/separators";
import { networkLabel } from "./routes";
import { pillText } from "../ui/list-rows";
import { useEffect, useState } from "react";
import { LocalTime } from "../ui/local-time";
import { Link } from "../portal-router";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { transferHistorySchema, type Transfer } from "./cases-model";
import { minorDisplay } from "../catalog/dynamic-form";
import { walletAmount } from "./amount";

export default function TransferHistory({
  record,
  admin,
  orderVersion,
  refreshing = false,
  visible = true,
}: {
  record: Transfer;
  admin: boolean;
  orderVersion?: number | undefined;
  refreshing?: boolean;
  visible?: boolean;
}) {
  const [after, setAfter] = useState(0);
  const noun = record.kind === "seller_payout" ? "payouts" : "refunds";
  const resource = useResource(
    `${admin ? "/admin" : ""}/${noun}/${record.id}/history?after=${String(after)}`,
    transferHistorySchema,
  );
  const reloadHistory = resource.reload;
  useEffect(() => {
    if (orderVersion !== undefined && visible && !refreshing) reloadHistory();
  }, [orderVersion, visible, refreshing, reloadHistory]);
  return (
    <section aria-label="Transfer evidence and history">
      <h4>Transfer evidence and history</h4>
      <p>Transfer {record.id}.</p>
      <ErrorNotice error={resource.error} />
      <Action
        variant="secondary"
        onClick={resource.reload}
        disabled={resource.loading}
      >
        Refresh transfer evidence
      </Action>
      {resource.loading && <p role="status">Checking transfer evidence…</p>}
      {resource.data && (
        <>
          <ol className="case-timeline">
            {resource.data.events.map((event) => (
              <li key={event.version}>
                <strong>
                  Revision {event.version}
                  {separator}
                  {pillText(event.action)}
                </strong>
                <time dateTime={event.created_at}>
                  <LocalTime value={event.created_at} />
                </time>
                {event.snapshot ? (
                  <>
                    <p>
                      {/* AB1/AB2: amount in money style, then plain words. */}
                      <span className="money">
                        {event.snapshot.network === "wallet"
                          ? walletAmount(event.snapshot.amount)
                          : event.snapshot.amount}{" "}
                        {event.snapshot.currency.toUpperCase()}
                      </span>
                      {separator}
                      {networkLabel(event.snapshot.network)}
                      {separator}
                      {pillText(event.snapshot.state)}
                    </p>
                    {event.snapshot.wallet_credit && (
                      <p>
                        Actual wallet credit: USD{" "}
                        {minorDisplay(
                          event.snapshot.wallet_credit.amount_minor,
                        )}{" "}
                        · Cash: USD{" "}
                        {minorDisplay(event.snapshot.wallet_credit.cash_minor)}{" "}
                        · Restricted credit: USD{" "}
                        {minorDisplay(event.snapshot.wallet_credit.promo_minor)}
                        .
                      </p>
                    )}
                    {event.snapshot.seller_settlement?.decision_id && (
                      <p>
                        Reviewed seller payable: USD{" "}
                        {minorDisplay(
                          event.snapshot.seller_settlement.payable_minor,
                        )}
                        . Original accepted net: USD{" "}
                        {minorDisplay(
                          event.snapshot.seller_settlement.original_minor,
                        )}
                        .
                      </p>
                    )}
                    {event.snapshot.manual_receipt && (
                      <p className="payment-policy">
                        Staff-recorded transaction:{" "}
                        {event.snapshot.manual_receipt.transaction_hash} ·
                        Completed{" "}
                        <LocalTime
                          value={event.snapshot.manual_receipt.completed_at}
                        />
                        . Not automatically verified on-chain.
                      </p>
                    )}
                    <p className="payment-policy">
                      {event.snapshot.network === "wallet"
                        ? "Destination: PLAYORA wallet"
                        : event.snapshot.recipient.address
                          ? `Destination at this revision: ${event.snapshot.recipient.address}`
                          : "No destination confirmed at this revision."}
                      {event.snapshot.recipient.memo
                        ? ` · Memo: ${event.snapshot.recipient.memo}`
                        : ""}
                    </p>
                  </>
                ) : (
                  <p>
                    No destination snapshot was recorded for this historical
                    event.
                  </p>
                )}
              </li>
            ))}
          </ol>
          {after > 0 && (
            <Action
              onClick={() => {
                setAfter(0);
              }}
            >
              First transfer events
            </Action>
          )}
          {resource.data.next > 0 && (
            <Action
              onClick={() => {
                setAfter(resource.data?.next ?? 0);
              }}
            >
              More transfer events
            </Action>
          )}
          {record.manual_receipt && (
            <p>
              Manual completion is recorded by staff. No provider attempt is
              created for that external transfer.
            </p>
          )}
          {record.network !== "wallet" &&
            (!record.manual_receipt || resource.data.attempts.length > 0) && (
              <h4>Provider attempts</h4>
            )}
          {record.network !== "wallet" &&
            !record.manual_receipt &&
            !resource.data.attempts.length && (
              <p>No outgoing attempt recorded.</p>
            )}
          {resource.data.attempts.map((attempt) => (
            <article key={attempt.id}>
              <p>
                Attempt {attempt.id}
                {separator}
                {pillText(attempt.state)}
              </p>
              <p>
                {attempt.provider_id
                  ? `Provider reference ${attempt.provider_id}`
                  : "No provider reference confirmed."}
              </p>
              <p>
                Last matched provider check:{" "}
                {attempt.checked_at ? (
                  <LocalTime value={attempt.checked_at} />
                ) : (
                  "Not recorded"
                )}
              </p>
              {attempt.issue && (
                <p>
                  Evidence requires review: {attempt.issue.replaceAll("_", " ")}
                  .
                </p>
              )}
              {admin && attempt.provider_id && (
                <Link
                  to={`/admin/finance/reconcile?direction=outgoing&reference=${encodeURIComponent(attempt.provider_id)}`}
                >
                  Inspect outgoing reference {attempt.provider_id}
                </Link>
              )}
            </article>
          ))}
          {resource.data.more_attempts && (
            <p>
              Only the latest ten attempts are shown; earlier attempts remain in
              retained records.
            </p>
          )}
        </>
      )}
    </section>
  );
}
