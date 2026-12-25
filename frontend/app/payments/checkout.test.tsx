import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post, unknownErrorMessage } from "../identity/api";
import { useResource } from "../orders/resource";
import type { Detail } from "../orders/model";
import Checkout from "./checkout";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
const policy = {
  id: "policy",
  data: {
    method: "wallet",
    label: "Wallet terms",
    text: "Synthetic wallet policy",
    remedies: null,
  },
};
const detail = {
  order: { id: "order", state: "awaiting_payment", version: 1 },
  contract: {
    id: "contract",
    payment_state: "unissued",
    data: { currency: "USD", amount_minor: "1234", lines: [] },
  },
} as unknown as Detail;
type Funding = Record<string, unknown>;
const fundingFor = (balance: string, extra: Funding = {}): Funding => ({
  contract_id: "contract",
  policy_id: "policy",
  category: "shop",
  total_minor: "1234",
  cash_minor: "1234",
  promo_minor: "0",
  eligible_promo_minor: "0",
  wallet_version: 1,
  funding_token: "reviewed-funding",
  expires_at: "2099-01-01T00:00:00Z",
  sufficient: BigInt(balance) >= 1234n,
  frozen: false,
  shortfall_minor: (BigInt(balance) < 1234n
    ? 1234n - BigInt(balance)
    : 0n
  ).toString(),
  ...extra,
});
function setup(
  balance: string,
  method = "wallet",
  fundingLoaded = true,
  options: {
    funding?: () => Funding;
    history?: Record<string, unknown>;
    refunds?: unknown[];
    errors?: Record<string, unknown>;
  } = {},
) {
  const reload = vi.fn();
  vi.mocked(useResource).mockImplementation((path) => {
    const error =
      Object.entries(options.errors ?? {}).find(([key]) =>
        path.includes(key),
      )?.[1] ?? null;
    const data =
      error || (!fundingLoaded && path.includes("/wallet-funding?"))
        ? null
        : path === "/wallet/balance"
          ? {
              available_minor: balance,
              frozen: false,
              held_minor: "0",
              version: 1,
              promo_available_minor: "0",
            }
          : path.includes("/wallet-funding?")
            ? (options.funding?.() ?? fundingFor(balance))
            : path.endsWith("/refunds")
              ? { transfers: options.refunds ?? [] }
              : {
                  enabled: true,
                  policy: { ...policy, data: { ...policy.data, method } },
                  attempts: [],
                  receipts: [],
                  ...options.history,
                };
    return {
      data,
      error,
      loading: !fundingLoaded && path.includes("/wallet-funding?"),
      reload,
    };
  });
  return reload;
}
const inRouter = (ui: ReactElement, state?: unknown) => (
  <MemoryRouter
    initialEntries={[
      { pathname: "/orders/order", search: "?section=payment", state },
    ]}
  >
    {ui}
  </MemoryRouter>
);
const show = (ui: ReactElement, state?: unknown) => render(inRouter(ui, state));

