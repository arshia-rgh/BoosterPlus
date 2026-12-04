import { fireEvent, render, screen } from "@testing-library/react";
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

it("puts one line under each figure and the rules behind How pay works (R-096)", () => {
  mount();
  const figure = (caption: string) =>
    screen.getByText(caption, { exact: true }).parentElement;
  expect(figure("Available earnings")).toHaveTextContent(
    "USD 80.00Ready to withdraw",
  );
  expect(figure("Held for withdrawals")).toHaveTextContent(
    "USD 15.00Held until your withdrawal is sent",
  );
  expect(figure("Awaiting release")).toHaveTextContent(
    "USD 25.00Agreed pay, added when staff release it",
  );
  // The old dense lines are gone.
  expect(
    screen.queryByText(/Already excluded from available earnings/),
  ).toBeNull();
  const rules = screen.getByRole("button", { name: "How pay works" });
  expect(rules).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(rules);
  expect(rules).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText(/staff approve a separate release/)).toBeVisible();
  expect(screen.getByText(/the hold is released/)).toBeVisible();
  expect(
    screen.getByRole("link", { name: "View earnings and agreements" }),
  ).toHaveAttribute("href", "/booster/earnings");
});
