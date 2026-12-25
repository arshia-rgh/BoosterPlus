import { MemoryRouter } from "react-router";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LOCALE_ENTRIES } from "../i18n/locale";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import Refunds, { TransferRecord } from "./refunds";
import type { Transfer } from "./cases-model";
import "../../tests/dialog";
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
  const heading = screen.getByRole("heading", {
    name: "Refund\u00a0· 1.234567890123456789 USDTTRC20\u00a0· Historical agreement",
  });
  expect(heading.querySelector(".money")).toHaveTextContent(
    /^1\.234567890123456789 USDTTRC20$/,
  );
  // Z3: each "·" is held to the word before it, so no line starts with it.
  expect(heading.textContent).not.toMatch(/ ·/);
  expect(heading.textContent).toMatch(
    /^Refund\u00a0· .+\u00a0· Historical agreement$/,
  );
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
  const box = screen.getByLabelText(/I agree to receive USD 4.25/);
  // DESIGN §6.9: an unticked press answers at the box and sends nothing.
  fireEvent.click(action);
  expect(box).toHaveAccessibleDescription("Tick this box to continue.");
  await waitFor(() => {
    expect(box).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(box);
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
  const quote = {
    transfer_id: transfer.id,
    version: transfer.version,
    beneficiary: { id: "buyer", display_name: "Reviewed customer" },
    amount_minor: "425",
    cash_minor: "125",
    promo_minor: "300",
    review_token: "current-sources",
    eligible: true,
    blocked_reason: "",
  };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/wallet-review") ? quote : { transfers: [transfer] },
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  vi.mocked(post).mockResolvedValue(transfer);
  render(<Refunds orderID="order" caseID="" admin owner={false} />, {
    wrapper: MemoryRouter,
  });
  const action = screen.getByRole("button", { name: "Credit customer wallet" });
  fireEvent.change(screen.getByLabelText("Approval reason"), {
    target: { value: "Approve the exact reviewed refund." },
  });
  fireEvent.click(action);
  const box = screen.getByLabelText(/I reviewed USD 1.25 cash/);
  expect(box).toHaveAccessibleDescription("Tick this box to continue.");
  await waitFor(() => {
    expect(box).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
  const sources = screen.getByRole("region", { name: "Review refund sources" });
  expect(sources).toHaveTextContent(
    "Total refund: USD 4.25 · Cash restored: USD 1.25 · Spending credit restored: USD 3.00.",
  );
  expect(sources).toHaveTextContent(
    "cannot be withdrawn. The amount and sources are checked again when you approve.",
  );
  fireEvent.click(
    screen.getByLabelText(
      /I reviewed USD 1.25 cash and USD 3.00 spending credit/,
    ),
  );
  fireEvent.click(action);
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(vi.mocked(post).mock.calls[0]?.[0]).toEqual(
    "/admin/refunds/refund/approve",
  );
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    refund_review_token: "current-sources",
    refund_beneficiary_id: "buyer",
    refund_amount_minor: "425",
    refund_cash_minor: "125",
    refund_promo_minor: "300",
  });
});

