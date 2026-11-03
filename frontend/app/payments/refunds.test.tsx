import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import Refunds from "./refunds";
import type { Transfer } from "./cases-model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
afterEach(() => vi.clearAllMocks());
function transferRecord(state: string): Transfer {
  return {
    id: "refund",
    order_id: "order",
    case_id: "case",
    receipt_id: "receipt",
    kind: "refund",
    currency: "usdttrc20",
    network: "trx",
    amount: "1.234567890123456789",
    terms: "Synthetic exact refund agreement.",
    state,
    issue: "",
    version: 3,
    recipient: { address: "", memo: "" },
    recipient_at: null,
    approved_at: null,
    created_at: "2026-09-12T00:00:00Z",
    updated_at: "2026-09-12T00:00:00Z",
  };
}
function setup(state: string) {
  const reload = vi.fn();
  const transfer = transferRecord(state);
  vi.mocked(useResource).mockReturnValue({
    data: { transfers: [transfer] },
    loading: false,
    error: null,
    reload,
  });
  vi.mocked(post).mockResolvedValue(transfer);
  return reload;
}
it("keeps historical transfers read-only until staff offers a conversion", () => {
  setup("recipient_pending");
  render(<Refunds orderID="order" caseID="" admin={false} owner={false} />);
  expect(
    screen.queryByLabelText(/destination address/i),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Accept exact wallet credit" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it("requires consent to the exact quoted USD amount on the original obligation", async () => {
  const transfer = {
    ...transferRecord("verified"),
    may_convert: true,
    wallet_conversion: {
      version: 2,
      amount_minor: "425",
      terms: "Exact valuation of the accepted original crypto amount.",
      accepted_at: null,
    },
  };
  vi.mocked(useResource).mockReturnValue({
    data: { transfers: [transfer] },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(post).mockResolvedValue(transfer);
  render(<Refunds orderID="order" caseID="" admin={false} owner={false} />);
  const action = screen.getByRole("button", {
    name: "Accept exact wallet credit",
  });
  expect(action).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I agree to receive USD 4.25/));
  fireEvent.click(action);
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.slice(0, 2)).toEqual([
    "/transfers/refund/wallet-conversion",
    { accept: true, version: 3, quote_version: 2, amount_minor: "425" },
  ]);
});
it("requires explicit staff approval before crediting a wallet purchase", async () => {
  const transfer = {
    ...transferRecord("recipient_pending"),
    currency: "USD",
    network: "wallet",
    amount: "4.25",
  };
  vi.mocked(useResource).mockReturnValue({
    data: { transfers: [transfer] },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
  vi.mocked(post).mockResolvedValue(transfer);
  render(<Refunds orderID="order" caseID="" admin owner={false} />);
  const action = screen.getByRole("button", { name: "Credit customer wallet" });
  expect(action).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Approval reason"), {
    target: { value: "Approve the exact reviewed refund." },
  });
  fireEvent.click(screen.getByLabelText(/I reviewed the eligibility/));
  fireEvent.click(action);
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.[0]).toEqual(
    "/admin/refunds/refund/approve",
  );
});
it("locks an uncertain refund proposal and retries its unchanged request", async () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: {
      transfers: [],
      receipts: [
        {
          id: "source",
          state: "confirmed",
          amount: "12.34000001",
          currency: "usdttrc20",
          network: "trx",
          refundable_amount: "12.34000001",
        },
      ],
    },
    error: null,
    loading: false,
    reload,
  });
  vi.mocked(post)
    .mockRejectedValueOnce(new Error("Response lost"))
    .mockResolvedValueOnce({});
  render(<Refunds orderID="order" caseID="case" admin owner />);
  fireEvent.change(screen.getByLabelText("Refund source receipt"), {
    target: { value: "source" },
  });
  fireEvent.change(screen.getByLabelText("Exact refund amount"), {
    target: { value: "1.000000000000000001" },
  });
  fireEvent.change(screen.getByLabelText("Refund proposal terms"), {
    target: {
      value: "Return this exact amount under explicitly reviewed fees.",
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Propose refund" }));
  await screen.findByRole("alert");
  expect(screen.getByLabelText("Exact refund amount")).toBeDisabled();
  expect(screen.getByLabelText("Refund proposal terms")).toBeDisabled();
  const original = vi.mocked(post).mock.calls[0]?.[1];
  fireEvent.click(
    screen.getByRole("button", { name: "Retry exact refund proposal" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(original);
  await waitFor(() =>
    expect(screen.getByLabelText("Exact refund amount")).toBeEnabled(),
  );
});
it("recovers a failed source read locally and preserves the proposal draft on refresh", () => {
  const reload = vi.fn();
  const data = {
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
  };
  let failed = true;
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/payments")
      ? failed
        ? null
        : data
      : { transfers: [] },
    loading: false,
    error:
      path.endsWith("/payments") && failed
        ? new Error("Source unavailable")
        : null,
    reload,
  }));
  const view = render(<Refunds orderID="order" caseID="case" admin owner />);
  expect(screen.getByLabelText("Exact refund amount")).toBeDisabled();
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh refund source evidence" }),
  );
  expect(reload).toHaveBeenCalledOnce();
  failed = false;
  view.rerender(<Refunds orderID="order" caseID="case" admin owner />);
  fireEvent.change(screen.getByLabelText("Exact refund amount"), {
    target: { value: "1.000000000000000001" },
  });
  fireEvent.change(screen.getByLabelText("Refund proposal terms"), {
    target: { value: "Reviewed exact amount and agreed fee conditions." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh refund source evidence" }),
  );
  expect(reload).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText("Exact refund amount")).toHaveValue(
    "1.000000000000000001",
  );
  expect(screen.getByLabelText("Refund proposal terms")).toHaveValue(
    "Reviewed exact amount and agreed fee conditions.",
  );
});
