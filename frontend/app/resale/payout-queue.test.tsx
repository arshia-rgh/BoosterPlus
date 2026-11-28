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
  expect(screen.getByRole("heading", { name: "USD 90.00" })).toBeVisible();
  expect(
    screen.queryByLabelText("Settlement decision"),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Review payout" }));
  expect(
    screen.getByRole("link", { name: "Review seller payout and agreement" }),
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
  fireEvent.click(screen.getByRole("button", { name: "Review payout" }));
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
    // R-013: the staff queue's refresh is the 16 px icon named "Refresh".
    screen.getByRole("button", { name: "Refresh" }),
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
  fireEvent.click(screen.getByRole("button", { name: "Review payout" }));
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
  expect(
    screen.getByRole("button", { name: "Record settlement decision" }),
  ).toBeDisabled();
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
  fireEvent.click(screen.getByRole("button", { name: "Review payout" }));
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
    const heading = screen.getByRole("heading", { name: shown });
    expect(heading).toHaveClass("money");
    // AA3: the raw state reads in sentence case; the saved value is unchanged.
    expect(
      screen.getByText("Recipient pending", { selector: "strong" }),
    ).toBeVisible();
  },
);
