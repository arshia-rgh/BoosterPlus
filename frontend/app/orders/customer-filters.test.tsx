import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useLocation,
  useNavigate,
} from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useResource } from "./resource";
import OrderList from "./list";
vi.mock("./resource", () => ({ useResource: vi.fn() }));
const originalShow = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    },
  });
});
afterEach(() => {
  for (const [name, descriptor] of [
    ["showModal", originalShow],
    ["close", originalClose],
  ] as const) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
  vi.clearAllMocks();
});
function Location() {
  const location = useLocation(),
    navigate = useNavigate();
  return (
    <>
      <output aria-label="Current query">{location.search}</output>
      <button onClick={() => void navigate(-1)}>Back</button>
    </>
  );
}
const order = {
  id: "64b5829c-0000-4000-8000-000000000001",
  version: 1,
  kind: "package",
  state: "awaiting_payment",
  slug: "mobile-legends",
  service: "rank_boost",
  package: "",
  variant: "",
  game_name: "Mobile Legends",
  created_at: "2026-11-06T10:00:00Z",
  updated_at: "2026-11-07T01:23:59Z",
  unread: true,
  accepted_price: { currency: "USD", amount_minor: "2400" },
};
function mock(orders: unknown[], next = "") {
  vi.mocked(useResource).mockReturnValue({
    data: { orders, next },
    error: null,
    loading: false,
    reload: vi.fn(),
  });
}
// Engineer round 10: the count is announced, and a filter change from a
// later page keeps focus on the control even though the page view resets.
it("announces the result count and keeps focus when filtering from a later page", () => {
  mock([order, { ...order, id: "64b5829c-0000-4000-8000-000000000002" }]);
  render(
    <MemoryRouter initialEntries={["/orders?after=cursor"]}>
      <OrderList />
      <Location />
    </MemoryRouter>,
  );
  expect(screen.getByText("2 orders")).toHaveAttribute("role", "status");
  const status = screen.getByLabelText("Order status");
  status.focus();
  fireEvent.change(status, { target: { value: "completed" } });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    /^\?state=completed$/,
  );
  expect(screen.getByLabelText("Order status")).toHaveFocus();
});
// Engineer round 11: an empty "after" keeps the view, so no focus target
// is left behind for a later visit to the list.
it("leaves no focus target behind when filtering from an empty page cursor", () => {
  mock([order]);
  const first = render(
    <MemoryRouter initialEntries={["/orders?after="]}>
      <OrderList />
    </MemoryRouter>,
  );
  const status = screen.getByLabelText("Order status");
  status.focus();
  fireEvent.change(status, { target: { value: "completed" } });
  first.unmount();
  document.body.focus();
  render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("Order status")).not.toHaveFocus();
});
// ui-ux-pro-max round 5: the live regions stay mounted through loading and
// only their text changes, so each new count or "no match" is announced.
it("keeps the count status mounted while loading and announces no match", () => {
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: null,
    loading: true,
    reload: vi.fn(),
  });
  const view = render(
    <MemoryRouter initialEntries={["/orders?state=completed"]}>
      <OrderList />
    </MemoryRouter>,
  );
  const live = view.container.querySelectorAll(
    ".ui-visually-hidden [role=status]",
  );
  expect(live).toHaveLength(2);
  live.forEach((region) => expect(region).toBeEmptyDOMElement());
  mock([]);
  view.rerender(
    <MemoryRouter initialEntries={["/orders?state=completed"]}>
      <OrderList />
    </MemoryRouter>,
  );
  const after = view.container.querySelectorAll(
    ".ui-visually-hidden [role=status]",
  );
  expect(after[0]).toBe(live[0]);
  expect(after[1]).toBe(live[1]);
  expect(after[1]).toHaveTextContent("No orders match these filters");
});
it("keeps an unsent search draft out of a status change", () => {
  mock([order]);
  render(
    <MemoryRouter initialEntries={["/orders?search=Old"]}>
      <OrderList />
      <Location />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Search game or full order ID"), {
    target: { value: "Unsent" },
  });
  const status = screen.getByLabelText("Order status");
  status.focus();
  fireEvent.change(status, { target: { value: "completed" } });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "search=Old&state=completed",
  );
  // Engineer round 6: the status change keeps the view, so focus stays on
  // the select and the unsent draft stays in the field.
  expect(screen.getByLabelText("Order status")).toHaveFocus();
  expect(screen.getByLabelText("Search game or full order ID")).toHaveValue(
    "Unsent",
  );
});
// Real-API e2e (card #566): the URL changes before the list re-renders, so
// a status chosen in that gap must still keep the search just applied.
it("keeps a just-applied search when the status changes before the re-render", () => {
  mock([order]);
  render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
      <Location />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText("Search game or full order ID"), {
    target: { value: "Journey" },
  });
  const form = screen.getByRole("search", { name: "Filter orders" });
  const status = screen.getByLabelText("Order status");
  act(() => {
    fireEvent.submit(form);
    fireEvent.change(status, { target: { value: "completed" } });
  });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "search=Journey&state=completed",
  );
});
// Engineer round 8: once the view has caught up, a cleared or backed-out
// search never comes back with the next status change.
it.each(["Clear filters", "Back"])(
  "never restores a search left by %s",
  (leave) => {
    vi.mocked(useResource).mockImplementation((path: string) => ({
      data: { orders: path.includes("search=mlbb") ? [] : [order], next: "" },
      error: null,
      loading: false,
      reload: vi.fn(),
    }));
    render(
      <MemoryRouter initialEntries={["/orders"]}>
        <OrderList />
        <Location />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Search game or full order ID"), {
      target: { value: "mlbb" },
    });
    fireEvent.submit(screen.getByRole("search", { name: "Filter orders" }));
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "?search=mlbb",
    );
    fireEvent.click(screen.getByRole("button", { name: leave }));
    expect(screen.getByLabelText("Current query")).toBeEmptyDOMElement();
    fireEvent.change(screen.getByLabelText("Order status"), {
      target: { value: "completed" },
    });
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      /^\?state=completed$/,
    );
  },
);
it("applies the status at once and the search on Enter, keeping the URL history (card #566)", () => {
  mock([]);
  render(
    <MemoryRouter initialEntries={["/orders?state=completed&after=older"]}>
      <OrderList />
      <Location />
    </MemoryRouter>,
  );
  // Canvas Orders: the filters stay on the page, no dialog.
  const status = screen.getByLabelText("Order status");
  expect(status).toHaveValue("completed");
  fireEvent.change(status, { target: { value: "in_progress" } });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=in_progress",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  const search = screen.getByLabelText("Search game or full order ID");
  expect(search).toHaveAttribute("placeholder", "Game or full order ID");
  fireEvent.change(search, { target: { value: "New game" } });
  // A draft waits for Enter.
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "search=",
  );
  fireEvent.submit(screen.getByRole("search", { name: "Filter orders" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "search=New+game&state=in_progress",
  );
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=completed",
  );
  expect(screen.getByLabelText("Search game or full order ID")).toHaveValue("");
  expect(
    screen.getByRole("heading", { name: "No orders match these filters" }),
  ).toBeVisible();
  expect(screen.getByText("Try another status or search.")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(
    within(screen.getByLabelText("Current query")).queryByText(/state=/),
  ).toBeNull();
});

it("makes the whole order row one link with its art, reference, game, date, unread count, status and price", () => {
  mock([{ ...order, unread_count: 3 }], "page-two");
  const { container } = render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  const item = container.querySelector("li[data-order-id]") as HTMLElement;
  const links = within(item).getAllByRole("link");
  expect(links).toHaveLength(1);
  const card = links[0] as HTMLElement;
  // R-076: the product leads the name (the kind until the catalog answers).
  expect(card).toHaveAccessibleName(
    `View order ${order.id} · Fixed package · Mobile Legends · awaiting payment · 3 unread messages`,
  );
  expect(within(card).getByText("Fixed package")).toBeInTheDocument();
  expect(card.querySelector(".op-row-text small")).toHaveTextContent(
    "Order 64b5829c · Mobile Legends ·",
  );
  expect(card.querySelector(".offer-art")).toHaveAttribute("data-size", "row");
  expect(card).toHaveAttribute("href", `/orders/${order.id}/payment`);
  expect(within(card).getByText("Awaiting payment")).toHaveAttribute(
    "data-tone",
    "action",
  );
  // Card #566: the number of unread messages, from unread_count.
  expect(card.querySelector(".ui-count-badge")).toHaveTextContent("3");
  // Round 12 (L7): the accepted total is a money value, so champagne.
  expect(within(card).getByText("USD 24.00")).toHaveClass("money");
  const time = card.querySelector("time");
  expect(time).toHaveAttribute("datetime", order.created_at);
  expect(time?.textContent).not.toMatch(/:\d\d/);
  expect(screen.getByRole("link", { name: /Next orders/ })).toHaveAttribute(
    "href",
    "/orders?after=page-two&state=&search=",
  );
});

// Card #663: the list-to-pager gap is the page's 24 px gap (the board's),
// so the pager adds no top margin of its own on the orders page.
it("keeps the orders pager 24 px under the list", () => {
  const css = readFileSync("app/orders/order-page.css", "utf8");
  const rule = /\.op-page \.list-pager \{([^}]*)\}/.exec(css)?.[1] ?? "";
  expect(rule).toMatch(/margin-block-start: 0;/);
  expect(/\.op-page \{[^}]*gap: var\(--space-6\);/.test(css)).toBe(true);
});

