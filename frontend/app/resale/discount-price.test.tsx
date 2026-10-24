import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { BuyerBreakdown } from "./commission-fields";
import type { PublicListing } from "./model";

const commission = {
  version: "account_commission_v1" as const,
  base_minor: "20000",
  fee_minor: "1000",
  total_minor: "21000",
};
it("adds the discount line and strikes the regular total from server facts", () => {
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
  const { container } = render(
    <BuyerBreakdown price={commission} listing={listing} />,
  );
  expect(container).toHaveTextContent(
    "Account priceUSD 200.00Buyer commission (5%)USD 10.00Discount (10%)−USD 21.00Total to payOriginal total USD 210.00 USD 189.00",
  );
});
it("keeps the plain breakdown without a discount", () => {
  const { container } = render(<BuyerBreakdown price={commission} />);
  expect(container).toHaveTextContent(
    "Account priceUSD 200.00Buyer commission (5%)USD 10.00Total to payUSD 210.00",
  );
  expect(container.querySelector("s")).toBeNull();
});
