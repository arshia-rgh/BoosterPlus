import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { Agreement } from "./parts";
import type { Commercial } from "./model";

// Round 13 (M4): a quote's headline price is money, so champagne. The plain
// price takes it from `.order-agreement > .package-price` (CSS, checked in
// the build); a discounted one renders DiscountedPrice in the champagne tone.
const quote: Commercial = {
  quote_id: "synthetic-quote",
  revision: 1,
  currency: "USD",
  subtotal_minor: "6250",
  amount_minor: "6250",
  lines: [],
  scope: "Synthetic custom boost",
  reason: "Quoted for review.",
  delivery_min_hours: 24,
  delivery_max_hours: 72,
  expires_at: "2099-01-01T00:00:00Z",
  terms_version: "synthetic-terms-v1",
};

it("shows a discounted quote's headline price in the champagne tone", () => {
  const { container } = render(
    <MemoryRouter>
      <Agreement
        data={{
          ...quote,
          price_adjustment: {
            percent_off: 10,
            original_minor: "6945",
            amount_off_minor: "695",
          },
        }}
      />
    </MemoryRouter>,
  );
  const price = container.querySelector(".order-agreement > .package-price");
  expect(price?.querySelector(".ui-price")).toHaveAttribute(
    "data-tone",
    "champagne",
  );
});

it("keeps a plain quote's headline price in .package-price, from the real amount", () => {
  const { container } = render(
    <MemoryRouter>
      <Agreement data={quote} />
    </MemoryRouter>,
  );
  expect(
    container.querySelector(".order-agreement > .package-price"),
  ).toHaveTextContent("USD 62.50");
});