it("states the shortfall and offers Top up for exactly that amount", () => {
  setup("200");
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(screen.getByText("You need USD 10.34 more.")).toBeVisible();
  expect(screen.getByText(/Top-ups have a minimum amount\./)).toBeVisible();
  // The top-up dialog opens prefilled with the shortfall (04 §9.2).
  expect(
    screen.getByRole("link", { name: "Top up USD 10.34" }),
  ).toHaveAttribute(
    "href",
    "/account/wallet?action=topup&order=order&amount=1034",
  );
  // Card #566: Pay stays in place, off, with the reason beside it; the
  // terms stay readable in the consent box, which can't be ticked.
  expect(screen.getByRole("checkbox")).toBeDisabled();
  const pay = screen.getByRole("button", { name: "Pay USD 12.34" });
  expect(pay).toBeDisabled();
  fireEvent.click(pay);
  expect(screen.getByRole("region", { name: "Wallet terms" })).toBeVisible();
  expect(screen.getByText("Available cash").nextSibling).toHaveTextContent(
    "USD 2.00",
  );
  expect(screen.queryByText("After payment")).toBeNull();
  expect(post).not.toHaveBeenCalled();
});
it("binds explicit consent to the current contract, price and policy and locks duplicate clicks", async () => {
  const changed = vi.fn();
  setup("2000");
  vi.mocked(post).mockResolvedValue({});
  show(<Checkout detail={detail} admin={false} changed={changed} />);
  // Card #566: "Price details", then "Pay from your wallet".
  expect(
    screen.getByRole("heading", { level: 2, name: "Price details" }),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { level: 2, name: "Pay from your wallet" }),
  ).toBeVisible();
  expect(
    screen.getByText(
      "Credit is used first, then cash. No card or crypto at this step.",
    ),
  ).toBeVisible();
  // F-03: the order record shows only its order tracker, no purchase steps.
  expect(
    screen.queryByRole("list", { name: "Checkout steps" }),
  ).not.toBeInTheDocument();
  const pay = screen.getByRole("button", { name: "Pay USD 12.34" });
  fireEvent.click(pay);
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText(
      "I agree to the payment terms and to pay USD 12.34 this way.",
    ),
  );
  fireEvent.click(pay);
  fireEvent.click(pay);
  await waitFor(() => {
    expect(changed).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledOnce();
  expect(post).toHaveBeenCalledWith(
    "/orders/order/checkout",
    {
      contract_id: "contract",
      policy_id: "policy",
      accept_policy: true,
      wallet: true,
      funding_token: "reviewed-funding",
    },
    expect.anything(),
  );
});
it("shows the amount due, the wallet and what stays after payment, with the terms in the consent box", () => {
  setup("2000");
  const view = show(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  // One "Amount due" for assistive technology; the phone bar repeats it
  // visually only (§7.5).
  expect(
    screen
      .getAllByText("Amount due")
      .filter((node) => !node.closest('[aria-hidden="true"]')),
  ).toHaveLength(1);
  const bar = document.querySelector(".order-pay-bar");
  expect(bar).toContainElement(
    screen.getByRole("button", { name: "Pay USD 12.34" }),
  );
  expect(bar?.querySelector(".order-pay-bar-amount")).toHaveTextContent(
    "Amount dueUSD 12.34",
  );
  expect(screen.queryByText("Credit used first")).toBeNull();
  // Customers always see their credit, even at zero (§6.8).
  expect(screen.getByText("Available cash").nextSibling).toHaveTextContent(
    "USD 20.00",
  );
  expect(screen.getByText("Spending credit").nextSibling).toHaveTextContent(
    "USD 0.00",
  );
  expect(screen.getByText("After payment").nextSibling).toHaveTextContent(
    "USD 7.66 cash",
  );
  // An agreement with no lines shows only its amount due.
  expect(document.querySelector(".order-pay-lines")).toBeNull();
  // No leftover receipts or support link under an unpaid order.
  expect(view.container).not.toHaveTextContent(/Receipts|No payment has been/);
  expect(screen.queryByRole("link", { name: /support/i })).toBeNull();
  // The terms being accepted are never in a disclosure (§6.9).
  expect(screen.queryByRole("button", { name: "Payment terms" })).toBeNull();
  const terms = screen.getByRole("region", { name: "Wallet terms" });
  expect(terms.closest(".disclosure")).toBeNull();
  expect(terms).toHaveTextContent(
    "Credit is used first. A refund goes back to the same cash and credit.",
  );
  expect(terms).toHaveTextContent("Synthetic wallet policy");
  expect(
    terms.compareDocumentPosition(screen.getByRole("checkbox")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});
it("shows credit used first and the wallet after payment", () => {
  setup("2000", "wallet", true, {
    funding: () =>
      fundingFor("2000", {
        cash_minor: "734",
        promo_minor: "500",
        eligible_promo_minor: "500",
      }),
  });
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  const rows = [...document.querySelectorAll(".order-pay-split dt")].map(
    (node) => node.textContent,
  );
  expect(rows).toEqual([
    "Available cash",
    "Spending credit",
    "Credit used first",
    "After payment",
  ]);
  expect(screen.getByText("Spending credit").nextSibling).toHaveTextContent(
    "USD 5.00",
  );
  expect(screen.getByText("Credit used first").nextSibling).toHaveTextContent(
    "USD 5.00",
  );
  expect(screen.getByText("After payment").nextSibling).toHaveTextContent(
    "USD 12.66 cash · USD 0.00 credit",
  );
});
it("clears the payment tick and says so when the checked split changes", () => {
  let token = "reviewed-funding";
  setup("2000", "wallet", true, {
    funding: () => fundingFor("2000", { funding_token: token }),
  });
  const view = show(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByRole("checkbox")).toBeChecked();
  token = "rechecked-funding";
  view.rerender(
    inRouter(<Checkout detail={detail} admin={false} changed={vi.fn()} />),
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(document.querySelector(".consent-changed")).toHaveTextContent(
    "Price changed. Please review and accept again.",
  );
});
it("keeps a struck price and badge and shows several lines in place", () => {
  setup("2000");
  const discounted = {
    ...detail,
    contract: {
      ...detail.contract,
      data: {
        currency: "USD",
        amount_minor: "1234",
        lines: [
          { key: "base", label: "Epic to Legend", amount_minor: "1500" },
          { key: "discount", label: "Discount", amount_minor: "-266" },
        ],
        price_adjustment: {
          percent_off: 17,
          original_minor: "1500",
          amount_off_minor: "266",
        },
      },
    },
  } as unknown as Detail;
  show(<Checkout detail={discounted} admin={false} changed={vi.fn()} />);
  expect(document.querySelector(".order-pay-total s")).toHaveTextContent(
    "USD 15.00",
  );
  expect(screen.getByText("−17%")).toBeVisible();
  // The parts are what is paid for, so they are visible, not tucked away.
  const lines = document.querySelector(".order-pay-lines");
  expect(lines?.closest("section")).toHaveAccessibleName("Price details");
  expect(lines?.closest(".disclosure")).toBeNull();
  expect(lines).toHaveTextContent("Epic to Legend");
  expect(lines).toHaveTextContent("−USD 2.66");
  expect(lines).toHaveTextContent("Epic to LegendUSD 15.00");
});
it("translates the generated quote and coupon rows while keeping the saved code and amounts", async () => {
  setup("2000");
  const quoted = {
    ...detail,
    contract: {
      ...detail.contract,
      data: {
        currency: "EUR",
        subtotal_minor: "1300",
        amount_minor: "1234",
        discount: { code: "SAVE-01", amount_minor: "66" },
        lines: [
          { key: "scope", label: "Quoted scope", amount_minor: "1300" },
          { key: "coupon", label: "Coupon SAVE-01", amount_minor: "-66" },
        ],
      },
    },
  } as unknown as Detail;
  show(
    <I18nProvider
      locale="fr"
      resources={await loadResources("fr", ["payments", "ui"])}
    >
      <Checkout detail={quoted} admin={false} changed={vi.fn()} />
    </I18nProvider>,
  );
  const lines = document.querySelector(".order-pay-lines");
  expect(lines).toHaveTextContent("Prestation prévue au devis");
  expect(lines).toHaveTextContent("Code promo SAVE-01");
  expect(lines).toHaveTextContent("13,00 EUR");
  expect(lines).toHaveTextContent("-0,66 EUR");
  const original = screen.getByRole("button", { name: "Libellé d’origine" });
  expect(original).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(original);
  expect(screen.getByText("Quoted scope")).toBeVisible();
  expect(screen.getByText("Quoted scope")).toHaveAttribute("lang", "en");
  expect(post).not.toHaveBeenCalled();
});
it("keeps consent unavailable until the funding review has loaded", () => {
  setup("2000", "wallet", false);
  const view = show(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  expect(screen.getByText("Checking your wallet…")).toBeVisible();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.getByRole("button", { name: "Pay USD 12.34" })).toBeDisabled();
  setup("2000");
  view.rerender(
    inRouter(<Checkout detail={detail} admin={false} changed={vi.fn()} />),
  );
  const consent = screen.getByRole("checkbox");
  expect(consent).toBeEnabled();
  fireEvent.click(consent);
  expect(consent).toBeChecked();
  expect(screen.getByRole("button", { name: "Pay USD 12.34" })).toBeEnabled();
});
it("requires new consent when the reviewed funding split changes", () => {
  let token = "original";
  setup("2000", "wallet", true, {
    funding: () =>
      fundingFor("2000", {
        funding_token: token,
        cash_minor: token === "original" ? "734" : "1234",
        promo_minor: token === "original" ? "500" : "0",
        eligible_promo_minor: token === "original" ? "500" : "0",
      }),
  });
  const view = show(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByRole("button", { name: "Pay USD 12.34" })).toBeEnabled();
  token = "changed";
  view.rerender(
    inRouter(<Checkout detail={detail} admin={false} changed={vi.fn()} />),
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Pay USD 12.34" }));
  expect(post).not.toHaveBeenCalled();
});
it("keeps Pay pressable and points at the empty consent box", async () => {
  setup("2000");
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  const pay = screen.getByRole("button", { name: "Pay USD 12.34" });
  expect(pay).toBeEnabled();
  fireEvent.click(pay);
  const consent = screen.getByRole("checkbox");
  await waitFor(() => {
    expect(consent).toHaveFocus();
  });
  expect(consent).toHaveAttribute("aria-invalid", "true");
  expect(consent).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(consent);
  expect(consent).not.toHaveAttribute("aria-invalid");
});
it("clears the tick when the check expires and offers to check again", () => {
  const reload = setup("2000", "wallet", true, {
    funding: () => fundingFor("2000", { expires_at: "2000-01-01T00:00:00Z" }),
  });
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(screen.getByText("This wallet check expired.")).toBeVisible();
  expect(screen.getByRole("checkbox")).toBeDisabled();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Pay USD 12.34" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Check again" }));
  expect(reload).toHaveBeenCalledTimes(2);
});
it("replaces the form when the wallet can't be read, with Try again", () => {
  const reload = setup("2000", "wallet", true, {
    errors: { "/wallet/balance": new APIError("Balance failed.") },
  });
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "We couldn't check your wallet.",
  );
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByRole("button", { name: /Pay USD/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalled();
});
it("says a generic refusal plainly, keeps mapped messages, and clears the tick", async () => {
  setup("2000");
  const generic = Object.assign(new APIError(unknownErrorMessage()), {
    generic: true,
    code: "boom",
    status: 500,
  });
  vi.mocked(post).mockRejectedValueOnce(generic);
  const view = show(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Pay USD 12.34" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "That didn't go through. Check the amounts and try again.",
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  view.unmount();
  setup("2000");
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Your wallet funding changed."), {
      code: "wallet_funding_changed",
      status: 409,
    }),
  );
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Pay USD 12.34" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your wallet funding changed.",
  );
});
const paused =
  "Payments are paused. Your order is saved, so you can pay when they resume.";
