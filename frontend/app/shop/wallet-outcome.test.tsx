import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { RefundDecision } from "./refund-decision";
import { CustomerFinancialOutcome } from "./wallet-refund";
const quote = {
  user_id: "buyer",
  remaining_minor: "1234",
  credited_minor: "0",
  total_refunded_minor: "0",
  remaining_cash_minor: "734",
  remaining_promo_minor: "500",
  refunded_cash_minor: "0",
  refunded_promo_minor: "0",
  financial_status: "none" as const,
  review_token: "token1",
  last_refund_at: null,
};
it("keeps an unchanged total unselected after its reviewed source split changes", () => {
  const change = vi.fn();
  render(
    <RefundDecision
      quote={{ ...quote, review_token: "token2" }}
      selected="1234"
      selectedToken="token1"
      change={change}
      refresh={vi.fn()}
    />,
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Review it and select the credit again",
  );
  fireEvent.click(screen.getByRole("checkbox"));
  expect(change).toHaveBeenCalledWith("1234", "token2");
});
it("explains a deliberate no-refund outcome and preserves separate cash/credit figures after approval", () => {
  const view = render(
    <MemoryRouter>
      <CustomerFinancialOutcome quote={quote} order="order" failed />
    </MemoryRouter>,
  );
  expect(screen.getByText("No refund issued")).toBeVisible();
  view.rerender(
    <MemoryRouter>
      <CustomerFinancialOutcome
        quote={{
          ...quote,
          financial_status: "full",
          total_refunded_minor: "1234",
          refunded_cash_minor: "734",
          refunded_promo_minor: "500",
        }}
        order="order"
        failed
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Refunded USD 12.34 to your wallet")).toBeVisible();
  expect(screen.getByText("Cash returned").parentElement).toHaveTextContent(
    "USD 7.34",
  );
  expect(
    screen.getByText("Spending credit restored").parentElement,
  ).toHaveTextContent("USD 5.00");
  expect(
    screen.getByText(
      /keeps its original category restrictions and cannot be withdrawn/,
    ),
  ).toBeVisible();
});
