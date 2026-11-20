import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { BuyerBreakdown } from "./commission-fields";
import type { PublicListing } from "./model";

const commission = {
  version: "account_commission_v1" as const,
  base_minor: "20000",
  fee_minor: "1000",
  total_minor: "21000",
};
const listing = {
  price: {
    currency: "USD",
    amount_minor: "18900",
    original_minor: "21000",
    discount: { percent_off: 10, amount_off_minor: "2100", token: "t" },
  },
  price_breakdown: {
    base_minor: "20000",
    fee_minor: "1000",
    total_minor: "18900",
    discount_minor: "2000",
    discounted_base_minor: "18000",
    discounted_fee_minor: "900",
    original_total_minor: "21000",
    saving_minor: "2100",
  },
} as unknown as PublicListing;
it("uses the discounted base and fee, with overall savings shown once", () => {
  const { container } = render(
    <BuyerBreakdown price={commission} listing={listing} />,
  );
  expect(container).toHaveTextContent(
    "BaseOriginal base USD 200.00 USD 180.00PLAYORA fee (5%)USD 9.00Savings included (10%)USD 21.00TotalOriginal total USD 210.00 USD 189.00",
  );
});
it.each([false, true])(
  "subtracts one total discount for legacy price components (breakdown=%s)",
  (breakdown) => {
    const legacy = structuredClone(listing);
    if (breakdown && legacy.price_breakdown) {
      delete legacy.price_breakdown.discounted_fee_minor;
      delete legacy.price_breakdown.discounted_base_minor;
    } else {
      delete legacy.price_breakdown;
    }
    const { container } = render(
      <BuyerBreakdown price={commission} listing={legacy} />,
    );
    expect(container).toHaveTextContent(
      "Base before discountUSD 200.00PLAYORA fee before discount (5%)USD 10.00Discount (10%)−USD 21.00TotalOriginal total USD 210.00 USD 189.00",
    );
  },
);
it("keeps the plain breakdown without a discount", () => {
  const { container } = render(<BuyerBreakdown price={commission} />);
  expect(container).toHaveTextContent(
    "BaseUSD 200.00PLAYORA fee (5%)USD 10.00TotalUSD 210.00",
  );
  expect(container.querySelector("s")).toBeNull();
});

it("formats the original price and savings percentage in the buyer's language", async () => {
  const { container } = render(
    <I18nProvider locale="fr" resources={await loadResources("fr", ["resale"])}>
      <BuyerBreakdown price={commission} listing={listing} />
    </I18nProvider>,
  );
  expect(container.querySelector("s")?.textContent).toContain(
    new Intl.NumberFormat("fr", {
      style: "currency",
      currency: "USD",
      currencyDisplay: "code",
    }).format(200),
  );
  expect(
    container.querySelector(".account-discount-line dt")?.textContent,
  ).toContain(new Intl.NumberFormat("fr", { style: "percent" }).format(0.1));
});