const notHere =
  "This order can't be paid here. Message support about paying for it.";
it("says paused only while payments are paused (card #650)", () => {
  setup("2000", "wallet", true, { history: { enabled: false } });
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(screen.getByText(paused)).toBeVisible();
  expect(screen.queryByText(notHere)).toBeNull();
  expect(
    screen.getByRole("heading", { name: "Pay from your wallet" }),
  ).toBeVisible();
  expect(screen.queryByRole("checkbox")).toBeNull();
  // Card #566: Pay stays in place, off, under the reason; nothing is sent.
  const pay = screen.getByRole("button", { name: "Pay USD 12.34" });
  expect(pay).toBeDisabled();
  fireEvent.click(pay);
  expect(post).not.toHaveBeenCalled();
});
// Card #650: payments are on, but a legacy (non-wallet) agreement or a
// non-USD price can't be paid here. That is not a pause: say so and lead to
// support, with no Pay button that would never turn on.
const euro = structuredClone(detail);
if (euro.contract) euro.contract.data.currency = "EUR";
it.each<[string, string, Detail, Record<string, unknown>]>([
  ["a legacy agreement", "", detail, {}],
  ["no published payment terms", "wallet", detail, { policy: null }],
  ["a non-USD price", "wallet", euro, {}],
])("says %s can't be paid here", (_, method, order, history) => {
  setup("2000", method, true, { history });
  show(<Checkout detail={order} admin={false} changed={vi.fn()} />);
  expect(screen.getByText(notHere)).toBeVisible();
  expect(screen.queryByText(paused)).toBeNull();
  // The wallet is not how this order gets paid, so the card says "Payment".
  expect(screen.getByRole("heading", { name: "Payment" })).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "Pay from your wallet" }),
  ).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByRole("button", { name: /^Pay / })).toBeNull();
  expect(
    screen.getByRole("link", { name: "Message support" }).getAttribute("href"),
  ).toContain("/orders/order/messages");
  expect(post).not.toHaveBeenCalled();
});
it("denies staff a purchase control", () => {
  setup("2000", "");
  const v = show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  setup("2000");
  v.rerender(inRouter(<Checkout detail={detail} admin changed={vi.fn()} />));
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.getByText("Not paid yet.")).toBeVisible();
});
it("replaces the form with Message support while the wallet is on hold", () => {
  setup("8000", "wallet", true, {
    funding: () =>
      fundingFor("8000", {
        sufficient: false,
        frozen: true,
        wallet_version: 2,
      }),
  });
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  expect(
    screen.getByText("Your wallet is on hold. Message support before paying."),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Message support" }).getAttribute("href"),
  ).toContain("/orders/order/messages");
  expect(screen.queryByRole("link", { name: "Add funds" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Pay USD/ })).toBeNull();
});
it("moves focus to the payment heading when arriving from the review", () => {
  setup("2000");
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />, {
    focusPayment: true,
  });
  expect(screen.getByRole("heading", { name: "Price details" })).toHaveFocus();
});

