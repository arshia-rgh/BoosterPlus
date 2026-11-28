import { Disclosure } from "../ui/primitives/disclosure";
import { usd, type WalletBalance } from "./model";

/** `level` follows the page: 2 straight under the page h1 (customer wallet,
    R-015), 3 inside a panel with its own h2. The h2 keeps the h3 look (D2). */
export function SpendingCreditSummary({
  balance,
  level = 3,
}: {
  balance: WalletBalance;
  level?: 2 | 3;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  if (balance.promo_available_minor === "0") return null;
  const categories = [
    ["shop", "Shop", balance.eligible_promo_by_category.shop],
    ["accounts", "Accounts", balance.eligible_promo_by_category.accounts],
    ["boosting", "Boosting", balance.eligible_promo_by_category.boosting],
  ] as const;
  return (
    <div className="wallet-credit-summary">
      <Heading className={level === 2 ? "section-heading" : undefined}>
        <span className="money">{usd(balance.promo_available_minor)}</span>{" "}
        spending credit
      </Heading>
      <p>
        Used before cash for eligible purchases. Spending credit cannot be
        withdrawn and has no expiry.
      </p>
      <Disclosure
        className="wallet-credit-details"
        summary="Eligible categories and shared limits"
      >
        <dl className="wallet-credit-categories">
          {categories
            .filter(([, , amount]) => amount !== "0")
            .map(([key, label, amount]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>
                  Up to <span className="money">{usd(amount)}</span>
                </dd>
              </div>
            ))}
        </dl>
        <p className="wallet-caption">
          Categories may share the same credit. These limits are not separate
          balances.
        </p>
      </Disclosure>
    </div>
  );
}