it.each(LOCALE_ENTRIES.map(([locale]) => locale))(
  "states the refund sources in whole amounts and whole sentences in %s",
  async (locale) => {
    const transfer = {
      ...transferRecord("recipient_pending"),
      currency: "USD",
      network: "wallet",
      amount: "4.25",
    };
    vi.mocked(useResource).mockReturnValue({
      data: {
        transfer_id: transfer.id,
        version: transfer.version,
        beneficiary: { id: "buyer", display_name: "Reviewed customer" },
        amount_minor: "425",
        cash_minor: "125",
        promo_minor: "300",
        review_token: "current-sources",
        eligible: true,
        blocked_reason: "",
      },
      error: null,
      loading: false,
      reload: vi.fn(),
    });
    const { container } = render(
      <I18nProvider
        locale={locale}
        resources={await loadResources(locale, ["payments"])}
      >
        <TransferRecord
          record={transfer}
          admin
          owner={false}
          reload={vi.fn()}
          refreshing={false}
          compactReview
        />
      </I18nProvider>,
      { wrapper: MemoryRouter },
    );
    const sources = container.querySelector(".finance-refund-sources");
    const amounts = [...(sources?.querySelectorAll(".money") ?? [])];
    expect(amounts).toHaveLength(3);
    for (const amount of amounts)
      expect(amount.textContent).toMatch(/^USD\u00a0\S+$/);
    expect(sources).not.toHaveTextContent(/false|\{\{/);
    if (locale !== "en")
      expect(sources).not.toHaveTextContent(/The amount|cannot be withdrawn/);
  },
);

it("requires renewed confirmation when the reviewed refund sources change", () => {
  const transfer = {
    ...transferRecord("recipient_pending"),
    currency: "USD",
    network: "wallet",
    amount: "0.01",
  };
  let quote = {
    transfer_id: transfer.id,
    version: transfer.version,
    beneficiary: { id: "buyer", display_name: "Reviewed customer" },
    amount_minor: "1",
    cash_minor: "0",
    promo_minor: "1",
    review_token: "before-other-refund",
    eligible: true,
    blocked_reason: "",
  };
  vi.mocked(useResource).mockImplementation(() => ({
    data: quote,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  const view = render(
    <TransferRecord
      record={transfer}
      admin
      owner={false}
      reload={vi.fn()}
      refreshing={false}
    />,
    { wrapper: MemoryRouter },
  );
  fireEvent.click(
    screen.getByLabelText(
      /I reviewed USD 0.00 cash and USD 0.01 spending credit/,
    ),
  );
  expect(
    screen.getByRole("button", { name: "Credit customer wallet" }),
  ).toBeEnabled();
  quote = {
    ...quote,
    cash_minor: "1",
    promo_minor: "0",
    review_token: "after-other-refund",
  };
  view.rerender(
    <TransferRecord
      record={transfer}
      admin
      owner={false}
      reload={vi.fn()}
      refreshing={false}
    />,
  );
  const box = screen.getByLabelText(
    /I reviewed USD 0.01 cash and USD 0.00 spending credit/,
  );
  expect(box).not.toBeChecked();
  fireEvent.click(
    screen.getByRole("button", { name: "Credit customer wallet" }),
  );
  expect(box).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
});

it("does not load staff refund tokens in the customer view", () => {
  const transfer = {
    ...transferRecord("recipient_pending"),
    currency: "USD",
    network: "wallet",
    amount: "4.25",
  };
  render(
    <TransferRecord
      record={transfer}
      admin={false}
      owner={false}
      reload={vi.fn()}
      refreshing={false}
    />,
  );
  expect(useResource).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("button", { name: "Credit customer wallet" }),
  ).not.toBeInTheDocument();
});
it("writes a wallet payout's amount as USD first, for the seller and for staff", () => {
  const record = {
    ...transferRecord("wallet_credited"),
    kind: "seller_payout",
    currency: "USD",
    network: "wallet",
    amount: "180.00",
    seller_agreement: {
      id: "agreement",
      accepted_at: null,
      terms: {
        model: "consignment" as const,
        currency: "USD",
        network: "wallet",
        amount: "180.00",
        proceeds_basis: "Synthetic basis.",
        fees: "Synthetic fees.",
        transfer_requirements: "Synthetic requirements.",
        dispute_terms: "Synthetic dispute terms.",
        withdrawal_terms: "Synthetic withdrawal terms.",
        payout_delay_hours: 72,
        payout_deadline_hours: 168,
      },
    },
  };
  const show = (admin: boolean) =>
    render(
      <TransferRecord
        record={record}
        admin={admin}
        owner={false}
        reload={vi.fn()}
        refreshing={false}
      />,
      { wrapper: MemoryRouter },
    );
  const own = show(false);
  expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
    "Seller proceeds · USD 180.00 · Your USD wallet",
  );
  expect(screen.queryByText("Payment arrangement")).not.toBeInTheDocument();
  own.unmount();
  show(true);
  expect(
    screen.getByText("Payment arrangement").nextElementSibling,
  ).toHaveTextContent("Pay after buyer delivery and initial inspection");
  const heading = screen.getByRole("heading", { level: 3 });
  expect(heading).toHaveTextContent(
    "Seller proceeds · USD 180.00 · PLAYORA wallet",
  );
  // A no-break space keeps the amount on one line.
  expect(heading.querySelector(".money")?.textContent).toBe("USD\u00a0180.00");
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
  // #636: the proposal form's own submit is its primary.
  expect(
    screen.getByRole("button", { name: "Propose refund" }),
  ).not.toHaveClass("secondary");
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

it("keeps an opted-in wallet approval draft on close, invalidates changed source consent and locks pending dismissal", async () => {
  const transfer = {
    ...transferRecord("recipient_pending"),
    currency: "USD",
    network: "wallet",
    amount: "4.25",
  };
  let quote = {
    transfer_id: transfer.id,
    version: transfer.version,
    beneficiary: { id: "buyer", display_name: "Reviewed customer" },
    amount_minor: "425",
    cash_minor: "125",
    promo_minor: "300",
    review_token: "first-sources",
    eligible: true,
    blocked_reason: "",
  };
  const refundList = { transfers: [transfer] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/wallet-review") ? quote : refundList,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  let finish: (() => void) | undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = () => {
          resolve(transfer);
        };
      }),
  );
  const view = render(
    <MemoryRouter>
      <Refunds orderID="order" caseID="" admin owner={false} layered />
    </MemoryRouter>,
  );
  const trigger = screen.getByRole("button", { name: "Review wallet refund" });
  const heading = screen.getByRole("heading", {
    name: "Refund\u00a0· USD 4.25",
  });
  expect(heading.querySelector(".money")).toHaveTextContent(/^USD 4\.25$/);
  expect(
    screen.queryByRole("button", { name: "Credit customer wallet" }),
  ).not.toBeInTheDocument();
  trigger.focus();
  fireEvent.click(trigger);
  let dialog = screen.getByRole("dialog", { name: "Approve wallet refund" });
  fireEvent.change(within(dialog).getByLabelText("Approval reason"), {
    target: { value: "Approve only these exact sources." },
  });
  fireEvent.click(within(dialog).getByLabelText(/I reviewed USD 1.25 cash/));
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Close Approve wallet refund" }),
  );
  expect(trigger).toHaveFocus();
  fireEvent.click(trigger);
  dialog = screen.getByRole("dialog", { name: "Approve wallet refund" });
  expect(within(dialog).getByLabelText("Approval reason")).toHaveValue(
    "Approve only these exact sources.",
  );
  quote = {
    ...quote,
    cash_minor: "225",
    promo_minor: "200",
    review_token: "new-sources",
  };
  view.rerender(
    <MemoryRouter>
      <Refunds orderID="order" caseID="" admin owner={false} layered />
    </MemoryRouter>,
  );
  const approve = within(dialog).getByRole("button", {
    name: "Credit customer wallet",
  });
  const box = within(dialog).getByLabelText(/I reviewed USD 2.25 cash/);
  expect(box).not.toBeChecked();
  fireEvent.click(approve);
  expect(box).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(box);
  fireEvent.click(approve);
  expect(
    within(dialog).getByRole("button", { name: "Close Approve wallet refund" }),
  ).toBeDisabled();
  expect(
    within(dialog).getByText(/Submitting the refund decision/),
  ).toBeVisible();
  fireEvent(dialog, new Event("cancel", { bubbles: true, cancelable: true }));
  expect(dialog).toBeVisible();
  expect(post).toHaveBeenCalledTimes(1);
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    refund_review_token: "new-sources",
    refund_cash_minor: "225",
    refund_promo_minor: "200",
    refund_beneficiary_id: "buyer",
  });
  act(() => {
    finish?.();
  });
  await waitFor(() => expect(dialog).not.toBeVisible());
});

