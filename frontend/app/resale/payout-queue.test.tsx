import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { I18nProvider } from "../i18n/provider";
import { useResource } from "../orders/resource";
import SellerPayoutQueue from "./payout-queue";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
const settlement = {
  required: true,
  decision_id: "",
  decision: "",
  original_minor: "9000",
  payable_minor: "9000",
  decided_at: null,
};
const transfer = {
  id: "payout",
  order_id: "order",
  case_id: "",
  receipt_id: "",
  kind: "seller_payout",
  beneficiary_id: "seller",
  currency: "usd",
  network: "wallet",
  amount: "90.00",
  terms: "Accepted seller agreement remains unchanged.",
  state: "recipient_pending",
  issue: "",
  version: 3,
  recipient: { address: "", memo: "" },
  recipient_at: null,
  approved_at: null,
  created_at: "2026-11-03T00:00:00Z",
  updated_at: "2026-11-03T00:00:00Z",
  seller_settlement: settlement,
};
const evidence = {
  ...settlement,
  beneficiary: { id: "seller", display_name: "Reviewed seller" },
  transfer_id: "payout",
  seller_offer_id: "offer",
  transfer_version: 3,
  refunded_minor: "1234",
  review_token: "review-one",
  may_decide: true,
  history: [],
};
function setup(review = evidence) {
  const session = { user: { role: "owner" } },
    queue = {
      enabled: true,
      items: [
        {
          transfer,
          submission_id: "submission",
          eligible: false,
          due_at: "2026-11-07T12:00:00Z",
        },
      ],
      next: "next-page",
    };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("/seller-settlements/")
      ? review
      : path === "/auth/session"
        ? session
        : queue,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
}
it("retains the seller settlement draft across both inline closes and preserves the exact retry without releasing funds", async () => {
  setup();
  let reject: ((error: Error) => void) | undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((_resolve, failed) => {
        reject = failed;
      }),
  );
  render(
    <MemoryRouter
      initialEntries={["/admin/finance?view=payouts&payoutAfter=existing"]}
    >
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  expect(
    screen.getByText("USD 90.00", { selector: ".staff-money" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Wallet seller" })).toHaveAttribute(
    "href",
    "/admin/finance/wallets/seller",
  );
  expect(
    screen.queryByLabelText("Settlement decision"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Review payout/ }));
  expect(
    screen.getByRole("heading", { name: "Review seller payout and agreement" }),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Open the seller submission" }),
  ).toHaveAttribute("href", "/admin/submissions/submission?section=payout");
  fireEvent.click(
    screen.getByRole("button", { name: "Review seller settlement" }),
  );
  fireEvent.change(screen.getByLabelText("Settlement decision"), {
    target: { value: "reduce" },
  });
  fireEvent.change(screen.getByLabelText("Reviewed payable amount (USD)"), {
    target: { value: "75.00" },
  });
  for (const label of [
    "Decision reason (staff only)",
    "Accepted agreement basis (staff only)",
    "Evidence and references (staff only)",
    "Seller response or opportunity to respond (staff only)",
  ])
    fireEvent.change(screen.getByLabelText(label), {
      target: { value: `Reviewed exact details for ${label}.` },
    });
  fireEvent.click(
    screen.getByRole("button", { name: "Close settlement review" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Close payout review" }));
  fireEvent.click(screen.getByRole("button", { name: /^Review payout/ }));
  fireEvent.click(
    screen.getByRole("button", { name: "Review seller settlement" }),
  );
  expect(screen.getByLabelText("Reviewed payable amount (USD)")).toHaveValue(
    "75.00",
  );
  expect(screen.getByLabelText("Decision reason (staff only)")).toHaveValue(
    "Reviewed exact details for Decision reason (staff only).",
  );
  fireEvent.click(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Record settlement decision" }),
  );
  expect(
    screen.getByRole("button", { name: "Close payout review" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Close settlement review" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Refresh settlement evidence" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Refresh seller payouts" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "More seller obligations" }),
  ).toBeDisabled();
  expect(post).toHaveBeenCalledTimes(1);
  expect(vi.mocked(post).mock.calls[0]?.[0]).toBe(
    "/admin/finance/seller-settlements/payout",
  );
  const first = vi.mocked(post).mock.calls[0]?.[1];
  expect(first).toMatchObject({
    review_token: "review-one",
    decision: "reduce",
    payable_minor: "7500",
  });
  act(() => {
    reject?.(new Error("Response unavailable"));
  });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Record settlement decision" }),
    ).toBeEnabled(),
  );
  expect(screen.getByLabelText("Reviewed payable amount (USD)")).toHaveValue(
    "75.00",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Record settlement decision" }),
  );
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(first);
  act(() => {
    reject?.(new Error("Response unavailable"));
  });
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Record settlement decision" }),
    ).toBeEnabled(),
  );
  expect(
    screen.queryByRole("button", { name: "Credit seller wallet" }),
  ).not.toBeInTheDocument();
});
it("requires fresh settlement review when the authoritative review token changes", async () => {
  setup();
  const view = render(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Review payout/ }));
  fireEvent.click(
    screen.getByRole("button", { name: "Review seller settlement" }),
  );
  fireEvent.change(screen.getByLabelText("Decision reason (staff only)"), {
    target: { value: "Old reviewed reason." },
  });
  fireEvent.click(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  );
  setup({ ...evidence, review_token: "new-evidence" });
  view.rerender(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Decision reason (staff only)")).toHaveValue(
      "",
    );
  });
  expect(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  ).not.toBeChecked();
  fireEvent.click(
    screen.getByRole("button", { name: "Record settlement decision" }),
  );
  expect(
    screen.getByLabelText(
      /I reviewed the accepted terms, evidence, seller response/,
    ),
  ).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
});

