import type { Transfer } from "./cases-model";
import { LocalTime } from "../ui/local-time";
import { separator } from "../ui/separators";
import { networkLabel } from "./routes";

export function ManualPayoutEvidence({
  record,
  summary = false,
}: {
  record: Transfer;
  summary?: boolean;
}) {
  const receipt = record.manual_receipt;
  if (!receipt) return null;
  const Heading = summary ? "h3" : "h4";
  return (
    <section
      aria-label={`Manual payout receipt ${record.id}${summary ? " (saved confirmation)" : ""}`}
      className="manual-payout-receipt"
    >
      <Heading>Payout completion recorded by staff</Heading>
      <p>
        PLAYORA staff confirmed an external crypto transfer. This record was not
        automatically verified by NOWPayments or the blockchain.
      </p>
      <dl>
        <dt>Seller received</dt>
        <dd>
          {/* AB2 (D1): only the amount and currency take the money style. */}
          <span className="money">
            {record.amount} {record.currency.toUpperCase()}
          </span>
          {separator}
          {networkLabel(record.network)}
        </dd>
        <dt>Confirmed destination</dt>
        <dd>
          {record.recipient.address}
          {record.recipient.memo ? ` · Memo: ${record.recipient.memo}` : ""}
        </dd>
        <dt>Transaction hash</dt>
        <dd>{receipt.transaction_hash}</dd>
        <dt>Transfer completed</dt>
        <dd>
          <LocalTime value={receipt.completed_at} />
        </dd>
        <dt>Recorded in PLAYORA</dt>
        <dd>
          <LocalTime value={receipt.recorded_at} />
        </dd>
      </dl>
      <p>
        Keep this receipt. Contact support from your submission if the transfer
        details or received amount do not match.
      </p>
    </section>
  );
}
