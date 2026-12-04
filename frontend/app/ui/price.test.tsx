import { SUPPORTED_LOCALES } from "../i18n/locale";
import { createFormatters } from "../i18n/format";
import { I18nProvider } from "../i18n/provider";
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import {
  CurrencyAmount,
  DiscountedPrice,
  PriceLines,
  discountOptionLabel,
  money,
  type PriceView,
} from "./price";

const sale: PriceView = {
  currency: "USD",
  amount_minor: "4050",
  original_minor: "4500",
  discount: {
    percent_off: 10,
    amount_off_minor: "450",
    ends_at: "2026-10-26T23:59:00Z",
    token: "d:00000000-0000-4000-8000-000000000001:1",
  },
};

it("reads new price, original and badge in order with hidden labels", () => {
  const { container } = render(
    <DiscountedPrice price={sale} size="hero" showSaving showEnds />,
  );
  const price = container.querySelector(".ui-price");
  expect(price).toHaveTextContent(
    /^Discounted price, USD 40\.50Original price USD 45\.00−10%You save USD 4\.50Discount ends/,
  );
  expect(container.querySelector("s")).toHaveTextContent(
    "Original price USD 45.00",
  );
  expect(screen.getByText("−10%")).toHaveClass("ui-price-off", "badge");
  expect(screen.getByText("−10%")).toHaveAttribute("data-kind", "discount");
});

it("keeps today's layout when there is no discount", () => {
  const { container } = render(
    <DiscountedPrice price={{ currency: "USD", amount_minor: "4500" }} />,
  );
  expect(container.querySelector(".ui-price")).toHaveTextContent("USD 45.00");
  expect(container.querySelector("s")).toBeNull();
  expect(screen.queryByText(/−(\d+|<1)%/)).toBeNull();
});

it("never shows a strike-through or end date it was not given", () => {
  const { container } = render(
    <DiscountedPrice
      price={{ ...sale, original_minor: undefined }}
      showSaving
      showEnds
    />,
  );
  expect(container.querySelector("s")).toBeNull();
  expect(screen.queryByText(/You save/)).toBeNull();
  render(
    <DiscountedPrice
      price={{
        ...sale,
        discount: {
          percent_off: 10,
          amount_off_minor: "450",
          token: "t",
        },
      }}
      showEnds
    />,
  );
  expect(screen.queryByText(/Discount ends/)).toBeNull();
});

it("spells the discount out in option text and formats exact minor units", () => {
  expect(discountOptionLabel("Solo queue", sale)).toBe(
    "Solo queue · USD 40.50 (−10%, was USD 45.00)",
  );
  expect(
    discountOptionLabel("Duo", { currency: "USD", amount_minor: "8000" }),
  ).toBe("Duo · USD 80.00");
  expect(money("USD", "-1125")).toBe("−USD 11.25");
});

it("marks discount lines and strikes the regular total", () => {
  const { container } = render(
    <PriceLines
      currency="USD"
      lines={[
        { key: "package", label: "Mythic", amount_minor: "4500" },
        { key: "discount", label: "Discount (10%)", amount_minor: "-450" },
      ]}
      totalLabel="Agreed price"
      total="4050"
      struck="4500"
    />,
  );
  expect(
    container.querySelector('.ui-price-lines > [data-kind="discount"]'),
  ).toHaveTextContent("Discount (10%)−USD 4.50");
  expect(container.querySelector('[data-kind="total"]')).toHaveTextContent(
    "Agreed priceOriginal total USD 45.00USD 40.50",
  );
});

it("does not advertise a zero saving and stays valid inside text", () => {
  const { container } = render(
    <p>
      Price{" "}
      <DiscountedPrice
        price={{
          ...sale,
          amount_minor: "4500",
          discount: { percent_off: 10, token: "t", amount_off_minor: "0" },
        }}
        size="inline"
      />
    </p>,
  );
  expect(container.querySelectorAll("p")).toHaveLength(1);
  expect(container.querySelector("s")).toBeNull();
  expect(container.querySelector(".ui-price-off")).toBeNull();
});

it("uses the saved percentage beside the saved total", () => {
  const { container } = render(
    <PriceLines
      currency="USD"
      lines={[
        { key: "discount", label: "Discount (10%)", amount_minor: "-450" },
      ]}
      totalLabel="Accepted price"
      total="4050"
      struck="4500"
      percent={10}
    />,
  );
  expect(container.querySelector('[data-kind="total"]')).toHaveTextContent(
    "Original total USD 45.00USD 40.50−10%",
  );
  // One discount line in the breakdown (the total's badge is a Badge, §6.6).
  expect(
    container.querySelectorAll('.ui-price-lines > [data-kind="discount"]'),
  ).toHaveLength(1);
  expect(
    container.querySelector('[data-kind="total"] .badge[data-kind="discount"]'),
  ).toHaveTextContent("−10%");
});

it.each([
  ["100", "101"],
  ["999", "1000"],
])(
  "preserves a positive cent saving from %s to %s below one percent",
  (amount, original) => {
    const tiny: PriceView = {
      currency: "USD",
      amount_minor: amount,
      original_minor: original,
      discount: { percent_off: 0, amount_off_minor: "1", token: "tiny" },
    };
    const { container } = render(<DiscountedPrice price={tiny} showSaving />);
    expect(container.querySelector("s")).toHaveTextContent(
      money("USD", original),
    );
    expect(screen.getByText("−<1%")).toBeVisible();
    expect(screen.getByText("You save USD 0.01")).toBeVisible();
    expect(discountOptionLabel("Option", tiny)).toContain("(−<1%, was USD");
    expect(container).not.toHaveTextContent("−0%");
  },
);

it("shows a saved below-one-percent line and one adjacent total badge", () => {
  const { container } = render(
    <PriceLines
      currency="USD"
      lines={[{ key: "discount", label: "Discount", amount_minor: "-1" }]}
      totalLabel="Agreed price"
      total="100"
      struck="101"
      percent={0}
    />,
  );
  expect(screen.getByText("Discount (<1%)")).toBeVisible();
  expect(container.querySelector('[data-kind="total"]')).toHaveTextContent(
    "Original total USD 1.01USD 1.00−<1%",
  );
  expect(screen.getAllByText("−<1%")).toHaveLength(1);
});

it.each(SUPPORTED_LOCALES)(
  "keeps the exact price and a currency wrap opportunity in %s",
  (locale) => {
    const price = (minor: string) => (
      <I18nProvider locale={locale} resources={{}}>
        <CurrencyAmount currency="EUR" amount={minor} />
      </I18nProvider>
    );
    const { container, rerender } = render(price("-1"));
    for (const minor of ["-1", "-900719925474099312345", "0", "123456"]) {
      rerender(price(minor));
      expect(container.textContent).toBe(
        createFormatters(locale)
          .formatMoney(minor, "EUR")
          .replace(/(EUR)\s+|\s+(EUR)/gu, (_, before: string | undefined) =>
            before ? "EUR " : " EUR",
          ),
      );
      const display = container.querySelector("bdi");
      expect(
        display?.childNodes[1]?.textContent === " " ||
          display?.children[1]?.tagName === "WBR",
      ).toBe(true);
      expect(container.querySelector(".ui-money-currency")).toHaveTextContent(
        "EUR",
      );
      expect(container.querySelector(".ui-money-number")).not.toHaveTextContent(
        "EUR",
      );
    }
  },
);
