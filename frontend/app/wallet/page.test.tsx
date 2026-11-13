import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { APIError, sessionSchema } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import { walletSchema } from "./model";
import WalletPage from "./page";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});
const id = "11111111-1111-4111-8111-111111111111";
const order = "22222222-2222-4222-8222-222222222222";
const wallet = walletSchema.parse({
  available_minor: "8000",
  held_minor: "1500",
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
  topups: [
    {
      id,
      request_key: "request",
      policy_id: "terms",
      settings_version: 1,
      rate_mode: "fixed",
      fee_mode: "customer",
      amount_minor: "2000",
      state: "settled",
      created_at: "2026-11-03T12:00:00Z",
    },
  ],
});
function Query() {
  return <output aria-label="Page query">{useLocation().search}</output>;
}
function mount(search = "") {
  const session = sessionSchema.parse({
    user: {
      id: "customer",
      portal: "customer",
      email: "customer@example.invalid",
      display_name: "Customer",
      staff_alias: "",
      role: "customer",
      suspended: false,
      mfa_enabled: false,
      notify_updates: true,
    },
    portal: "customer",
    csrf_token: "a".repeat(64),
    google_enabled: false,
    google_linked: false,
    mfa_required: false,
    capabilities: [],
    terms_version: "test",
    terms_url: "/terms",
  });
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/wallet/activity")
      ? { entries: [], next: "" }
      : wallet,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter initialEntries={["/account/wallet" + search]}>
      <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
        <WalletPage />
        <Query />
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  );
}
it("opens a linked top-up and preserves its stored order return and history cursor on close", () => {
  sessionStorage.setItem(`playora.wallet.return.customer.${id}`, order);
  mount(`?topup=${id}&activity_after=older`);
  const dialog = screen.getByRole("dialog", { name: "Your top-up" });
  expect(dialog).toBeVisible();
  expect(screen.getByText(/Fixed exchange rate/)).toBeVisible();
  // A confirmed top-up leads straight back to paying for the order.
  expect(
    within(dialog).getByRole("link", { name: "Back to your order" }),
  ).toHaveAttribute("href", `/orders/${order}?section=payment`);
  fireEvent.click(screen.getByRole("button", { name: "Close Your top-up" }));
  expect(
    screen.getByText("Recent top-ups", { exact: true }).closest("button"),
  ).toHaveFocus();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Back to your order" }),
  ).toHaveAttribute("href", `/orders/${order}?section=payment`);
  const params = new URLSearchParams(
    screen.getByLabelText("Page query").textContent,
  );
  expect(params.get("activity_after")).toBe("older");
  expect(params.get("order")).toBe(order);
  expect(params.has("topup")).toBe(false);
});
it("starts with top-up history closed and returns focus to the exact receipt link", () => {
  mount();
  expect(
    screen.getByRole("link", {
      name: "View top-up: USD 20.00 top-up",
      hidden: true,
    }),
  ).not.toBeVisible();
  fireEvent.click(screen.getByText("Recent top-ups", { exact: true }));
  const link = screen.getByRole("link", {
    name: "View top-up: USD 20.00 top-up",
  });
  link.focus();
  fireEvent.click(link);
  expect(screen.getByRole("heading", { name: "Your top-up" })).toHaveFocus();
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(link).toHaveFocus();
});
it("shows one region error when the wallet cannot load and holds Withdraw with its reason (§6.6)", () => {
  const session = sessionSchema.parse({
    user: {
      id: "customer",
      portal: "customer",
      email: "customer@example.invalid",
      display_name: "Customer",
      staff_alias: "",
      role: "customer",
      suspended: false,
      mfa_enabled: false,
      notify_updates: true,
    },
    portal: "customer",
    csrf_token: "a".repeat(64),
    google_enabled: false,
    google_linked: false,
    mfa_required: false,
    capabilities: [],
    terms_version: "test",
    terms_url: "/terms",
  });
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation(() => ({
    data: null,
    error: Object.assign(new APIError("This item is unavailable."), {
      status: 404,
    }),
    loading: false,
    reload,
  }));
  render(
    <MemoryRouter initialEntries={["/account/wallet"]}>
      <AuthorizedIdentity.Provider value={{ session, refresh: async () => {} }}>
        <WalletPage />
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  );
  // One PanelState in plain words; no generic banner and no second refresh.
  expect(screen.getByRole("alert")).toHaveTextContent(
    "We couldn’t load your wallet.",
  );
  expect(screen.queryByText("This item is unavailable.")).toBeNull();
  expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();
  expect(screen.queryByText("Recent top-ups")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalledTimes(1);
  // Top up may stay; Withdraw waits for the balance and says why.
  expect(screen.getByRole("button", { name: "Top up" })).toBeEnabled();
  const withdraw = screen.getByRole("button", { name: "Withdraw" });
  expect(withdraw).toBeDisabled();
  expect(withdraw).toHaveAccessibleDescription(
    "You can withdraw once your balance has loaded.",
  );
});