it("keeps a wallet refund review open but disabled during ordinary refresh, and closes it when its workspace hides", () => {
  const transfer = {
    ...transferRecord("recipient_pending"),
    currency: "USD",
    network: "wallet",
    amount: "4.25",
  };
  const quote = {
    transfer_id: transfer.id,
    version: transfer.version,
    beneficiary: { id: "buyer", display_name: "Customer" },
    amount_minor: "425",
    cash_minor: "425",
    promo_minor: "0",
    review_token: "same",
    eligible: true,
    blocked_reason: "",
  };
  const refundList = { transfers: [transfer] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/wallet-review") ? quote : refundList,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  const view = render(
    <MemoryRouter>
      <Refunds orderID="order" caseID="" admin owner={false} layered />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Review wallet refund" }));
  fireEvent.change(screen.getByLabelText("Approval reason"), {
    target: { value: "Keep this approval draft." },
  });
  view.rerender(
    <MemoryRouter>
      <Refunds orderID="order" caseID="" admin owner={false} layered disabled />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("dialog", { name: "Approve wallet refund" }),
  ).toBeVisible();
  expect(screen.getByLabelText("Approval reason")).toBeDisabled();
  view.rerender(
    <MemoryRouter>
      <Refunds
        orderID="order"
        caseID=""
        admin
        owner={false}
        layered
        visible={false}
      />
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("dialog", { name: "Approve wallet refund" }),
  ).not.toBeInTheDocument();
  view.rerender(
    <MemoryRouter>
      <Refunds orderID="order" caseID="" admin owner={false} layered />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Review wallet refund" }));
  expect(screen.getByLabelText("Approval reason")).toHaveValue(
    "Keep this approval draft.",
  );
  expect(post).not.toHaveBeenCalled();
});

it("keeps an uncertain proposal tied to its original case when the active case changes or disappears", async () => {
  const receipts = {
    receipts: [
      {
        id: "source",
        state: "confirmed",
        amount: "12.34",
        currency: "usd",
        network: "wallet",
        refundable_amount: "12.34",
      },
    ],
  };
  const refundList = { transfers: [] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/payments") ? receipts : refundList,
    error: null,
    loading: false,
    reload: vi.fn(),
  }));
  vi.mocked(post).mockRejectedValue(new Error("Response lost"));
  const view = render(
    <Refunds orderID="order" caseID="original-case" admin owner layered />,
  );
  const proposal = screen.getByRole("button", {
    name: "Propose another refund",
  });
  expect(proposal.closest("[data-edit-entry]")).not.toBeNull();
  fireEvent.click(proposal);
  fireEvent.change(screen.getByLabelText("Refund source receipt"), {
    target: { value: "source" },
  });
  fireEvent.change(screen.getByLabelText("Exact refund amount"), {
    target: { value: "4.00" },
  });
  fireEvent.change(screen.getByLabelText("Refund proposal terms"), {
    target: { value: "Reviewed original case refund terms." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Propose refund" }));
  await screen.findByRole("alert");
  const original = vi.mocked(post).mock.calls[0]?.[1];
  view.rerender(
    <Refunds orderID="order" caseID="different-case" admin owner layered />,
  );
  expect(screen.getByText(/Retry keeps that original case/)).toHaveTextContent(
    "original-case",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Retry exact refund proposal" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[0]).toBe(
    "/admin/cases/original-case/refunds",
  );
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(original);
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Retry exact refund proposal" }),
    ).toBeEnabled();
  });
  view.rerender(<Refunds orderID="order" caseID="" admin owner layered />);
  expect(screen.getByLabelText("Exact refund amount")).toHaveValue("4.00");
  fireEvent.click(
    screen.getByRole("button", { name: "Retry exact refund proposal" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(3);
  });
  expect(vi.mocked(post).mock.calls[2]?.[0]).toBe(
    "/admin/cases/original-case/refunds",
  );
  expect(vi.mocked(post).mock.calls[2]?.[1]).toEqual(original);
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Retry exact refund proposal" }),
    ).toBeEnabled();
  });
});

