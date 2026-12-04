import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { balanceSchema } from "./model";
import { SpendingCreditSummary } from "./summary";
it("shows one shared credit total while explaining overlapping category limits", () => {
  const balance = balanceSchema.parse({
    available_minor: "1000",
    held_minor: "0",
    frozen: false,
    promo_available_minor: "500",
    eligible_promo_by_category: { shop: "0", accounts: "500", boosting: "500" },
  });
  render(<SpendingCreditSummary balance={balance} />);
  const heading = screen.getByRole("heading", {
    name: "USD 5.00 spending credit",
  });
  expect(heading).toBeVisible();
  expect(heading.querySelector(".money")).toHaveTextContent(/^USD 5\.00$/);
  expect(
    screen.getByText(/cannot be withdrawn and has no expiry/),
  ).toBeVisible();
  expect(
    screen.getByText(/These limits are not separate balances/),
  ).not.toBeVisible();
  fireEvent.click(screen.getByText("Eligible categories and shared limits"));
  const limits = screen.getAllByRole("definition");
  expect(limits).toHaveLength(2);
  for (const limit of limits) {
    expect(limit).toHaveTextContent(/^Up to USD 5\.00$/);
    expect(limit.querySelector(".money")).toHaveTextContent(/^USD 5\.00$/);
  }
  expect(
    screen.getByText(/These limits are not separate balances/),
  ).toBeVisible();
  expect(
    screen.getByText(/cannot be withdrawn and has no expiry/),
  ).toBeVisible();
  expect(
    screen.queryByText("USD 10.00 spending credit"),
  ).not.toBeInTheDocument();
});
