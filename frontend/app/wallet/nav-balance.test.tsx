import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { WalletHeader } from "./balance";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
beforeEach(() => {
  const slot = document.createElement("span");
  slot.id = "customer-wallet-slot";
  document.body.append(slot);
});
afterEach(() => {
  document.getElementById("customer-wallet-slot")?.remove();
  vi.clearAllMocks();
});
function balance(promo: string) {
  vi.mocked(useResource).mockReturnValue({
    data: {
      available_minor: "8000",
      held_minor: "0",
      frozen: false,
      promo_available_minor: promo,
      pending_earnings_minor: "0",
      version: 1,
      eligible_promo_by_category: { shop: "0", accounts: "0", boosting: "0" },
    },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
}
it("shows customer cash and credit, even at zero, without the word Wallet", () => {
  balance("0");
  render(
    <MemoryRouter>
      <WalletHeader />
    </MemoryRouter>,
  );
  const chip = screen.getByRole("link", {
    name: "Wallet, cash USD 80.00, spending credit USD 0.00",
  });
  expect(chip).toHaveAttribute("href", "/account/wallet");
  expect(chip).toHaveTextContent(/^USD 80\.00 cash\s*USD 0\.00 credit$/);
  expect(chip).not.toHaveTextContent("Wallet");
});

it("hides a zero booster credit and keeps a non-zero one", () => {
  balance("0");
  const { unmount } = render(
    <MemoryRouter>
      <WalletHeader booster />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link")).toHaveTextContent(/^USD 80\.00 cash$/);
  unmount();
  balance("500");
  render(
    <MemoryRouter>
      <WalletHeader booster />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link")).toHaveTextContent("USD 5.00 credit");
});

it("names loading and unavailable balances in place of amounts", () => {
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: new Error("Network unavailable"),
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter>
      <WalletHeader />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: "Open wallet. Balance unavailable" }),
  ).toHaveTextContent("Balance unavailable");
});
