import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import { walletSchema } from "./model";
import BoosterWallet from "./booster";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("./actions", () => ({ default: () => null }));
vi.mock("./activity", () => ({ default: () => null }));
vi.mock("../privacy/pages", () => ({ DataExport: () => null }));
afterEach(() => vi.clearAllMocks());

const wallet = walletSchema.parse({
  available_minor: "8000",
  held_minor: "1500",
  pending_earnings_minor: "2500",
  frozen: false,
  settings: {
    version: 1,
    rate_mode: "fixed",
    fee_mode: "customer",
    min_topup_minor: "1000",
    min_withdraw_minor: "1000",
  },
  routes: [],
  entries: [],
  withdrawals: [],
  topups: [],
});

function mount() {
  vi.mocked(useResource).mockReturnValue({
    data: wallet,
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter initialEntries={["/booster/wallet"]}>
      <BoosterWallet />
    </MemoryRouter>,
  );
}

it("puts one line under each figure and the pay rules in their own card (R-096)", () => {
  mount();
  const figure = (caption: string) =>
    screen.getByText(caption, { exact: true }).parentElement;
  expect(figure("Available earnings")).toHaveTextContent(
    "Available earningsUSD 80.00Ready to withdraw",
  );
  expect(figure("Held for withdrawals")).toHaveTextContent(
    "Held for withdrawalsUSD 15.00Held until your withdrawal is sent",
  );
  expect(figure("Awaiting release")).toHaveTextContent(
    "Awaiting releaseUSD 25.00Agreed pay, added when staff release it",
  );
  expect(screen.getByRole("heading", { name: "How pay works" })).toBeVisible();
  expect(screen.getByText(/staff approve a separate release/)).toBeVisible();
  expect(
    screen.getByRole("link", { name: "View earnings and agreements" }),
  ).toHaveAttribute("href", "/booster/earnings");
  expect(screen.getByText("No withdrawal requests yet.")).toBeVisible();
});

it("shows a chosen withdrawal in place, with staff's proof", () => {
  const withdrawal = {
    request_key: "k",
    id: "11111111-1111-4111-8111-111111111111",
    user_id: "booster",
    amount_minor: "2000",
    state: "sent",
    currency: "usdtbsc",
    network: "bsc",
    address: "0x" + "1".repeat(40),
    transaction_hash: "0x" + "a".repeat(64),
    sent_at: "2026-12-20T10:00:00Z",
    created_at: "2026-12-19T10:00:00Z",
  };
  vi.mocked(useResource).mockReturnValue({
    data: walletSchema.parse({ ...wallet, withdrawals: [withdrawal] }),
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  render(
    <MemoryRouter
      initialEntries={[`/booster/wallet?withdrawal=${withdrawal.id}`]}
    >
      <BoosterWallet />
    </MemoryRouter>,
  );
  const card = screen
    .getByRole("heading", { name: "Your withdrawal" })
    .closest("section") as HTMLElement;
  expect(card).toHaveFocus();
  expect(within(card).getByText("0x" + "a".repeat(64))).toBeVisible();
  expect(within(card).getByText("Sent")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "View withdrawal: USD 20.00" }),
  ).toHaveAttribute("aria-current", "true");
});
