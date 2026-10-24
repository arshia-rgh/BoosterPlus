import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PriceRange } from "./price-range";
import type { PriceView } from "./price";

const discounted = (
  amount: string,
  old: string,
  percent: number,
): PriceView => ({
  currency: "USD",
  amount_minor: amount,
  original_minor: old,
  discount: {
    percent_off: percent,
    amount_off_minor: String(BigInt(old) - BigInt(amount)),
    token: "fixture",
  },
});

it("preserves a bold currency-specific range with no From label", () => {
  render(
    <PriceRange
      prices={[
        { currency: "USD", amount_minor: "200" },
        { currency: "USD", amount_minor: "100" },
        { currency: "EUR", amount_minor: "150" },
      ]}
    />,
  );
  expect(screen.getByText("USD 1.00 – 2.00").tagName).toBe("STRONG");
  expect(screen.getByText("EUR 1.50")).toBeVisible();
  expect(screen.queryByText(/From/)).not.toBeInTheDocument();
});
it("pairs a uniform discount range with the exact same original endpoints", () => {
  const { container } = render(
    <PriceRange
      prices={[discounted("800", "1000", 20), discounted("1600", "2000", 20)]}
    />,
  );
  expect(screen.getByText(/USD 8.00 – 16.00/)).toBeVisible();
  expect(container.querySelector("s")).toHaveTextContent("USD 10.00 – 20.00");
  expect(screen.getAllByText("20% off")).toHaveLength(1);
});
it("keeps mixed/reordered price originals with their own endpoint", () => {
  const { container } = render(
    <PriceRange
      prices={[discounted("900", "1000", 10), discounted("800", "2000", 60)]}
    />,
  );
  expect(screen.getByText("Lowest option").parentElement).toHaveTextContent(
    "USD 8.00",
  );
  expect(screen.getByText("Lowest option").parentElement).toHaveTextContent(
    "USD 20.00",
  );
  expect(screen.getByText("Highest option").parentElement).toHaveTextContent(
    "USD 10.00",
  );
  expect(container).not.toHaveTextContent("USD 10.00 – 20.00");
});
it("does not invent an original price for tied totals with different references", () => {
  const { container } = render(
    <PriceRange
      prices={[discounted("800", "1000", 20), discounted("800", "2000", 60)]}
    />,
  );
  expect(screen.getByText("USD 8.00")).toBeVisible();
  expect(screen.getByText("Discount varies by option")).toBeVisible();
  expect(container.querySelector("s")).toBeNull();
});
it("uses a single price unit for identical options without duplicating badges", () => {
  render(
    <PriceRange
      prices={[discounted("800", "1000", 20), discounted("800", "1000", 20)]}
    />,
  );
  expect(screen.getAllByText("20% off")).toHaveLength(1);
  expect(screen.queryByText("Lowest option")).not.toBeInTheDocument();
});

it("keeps tiny reductions in a matching range without rounding them to no discount", () => {
  const { container } = render(
    <PriceRange
      prices={[discounted("100", "101", 0), discounted("999", "1000", 0)]}
    />,
  );
  expect(container).toHaveTextContent("USD 1.00 – 9.99");
  expect(container.querySelector("s")).toHaveTextContent("USD 1.01 – 10.00");
  expect(screen.getAllByText("<1% off")).toHaveLength(1);
  expect(container).not.toHaveTextContent("0% off");
});

it("never gives a zero-saving option an original or badge in a mixed range", () => {
  const { container } = render(
    <PriceRange
      prices={[discounted("100", "101", 0), discounted("1000", "1000", 0)]}
    />,
  );
  expect(
    screen.getByText("Highest option").parentElement?.querySelector("s"),
  ).toBeNull();
  expect(container.querySelectorAll(".ui-price-off")).toHaveLength(1);
});