it("keeps settlement drafts through recoverable queue and evidence failures while disabling decisions", () => {
  let failed = false;
  const session = { user: { role: "owner" } },
    queue = {
      enabled: true,
      items: [
        {
          transfer,
          submission_id: "submission",
          eligible: false,
          due_at: null,
        },
      ],
      next: "",
    };
  vi.mocked(useResource).mockImplementation((path) => ({
    data:
      path === "/auth/session"
        ? session
        : failed
          ? null
          : path.includes("/seller-settlements/")
            ? evidence
            : queue,
    error:
      failed && path !== "/auth/session" ? new Error("Read unavailable") : null,
    loading: false,
    reload: vi.fn(),
  }));
  const view = render(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Review payout/ }));
  fireEvent.click(
    screen.getByRole("button", { name: "Review seller settlement" }),
  );
  fireEvent.change(screen.getByLabelText("Decision reason (staff only)"), {
    target: { value: "Retained decision reason." },
  });
  failed = true;
  view.rerender(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("Decision reason (staff only)")).toHaveValue(
    "Retained decision reason.",
  );
  expect(screen.getByLabelText("Decision reason (staff only)")).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Record settlement decision" }),
  ).toBeDisabled();
  failed = false;
  view.rerender(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("Decision reason (staff only)")).toHaveValue(
    "Retained decision reason.",
  );
  expect(screen.getByLabelText("Decision reason (staff only)")).toBeEnabled();
  expect(post).not.toHaveBeenCalled();
});
it("explains a failed session read that blocks decisions and retries it (card #570)", () => {
  const sessionReload = vi.fn(),
    queueReload = vi.fn();
  const queue = {
    enabled: true,
    items: [
      { transfer, submission_id: "submission", eligible: false, due_at: null },
    ],
    next: "",
  };
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/auth/session"
      ? {
          data: null,
          error: new Error("Session unavailable"),
          loading: false,
          reload: sessionReload,
        }
      : {
          data: path.includes("/seller-settlements/") ? evidence : queue,
          error: null,
          loading: false,
          reload: queueReload,
        },
  );
  render(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  expect(
    screen.getByText(/We couldn't refresh the seller payouts/),
  ).toBeVisible();
  // The card head's refresh and the warning's retry both re-read the session.
  expect(
    screen.getByRole("button", { name: "Refresh seller payouts" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(sessionReload).toHaveBeenCalled();
  expect(queueReload).toHaveBeenCalled();
});
it.each([
  ["usd", "64.00", "USD 64.00"],
  ["usd", "64.123456", "USD 64.123456"],
  ["usdttrc20", "1.5", "1.5 USDTTRC20"],
])(
  "shows a %s off-wallet payout amount %s as %s in the money style (AA2)",
  (currency, amount, shown) => {
    const session = { user: { role: "owner" } },
      queue = {
        enabled: true,
        items: [
          {
            transfer: {
              ...transfer,
              network: "bsc",
              currency,
              amount,
              seller_settlement: { ...settlement, required: false },
            },
            submission_id: "submission",
            eligible: false,
            due_at: null,
          },
        ],
        next: "",
      };
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path.includes("/seller-settlements/")
        ? evidence
        : path === "/auth/session"
          ? session
          : queue,
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
    render(
      <MemoryRouter>
        <SellerPayoutQueue />
      </MemoryRouter>,
    );
    expect(screen.getByText(shown, { selector: ".staff-money" })).toBeVisible();
  },
);
it("shows the reviewed payable only after a settlement decision", () => {
  const session = { user: { role: "owner" } };
  const decided = {
    ...settlement,
    required: false,
    decision_id: "decision",
    decision: "reduce",
    payable_minor: "7500",
  };
  const queue = {
    enabled: true,
    items: [
      {
        transfer: { ...transfer, seller_settlement: decided },
        submission_id: "submission",
        eligible: true,
        due_at: null,
      },
      {
        transfer: { ...transfer, id: "second" },
        submission_id: "submission",
        eligible: false,
        due_at: null,
      },
    ],
    next: "",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : queue,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  expect(screen.getByText(/Reviewed payable:/).textContent).toMatch(
    /USD 75\.00/,
  );
  expect(screen.getAllByText(/Reviewed payable:/)).toHaveLength(1);
  expect(
    screen.getByText("Currently eligible for authorization"),
  ).toBeVisible();
  expect(
    screen.getByText("Conditions require review before authorization"),
  ).toBeVisible();
  // No pages: the pager is not drawn.
  expect(
    screen.queryByRole("button", { name: "First seller obligations" }),
  ).not.toBeInTheDocument();
});

it("shows a payout's own state in the list unless its settlement needs review", () => {
  const item = (id: string, state: string, required = false) => ({
    transfer: {
      ...transfer,
      id,
      state,
      seller_settlement: { ...settlement, required },
    },
    submission_id: "submission",
    eligible: false,
    due_at: null,
  });
  const session = { user: { role: "owner" } };
  const queue = {
    enabled: true,
    items: [
      item("one", "recipient_pending"),
      item("two", "failed"),
      item("three", "failed", true),
    ],
    next: "",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : queue,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  render(
    <MemoryRouter>
      <SellerPayoutQueue />
    </MemoryRouter>,
  );
  expect(screen.getByText("Destination needed")).toBeVisible();
  expect(screen.getAllByText("Failed")).toHaveLength(1);
  expect(screen.getByText("Settlement review needed")).toBeVisible();
});

it("writes a plain accepted amount in the reader's number format", () => {
  const item = {
    transfer: { ...transfer, seller_settlement: null, amount: "64.00" },
    submission_id: "submission",
    eligible: true,
    due_at: null,
  };
  const queue = { enabled: true, items: [item], next: "" };
  const session = { user: { role: "owner" } };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : queue,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  const { container } = render(
    <I18nProvider locale="fr" resources={{}}>
      <MemoryRouter>
        <SellerPayoutQueue />
      </MemoryRouter>
    </I18nProvider>,
  );
  expect(container.querySelector(".staff-money")).toHaveTextContent(
    "USD 64,00",
  );
});

it.each([
  [
    "owner",
    "0",
    "Needs your approval",
    "Buyer paid fully with spending credit",
  ],
  [
    "administrator",
    "3400",
    "Waiting for the owner",
    "Buyer paid partly with spending credit",
  ],
])(
  "waits for the owner when spending credit paid for the sale: %s (#1076)",
  async (role, cash, chip, mark) => {
    const queue = {
      enabled: true,
      items: [
        {
          transfer: {
            ...transfer,
            seller_settlement: undefined,
            credit_funding: {
              credit_minor: "6600",
              cash_minor: cash,
              total_minor: "10000",
            },
          },
          submission_id: "submission",
          eligible: true,
          due_at: null,
        },
      ],
      next: "",
    };
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path === "/auth/session" ? { user: { role } } : queue,
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
    render(
      <MemoryRouter>
        <SellerPayoutQueue />
      </MemoryRouter>,
    );
    expect(screen.getByText(chip)).toBeVisible();
    expect(screen.getByText(mark)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /^Review payout/ }));
    expect(
      screen.getByRole("heading", {
        name: "How the buyer paid for this order",
      }),
    ).toBeVisible();
    if (role === "administrator") {
      expect(
        screen.getByText(
          "Waiting for the owner. The buyer paid partly with spending credit, so only the owner can approve the seller's USD 90.00.",
        ),
      ).toBeVisible();
      expect(
        screen.queryByRole("button", { name: /seller wallet|pay seller/ }),
      ).not.toBeInTheDocument();
      return;
    }
    // In the form, and once more for phones, where CSS hides the form.
    const lines = screen.getAllByText(
      "The buyer paid fully with spending credit, so the seller's USD 90.00 needs your approval.",
    );
    expect(lines.map((line) => line.hasAttribute("data-phone-only"))).toEqual([
      true,
      false,
    ]);
    fireEvent.change(screen.getByLabelText("Why you approve it"), {
      target: { value: "Checked the launch offer" },
    });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: "Approve and pay seller" }),
    );
    await waitFor(() => {
      expect(post).toHaveBeenCalledWith(
        "/admin/payouts/payout/approve",
        expect.objectContaining({ reason: "Checked the launch offer" }),
        expect.anything(),
      );
    });
  },
);

it.each(["owner", "administrator"])(
  "does not call it the owner's turn before the conditions are met: %s",
  (role) => {
    const item = {
      transfer: {
        ...transfer,
        seller_settlement: undefined,
        credit_funding: {
          credit_minor: "6600",
          cash_minor: "3400",
          total_minor: "10000",
        },
      },
      submission_id: "submission",
      eligible: false,
      due_at: null,
    };
    const queue = { enabled: true, items: [item], next: "" };
    vi.mocked(useResource).mockImplementation((path) => ({
      data: path === "/auth/session" ? { user: { role } } : queue,
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
    render(<SellerPayoutQueue />, { wrapper: MemoryRouter });
    fireEvent.click(screen.getByRole("button", { name: /^Review payout/ }));
    expect(
      screen.getByRole("heading", {
        name: "How the buyer paid for this order",
      }),
    ).toBeVisible();
    expect(
      screen.queryByText(/needs your approval|Waiting for the owner/i),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Approve and pay seller" }),
    ).not.toBeInTheDocument();
  },
);

it("keeps the review open with its result when the paid payout leaves the list (#1076)", async () => {
  const funding = {
    credit_minor: "6600",
    cash_minor: "3400",
    total_minor: "10000",
  };
  const waiting = {
    ...transfer,
    seller_settlement: undefined,
    credit_funding: funding,
  };
  const item = {
    transfer: waiting,
    submission_id: "submission",
    eligible: true,
    due_at: null,
  };
  const session = { user: { role: "owner" } };
  let queue = { enabled: true, items: [item], next: "" };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path === "/auth/session" ? session : queue,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  vi.mocked(post).mockImplementation(() => {
    queue = { ...queue, items: [] };
    return Promise.resolve({
      ...waiting,
      state: "confirmed",
      version: 4,
      wallet_credit: {
        entry_id: "entry",
        amount_minor: "9000",
        cash_minor: "9000",
        promo_minor: "0",
      },
      credit_funding: {
        ...funding,
        approval: {
          name: "Sample owner",
          reason: "Checked the launch offer",
          at: "2026-11-06T12:00:00Z",
        },
      },
    });
  });
  render(<SellerPayoutQueue />, { wrapper: MemoryRouter });
  fireEvent.click(screen.getByRole("button", { name: /^Review payout/ }));
  fireEvent.change(screen.getByLabelText("Why you approve it"), {
    target: { value: "Checked the launch offer" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  // Looked up each time: it is drawn again if the list drops it first.
  const review = () =>
    screen.getByRole("region", { name: "Review seller payout and agreement" });
  await waitFor(() => {
    expect(review()).toHaveFocus();
  });
  // A click in a browser focuses the button, which is gone afterwards.
  const approve = screen.getByRole("button", {
    name: "Approve and pay seller",
  });
  approve.focus();
  expect(approve).toHaveFocus();
  fireEvent.click(approve);
  expect(await screen.findByText("Approved by the owner")).toBeVisible();
  expect(screen.getByText("Checked the launch offer")).toBeVisible();
  expect(screen.getByText("Credited to wallet · USD 90.00")).toBeVisible();
  expect(screen.getByText("No outstanding seller obligations.")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Approve and pay seller" }),
  ).not.toBeInTheDocument();
  await waitFor(() => {
    expect(review()).toHaveFocus();
  });
});
