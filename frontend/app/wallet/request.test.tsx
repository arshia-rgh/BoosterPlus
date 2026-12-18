import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { walletSchema } from "./model";
import { WalletRequest } from "./request";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

const wallet = walletSchema.parse({
  available_minor: "8000",
  held_minor: "0",
  frozen: false,
  funding_available: true,
  funding_policy: {
    id: "funding-1",
    label: "Wallet funding terms",
    text: "Top-ups are credited after verification.",
  },
  settings: {
    version: 1,
    rate_mode: "fixed",
    fee_mode: "customer",
    min_topup_minor: "1000",
    min_withdraw_minor: "1000",
  },
  routes: [{ code: "usdtbsc", network: "bsc", label: "USDT" }],
  entries: [],
  withdrawals: [],
  topups: [],
});

function request(kind: "topup" | "withdraw", search = "") {
  return render(
    <MemoryRouter initialEntries={["/account/wallet" + search]}>
      <WalletRequest
        kind={kind}
        wallet={wallet}
        user="buyer"
        complete={vi.fn()}
        reload={vi.fn()}
        preparing={vi.fn()}
        withdrawing={vi.fn()}
      />
    </MemoryRouter>,
  );
}

it("shows the funding terms in the consent box and names a missing tick on it", async () => {
  request("topup", "?action=topup&amount=2500");
  // Prefilled with the order's shortfall (04 §9.2).
  expect(
    screen.getByText("Set to the USD 25.00 your order needs."),
  ).toBeVisible();
  const box = screen.getByRole("region", { name: "Wallet funding terms" });
  expect(box).toHaveTextContent("Top-ups are credited after verification.");
  expect(box.closest(".disclosure")).toBeNull();
  const consent = screen.getByRole("checkbox", {
    name: "I accept the funding terms for this top-up.",
  });
  expect(consent).not.toBeChecked();
  const next = screen.getByRole("button", { name: "Continue to NOWPayments" });
  expect(next).toBeEnabled();
  fireEvent.click(next);
  expect(
    await screen.findByText(
      "Tick this to accept the funding terms before you continue.",
    ),
  ).toBeVisible();
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  expect(consent).toHaveFocus();
  expect(post).not.toHaveBeenCalled();
  vi.mocked(post).mockResolvedValue({ id: "topup-1" });
  fireEvent.click(consent);
  fireEvent.click(next);
  expect(post).toHaveBeenCalledWith(
    "/wallet/topups",
    expect.objectContaining({ amount_minor: "2500", policy_id: "funding-1" }),
    expect.anything(),
  );
});

it("raises a shortfall below the minimum top-up and says so", () => {
  request("topup", "?action=topup&amount=490");
  expect(
    screen.getByText(
      "Your order needs USD 4.90. The minimum top-up is USD 10.00, so the amount is set to that.",
    ),
  ).toBeVisible();
  expect(screen.getByLabelText("Amount to add (USD)")).toHaveValue("10.00");
});

it("names the withdrawal amount on its confirm button", () => {
  request("withdraw");
  fireEvent.change(screen.getByLabelText("Amount to withdraw (USD)"), {
    target: { value: "40" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.change(screen.getByLabelText("BNB Smart Chain receiving address"), {
    target: { value: "0x" + "1".repeat(40) },
  });
  // #636: the address step's Review request is its one primary.
  expect(
    screen.getByRole("button", { name: "Review request" }),
  ).not.toHaveClass("secondary");
  fireEvent.click(screen.getByRole("button", { name: "Review request" }));
  expect(
    screen.getByRole("button", { name: "Withdraw USD 40.00" }),
  ).toBeVisible();
});
