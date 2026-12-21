import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Disclosure } from "../ui/primitives/disclosure";
import { usd, type WalletBalance } from "./model";

/** `level` follows the page: 2 straight under the page h1 (customer wallet,
    R-015), 3 inside a panel with its own h2. The h2 keeps the h3 look (D2). */
export function SpendingCreditSummary({
  balance,
  level = 3,
  detailsOnly = false,
}: {
  balance: WalletBalance;
  level?: 2 | 3;
  /** Only the eligible-categories disclosure (the Wallet board, card #569). */
  detailsOnly?: boolean;
}) {
  const { t, i18n, locale } = useI18n("wallet");
  const Heading = level === 2 ? "h2" : "h3";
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
  const details = (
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
                <Trans
                  i18n={i18n}
                  t={t}
                  i18nKey="summary.upTo"
                  defaults="Up to <money>{{amount}}</money>"
                  values={{ amount: usd(amount, locale) }}
                  components={{ money: <span className="money" /> }}
                />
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
  );
  if (detailsOnly) return details;
  return (
    <div className="wallet-credit-summary">
      <Heading className={level === 2 ? "section-heading" : undefined}>
        <Trans
          i18n={i18n}
          t={t}
          i18nKey="summary.spendingCredit"
          defaults="<money>{{amount}}</money> spending credit"
          values={{ amount: usd(balance.promo_available_minor, locale) }}
          components={{ money: <span className="money" /> }}
        />
      </Heading>
      <p>
        {t("summary.usedBeforeCashForEligiblePurchasesSpending", {
          defaultValue:
            "Used before cash for eligible purchases. Spending credit cannot be withdrawn and has no expiry.",
        })}
      </p>
      {details}
    </div>
  );
}
