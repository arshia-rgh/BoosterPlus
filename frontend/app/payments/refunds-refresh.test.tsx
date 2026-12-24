import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import Refunds from "./refunds";
import type { Transfer } from "./cases-model";
import "../../tests/dialog";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
  delete document.body.dataset.portal;
});

it("refreshes nested refund evidence without reusing old consent or discarding a review draft", async () => {
  document.body.dataset.portal = "admin";
  const transfer: Transfer = {
    id: "refund",
    order_id: "order",
    case_id: "case",
    receipt_id: "source",
    kind: "refund",
    currency: "USD",
    network: "wallet",
    amount: "10.00",
    terms: "Reviewed wallet refund.",
    state: "recipient_pending",
    issue: "",
    version: 3,
    recipient: { address: "", memo: "" },
    recipient_at: null,
    approved_at: null,
    created_at: "2026-09-12T00:00:00Z",
    updated_at: "2026-09-12T00:00:00Z",
  };
  let evidenceVersion = 1;
  let quote = {
    transfer_id: transfer.id,
    version: transfer.version,
    beneficiary: { id: "buyer", display_name: "Reviewed customer" },
    amount_minor: "1000",
    cash_minor: "1000",
    promo_minor: "0",
    review_token: "original-sources",
    eligible: true,
    blocked_reason: "",
  };
  vi.mocked(get).mockImplementation((path) => {
    if (path === "/admin/orders/order/refunds")
      return Promise.resolve({ transfers: [transfer] });
    if (path === "/admin/orders/order/payments")
      return Promise.resolve({
        receipts: [
          {
            id: "source",
            state: "confirmed",
            amount: "20.00",
            currency: "USD",
            network: "wallet",
            refundable_amount: evidenceVersion === 1 ? "20.00" : "10.00",
          },
        ],
      });
    if (path === "/admin/refunds/refund/wallet-review")
      return Promise.resolve(quote);
    if (path === "/admin/refunds/refund/history?after=0")
      return Promise.resolve({
        events: [
          {
            version: evidenceVersion,
            action: "review_updated",
            created_at: "2026-09-12T00:00:00Z",
            snapshot: null,
          },
        ],
        next: 0,
        attempts: [],
        more_attempts: false,
      });
    throw new Error(`Unexpected nested refund read: ${path}`);
  });
  const view = (version: number) => (
    <MemoryRouter>
      <Refunds
        orderID="order"
        orderVersion={version}
        caseID="case"
        admin
        owner={false}
        layered
      />
    </MemoryRouter>
  );
  const rendered = render(view(1));
  fireEvent.click(await screen.findByText("Propose another refund"));
  await waitFor(() =>
    expect(screen.getByLabelText("Refund source receipt")).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Refund source receipt"), {
    target: { value: "source" },
  });
  fireEvent.click(screen.getByText("Refund terms and transfer history"));
  fireEvent.click(
    screen.getByRole("button", { name: "Review transfer history" }),
  );
  // AB1: the action reads as a word (getByText collapses the no-break space).
  await screen.findByText("Revision 1 · Review updated");
  const open = screen.getByRole("button", { name: "Review wallet refund" });
  await waitFor(() => expect(open).toBeEnabled());
  fireEvent.click(open);
  const dialog = screen.getByRole("dialog", { name: "Approve wallet refund" });
  await waitFor(() =>
    expect(within(dialog).getByLabelText("Approval reason")).toBeEnabled(),
  );
  fireEvent.change(within(dialog).getByLabelText("Approval reason"), {
    target: { value: "Keep the reason while verifying new source evidence." },
  });
  fireEvent.click(within(dialog).getByLabelText(/I reviewed USD 10.00 cash/));
  expect(
    within(dialog).getByRole("button", { name: "Credit customer wallet" }),
  ).toBeEnabled();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close Approve wallet refund" }),
  );
  evidenceVersion = 2;
  quote = {
    ...quote,
    cash_minor: "750",
    promo_minor: "250",
    review_token: "refreshed-sources",
  };
  rendered.rerender(view(2));
  await screen.findByText("Revision 2 · Review updated");
  await screen.findByText(/Remaining refundable amount: 10.00/);
  await waitFor(() => expect(open).toBeEnabled());
  fireEvent.click(open);
  await waitFor(() =>
    expect(within(dialog).getByLabelText("Approval reason")).toBeEnabled(),
  );
  expect(within(dialog).getByLabelText("Approval reason")).toHaveValue(
    "Keep the reason while verifying new source evidence.",
  );
  expect(
    within(dialog).getByLabelText(/I reviewed USD 7.50 cash/),
  ).not.toBeChecked();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Credit customer wallet" }),
  );
  expect(
    within(dialog).getByLabelText(/I reviewed USD 7.50 cash/),
  ).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
});

