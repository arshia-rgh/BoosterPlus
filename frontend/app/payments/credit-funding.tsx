import { useI18n } from "../i18n/provider";
import { LocalTime } from "../ui/local-time";
import { separator } from "../ui/separators";
import type { CreditFunding } from "../wallet/model";
import "./finance.css";

/**
 * Staff only (#1076): how an order that used spending credit was paid, and the
 * owner's approval once its pay was credited. Without a booster it describes a
 * seller's payout.
 */
export function CreditFundingPanel({
  funding,
  booster,
  submission,
}: {
  funding: CreditFunding;
  booster?: string;
  /** The staff submission page: whether the payout there still waits. */
  submission?: "pending" | "closed";
}) {
  const { t, formatMoney } = useI18n("payments");
  // Inside a payout record the box is one level deeper.
  const Heading = booster === undefined && !submission ? "h4" : "h3";
  return (
    <section className="finance-panel credit-funding">
      <div className="finance-cell">
        <Heading>
          {booster === undefined
            ? t("creditFunding.buyerTitle", {
                defaultValue: "How the buyer paid for this order",
              })
            : t("creditFunding.customerTitle", {
                defaultValue: "How the customer paid for this order",
              })}
        </Heading>
        <p className="staff-small staff-muted finance-plain">
          {submission
            ? t("creditFunding.submissionNote", {
                defaultValue:
                  "PLAYORA got no cash for the spending credit, but pays the seller in cash. The seller doesn't see this.",
              })
            : booster === undefined
              ? t("creditFunding.sellerNote", {
                  defaultValue:
                    "PLAYORA got no cash for the spending credit, but pays the seller in cash.",
                })
              : t("creditFunding.boosterNote", {
                  defaultValue:
                    "PLAYORA got no cash for the spending credit, but pays {{name}} in cash.",
                  name: booster,
                })}
        </p>
      </div>
      <dl className={submission ? "sale-lines" : "staff-facts"}>
        {(
          [
            [
              t("creditFunding.spendingCredit", {
                defaultValue: "Spending credit",
              }),
              funding.credit_minor,
            ],
            [
              t("creditFunding.cash", { defaultValue: "Cash" }),
              funding.cash_minor,
            ],
            [
              t("creditFunding.orderTotal", { defaultValue: "Order total" }),
              funding.total_minor,
            ],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <span className="staff-money">{formatMoney(value)}</span>
            </dd>
          </div>
        ))}
      </dl>
      {submission === "pending" && (
        <p className="staff-small finance-plain">
          {t("creditFunding.onlyTheOwnerPayout", {
            defaultValue: "Only the owner can approve this payout.",
          })}
        </p>
      )}
      {funding.approval && (
        <div className="finance-cell staff-small">
          <strong>
            {t("creditFunding.approvedByTheOwner", {
              defaultValue: "Approved by the owner",
            })}
          </strong>
          <CreditApprovalLines approval={funding.approval} />
        </div>
      )}
    </section>
  );
}

/** The owner's reason, name and date. */
export function CreditApprovalLines({
  approval,
}: {
  approval: NonNullable<CreditFunding["approval"]>;
}) {
  return (
    <>
      <span className="staff-small">
        <bdi>{approval.reason}</bdi>
      </span>
      <span className="staff-small staff-subtle">
        <bdi>{approval.name}</bdi>
        {separator}
        <LocalTime value={approval.at} />
      </span>
    </>
  );
}
