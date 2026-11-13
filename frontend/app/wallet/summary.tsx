import { Disclosure } from "../ui/primitives/disclosure";
import { usd, type WalletBalance } from "./model";

export function SpendingCreditSummary({ balance }: { balance: WalletBalance }) {
  if (balance.promo_available_minor === "0") return null;
  const categories = [
    ["shop", "Shop", balance.eligible_promo_by_category.shop],
    ["accounts", "Accounts", balance.eligible_promo_by_category.accounts],
    ["boosting", "Boosting", balance.eligible_promo_by_category.boosting],
  ] as const;
  return (
    <div className="wallet-credit-summary">
      <h3>{usd(balance.promo_available_minor)} spending credit</h3>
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
                <dd>Up to {usd(amount)}</dd>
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
