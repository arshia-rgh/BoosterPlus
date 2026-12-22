import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { walletSchema, withdrawalSchema } from "./model";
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

function request(
  kind: "topup" | "withdraw",
  search = "",
  endpoint = "/wallet",
  complete = vi.fn(),
) {
  return render(
    <MemoryRouter initialEntries={["/account/wallet" + search]}>
      <WalletRequest
        kind={kind}
        wallet={wallet}
        user="buyer"
        complete={complete}
        reload={vi.fn()}
        preparing={vi.fn()}
        withdrawing={vi.fn()}
        cancel={vi.fn()}
        endpoint={endpoint}
      />
    </MemoryRouter>,
  );
}

it("shows the top-up's real terms: minimum, fee mode and rate mode", () => {
  request("topup");
  expect(
    screen.getByText("Minimum and fees are shown before you pay."),
  ).toBeVisible();
  expect(screen.getByText("Minimum top-up").nextSibling).toHaveTextContent(
    "USD 10.00",
  );
  expect(screen.getByText("Added to your NOWPayments quote")).toBeVisible();
  expect(screen.getByText("Fixed until the quote expires")).toBeVisible();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
});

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
  expect(await screen.findByText("Tick this box to continue.")).toBeVisible();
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

it("keeps a top-up below the minimum on its field and sends nothing", async () => {
  request("topup", "?action=topup");
  const amount = screen.getByLabelText("Amount to add (USD)");
  fireEvent.change(amount, { target: { value: "9.99" } });
  fireEvent.click(screen.getByLabelText(/I accept the funding terms/));
  fireEvent.click(
    screen.getByRole("button", { name: "Continue to NOWPayments" }),
  );
  // DESIGN §8.1: the message sits under its field, which is marked and focused.
  expect(amount).toHaveAttribute("aria-invalid", "true");
  expect(amount).toHaveAccessibleDescription(/Enter at least USD 10\.00\./);
  await vi.waitFor(() => {
    expect(amount).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
});

it("asks a customer for amount and address together, then reviews", async () => {
  const complete = vi.fn();
  request("withdraw", "", "/wallet", complete);
  expect(
    screen.getByText(
      "Minimum USD 10.00, from available cash. Spending credit can’t be withdrawn.",
    ),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Amount to withdraw (USD)"), {
    target: { value: "40" },
  });
  fireEvent.change(screen.getByLabelText("BNB Smart Chain receiving address"), {
    target: { value: "0x" + "0".repeat(40) },
  });
  // #636: the form's Review request is its one primary.
  fireEvent.click(screen.getByRole("button", { name: "Review request" }));
  expect(
    screen.getByText(
      "Enter a valid 42-character BNB Smart Chain address beginning with 0x.",
    ),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("BNB Smart Chain receiving address"), {
    target: { value: "0x" + "1".repeat(40) },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review request" }));
  expect(screen.getByText("USDT 40.00")).toBeVisible();
  expect(screen.getByText("Amount held on request")).toBeVisible();
  expect(screen.getByText("Available after request")).toBeVisible();
  expect(
    screen.getByText(
      "Withdrawals are reviewed and paid manually, with proof on the request.",
    ),
  ).toBeVisible();
  vi.mocked(post).mockResolvedValue({ id: "withdrawal-1" });
  fireEvent.click(screen.getByRole("button", { name: "Withdraw USD 40.00" }));
  expect(
    await screen.findByText(
      "Your withdrawal request was received. Track it under Withdrawal requests.",
    ),
  ).toBeVisible();
  expect(post).toHaveBeenCalledWith(
    "/wallet/withdrawals",
    expect.objectContaining({ amount_minor: "4000", network: "bsc" }),
    expect.anything(),
  );
  expect(complete).not.toHaveBeenCalled();
});

it("marks each empty customer field with its own message", async () => {
  request("withdraw");
  fireEvent.click(screen.getByRole("button", { name: "Review request" }));
  // DESIGN §8.1: every wrong field says so; focus goes to the first.
  const amountBox = screen.getByLabelText("Amount to withdraw (USD)");
  const addressBox = screen.getByLabelText("BNB Smart Chain receiving address");
  expect(amountBox).toHaveAttribute("aria-invalid", "true");
  expect(addressBox).toHaveAttribute("aria-invalid", "true");
  expect(addressBox).toHaveAccessibleDescription(
    /Enter a valid 42-character BNB Smart Chain address/,
  );
  await vi.waitFor(() => {
    expect(amountBox).toHaveFocus();
  });
  // Fixing one field keeps the other's message.
  fireEvent.change(amountBox, { target: { value: "40" } });
  expect(amountBox).not.toHaveAttribute("aria-invalid");
  expect(addressBox).toHaveAttribute("aria-invalid", "true");
});

it("walks a booster through three marked steps", async () => {
  request("withdraw", "", "/booster/wallet");
  expect(
    screen.getByText("Minimum USD 10.00. You can withdraw up to USD 80.00."),
  ).toBeVisible();
  const steps = screen.getByRole("list", { name: "Steps" });
  expect(steps.querySelector('[aria-current="step"]')).toHaveTextContent(
    "Amount",
  );
  expect(
    screen.queryByLabelText("BNB Smart Chain receiving address"),
  ).toBeNull();
  fireEvent.change(screen.getByLabelText("Amount to withdraw (USD)"), {
    target: { value: "90" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  // DESIGN §6.3: the error sits under its field, which is marked and focused.
  const amountBox = screen.getByLabelText("Amount to withdraw (USD)");
  expect(amountBox).toHaveAttribute("aria-invalid", "true");
  expect(amountBox).toHaveAccessibleDescription(
    /You can withdraw up to USD 80\.00\./,
  );
  await vi.waitFor(() => {
    expect(amountBox).toHaveFocus();
  });
  fireEvent.change(screen.getByLabelText("Amount to withdraw (USD)"), {
    target: { value: "40" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(steps.querySelector('[aria-current="step"]')).toHaveTextContent(
    "Address",
  );
  // DESIGN §6.4: the address step opens on its field, as the amount step does.
  await vi.waitFor(() => {
    expect(
      screen.getByLabelText("BNB Smart Chain receiving address"),
    ).toHaveFocus();
  });
  // Back keeps focus in the dialog, on the amount field.
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  await vi.waitFor(() => {
    expect(screen.getByLabelText("Amount to withdraw (USD)")).toHaveFocus();
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(screen.getByLabelText("BNB Smart Chain receiving address"), {
    target: { value: "0x" + "1".repeat(40) },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Review your withdrawal" }),
  );
  expect(
    screen.getByRole("heading", { name: "Review your withdrawal" }),
  ).toBeVisible();
  expect(screen.getByText("Paid by PLAYORA")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Withdraw USD 40.00" }),
  ).toBeVisible();
});

it("keeps one working Cancel when a frozen wallet blocks the form", () => {
  const cancel = vi.fn();
  render(
    <MemoryRouter initialEntries={["/account/wallet"]}>
      <WalletRequest
        kind="withdraw"
        wallet={{ ...wallet, frozen: true }}
        user="buyer"
        complete={vi.fn()}
        reload={vi.fn()}
        preparing={vi.fn()}
        withdrawing={vi.fn()}
        cancel={cancel}
        endpoint="/wallet"
      />
    </MemoryRouter>,
  );
  const [button, ...others] = screen.getAllByRole("button", { name: "Cancel" });
  expect(others).toHaveLength(0);
  expect(button).toBeEnabled();
  fireEvent.click(button as HTMLElement);
  expect(cancel).toHaveBeenCalled();
});

type Form = readonly ["topup" | "withdraw", string];
const forms: Form[] = [
  ["withdraw", "/wallet"],
  ["withdraw", "/booster/wallet"],
  ["topup", "/wallet"],
];
const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
/** Fills the form and sends it. */
function send([kind, endpoint]: Form, amount: string) {
  const type = (label: string, value: string) => {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  };
  if (kind === "topup") {
    type("Amount to add (USD)", amount);
    fireEvent.click(screen.getByRole("checkbox"));
    press("Continue to NOWPayments");
    return;
  }
  const booster = endpoint !== "/wallet";
  type("Amount to withdraw (USD)", amount);
  if (booster) press("Continue");
  type("BNB Smart Chain receiving address", "0x" + "1".repeat(40));
  press(booster ? "Review your withdrawal" : "Review request");
  press(`Withdraw USD ${amount}.00`);
}
const checkAgain = ([kind]: Form) =>
  screen.findByRole("button", {
    name: kind === "topup" ? "Check same top-up" : "Check same withdrawal",
  });
const refuse = (status: number, code: string) => {
  const error = new APIError("Refused.");
  error.status = status;
  error.code = code;
  return error;
};
const sent = () =>
  vi
    .mocked(post)
    .mock.calls.map(
      ([, body]) => body as { request_key: string; amount_minor: string },
    );
const keys = () => new Set(sent().map((body) => body.request_key)).size;

// A new key would start a second request: the server knows a repeat only by it.
it.each(
  forms.flatMap((form) =>
    (
      [
        [401, "sign_in_required"],
        [403, "permission_denied"],
        [429, "rate_limited"],
        [409, "payment_conflict"],
      ] as const
    ).map((refusal) => [...form, ...refusal] as const),
  ),
)(
  "keeps an interrupted %s's key (%s) after its check is refused with %i %s and the form reopens (#848)",
  async (kind, endpoint, status, code) => {
    const form = [kind, endpoint] as const;
    vi.mocked(post)
      .mockRejectedValueOnce(new Error("Response interrupted"))
      .mockRejectedValueOnce(refuse(status, code))
      .mockRejectedValueOnce(new Error("Response interrupted"));
    const page = request(kind, "", endpoint);
    send(form, "40");
    fireEvent.click(await checkAgain(form));
    await screen.findByRole("alert");
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /^Check/ })).toBeNull();
    });
    page.unmount();
    request(kind, "", endpoint);
    send(form, "40");
    await checkAgain(form);
    expect(sent()).toHaveLength(3);
    expect(keys()).toBe(1);
  },
);

// Otherwise the next request would return the finished one as if it were new.
it.each(forms)(
  "starts the next %s (%s) with a new key once one succeeds (#848)",
  async (...form) => {
    const [kind, endpoint] = form;
    const complete = vi.fn();
    vi.mocked(post)
      .mockRejectedValueOnce(refuse(429, "rate_limited"))
      .mockResolvedValueOnce({ id: "recorded" })
      .mockRejectedValueOnce(new Error("Response interrupted"));
    const page = request(kind, "", endpoint, complete);
    send(form, "40");
    await screen.findByRole("alert");
    press(kind === "topup" ? "Continue to NOWPayments" : "Withdraw USD 40.00");
    if (kind === "topup")
      await waitFor(() => {
        expect(complete).toHaveBeenCalledWith("recorded", true);
      });
    else await screen.findByRole("button", { name: "Close" });
    expect(keys()).toBe(1);
    page.unmount();
    request(kind, "", endpoint);
    send(form, "40");
    await checkAgain(form);
    expect(sent()).toHaveLength(3);
    expect(keys()).toBe(2);
  },
);

// The first send was recorded and its answer lost. A customer edits by opening
// the form again, a booster in place.
it.each(["/wallet", "/booster/wallet"] as const)(
  "sends an edited %s withdrawal under the same key and shows the recorded one (#848)",
  async (endpoint) => {
    vi.mocked(post)
      .mockRejectedValueOnce(new Error("Response interrupted"))
      .mockRejectedValueOnce(refuse(401, "sign_in_required"))
      .mockRejectedValueOnce(refuse(409, "payment_conflict"));
    const complete = vi.fn();
    function Page() {
      const [current, setCurrent] = useState(wallet);
      return (
        <MemoryRouter initialEntries={["/account/wallet"]}>
          <WalletRequest
            kind="withdraw"
            wallet={current}
            user="buyer"
            endpoint={endpoint}
            complete={complete}
            reload={() => {
              // The wallet can be read again only after the last refusal.
              if (sent().length < 3) return;
              setCurrent({
                ...wallet,
                withdrawals: [
                  withdrawalSchema.parse({
                    id: "recorded",
                    user_id: "buyer",
                    request_key: sent()[0]?.request_key,
                    amount_minor: "4000",
                    currency: "usdtbsc",
                    network: "bsc",
                    address: "0x" + "1".repeat(40),
                    state: "pending",
                    created_at: "2026-12-22T12:00:00Z",
                  }),
                ],
              });
            }}
            preparing={vi.fn()}
            withdrawing={vi.fn()}
            cancel={vi.fn()}
          />
        </MemoryRouter>
      );
    }
    const booster = endpoint !== "/wallet";
    const form = ["withdraw", endpoint] as const;
    const page = render(<Page />);
    send(form, "40");
    fireEvent.click(await checkAgain(form));
    await screen.findByRole("button", { name: "Withdraw USD 40.00" });
    if (booster) press("Edit request");
    else {
      page.unmount();
      render(<Page />);
    }
    send(form, "50");
    fireEvent.click(
      await screen.findByRole("button", { name: "View this request" }),
    );
    expect(sent().map((body) => body.amount_minor)).toEqual([
      "4000",
      "4000",
      "5000",
    ]);
    expect(keys()).toBe(1);
    expect(complete).toHaveBeenCalledWith("recorded", false);
  },
);
