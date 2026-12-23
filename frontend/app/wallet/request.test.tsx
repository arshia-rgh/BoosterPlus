import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { walletSchema, withdrawalSchema } from "./model";
import { WalletRequest } from "./request";
import RequestDialog from "./request-dialog";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
  vi.mocked(get).mockReset();
  vi.mocked(post).mockReset();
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

it("keeps one working Close when a frozen wallet blocks the form", () => {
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
  const [button, ...others] = screen.getAllByRole("button", { name: "Close" });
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
    if (code === "payment_conflict")
      await waitFor(() => {
        expect(screen.queryByRole("button", { name: /^Check/ })).toBeNull();
      });
    else {
      // The refused check says nothing about the first send (#859).
      await waitFor(() => {
        expect(sent()).toHaveLength(2);
      });
      const check = await checkAgain(form);
      await waitFor(() => {
        expect(check).toBeEnabled();
      });
      expect(screen.getByRole("alert")).toHaveTextContent(
        "We couldn’t confirm whether this went through.",
      );
    }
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

// The first send was recorded and its answer lost.
it.each(["/wallet", "/booster/wallet"] as const)(
  "sends an edited %s withdrawal under the same key and shows the recorded one (#848)",
  async (endpoint) => {
    vi.mocked(post)
      .mockRejectedValueOnce(new Error("Response interrupted"))
      .mockRejectedValueOnce(refuse(401, "sign_in_required"))
      .mockRejectedValueOnce(refuse(409, "payment_conflict"));
    const complete = vi.fn();
    function Page({ attempt }: { attempt: number }) {
      const [current, setCurrent] = useState(wallet);
      return (
        <MemoryRouter initialEntries={["/account/wallet"]}>
          <WalletRequest
            key={attempt}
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
    const form = ["withdraw", endpoint] as const;
    const page = render(<Page attempt={1} />);
    send(form, "40");
    fireEvent.click(await checkAgain(form));
    await waitFor(() => {
      expect(sent()).toHaveLength(2);
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^Check/ })).toBeEnabled();
    });
    // Closed and opened again.
    page.rerender(<Page attempt={2} />);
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

const notSent = (kind: Form[0]) =>
  kind === "topup"
    ? "Your top-up was not started. Check the amount, then try again."
    : "Your withdrawal was not requested. Check the amount and the address, then try again.";
const sendButton = (kind: Form[0]) =>
  kind === "topup" ? "Continue to NOWPayments" : "Withdraw USD 40.00";
/** The answer has the focus and comes before the button to press next. */
async function answered(text: string, name: string) {
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(text);
  await waitFor(() => {
    expect(alert).toHaveFocus();
  });
  expect(
    alert.compareDocumentPosition(screen.getByRole("button", { name })),
  ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
}
it.each(forms)(
  "says that a refused %s (%s) was not recorded and lets it be corrected (#859)",
  async (...form) => {
    const [kind, endpoint] = form;
    vi.mocked(post)
      .mockRejectedValueOnce(refuse(422, "payment_invalid"))
      .mockRejectedValueOnce(new Error("Response interrupted"));
    request(kind, "", endpoint);
    send(form, "40");
    await answered(notSent(kind), sendButton(kind));
    if (kind === "withdraw") {
      press("Edit request");
      expect(screen.getByLabelText("Amount to withdraw (USD)")).toHaveValue(
        "40.00",
      );
      expect(screen.queryByRole("alert")).toBeNull();
      send(form, "40");
    } else press(sendButton(kind));
    await checkAgain(form);
    expect(sent()).toHaveLength(2);
  },
);

it.each(forms)(
  "cannot send a %s (%s) again from a form that something changed under (#859)",
  async (...form) => {
    const [kind, endpoint] = form;
    vi.mocked(post).mockRejectedValueOnce(refuse(409, "payment_conflict"));
    request(kind, "", endpoint);
    send(form, "40");
    await answered(
      "Something changed since you opened this form. Close it and check your wallet activity before you start again.",
      sendButton(kind),
    );
    expect(
      screen.getByRole("button", { name: sendButton(kind) }),
    ).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Edit request" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    // One way out, and it works.
    expect(screen.getByRole("button", { name: "Close" })).toBeEnabled();
    if (kind === "topup") {
      expect(screen.getByLabelText("Amount to add (USD)")).toBeDisabled();
      expect(screen.getByRole("checkbox")).toBeDisabled();
    }
  },
);

it("offers Close, not Edit request, while a customer's withdrawal is unconfirmed (#859)", async () => {
  vi.mocked(post).mockRejectedValueOnce(new Error("Response interrupted"));
  request("withdraw");
  send(["withdraw", "/wallet"], "40");
  await answered(
    "We couldn’t confirm whether this went through.",
    "Check same withdrawal",
  );
  expect(screen.getByRole("button", { name: "Close" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Edit request" })).toBeNull();
});

const newTerms = {
  ...wallet,
  settings: { ...wallet.settings, version: 2 },
};
/** A form whose wallet reads as `next` a moment after each answer. */
function Reloading({
  form: [kind, endpoint],
  next,
  delay,
}: {
  form: Form;
  next: typeof wallet;
  delay: number;
}) {
  const [current, setCurrent] = useState(wallet);
  return (
    <MemoryRouter initialEntries={["/account/wallet"]}>
      <button type="button">Outside</button>
      <WalletRequest
        kind={kind}
        wallet={current}
        user="buyer"
        endpoint={endpoint}
        complete={vi.fn()}
        reload={() => {
          setTimeout(() => {
            setCurrent(next);
          }, delay);
        }}
        preparing={vi.fn()}
        withdrawing={vi.fn()}
        cancel={vi.fn()}
      />
    </MemoryRouter>
  );
}
it.each([
  ["at once", 0],
  ["a moment later", 40],
])(
  "shows only the new terms' note when they arrive %s (#859)",
  async (_, delay) => {
    vi.mocked(post).mockRejectedValueOnce(refuse(409, "payment_conflict"));
    const form = ["withdraw", "/wallet"] as const;
    render(<Reloading form={form} next={newTerms} delay={delay} />);
    send(form, "40");
    const terms = await screen.findByText(/PLAYORA updated the wallet terms/);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    // The message that had the focus is gone; this one takes it.
    await waitFor(() => {
      expect(terms.closest('[role="alert"]')).toHaveFocus();
    });
    expect(
      screen.getByRole("button", { name: "Withdraw USD 40.00" }),
    ).toBeDisabled();
  },
);

it.each(forms)(
  "still says that a %s (%s) may have gone through when the terms change too (#859)",
  async (...form) => {
    vi.mocked(post).mockRejectedValueOnce(new Error("Response interrupted"));
    render(<Reloading form={form} next={newTerms} delay={0} />);
    send(form, "40");
    await screen.findByText(/PLAYORA updated the wallet terms/);
    const unknown = screen
      .getByText(/We couldn’t confirm whether this went through/)
      .closest('[role="alert"]');
    await waitFor(() => {
      expect(unknown).toHaveFocus();
    });
    // As the note about the terms asks.
    expect(screen.getByRole("button", { name: "Close" })).toBeEnabled();
  },
);

it("says once that a frozen wallet pauses withdrawals (#859)", async () => {
  vi.mocked(post).mockRejectedValueOnce(refuse(409, "wallet_frozen"));
  const form = ["withdraw", "/wallet"] as const;
  const next = { ...wallet, frozen: true };
  render(<Reloading form={form} next={next} delay={20} />);
  send(form, "40");
  const paused = await screen.findByText(/^Withdrawals are paused/);
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  await waitFor(() => {
    expect(paused.closest('[role="alert"]')).toHaveFocus();
  });
  expect(screen.getByRole("button", { name: "Close" })).toBeEnabled();
});

it("leaves the focus where the person moved it while a withdrawal was sent (#859)", async () => {
  let answer: (reason: Error) => void = () => {};
  vi.mocked(post).mockReturnValueOnce(
    new Promise((_, reject) => {
      answer = reject;
    }),
  );
  const form = ["withdraw", "/wallet"] as const;
  render(<Reloading form={form} next={wallet} delay={0} />);
  send(form, "40");
  const outside = screen.getByRole("button", { name: "Outside" });
  outside.focus();
  answer(refuse(422, "payment_invalid"));
  await screen.findByRole("alert");
  await act(() => new Promise((done) => setTimeout(done, 40)));
  expect(outside).toHaveFocus();
});

it.each([
  [422, "payment_invalid", /^Your withdrawal was not requested/],
  [409, "wallet_insufficient", /^Your available balance changed/],
  [409, "wallet_frozen", /^Spending and withdrawals are paused/],
] as const)(
  "ends an unknown result once the server has looked for it: %i %s (#859)",
  async (status, code, text) => {
    vi.mocked(post)
      .mockRejectedValueOnce(new Error("Response interrupted"))
      .mockRejectedValueOnce(refuse(status, code));
    const form = ["withdraw", "/wallet"] as const;
    request("withdraw", "", "/wallet");
    send(form, "40");
    fireEvent.click(await checkAgain(form));
    expect(await screen.findByText(text)).toBeVisible();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Edit request" })).toBeEnabled();
  },
);

// The first send may be recorded: a new key would make a second withdrawal.
it.each(["/wallet", "/booster/wallet"] as const)(
  "keeps an interrupted %s withdrawal's key through Edit request and a reopened form (#859)",
  async (endpoint) => {
    const form = ["withdraw", endpoint] as const;
    vi.mocked(post)
      .mockRejectedValueOnce(new Error("Response interrupted"))
      .mockRejectedValueOnce(refuse(403, "permission_denied"))
      .mockRejectedValueOnce(refuse(422, "payment_invalid"))
      .mockRejectedValueOnce(new Error("Response interrupted"));
    const page = request("withdraw", "", endpoint);
    send(form, "40");
    const check = await checkAgain(form);
    if (endpoint !== "/wallet")
      expect(
        screen.getByRole("button", { name: "Edit request" }),
      ).toBeDisabled();
    fireEvent.click(check);
    await waitFor(() => {
      expect(sent()).toHaveLength(2);
    });
    page.unmount();
    const again = request("withdraw", "", endpoint);
    send(form, "40");
    await answered(notSent("withdraw"), "Withdraw USD 40.00");
    press("Edit request");
    again.unmount();
    request("withdraw", "", endpoint);
    send(form, "40");
    await checkAgain(form);
    expect(sent()).toHaveLength(4);
    expect(keys()).toBe(1);
  },
);

describe("in its dialog (#859)", () => {
  // jsdom has no modal dialogs; open it the way a browser would.
  const modal = {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
    scrollTo() {},
  };
  beforeEach(() => {
    for (const [name, value] of Object.entries(modal))
      Object.defineProperty(HTMLDialogElement.prototype, name, {
        configurable: true,
        value,
      });
  });
  afterEach(() => {
    for (const name of Object.keys(modal))
      Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  });
  /** Opens the form; the send and every later read of the wallet then fail. */
  async function fail([kind, endpoint]: Form, cause: Error) {
    vi.mocked(get).mockResolvedValueOnce(wallet).mockRejectedValue(cause);
    vi.mocked(post).mockRejectedValue(cause);
    render(
      <MemoryRouter initialEntries={["/account/wallet"]}>
        <RequestDialog
          kind={kind}
          user="buyer"
          endpoint={endpoint}
          close={vi.fn()}
          receipt={vi.fn()}
        />
      </MemoryRouter>,
    );
    await screen.findByLabelText(/^Amount to/);
    send([kind, endpoint], "40");
    await waitFor(() => {
      expect(get).toHaveBeenCalledTimes(2);
    });
    await act(() => new Promise((done) => setTimeout(done, 20)));
  }
  it.each(forms)(
    "keeps the %s form (%s) and its warning when the connection is lost",
    async (...form) => {
      await fail(form, new TypeError("Failed to fetch"));
      for (const reads of [3, 4]) {
        expect(
          screen.getByText(/We couldn’t confirm whether this went through/),
        ).toBeVisible();
        // One in the dialog's header, one with the form's buttons.
        expect(screen.getAllByRole("button", { name: "Close" })).toHaveLength(
          2,
        );
        expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
        fireEvent.click(await checkAgain(form));
        await waitFor(() => {
          expect(get).toHaveBeenCalledTimes(reads);
        });
        await act(() => new Promise((done) => setTimeout(done, 20)));
      }
      // Back online: the same request is checked, never a new one sent.
      vi.mocked(get).mockResolvedValue(wallet);
      vi.mocked(post).mockResolvedValueOnce({ id: "recorded" });
      fireEvent.click(await checkAgain(form));
      await waitFor(() => {
        expect(sent()).toHaveLength(4);
      });
      expect(new Set(sent().map((body) => JSON.stringify(body))).size).toBe(1);
    },
  );

  it("clears the form when the wallet may no longer be read", async () => {
    await fail(["withdraw", "/wallet"], refuse(403, "permission_denied"));
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText("USD 40.00")).toBeNull();
    // Nor does a connection lost after that bring it back.
    vi.mocked(get).mockRejectedValue(new TypeError("Failed to fetch"));
    press("Try again");
    await waitFor(() => {
      expect(get).toHaveBeenCalledTimes(3);
    });
    await act(() => new Promise((done) => setTimeout(done, 20)));
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    expect(screen.queryByText("USD 40.00")).toBeNull();
    expect(screen.queryByLabelText(/^Amount to/)).toBeNull();
  });
});