it("refreshes order-linked refunds while retaining and locking the existing proposal draft", async () => {
  document.body.dataset.portal = "admin";
  let transfers: Transfer[] = [];
  let pending: Promise<{ transfers: Transfer[] }> | null = null;
  let resolve!: (value: { transfers: Transfer[] }) => void;
  const refundReads = vi.fn();
  vi.mocked(get).mockImplementation((path) => {
    if (path === "/admin/orders/order/refunds") {
      refundReads();
      return pending ?? Promise.resolve({ transfers });
    }
    if (path === "/admin/orders/order/payments")
      return Promise.resolve({
        receipts: [
          {
            id: "source",
            state: "confirmed",
            amount: "12.34",
            currency: "usdttrc20",
            network: "trx",
            refundable_amount: "12.34",
          },
        ],
      });
    throw new Error(`Unexpected refund read: ${path}`);
  });
  const view = (version: number, disabled = false) => (
    <MemoryRouter>
      <Refunds
        orderID="order"
        orderVersion={version}
        caseID="case"
        admin
        owner={false}
        layered
        disabled={disabled}
      />
    </MemoryRouter>
  );
  const rendered = render(view(1));
  fireEvent.click(await screen.findByText("Propose another refund"));
  await waitFor(() =>
    expect(screen.getByLabelText("Exact refund amount")).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Refund source receipt"), {
    target: { value: "source" },
  });
  fireEvent.change(screen.getByLabelText("Exact refund amount"), {
    target: { value: "1.00" },
  });
  fireEvent.change(screen.getByLabelText("Refund proposal terms"), {
    target: {
      value: "Keep this reviewed refund proposal during the order refresh.",
    },
  });
  const readsBefore = refundReads.mock.calls.length;
  pending = new Promise((done) => {
    resolve = done;
  });
  rendered.rerender(view(2, true));
  expect(screen.getByLabelText("Exact refund amount")).toBeDisabled();
  expect(refundReads).toHaveBeenCalledTimes(readsBefore);
  rendered.rerender(view(2));
  await waitFor(() => {
    expect(refundReads).toHaveBeenCalledTimes(readsBefore + 1);
  });
  expect(screen.getByLabelText("Exact refund amount")).toBeDisabled();
  expect(screen.getByLabelText("Refund proposal terms")).toHaveValue(
    "Keep this reviewed refund proposal during the order refresh.",
  );
  transfers = [
    {
      id: "refund",
      order_id: "order",
      case_id: "case",
      receipt_id: "source",
      kind: "refund",
      currency: "usdttrc20",
      network: "trx",
      amount: "1.00",
      terms: "Historical cancelled proposal.",
      state: "cancelled",
      issue: "",
      version: 3,
      recipient: { address: "", memo: "" },
      recipient_at: null,
      approved_at: null,
      created_at: "2026-09-12T00:00:00Z",
      updated_at: "2026-09-12T00:00:00Z",
    },
  ];
  const response = pending;
  pending = null;
  await act(async () => {
    resolve({ transfers });
    await response;
  });
  await waitFor(() =>
    expect(screen.getByLabelText("Exact refund amount")).toBeEnabled(),
  );
  expect(screen.getByText("Refund history · 1 record")).toBeVisible();
  expect(screen.getByLabelText("Refund source receipt")).toHaveValue("source");
  expect(screen.getByLabelText("Exact refund amount")).toHaveValue("1.00");
  expect(screen.getByLabelText("Refund proposal terms")).toHaveValue(
    "Keep this reviewed refund proposal during the order refresh.",
  );
  expect(post).not.toHaveBeenCalled();
});
