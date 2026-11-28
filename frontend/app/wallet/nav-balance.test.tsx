import { render, screen, within } from "@testing-library/react";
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
  // One button (DESIGN §6.9); its accessible name is unchanged.
  const chip = screen.getByRole("button", {
    name: "Wallet, cash USD 80.00, spending credit USD 0.00",
  });
  expect(chip).toHaveAttribute("popovertarget");
  // R-008: cash only, never cash plus credit; no credit, no dot.
  expect(chip.querySelector(".wallet-chip-cash")).toHaveTextContent(
    /^USD 80\.00$/,
  );
  expect(chip.querySelector(".wallet-chip-credit")).toBeNull();
  expect(chip).not.toHaveTextContent("Wallet");
  // The popover breaks the balance down and offers Top up.
  const breakdown = screen.getByRole("dialog", { hidden: true });
  expect(breakdown).toHaveTextContent("Cash");
  expect(breakdown).toHaveTextContent("Credit");
  expect(
    within(breakdown).getByRole("link", { name: "Top up", hidden: true }),
  ).toHaveAttribute("href", "/account/wallet?action=topup");
  expect(
    within(breakdown).getByRole("link", { name: "Open wallet", hidden: true }),
  ).toHaveAttribute("href", "/account/wallet");
});

it("hides a zero booster credit, keeps a non-zero one and offers no top-up", () => {
  balance("0");
  const { unmount } = render(
    <MemoryRouter>
      <WalletHeader booster />
    </MemoryRouter>,
  );
  const chip = screen.getByRole("button", {
    name: "Wallet, cash USD 80.00, spending credit USD 0.00",
  });
  expect(chip.querySelector(".wallet-chip-cash")).toHaveTextContent(
    /^USD 80\.00$/,
  );
  expect(
    within(screen.getByRole("dialog", { hidden: true })).queryByRole("link", {
      name: "Top up",
      hidden: true,
    }),
  ).toBeNull();
  unmount();
  balance("500");
  render(
    <MemoryRouter>
      <WalletHeader booster />
    </MemoryRouter>,
  );
  const credited = screen.getByRole("button", { name: /^Wallet/ });
  // Cash only, with the credit dot; the 5.00 credit is in the popover.
  expect(credited.querySelector(".wallet-chip-cash")).toHaveTextContent(
    /^USD 80\.00$/,
  );
  expect(credited.querySelector(".wallet-chip-credit")).not.toBeNull();
  expect(screen.getByRole("dialog", { hidden: true })).toHaveTextContent(
    "USD 5.00",
  );
  expect(
    within(screen.getByRole("dialog", { hidden: true })).getByRole("link", {
      name: "Open wallet",
      hidden: true,
    }),
  ).toHaveAttribute("href", "/booster/wallet");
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
    screen.getByRole("button", { name: "Open wallet. Balance unavailable" }),
  ).toHaveTextContent("Balance unavailable");
});
