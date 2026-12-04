import { useI18n } from "../i18n/provider";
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
  const { t } = useI18n("payments");
  const receipt = record.manual_receipt;
  if (!receipt) return null;
  const Heading = summary ? "h3" : "h4";
  return (
    <section
      aria-label={t("manualPayout.manualPayoutReceipt", {
        defaultValue: "Manual payout receipt {{id}}{{value}}",
        id: record.id,
        value: summary
          ? t("manualPayout.savedConfirmation", {
              defaultValue: " (saved confirmation)",
            })
          : "",
      })}
      className="manual-payout-receipt"
    >
      <Heading>
        {t("manualPayout.payoutCompletionRecordedByStaff", {
          defaultValue: "Payout completion recorded by staff",
        })}
      </Heading>
      <p>
        {t("manualPayout.pLAYORAStaffConfirmedAnExternalCryptoTransfer", {
          defaultValue:
            "PLAYORA staff confirmed an external crypto transfer. This record was not automatically verified by NOWPayments or the blockchain.",
        })}
      </p>
      <dl>
        <dt>
          {t("manualPayout.sellerReceived", {
            defaultValue: "Seller received",
          })}
        </dt>
        <dd>
          {/* AB2 (D1): only the amount and currency take the money style. */}
          <span className="money">
            {record.amount} {record.currency.toUpperCase()}
          </span>
          {separator}
          {networkLabel(record.network)}
        </dd>
        <dt>
          {t("manualPayout.confirmedDestination", {
            defaultValue: "Confirmed destination",
          })}
        </dt>
        <dd>
          {record.recipient.address}
          {record.recipient.memo
            ? t("manualPayout.memoValue", {
                defaultValue: " \u00b7 Memo: {{memo}}",
                memo: record.recipient.memo,
              })
            : ""}
        </dd>
        <dt>
          {t("manualPayout.transactionHash", {
            defaultValue: "Transaction hash",
          })}
        </dt>
        <dd>
          <bdi dir="ltr">{receipt.transaction_hash}</bdi>
        </dd>
        <dt>
          {t("manualPayout.transferCompleted", {
            defaultValue: "Transfer completed",
          })}
        </dt>
        <dd>
          <LocalTime value={receipt.completed_at} />
        </dd>
        <dt>
          {t("manualPayout.recordedInPLAYORA", {
            defaultValue: "Recorded in PLAYORA",
          })}
        </dt>
        <dd>
          <LocalTime value={receipt.recorded_at} />
        </dd>
      </dl>
      <p>
        {t("manualPayout.keepThisReceiptContactSupportFromYour", {
          defaultValue:
            "Keep this receipt. Contact support from your submission if the transfer details or received amount do not match.",
        })}
      </p>
    </section>
  );
}