it("marks an older read's unread flag with a dot, never an invented count", () => {
  mock([order]);
  const { container } = render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  expect(container.querySelector(".ui-count-badge")).toBeNull();
  expect(container.querySelector(".op-row .ui-dot")).not.toBeNull();
  expect(screen.getByRole("link", { name: /unread messages$/ })).toBeVisible();
});

it("leaves search and filters out until there is an order (R-017)", () => {
  mock([]);
  render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("search", { name: "Filter orders" })).toBeNull();
});

it("shows the empty, loading and failure states with their actions", () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: new Error("Network unavailable"),
    loading: false,
    reload,
  });
  const { unmount } = render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  // One region error in plain words with its one action (§6.6): no
  // second refresh in the results bar.
  expect(screen.getByRole("alert")).toHaveTextContent(
    "We couldn’t load your orders.",
  );
  expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalledTimes(1);
  unmount();
  vi.mocked(useResource).mockReturnValue({
    data: null,
    error: null,
    loading: true,
    reload,
  });
  const loading = render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  expect(screen.getByText("Loading orders…")).toBeInTheDocument();
  // The results bar and its Refresh wait for a first list.
  expect(screen.queryByRole("button", { name: /Refresh/ })).toBeNull();
  loading.unmount();
  mock([]);
  render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  expect(screen.getByText("No orders yet")).toBeVisible();
  expect(screen.getByRole("link", { name: "Explore games" })).toHaveAttribute(
    "href",
    "/games",
  );
});

