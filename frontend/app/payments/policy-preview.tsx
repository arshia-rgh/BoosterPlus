import { useI18n } from "../i18n/provider";
import { getRemedyLabels, remedyText, type Policy } from "./model";
export default function PolicyPreview({ policy }: { policy: Policy }) {
  const { t } = useI18n("payments");
  const remedies = policy.remedies;
  return (
    <div className="payment-policy-preview">
      <h4>{policy.label}</h4>
      <p className="payment-policy">{policy.text}</p>
      <dl className="account-attributes">
        <div>
          <dt>
            {t("policyPreview.orderCurrencies", {
              defaultValue: "Order currencies",
            })}
          </dt>
          <dd>{policy.currencies.join(", ")}</dd>
        </div>
        {policy.method === "wallet" ? (
          <div>
            <dt>
              {t("policyPreview.paymentMethod", {
                defaultValue: "Payment method",
              })}
            </dt>
            <dd>
              {t("policyPreview.availablePLAYORAWalletFunds", {
                defaultValue: "Available PLAYORA wallet funds",
              })}
            </dd>
          </div>
        ) : (
          <>
            <div>
              <dt>
                {t("policyPreview.processingFeesPaidBy", {
                  defaultValue: "Processing fees paid by",
                })}
              </dt>
              <dd>
                {policy.fee_mode === "merchant"
                  ? "PLAYORA"
                  : policy.fee_mode === "customer"
                    ? t("policyPreview.customer", { defaultValue: "Customer" })
                    : t("policyPreview.notSet", { defaultValue: "Not set" })}
              </dd>
            </div>
            <div>
              <dt>
                {t("policyPreview.exchangeRate", {
                  defaultValue: "Exchange rate",
                })}
              </dt>
              <dd>
                {policy.rate_mode ||
                  t("policyPreview.notSet", { defaultValue: "Not set" })}
              </dd>
            </div>
          </>
        )}
        <div>
          <dt>
            {t("policyPreview.localCheckoutWindow", {
              defaultValue: "Local checkout window",
            })}
          </dt>
          <dd>
            {t("policyPreview.minutes", {
              defaultValue: "{{windowMinutes, number}} minutes",
              windowMinutes: policy.window_minutes,
            })}
          </dd>
        </div>
      </dl>
      <p>
        {policy.method === "wallet"
          ? t("policyPreview.payFromYourWalletInUSDNOWPayments", {
              defaultValue:
                "Pay from your wallet in USD. NOWPayments handles wallet top-ups.",
            })
          : t("policyPreview.thisAgreementDescribesDirectCryptoCheckout", {
              defaultValue: "This agreement describes direct crypto checkout.",
            })}
      </p>
      {remedies && (
        <>
          <h4>
            {t("policyPreview.serviceRemediesAndAppealTerms", {
              defaultValue: "Service remedies and appeal terms",
            })}
          </h4>
          <dl>
            {getRemedyLabels(t).map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd className="payment-policy">{remedyText(remedies, key)}</dd>
              </div>
            ))}
          </dl>
          <p>
            {t("policyPreview.disputeWindowHoursAppealWindowHoursMaximum", {
              defaultValue:
                "Dispute window: {{disputeHours, number}} hours. Appeal window: {{appealHours, number}} hours. Maximum appeals: {{maxAppeals, number}}.",
              disputeHours: remedies.dispute_hours,
              appealHours: remedies.appeal_hours,
              maxAppeals: remedies.max_appeals,
            })}
          </p>
        </>
      )}
    </div>
  );
}
