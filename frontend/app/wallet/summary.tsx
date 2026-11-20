import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { usd, type WalletBalance } from "./model";

export function SpendingCreditSummary({ balance }: { balance: WalletBalance }) {
  const { t, locale } = useI18n("wallet");
  if (balance.promo_available_minor === "0") return null;
  const categories = [
    [
      "shop",
      t("summary.shop", { defaultValue: "Shop" }),
      balance.eligible_promo_by_category.shop,
    ],
    [
      "accounts",
      t("summary.accounts", { defaultValue: "Accounts" }),
      balance.eligible_promo_by_category.accounts,
    ],
    [
      "boosting",
      t("summary.boosting", { defaultValue: "Boosting" }),
      balance.eligible_promo_by_category.boosting,
    ],
  ] as const;
  return (
    <div className="wallet-credit-summary">
      <h3>
        {t("summary.spendingCredit", {
          defaultValue: "{{amount}} spending credit",
          amount: usd(balance.promo_available_minor, locale),
        })}
      </h3>
      <p>
        {t("summary.usedBeforeCashForEligiblePurchasesSpending", {
          defaultValue:
            "Used before cash for eligible purchases. Spending credit cannot be withdrawn and has no expiry.",
        })}
      </p>
      <Disclosure
        className="wallet-credit-details"
        summary={t("summary.eligibleCategoriesAndSharedLimits", {
          defaultValue: "Eligible categories and shared limits",
        })}
      >
        <dl className="wallet-credit-categories">
          {categories
            .filter(([, , amount]) => amount !== "0")
            .map(([key, label, amount]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  {t("summary.upTo", {
                    defaultValue: "Up to {{amount}}",
                    amount: usd(amount, locale),
                  })}
                </dd>
              </div>
            ))}
        </dl>
        <p className="wallet-caption">
          {t("summary.categoriesMayShareTheSameCreditThese", {
            defaultValue:
              "Categories may share the same credit. These limits are not separate balances.",
          })}
        </p>
      </Disclosure>
    </div>
  );
}