it("names the one live game in the empty state and shows the order ID in mono (04 §12.2)", async () => {
  mock([]);
  const router = createMemoryRouter(
    [
      {
        id: "root",
        path: "/",
        loader: () => ({
          navigation: [
            {
              slug: "mobile-legends",
              name: "Mobile Legends",
              asset: "",
              live: true,
              services: ["boost"],
            },
            {
              slug: "dota-2",
              name: "Dota 2",
              asset: "",
              live: false,
              services: [],
            },
          ],
        }),
        children: [{ path: "orders", element: <OrderList /> }],
      },
    ],
    { initialEntries: ["/orders"] },
  );
  const view = render(<RouterProvider router={router} />);
  expect(
    await screen.findByRole("link", { name: "Browse Mobile Legends" }),
  ).toHaveAttribute("href", "/games/mobile-legends");
  view.unmount();
  mock([order]);
  const { container } = render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  expect(container.querySelector("bdi.mono")).toHaveTextContent("64b5829c");
});
it.each([
  ["the first restored order", [order]],
  ["the empty state", []],
] as const)(
  "moves focus to %s after a keyboard retry of a failed list (Y4)",
  (_, orders) => {
    let state: {
      data: { orders: unknown[]; next: string } | null;
      error: unknown;
      loading: boolean;
    } = { data: null, error: new Error("503"), loading: false };
    const reload = vi.fn(() => {
      state = { data: null, error: null, loading: true };
    });
    vi.mocked(useResource).mockImplementation((path: string) =>
      path.startsWith("/orders?")
        ? { ...state, reload }
        : { data: null, error: null, loading: false, reload: vi.fn() },
    );
    const view = () => (
      <MemoryRouter initialEntries={["/orders"]}>
        <OrderList />
      </MemoryRouter>
    );
    const { rerender } = render(view());
    const retry = screen.getByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);
    expect(reload).toHaveBeenCalledTimes(1);
    rerender(view());
    state = {
      data: { orders: [...orders], next: "" },
      error: null,
      loading: false,
    };
    rerender(view());
    const target = orders.length
      ? screen.getByRole("link", { name: /^View order 64b5829c/ })
      : screen.getByText("No orders yet");
    expect(target).toHaveFocus();
  },
);
