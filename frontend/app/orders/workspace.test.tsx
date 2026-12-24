import type { ReactNode } from "react";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import { OrderBackLink } from "./back-link";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import {
  withDeliveryHours,
  agreedDeliveryClock,
} from "../catalog/delivery-hours";
import { emptyConfiguration } from "../catalog/model";
import { APIError, get, post, type Session } from "../identity/api";
import { detailSchema, states, type Commercial, type Detail } from "./model";
import CustomerWorkspace from "./customer-workspace";
import { Decisions } from "./parts";
import { nextAction } from "./presentation";

// The order route's page header (round 8, F4): "← Order list" above the h1,
// and the slot under it that the record fills with its pill and meta line.
function OrderPage({ children }: { children: ReactNode }) {
  return (
    <PageTitleProvider>
      <PageHeader title="Order details" before={<OrderBackLink />} afterSlot />
      {children}
    </PageTitleProvider>
  );
}

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("../fulfillment/panel", () => ({
  default: () => <p>Work progress and proof</p>,
}));
vi.mock("../payments/checkout", () => ({
  default: () => <p>Authoritative payment details</p>,
}));
vi.mock("../payments/cases", () => ({
  default: () => <p>Formal service cases</p>,
}));
vi.mock("../resale/delivery", () => ({
  default: () => <p>Protected account handoff</p>,
}));
vi.mock("../reviews/order-card", () => ({
  default: () => <p>Eligible purchase feedback</p>,
}));
vi.mock("../support/order-messages", () => ({
  default: () => (
    <label>
      Private order draft
      <textarea defaultValue="" />
    </label>
  ),
}));
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
const price: Commercial = {
  quote_id: "quote",
  revision: 2,
  currency: "USD",
  subtotal_minor: "2200",
  amount_minor: "2200",
  lines: [],
  scope: "Reviewed scope",
  reason: "Updated target",
  delivery_min_hours: 2,
  delivery_max_hours: 24,
  expires_at: "2099-01-01T00:00:00Z",
  terms_version: "terms-v2",
};
const session: Session = {
  portal: "customer",
  csrf_token: "x".repeat(48),
  user: null,
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["account"],
  terms_version: "terms-v2",
  terms_url: "/terms",
};
function detail(
  state: Detail["order"]["state"] = "submitted",
  kind: Detail["order"]["kind"] = "custom",
) {
  return detailSchema.parse({
    order: {
      id: "owned-order",
      version: 2,
      kind,
      state,
      slug: "game",
      service: "boost",
      package: "",
      variant: "",
      game_name: "A very long game name",
      created_at: "2026-09-01T10:00:00Z",
      updated_at: "2026-09-13T10:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "game",
      version: 1,
      paused: false,
      created_at: "2026-09-01T10:00:00Z",
      configuration: emptyConfiguration("Game"),
    },
    answers: {},
    coupon_code: "",
    estimate: {
      release_id: "release",
      version: 1,
      evaluator: "manual-review-v1",
      expires_at: price.expires_at,
      outcome: "manual_review",
      currency: "",
      amount_minor: "0",
      answers: {},
      lines: [],
      issues: [],
    },
  });
}
const noBooster = () =>
  Promise.reject(
    Object.assign(new APIError("Unavailable"), {
      status: 404,
      code: "not_found",
    }),
  );
function resources() {
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/fulfillment/")
      ? noBooster()
      : Promise.resolve(
          path.includes("/events") ? { events: [] } : { quotes: [] },
        ),
  );
}
// Round 11 (J5): the record waits behind one skeleton for its first reads.
async function recordReady() {
  await waitFor(() => {
    expect(screen.queryByText("Loading order…")).toBeNull();
  });
}