it("retains an uncertain refund proposal through a recoverable refund-list failure and blocks retry until the list recovers", async () => {
  let failed = false;
  const receipts = {
    receipts: [
      {
        id: "source",
        state: "confirmed",
        amount: "12.34",
        currency: "usd",
        network: "wallet",
        refundable_amount: "12.34",
      },
    ],
  };
  const refundList = { transfers: [] };
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.endsWith("/payments") ? receipts : failed ? null : refundList,
    error:
      !path.endsWith("/payments") && failed
        ? new Error("Refund list unavailable")
        : null,
    loading: false,
    reload: vi.fn(),
  }));
  vi.mocked(post).mockRejectedValue(new Error("Response lost"));
  const view = render(
    <Refunds orderID="order" caseID="case" admin owner layered />,
  );
  fireEvent.click(screen.getByText("Propose another refund"));
  fireEvent.change(screen.getByLabelText("Refund source receipt"), {
    target: { value: "source" },
  });
  fireEvent.change(screen.getByLabelText("Exact refund amount"), {
    target: { value: "4.00" },
  });
  fireEvent.change(screen.getByLabelText("Refund proposal terms"), {
    target: { value: "Reviewed exact retained refund terms." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Propose refund" }));
  await screen.findByRole("alert");
  const original = vi.mocked(post).mock.calls[0]?.[1];
  failed = true;
  view.rerender(<Refunds orderID="order" caseID="case" admin owner layered />);
  expect(screen.getByLabelText("Exact refund amount")).toHaveValue("4.00");
  expect(
    screen.getByRole("button", { name: "Retry exact refund proposal" }),
  ).toBeDisabled();
  failed = false;
  view.rerender(<Refunds orderID="order" caseID="case" admin owner layered />);
  fireEvent.click(
    screen.getByRole("button", { name: "Retry exact refund proposal" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(original);
  await waitFor(() => {
    expect(
      screen.getByRole("button", { name: "Retry exact refund proposal" }),
    ).toBeEnabled();
  });
});
