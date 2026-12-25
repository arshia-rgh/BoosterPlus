import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import "../../tests/dialog";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { depositsSchema } from "./model";
import { Deposits } from "./staff-history";

vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));

const payment = {
  record_id: "record",
  payment_id: "5000001111",
  kind: "partial",
  status: "partially_paid",
  received: "31",
  expected: "50.12",
  currency: "usdtbsc",
  network: "bsc",
  value_minor: "3092",
  creditable: true,
  arrived_at: "2026-12-24T11:00:00Z",
  unanswered: false,
  checked_at: "2026-12-25T08:00:00Z",
  credit: null as unknown,
};
const topup = {
  policy_id: "policy",
  settings_version: 1,
  rate_mode: "fixed",
  fee_mode: "customer",
  request_key: "key",
  id: "topup",
  amount_minor: "5000",
  state: "review",
  created_at: "2026-12-24T09:00:00Z",
  user_id: "customer",
  person: {
    id: "customer",
    portal: "customer",
    display_name: "Maya",
    email: "",
  },
  credited_minor: "0",
  payments: [payment],
};
const credit = {
  amount_minor: "3092",
  staff: "Sam",
  reason: "Checked at NOWPayments",
  created_at: "2026-12-25T09:00:00Z",
};
/** What the server holds; a reload reads it again. */
let served: object | null;
const paths: string[] = [];
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  served = topup;
  paths.length = 0;
  vi.mocked(useResource).mockImplementation((path) => {
    const [, again] = useState(0);
    paths.push(path);
    return {
      data: depositsSchema.parse({ topups: served ? [served] : [], next: "" }),
      error: null,
      loading: false,
      requestedAt: undefined,
      reload: () => {
        again((count) => count + 1);
      },
    };
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});
function open(item: object) {
  served = item;
  render(
    <MemoryRouter initialEntries={["/admin/finance/deposits"]}>
      <Deposits />
    </MemoryRouter>,
  );
  const button = screen.getByRole("button", {
    name: /^(Review|View) payment$/,
  });
  fireEvent.click(button);
  return button;
}
const section = () =>
  screen.getByRole("region", { name: /^(Refunded p|P)ayment/ });
function fill() {
  fireEvent.click(
    screen.getByRole("button", { name: "Credit USD 30.92 as cash" }),
  );
  const dialog = screen.getByRole("dialog", {
    name: "Credit USD 30.92 to Maya?",
  });
  fireEvent.change(within(dialog).getByLabelText("Why you credit it"), {
    target: { value: "  Checked at NOWPayments  " },
  });
  fireEvent.click(within(dialog).getByRole("checkbox"));
  return dialog;
}
const submit = (dialog: HTMLElement, clicks = 1) =>
  act(async () => {
    const button = within(dialog).getByRole("button", {
      name: "Credit USD 30.92",
    });
    for (let click = 0; click < clicks; click++) fireEvent.click(button);
    await Promise.resolve();
  });

it("opens the payment, moves the focus there and back, and reads it fresh", () => {
  const button = open(topup);
  expect(section()).toHaveFocus();
  // Pressing it again comes back to the section instead of closing it.
  button.focus();
  fireEvent.click(button);
  expect(section()).toHaveFocus();
  expect(paths).toContain("/admin/finance/deposits?topup=topup");
  expect(section()).toHaveTextContent(
    "Partly paid. The customer sent less than the top-up asked for.",
  );
  expect(section()).toHaveTextContent("31 USDTBSC on BNB Smart Chain (BEP20)");
  fireEvent.click(screen.getByRole("button", { name: "Close payment review" }));
  expect(button).toHaveFocus();
  expect(screen.queryByRole("region", { name: /^Payment/ })).toBeNull();
});

