import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { WalletOverviewCard } from "./balance";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
const balance = {
  available_minor: "8000",
  held_minor: "1500",
  promo_available_minor: "500",
  pending_earnings_minor: "0",
  version: 1,
  frozen: false,
  eligible_promo_by_category: { shop: "500", accounts: "500", boosting: "0" },
};
it("keeps separate profile balances and actions visible while complete shared-credit terms are initially closed", () => {
  vi.mocked(useResource).mockReturnValue({
    data: balance,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <WalletOverviewCard compactProfile user="customer" />
    </MemoryRouter>,
  );
  expect(screen.getByText("USD 80.00")).toBeVisible();
  expect(screen.getByText("USD 15.00")).toBeVisible();
  expect(
    screen.getByText("USD 5.00", { selector: ".wallet-profile-facts dd" }),
  ).toBeVisible();
  expect(screen.getByText("Can’t be withdrawn")).toBeVisible();
  expect(
    screen.getByText(
      "Categories may share the same credit. These limits are not separate balances.",
    ),
  ).not.toBeVisible();
  expect(screen.getByRole("button", { name: "Top up" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Withdraw" })).toBeEnabled();
  expect(screen.getByRole("link", { name: "Wallet details" })).toHaveAttribute(
    "href",
    "/account/wallet",
  );
  fireEvent.click(screen.getByText("Credit details"));
  expect(screen.getByText("Shop category limit")).toBeVisible();
  expect(screen.getByText("Accounts category limit")).toBeVisible();
  expect(screen.getByText(/has no expiry/)).toBeVisible();
});
it("shows zero credit without a redundant disclosure and preserves the frozen withdrawal rule", () => {
  vi.mocked(useResource).mockReturnValue({
    data: { ...balance, promo_available_minor: "0", frozen: true },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <WalletOverviewCard compactProfile />
    </MemoryRouter>,
  );
  expect(screen.getByText("USD 0.00")).toBeVisible();
  expect(screen.queryByText("Credit details")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Withdraw" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Top up" })).toBeEnabled();
  expect(screen.getByRole("status")).toHaveTextContent(
    "paused for a payment review",
  );
});
it("does not invent available funds during a failed balance load and keeps refresh reachable", () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: new Error("Unavailable"),
    loading: false,
    reload,
  });
  render(
    <MemoryRouter>
      <WalletOverviewCard compactProfile />
    </MemoryRouter>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "We couldn’t load your wallet",
  );
  expect(screen.queryByText(/USD/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Refresh balance" }));
  expect(reload).toHaveBeenCalledOnce();
});