it("provides a next action for every lifecycle and keeps account delivery wording distinct", () => {
  for (const state of states)
    expect(nextAction({ state, kind: "custom" })).toBeTruthy();
  expect(nextAction({ state: "in_progress", kind: "account" })).toBe(
    "Review account delivery",
  );
});
it("keeps unquoted requests minimal and restores only local list filters", async () => {
  resources();
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/orders/owned-order",
          state: { orderListSearch: "state=submitted&search=Game" },
        },
      ]}
    >
      <OrderPage>
        <CustomerWorkspace
          detail={detail()}
          session={session}
          refreshing={false}
          reload={vi.fn()}
        />
      </OrderPage>
    </MemoryRouter>,
  );
  await recordReady();
  expect(screen.getByRole("link", { name: "Orders" })).toHaveAttribute(
    "href",
    "/orders?state=submitted&search=Game",
  );
  expect(screen.queryByText("Accepted total")).not.toBeInTheDocument();
  expect(screen.queryByText("Formal service cases")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Messages" })).toBeVisible();
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  // Card #566: "Selections & reorder" is an open card (canvas OrderDetail).
  expect(
    screen.getByRole("region", { name: "Selections & reorder" }),
  ).toContainElement(
    screen.getByRole("heading", {
      name: "Requested selections",
      hidden: true,
      level: 3,
    }),
  );
});
it("leads completed boosts with work and feedback while keeping cases and receipts secondary", async () => {
  resources();
  const value = {
    ...detail("completed"),
    contract: { id: "contract", payment_state: "settled", data: price },
  };
  render(
    <MemoryRouter>
      <CustomerWorkspace
        detail={value}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  // A paid boost shows its record once the first work read answers (R-007).
  expect(screen.getByText("Loading order…")).toBeInTheDocument();
  fireEvent.click(
    await screen.findByRole("link", { name: "Progress & sessions" }),
  );
  // Sections besides Overview load when first opened (#344).
  expect(await screen.findByText("Work progress and proof")).toBeVisible();
  // Card #572: the review is on Help, not under the work.
  expect(screen.queryByText("Eligible purchase feedback")).toBeNull();
  expect(screen.queryByText("Formal service cases")).not.toBeInTheDocument();
  expect(
    screen.queryByText("Authoritative payment details"),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Cancel unpaid order" }),
  ).not.toBeInTheDocument();
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
});
it("shows completed account handoff and preserves account-purchase feedback", async () => {
  resources();
  render(
    <MemoryRouter>
      <CustomerWorkspace
        detail={{
          ...detail("completed", "account"),
          contract: { id: "contract", payment_state: "settled", data: price },
        }}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  // Round 12 (L7): the accepted total is champagne (the .money value).
  // Card #646: a paid order's price card is titled "Accepted price".
  expect(
    screen
      .getByRole("region", { name: "Accepted price" })
      .querySelector("[data-money-slot]"),
  ).toHaveClass("money");
  fireEvent.click(screen.getByRole("link", { name: "Delivery" }));
  expect(await screen.findByText("Protected account handoff")).toBeVisible();
  // Card #572: the review is on Help, not under the work.
  expect(screen.queryByText("Eligible purchase feedback")).toBeNull();
  expect(screen.queryByText("Work progress and proof")).not.toBeInTheDocument();
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
});
it("blocks expired or changed-terms acceptance and binds valid decisions to the observed revision", async () => {
  const value = {
    ...detail("quoted"),
    quote: { id: "quote", state: "offered", data: price },
  };
  const done = vi.fn();
  const view = render(
    <MemoryRouter>
      <Decisions detail={value} admin={false} termsValid={false} done={done} />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByLabelText(
      "I accept this quote and its terms (version terms-v2)",
    ),
  );
  expect(screen.getByRole("button", { name: "Accept quote" })).toBeDisabled();
  view.rerender(
    <MemoryRouter>
      <Decisions
        detail={{
          ...value,
          quote: {
            ...value.quote,
            data: { ...price, expires_at: "2000-01-01T00:00:00Z" },
          },
        }}
        admin={false}
        done={done}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole("button", { name: "Accept quote" })).toBeDisabled();
  expect(screen.getByText(/This quote has expired/)).toBeVisible();
  view.rerender(
    <MemoryRouter>
      <Decisions detail={value} admin={false} done={done} />
    </MemoryRouter>,
  );
  const failure = new APIError("The quote changed. Review it again.");
  vi.mocked(post).mockRejectedValue(failure);
  fireEvent.click(screen.getByRole("button", { name: "Accept quote" }));
  fireEvent.click(screen.getByRole("button", { name: "Accept quote" }));
  await screen.findByText(failure.message);
  expect(post).toHaveBeenCalledOnce();
  expect(post).toHaveBeenCalledWith(
    "/orders/owned-order/accept",
    expect.objectContaining({
      version: 2,
      quote_id: "quote",
      accept_terms: true,
      terms_version: "terms-v2",
    }),
    expect.anything(),
  );
  expect(done).not.toHaveBeenCalled();
});

it("compares the previous and offered scope, amount and timing without accepting automatically", async () => {
  const current = {
    ...detail("quoted"),
    quote: { id: "quote", state: "offered", data: price },
  };
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/events")
        ? { events: [] }
        : {
            quotes: [
              current.quote,
              {
                id: "previous",
                state: "withdrawn",
                data: {
                  ...price,
                  quote_id: "previous",
                  revision: 1,
                  amount_minor: "2000",
                  scope: "Earlier scope",
                  delivery_max_hours: 36,
                },
              },
            ],
          },
    ),
  );
  render(
    <MemoryRouter>
      <CustomerWorkspace
        detail={current}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByText("What changed from the previous price?", { exact: true }),
  );
  const comparison = await screen.findByRole("table");
  expect(within(comparison).getByText("USD 20.00")).toBeVisible();
  expect(within(comparison).getByText("USD 22.00")).toBeVisible();
  expect(within(comparison).getByText("Earlier scope")).toBeVisible();
  expect(within(comparison).getByText("Reviewed scope")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Accept quote" }));
  const consent = screen.getByLabelText(
    "I accept this quote and its terms (version terms-v2)",
  );
  await waitFor(() => expect(consent).toHaveFocus());
  expect(consent).toHaveAccessibleDescription("Tick this box to continue.");
  expect(post).not.toHaveBeenCalled();
});
it("explains saved custom requests without claiming payment or confusing package purchases", async () => {
  resources();
  const view = render(
    <MemoryRouter>
      <CustomerWorkspace
        detail={detail()}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  expect(
    within(screen.getByRole("region", { name: "Order status" })).getByText(
      "We're reviewing your request.",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("region", { name: "Request confirmation" }),
  ).toHaveTextContent("No payment is due for this request.");
  view.rerender(
    <MemoryRouter>
      <CustomerWorkspace
        detail={detail("needs_information")}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(
    within(screen.getByRole("region", { name: "Order status" })).getByText(
      "We need more from you.",
    ),
  ).toBeVisible();
  view.rerender(
    <MemoryRouter>
      <CustomerWorkspace
        detail={detail("rejected")}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(
    within(screen.getByRole("region", { name: "Order status" })).getByText(
      "We can't take this request.",
    ),
  ).toBeVisible();
  view.rerender(
    <MemoryRouter>
      <CustomerWorkspace
        detail={detail("awaiting_payment", "package")}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("region", { name: "Request confirmation" }),
  ).not.toBeInTheDocument();
});

it("retains order identity, list context and a local message draft through section changes", async () => {
  resources();
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/orders/owned-order",
          state: { orderListSearch: "state=quoted&search=Game" },
        },
      ]}
    >
      <OrderPage>
        <CustomerWorkspace
          detail={detail()}
          session={session}
          refreshing={false}
          reload={vi.fn()}
        />
      </OrderPage>
    </MemoryRouter>,
  );
  await recordReady();
  // R-077: the page's h1 names the product, so the record keeps its
  // identity as a named region (no heading of its own), with one status
  // pill, the reference in mono with a copy button, and no Refresh control
  // or "Updated …" line.
  const heading = screen.getByRole("region", { name: "Order owned-order" });
  expect(
    screen.queryByRole("heading", { name: /^Order owned/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /Refresh order/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Copy order reference" }),
  ).toBeVisible();
  expect(document.querySelector(".op-order-meta bdi")).toHaveClass("mono");
  fireEvent.click(screen.getByRole("link", { name: "Messages" }));
  fireEvent.change(await screen.findByLabelText("Private order draft"), {
    target: { value: "Keep this local draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  expect(screen.getByLabelText("Private order draft")).not.toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Messages" }));
  expect(screen.getByLabelText("Private order draft")).toHaveValue(
    "Keep this local draft",
  );
  expect(screen.getByRole("region", { name: "Order owned-order" })).toBe(
    heading,
  );
  expect(screen.getByRole("link", { name: "Orders" })).toHaveAttribute(
    "href",
    "/orders?state=quoted&search=Game",
  );
  expect(screen.getByRole("link", { name: "Payment" })).toHaveAttribute(
    "href",
    "/orders/owned-order/payment",
  );
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
});
it("keeps unpaid progress unavailable and reopens checkout from a fresh mount", async () => {
  resources();
  render(
    <MemoryRouter initialEntries={["/orders/owned-order?section=progress"]}>
      <CustomerWorkspace
        detail={{
          ...detail("awaiting_payment"),
          contract: { id: "c", payment_state: "unissued", data: price },
        }}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  expect(
    screen.getByText(/Progress and scheduling become available/),
  ).toBeVisible();
  expect(screen.queryByText("Work progress and proof")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Payment" }));
  expect(
    await screen.findByText("Authoritative payment details"),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  expect(
    screen.queryByText("Authoritative payment details"),
  ).not.toBeInTheDocument();
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
});

it("distinguishes requested timing from the new agreed quote clock", async () => {
  const current = {
    ...detail("quoted"),
    quote: {
      id: "quote",
      state: "offered",
      data: { ...price, delivery_basis: "payment_and_access_v1" },
    },
  };
  const service = {
    key: "boost",
    name: "Boost",
    description: "",
    evaluator: "manual-review-v1",
    fields: [],
    rules: [],
  };
  current.offer.configuration.services = [
    { ...service, ...withDeliveryHours(service) },
  ];
  current.answers = { delivery_min_hours: "12", delivery_max_hours: "18" };
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/fulfillment/")
      ? noBooster()
      : Promise.resolve(
          path.includes("/events")
            ? { events: [] }
            : { quotes: [current.quote] },
        ),
  );
  render(
    <MemoryRouter>
      <CustomerWorkspace
        detail={current}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  fireEvent.click(
    screen.getByText("What changed from the previous price?", { exact: true }),
  );
  const comparison = await screen.findByRole("table");
  expect(within(comparison).getByText("12–18 hours requested")).toBeVisible();
  expect(within(comparison).getByText(agreedDeliveryClock)).toBeVisible();
  expect(
    within(comparison).getByText(/Requested only; not yet an agreement/),
  ).toBeVisible();
  expect(post).not.toHaveBeenCalled();
});

// Card #646: a paid price is no longer a quote; an open one still is, and a
// closed unpaid one is a closed quote.
it.each([
  ["settled", "Accepted price"],
  ["unissued", "Current quote · revision 2"],
  ["retired", "Closed quote · revision 2"],
] as const)("titles a %s contract's price card %s", async (state, title) => {
  resources();
  render(
    <MemoryRouter initialEntries={["/orders/owned-order?section=overview"]}>
      <CustomerWorkspace
        detail={{
          ...detail(
            state === "settled" ? "in_progress" : "awaiting_payment",
            "package",
          ),
          contract: { id: "c", payment_state: state, data: price },
        }}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  expect(
    screen.getByRole("heading", { level: 2, name: title }),
  ).toHaveAttribute("id", "order-contract-title");
});

it("keeps one pay action: the banner on Overview, the pay card on Payment", async () => {
  resources();
  const unpaid = {
    ...detail("awaiting_payment", "package"),
    contract: { id: "c", payment_state: "unissued", data: price },
  };
  const view = render(
    <MemoryRouter initialEntries={["/orders/owned-order?section=overview"]}>
      <CustomerWorkspace
        detail={unpaid}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  const banner = screen.getByRole("region", { name: "Order status" });
  expect(within(banner).getByRole("link", { name: "Pay now" })).toHaveAttribute(
    "href",
    "/orders/owned-order/payment",
  );
  expect(
    within(banner).getByRole("list", { name: "Order steps" }),
  ).toHaveTextContent(
    "1OrderedCompleted2Paid3In progressNot started4DoneNot started",
  );
  const total = screen.getByRole("region", {
    name: /^Current quote · revision/,
  });
  expect(total).toHaveTextContent("Not paid yet.");
  expect(
    screen.queryByRole("link", { name: "Continue to payment" }),
  ).not.toBeInTheDocument();
  view.unmount();
  render(
    <MemoryRouter initialEntries={["/orders/owned-order?section=payment"]}>
      <CustomerWorkspace
        detail={unpaid}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  const paying = screen.getByRole("region", { name: "Order status" });
  expect(paying).toHaveTextContent("Pay to start your order.");
  expect(within(paying).queryByRole("link", { name: "Pay now" })).toBeNull();
  expect(screen.getByText("Authoritative payment details")).toBeVisible();
});

it("leads an accepted price straight on to paying for it", async () => {
  vi.mocked(post).mockResolvedValue({});
  const done = vi.fn();
  const router = createMemoryRouter(
    [
      {
        path: "/orders/:id",
        element: (
          <Decisions
            detail={{
              ...detail("quoted"),
              quote: { id: "quote", state: "offered", data: price },
            }}
            admin={false}
            done={done}
          />
        ),
      },
    ],
    {
      initialEntries: [
        {
          pathname: "/orders/owned-order",
          search: "?section=overview",
          state: { orderListSearch: "state=quoted" },
        },
      ],
    },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(
    screen.getByLabelText(
      "I accept this quote and its terms (version terms-v2)",
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Accept quote" }));
  // 03 §3.1: straight to the Payment path, keeping the state that moves
  // focus to its heading (a "?section=" redirect would drop it).
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/orders/owned-order/payment");
  });
  expect(router.state.location.search).toBe("");
  expect(done).toHaveBeenCalledOnce();
  expect(router.state.location.state).toEqual({
    orderListSearch: "state=quoted",
    focusPayment: true,
  });
});

it("names the open accepted agreement as one region (rerun38g, landmark-unique)", async () => {
  resources();
  const unpaid = {
    ...detail("awaiting_payment", "package"),
    contract: { id: "c", payment_state: "unissued", data: price },
  };
  const view = render(
    <MemoryRouter initialEntries={["/orders/owned-order"]}>
      <CustomerWorkspace
        detail={unpaid}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  const trigger = view.container.querySelector(
    '[data-order-section="Accepted agreement"] > .disclosure-trigger',
  );
  if (!(trigger instanceof HTMLElement)) throw new Error("Missing agreement");
  fireEvent.click(trigger);
  expect(
    screen.getAllByRole("region", { name: "Accepted agreement" }),
  ).toHaveLength(1);
  expect(
    screen.getByRole("heading", { name: "Accepted agreement" }),
  ).toBeVisible();
});

it.each([
  ["shop", "/orders/owned-order#purchase-review"],
  ["account", "/orders/owned-order/progress#purchase-review"],
  ["custom", "/orders/owned-order/delivery#purchase-review"],
] as const)(
  "opens a %s order's purchase review on Help from any section, keeping the anchor",
  async (kind, at) => {
    resources();
    const router = createMemoryRouter(
      [
        {
          path: "/orders/:id/:section?",
          element: (
            <CustomerWorkspace
              detail={detail("awaiting_payment", kind)}
              session={session}
              refreshing={false}
              reload={vi.fn()}
            />
          ),
        },
      ],
      { initialEntries: [at] },
    );
    render(<RouterProvider router={router} />);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/orders/owned-order/help");
    });
    expect(router.state.location.hash).toBe("#purchase-review");
    expect(
      screen
        .getByRole("navigation", { name: /sections$/ })
        .querySelector('[aria-current="page"]'),
    ).toHaveTextContent("Help");
  },
);

it("gives the title back to the page while the details are hidden (#919)", async () => {
  resources();
  const page = (suspended: boolean) => (
    <MemoryRouter>
      <OrderPage>
        <CustomerWorkspace
          detail={detail()}
          session={session}
          refreshing={false}
          suspended={suspended}
          reload={vi.fn()}
        />
      </OrderPage>
    </MemoryRouter>
  );
  const view = render(page(false));
  await recordReady();
  expect(screen.queryByRole("heading", { name: "Order details" })).toBeNull();
  view.rerender(page(true));
  expect(screen.getByRole("heading", { name: "Order details" })).toBeVisible();
});

it("counts unread messages on the Messages tab (card #566)", async () => {
  resources();
  const unread = detailSchema.parse({
    ...detail(),
    order: { ...detail().order, unread_count: 2 },
  });
  render(
    <MemoryRouter>
      <CustomerWorkspace
        detail={unread}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  const tab = screen.getByRole("link", { name: /^Messages/ });
  expect(tab).toHaveAccessibleName("Messages 2 unread messages");
  expect(tab.querySelector(".ui-count-badge")).toHaveTextContent("2");
  expect(tab.querySelector(".ui-count-badge")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
});

it("keeps the note's channel-switching action on the Messages tab (card #566)", async () => {
  resources();
  render(
    <MemoryRouter initialEntries={["/orders/owned-order/messages"]}>
      <CustomerWorkspace
        detail={detail("on_hold")}
        session={session}
        refreshing={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  await recordReady();
  const note = screen.getByRole("region", { name: "Order status" });
  expect(within(note).getByRole("link", { name: "Message us" })).toBeVisible();
});