it("credits the server's amount once, with a reason and a checked box", async () => {
  open(topup);
  fireEvent.click(
    screen.getByRole("button", { name: "Credit USD 30.92 as cash" }),
  );
  await submit(screen.getByRole("dialog"));
  expect(screen.getByText("Write at least 10 characters.")).toBeVisible();
  expect(screen.getByText("Tick this box to continue.")).toBeVisible();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));

  vi.mocked(post).mockImplementation(() => {
    served = {
      ...topup,
      state: "settled",
      credited_minor: "3092",
      payments: [{ ...payment, creditable: false, credit }],
    };
    return Promise.resolve({ topups: [], next: "" });
  });
  const dialog = fill();
  await submit(dialog, 2);
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith(
    "/admin/finance/deposits/topup/payments/record/credit",
    {
      request_key: expect.any(String) as string,
      amount_minor: "3092",
      reason: "Checked at NOWPayments",
      checked: true,
    },
    expect.anything(),
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(section()).toHaveFocus();
  expect(section()).toHaveTextContent("USD 30.92 credited to Maya as cash on");
  expect(section()).toHaveTextContent("Credited by Sam");
  expect(screen.queryByRole("button", { name: /as cash$/ })).toBeNull();
  expect(
    screen.getByText("USD 30.92 of USD 50.00 credited"),
  ).toBeInTheDocument();
});

it("repeats an interrupted credit with the same request", async () => {
  open(topup);
  vi.mocked(post).mockRejectedValue(new Error("connection lost"));
  const dialog = fill();
  await submit(dialog);
  await submit(dialog);
  const keys = vi
    .mocked(post)
    .mock.calls.map(
      ([, body]) => (body as { request_key: string }).request_key,
    );
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});

it.each([
  [
    "topup_payment_credited",
    "Someone else already credited this payment. Nothing was credited again.",
  ],
  [
    "topup_payment_changed",
    "This payment changed since you opened it. Nothing was credited. Close this window and check the new amount.",
  ],
])("stops on %s and loads the payment again", async (code, message) => {
  open(topup);
  vi.mocked(post).mockImplementation(() => {
    served = {
      ...topup,
      payments: [{ ...payment, value_minor: "4000" }],
    };
    return Promise.reject(Object.assign(new APIError("refused"), { code }));
  });
  const dialog = fill();
  await submit(dialog);
  expect(within(dialog).getByRole("alert")).toHaveTextContent(message);
  expect(within(dialog).queryByRole("button", { name: /^Credit/ })).toBeNull();
  const close = within(dialog)
    .getAllByRole("button", { name: "Close" })
    .find((button) => button.closest(".staff-dialog-foot"));
  expect(close).toHaveFocus();
  if (close) fireEvent.click(close);
  expect(
    screen.getByRole("button", { name: "Credit USD 40.00 as cash" }),
  ).toBeVisible();
});

it("keeps the refusal readable when the payment needs no decision any more", async () => {
  open(topup);
  vi.mocked(post).mockImplementation(() => {
    served = { ...topup, payments: [] };
    return Promise.reject(
      Object.assign(new APIError("refused"), { code: "topup_payment_changed" }),
    );
  });
  const dialog = fill();
  await submit(dialog);
  expect(within(dialog).getByRole("alert")).toHaveTextContent(
    "Nothing was credited.",
  );
  for (const close of within(dialog).getAllByRole("button", { name: "Close" }))
    fireEvent.click(close);
  expect(section()).toHaveTextContent(
    "This top-up has no payment to review any more.",
  );
});

it("moves the focus to the list when the credited row has left it", () => {
  open(topup);
  served = null;
  fireEvent.click(screen.getByRole("button", { name: "Refresh deposits" }));
  fireEvent.click(screen.getByRole("button", { name: "Close payment review" }));
  expect(screen.getByRole("region", { name: "Wallet deposits" })).toHaveFocus();
});

it("warns that the figures may be old when the last check got no answer", () => {
  open({ ...topup, payments: [{ ...payment, unanswered: true }] });
  expect(section()).toHaveTextContent("these figures may be old");
});

it("explains a payment worth less than a cent and offers no credit", () => {
  open({
    ...topup,
    payments: [
      { ...payment, kind: "too_small", creditable: false, value_minor: "0" },
    ],
  });
  expect(section()).toHaveTextContent("so there is nothing to credit.");
  expect(screen.queryByRole("button", { name: /^Credit/ })).toBeNull();
});