const paid = {
  ...detail,
  order: { id: "order", state: "in_progress", version: 4 },
  contract: { ...detail.contract, payment_state: "settled" },
} as unknown as Detail;
const walletPaid = {
  attempts: [
    {
      id: "attempt-1",
      order_id: "order",
      state: "settled",
      issue: "",
      currency: "USD",
      amount_minor: "2500",
      route: { selection: "wallet", code: "", label: "", network: "" },
      policy,
      checkout_url: "",
      created_at: "2026-11-06T13:31:00Z",
      expires_at: "2026-11-06T14:01:00Z",
    },
  ],
  receipts: [
    {
      id: "receipt-1",
      state: "allocated",
      currency: "USD",
      network: "wallet",
      amount: "25.00",
      allocated_currency: "USD",
      allocated_minor: "2500",
      created_at: "2026-11-06T13:31:00Z",
      wallet_funding: {
        cash_minor: "2000",
        promo_minor: "500",
        entry_id: "entry-1",
      },
    },
  ],
};
it("shows a wallet payment once, in plain words, with its IDs closed away", () => {
  setup("2000", "wallet", true, { history: walletPaid });
  const view = show(<Checkout detail={paid} admin={false} changed={vi.fn()} />);
  // Card #566 (canvas, payment done): the receipt card says what happened
  // and what comes next, with the cash and credit parts in a table.
  const card = screen.getByRole("article", { name: "Payment recorded" });
  expect(
    within(card).getByRole("heading", { level: 2, name: "Payment recorded" }),
  ).toBeVisible();
  const cells = [...card.querySelectorAll("td")].map(
    (cell) => cell.textContent,
  );
  expect(cells.slice(1)).toEqual(["USD 20.00", "USD 5.00", "USD 25.00"]);
  expect(cells[0]).toContain("receipt");
  // Card #673: the dot wraps with its date, never alone at a line end.
  const when = card.querySelector(".op-receipt-when");
  expect(when?.textContent.startsWith("·\u00a0")).toBe(true);
  expect(when?.querySelector("time")).not.toBeNull();
  // One row per fact (canvas: "Receipt detail" / "Value").
  expect(
    within(card)
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent),
  ).toEqual(["Receipt detail", "Value"]);
  expect(
    within(card)
      .getAllByRole("rowheader")
      .map((cell) => cell.textContent),
  ).toEqual(["Receipt", "Paid from cash", "Paid from credit", "Total"]);
  expect(card.querySelector(".op-receipt-check")).not.toBeNull();
  expect(
    within(card).getByRole("link", { name: "Wallet activity" }),
  ).toHaveAttribute("href", "/account/wallet?entry=entry-1");
  expect(
    within(card)
      .getByRole("link", { name: "Open messages" })
      .getAttribute("href"),
  ).toContain("/orders/order/messages");
  expect(view.container).not.toHaveTextContent(
    /allocated|settled|Paid from PLAYORA wallet/,
  );
  expect(
    screen.getByRole("button", { name: "Receipt details" }),
  ).toHaveAttribute("aria-expanded", "false");
  const ids = screen.getByText("Receipt details").closest(".disclosure");
  expect(ids).not.toHaveAttribute("data-open");
  expect(ids).toHaveTextContent("receipt-1");
  expect(ids).toHaveTextContent("attempt-1");
  expect(
    screen.getByText("Payment terms").closest(".disclosure"),
  ).not.toHaveAttribute("data-open");
  expect(screen.getByRole("button", { name: "Payment terms" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  expect(screen.queryByRole("button", { name: /Pay USD/ })).toBeNull();
});
it("says what comes next only until the order has moved on", () => {
  // Design-taste round 1 (card #566): no "assigns a booster" once work runs.
  setup("2000", "wallet", true, { history: walletPaid });
  const queued = {
    ...paid,
    order: { ...paid.order, kind: "package", state: "queued" },
  } as unknown as Detail;
  const view = show(
    <Checkout detail={queued} admin={false} changed={vi.fn()} />,
  );
  expect(
    screen.getByRole("article", { name: "Payment recorded" }),
  ).toHaveTextContent("Next: PLAYORA assigns a booster");
  view.unmount();
  setup("2000", "wallet", true, { history: walletPaid });
  const running = {
    ...paid,
    order: { ...paid.order, kind: "package", state: "in_progress" },
  } as unknown as Detail;
  show(<Checkout detail={running} admin={false} changed={vi.fn()} />);
  expect(
    screen.getByRole("article", { name: "Payment recorded" }),
  ).not.toHaveTextContent("Next:");
});
it("never calls a receipt still being checked paid", () => {
  // Engineer round 4 (card #566): the split rows say "Paid" only once paid.
  setup("2000", "wallet", true, {
    history: {
      ...walletPaid,
      receipts: [{ ...walletPaid.receipts[0], state: "detected" }],
    },
  });
  show(<Checkout detail={paid} admin={false} changed={vi.fn()} />);
  const card = screen.getByRole("article", { name: "Being checked" });
  expect(
    within(card)
      .getAllByRole("rowheader")
      .map((cell) => cell.textContent),
  ).toEqual(["Receipt", "From cash", "From credit", "Total"]);
  expect(card).not.toHaveTextContent(/Paid from/);
});
it("lists the customer's refunds on the Payment tab", () => {
  setup("2000", "wallet", true, {
    history: walletPaid,
    refunds: [
      {
        id: "refund-1",
        case_id: "case",
        receipt_id: "receipt-1",
        order_id: "order",
        kind: "refund",
        currency: "USD",
        network: "wallet",
        amount: "25.00",
        terms: "Full refund before work started.",
        state: "confirmed",
        issue: "",
        version: 2,
        recipient: { address: "", memo: "" },
        recipient_at: null,
        approved_at: null,
        created_at: "2026-11-06T14:00:00Z",
        updated_at: "2026-11-06T14:00:00Z",
        wallet_credit: {
          entry_id: "entry-2",
          amount_minor: "2500",
          cash_minor: "2000",
          promo_minor: "500",
        },
      },
    ],
  });
  show(<Checkout detail={paid} admin={false} changed={vi.fn()} />);
  expect(screen.getByRole("heading", { name: "Refunds" })).toBeVisible();
  expect(
    screen.getByText("to your wallet").querySelector(".money"),
  ).toHaveTextContent(/^USD 25\.00$/);
  expect(screen.getByText("Sent to your wallet")).toBeVisible();
});
it("leaves the Refunds group out when there are none", () => {
  setup("2000", "wallet", true, { history: walletPaid });
  show(<Checkout detail={paid} admin={false} changed={vi.fn()} />);
  expect(screen.queryByRole("heading", { name: "Refunds" })).toBeNull();
});
it("maps earlier crypto checkout states and never prints a raw one", () => {
  const legacy = (state: string) => ({
    ...walletPaid.attempts[0],
    id: "legacy-" + state,
    state,
    route: {
      selection: "provider",
      code: "usdtbsc",
      label: "USDT",
      network: "bsc",
    },
  });
  setup("2000", "wallet", true, {
    history: {
      attempts: [legacy("awaiting_payment"), legacy("review_required")],
      receipts: [],
    },
  });
  const view = show(
    <Checkout detail={detail} admin={false} changed={vi.fn()} />,
  );
  expect(screen.getAllByText("Earlier crypto checkout")).toHaveLength(2);
  expect(view.container).toHaveTextContent("Waiting for payment");
  expect(view.container).toHaveTextContent("Being checked");
  expect(view.container).not.toHaveTextContent(
    /awaiting_payment|review required/,
  );
  expect(
    screen.getAllByText(/Don’t send another payment for this order\./),
  ).toHaveLength(2);
});
it("gives staff the same paid card with a link to the customer's wallet", () => {
  setup("2000", "wallet", true, { history: walletPaid });
  const staffView = {
    ...paid,
    order: { ...paid.order, staff: { customer_id: "customer-1" } },
  } as unknown as Detail;
  show(<Checkout detail={staffView} admin changed={vi.fn()} />);
  expect(
    screen.getByRole("heading", { level: 3, name: "Payment" }),
  ).toBeVisible();
  // R23: the amount is its own money span inside the line.
  expect(
    screen.getByText(
      (_, element) =>
        element?.tagName === "STRONG" &&
        element.textContent === "Paid USD 25.00 from their wallet",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "See it in the customer's wallet" }),
  ).toHaveAttribute("href", "/admin/finance/wallets/customer-1?entry=entry-1");
  expect(screen.queryByRole("heading", { name: "Refunds" })).toBeNull();
});
it("moves focus to the order banner once a payment made here is recorded", async () => {
  setup("2000");
  vi.mocked(post).mockResolvedValue({});
  const page = (value: Detail) =>
    inRouter(
      <>
        <div id="order-banner" tabIndex={-1}>
          Order status
        </div>
        <Checkout detail={value} admin={false} changed={vi.fn()} />
      </>,
    );
  const view = render(page(detail));
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Pay USD 12.34" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  setup("2000", "wallet", true, { history: walletPaid });
  view.rerender(page(paid));
  expect(screen.getByText("Order status")).toHaveFocus();
});

// Card #1045: the amount is champagne as drawn, and the tick keeps its exact
// accessible name (the posted acceptance is checked in the first test).
it("shows the consent amount in champagne without changing the tick's name", () => {
  setup("2000");
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  const consent = screen.getByRole("checkbox", {
    name: "I agree to the payment terms and to pay USD 12.34 this way.",
  });
  const money = consent.closest("label")?.querySelector(".money");
  expect(money).toHaveTextContent(/^USD 12\.34$/);
});
it("keeps focus on the busy Pay and locks only the other controls (#681)", async () => {
  setup("2000");
  let finish: (value: unknown) => void = () => undefined;
  vi.mocked(post).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  show(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  const consent = screen.getByLabelText(
    "I agree to the payment terms and to pay USD 12.34 this way.",
  );
  fireEvent.click(consent);
  const pay = screen.getByRole("button", { name: "Pay USD 12.34" });
  pay.focus();
  fireEvent.click(pay);
  const busy = await screen.findByRole("button", { name: "Paying…" });
  expect(busy).toBe(pay);
  expect(busy).toHaveFocus();
  expect(busy).toBeEnabled();
  expect(busy).toHaveAttribute("aria-disabled", "true");
  expect(busy).toHaveAttribute("aria-busy", "true");
  expect(consent).toBeDisabled();
  fireEvent.click(busy);
  expect(post).toHaveBeenCalledOnce();
  finish({});
  await screen.findByRole("button", { name: "Payment recorded" });
});

// Card #753: a refused payment reads the wallet again, which turns the pressed
// Pay off or replaces the form. Focus goes to what the page now says.
it.each([
  ["the refusal while the wallet is read again", "loading"],
  ["the wallet error that replaces the form", "wallet"],
  ["the hold notice that replaces the form", "frozen"],
  ["the payment error that replaces the card", "history"],
  ["the pause notice that replaces the form", "paused"],
  ["the wallet card when the payment terms changed", "terms"],
])("moves focus to %s after a refused payment (#753)", async (_, after) => {
  setup("2000");
  const page = () =>
    inRouter(<Checkout detail={detail} admin={false} changed={vi.fn()} />);
  const view = render(page());
  fireEvent.click(screen.getByRole("checkbox"));
  const pay = screen.getByRole("button", { name: "Pay USD 12.34" });
  pay.focus();
  // The refusal reads the wallet again, so Pay is off when it is shown.
  const settled = vi.mocked(useResource).getMockImplementation();
  if (!settled) throw new Error("Expected the resource fixture");
  vi.mocked(post).mockImplementationOnce(() => {
    vi.mocked(useResource).mockImplementation((path, ...rest) => ({
      ...settled(path, ...rest),
      loading: true,
    }));
    return Promise.reject(new APIError("Your wallet funding changed."));
  });
  fireEvent.click(pay);
  const refusal = await screen.findByRole("alert");
  expect(pay).toBeDisabled();
  expect(refusal).toHaveTextContent("Your wallet funding changed.");
  // Focus moves in an effect, just after the refusal is drawn (#851).
  await waitFor(() => {
    expect(refusal).toHaveFocus();
  });
  if (after === "loading") return;
  setup("2000", "wallet", true, {
    ...(after === "wallet" && {
      errors: { "/wallet/balance": new APIError("Balance failed.") },
    }),
    ...(after === "history" && {
      errors: { "/payments": new APIError("Payments failed.") },
    }),
    ...(after === "frozen" && {
      funding: () => fundingFor("2000", { frozen: true }),
    }),
    ...(after === "paused" && { history: { enabled: false } }),
    ...(after === "terms" && {
      funding: () => fundingFor("2000", { policy_id: "policy-2" }),
      history: { policy: { ...policy, id: "policy-2" } },
    }),
  });
  view.rerender(page());
  if (after === "frozen")
    expect(screen.getByText(/^Your wallet is on hold/)).toHaveFocus();
  else if (after === "paused") expect(screen.getByRole("status")).toHaveFocus();
  else if (after === "terms")
    expect(
      screen.getByRole("region", { name: "Pay from your wallet" }),
    ).toHaveFocus();
  else expect(screen.getByRole("alert")).toHaveFocus();
});