const refunded = {
  ...topup,
  credited_minor: "5000",
  payments: [
    {
      ...payment,
      kind: "refunded",
      creditable: false,
      value_minor: "5000",
      missing_minor: "0",
    },
  ],
};
it("says what a refund takes back, and leaves the action to the wallet", () => {
  open(refunded);
  expect(screen.getAllByRole("row")[1]).toHaveTextContent(
    "Refunded at NOWPayments: USD 50.00 to take back",
  );
  expect(section()).toHaveTextContent(
    "Maya's wallet is paused: USD 50.00 has to be taken back.",
  );
  expect(screen.getByRole("link", { name: "Open wallet" })).toHaveAttribute(
    "href",
    "/admin/finance/wallets/customer",
  );
  expect(
    screen.queryByRole("button", { name: /^(Credit|Take back)/ }),
  ).toBeNull();
});

it("says how much cash a refund still misses", () => {
  open({
    ...refunded,
    payments: [{ ...refunded.payments[0], missing_minor: "1250" }],
  });
  expect(screen.getAllByRole("row")[1]).toHaveTextContent(
    "USD 50.00 to take back, USD 12.50 missing",
  );
  expect(section()).toHaveTextContent(
    "USD 12.50 is missing in available cash.",
  );
});

it("shows who took a refund back, when and why", () => {
  open({
    ...refunded,
    state: "taken_back",
    credited_minor: "0",
    payments: [
      {
        ...refunded.payments[0],
        kind: "taken_back",
        taken_back: {
          ...credit,
          amount_minor: "5000",
          reason: "Refund checked",
        },
      },
    ],
  });
  const row = screen.getAllByRole("row")[1];
  expect(row).toHaveTextContent("Taken back");
  expect(row).toHaveTextContent(
    "Refunded at NOWPayments: USD 50.00 taken back",
  );
  expect(section()).toHaveTextContent(
    "USD 50.00 taken back from Maya's available cash on",
  );
  expect(section()).toHaveTextContent("Taken back by Sam");
  expect(section()).toHaveTextContent("Already creditedUSD 50.00");
  expect(section()).toHaveTextContent("Refund checked");
});

it("shows a credited top-up with an uncredited extra payment as Finance review", () => {
  open({
    ...topup,
    state: "settled",
    credited_minor: "5000",
    payments: [{ ...payment, kind: "extra_partial" }],
  });
  const row = screen.getAllByRole("row")[1];
  expect(row).toHaveTextContent("Finance review");
  expect(row).toHaveTextContent("Extra payment, partial: USD 30.92");
});

it.each([true, false])(
  "says when NOWPayments did not answer the new check (failed: %s)",
  async (failed) => {
    vi.useFakeTimers();
    const unknown = {
      ...payment,
      kind: "unknown",
      value_minor: "",
      received: "0",
      creditable: false,
    };
    open({ ...topup, payments: [unknown] });
    vi.mocked(post).mockResolvedValue({ queued: true });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Check payment again" }),
      );
      await Promise.resolve();
    });
    if (failed)
      served = {
        ...topup,
        payments: [
          { ...unknown, unanswered: true, checked_at: "2026-12-25T10:00:00Z" },
        ],
      };
    for (let step = 0; step < 15; step++)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(2000);
      });
    expect(section()).toHaveTextContent(
      "NOWPayments didn't answer. Try again in a few minutes.",
    );
    expect(
      screen.getByRole("button", { name: "Check payment again" }),
    ).toBeEnabled();
  },
);

it("checks an unknown amount again until NOWPayments has answered", async () => {
  vi.useFakeTimers();
  const unknown = {
    ...payment,
    kind: "unknown",
    value_minor: "",
    received: "0",
    creditable: false,
  };
  open({ ...topup, payments: [unknown] });
  expect(section()).toHaveTextContent("Not reported");
  vi.mocked(post).mockResolvedValue({ queued: true });
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Check payment again" }),
    );
    await Promise.resolve();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/finance/reconcile",
    expect.objectContaining({ payment_id: "5000001111" }),
    expect.anything(),
  );
  expect(section()).not.toHaveTextContent("Checked again on");
  served = {
    ...topup,
    payments: [{ ...unknown, checked_at: "2026-12-25T10:00:00Z" }],
  };
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2000);
  });
  expect(section()).toHaveTextContent(
    "NOWPayments still reports no usable amount, so it can't be credited yet.",
  );
});
