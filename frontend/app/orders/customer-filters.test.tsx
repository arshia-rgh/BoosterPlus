import { fireEvent, render, screen, within } from "@testing-library/react";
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
it("keeps filter drafts in the dialog until Apply, then applies them and restores a prior URL", () => {
  mock([]);
  render(
    <MemoryRouter initialEntries={["/orders?state=completed&after=older"]}>
      <OrderList />
      <Location />
    </MemoryRouter>,
  );
  expect(document.querySelector("details")).toBeNull();
  expect(
    screen.getByRole("button", {
      name: "Remove order status filter: Completed",
    }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  const status = screen.getByLabelText("Order status");
  expect(status).toHaveValue("completed");
  fireEvent.change(status, { target: { value: "in_progress" } });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=completed&after=older",
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=completed&after=older",
  );
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  fireEvent.change(screen.getByLabelText("Order status"), {
    target: { value: "in_progress" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=in_progress",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  fireEvent.change(screen.getByLabelText("Search game or full order ID"), {
    target: { value: "New game" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "search=New+game&state=in_progress",
  );
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "state=completed",
  );
  expect(screen.getByLabelText("Search game or full order ID")).toHaveValue("");
  expect(screen.getByText("No orders match these filters")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(
    within(screen.getByLabelText("Current query")).queryByText(/state=/),
  ).toBeNull();
});

it("makes the whole order card one link with a status pill, unread badge, price, date and count", () => {
  mock([order], "page-two");
  render(
    <MemoryRouter initialEntries={["/orders"]}>
      <OrderList />
    </MemoryRouter>,
  );
  const item = screen.getByText("Mobile Legends").closest("li") as HTMLElement;
  const links = within(item).getAllByRole("link");
  expect(links).toHaveLength(1);
  const card = links[0] as HTMLElement;
  // R-076: the product leads the name (the kind until the catalog answers).
  expect(card).toHaveAccessibleName(
    `View order ${order.id} · Fixed package · Mobile Legends · awaiting payment · unread messages`,
  );
  expect(card.querySelector(".order-card-game")).toHaveTextContent(
    "Fixed package",
  );
  expect(card).toHaveAttribute("href", `/orders/${order.id}/payment`);
  expect(within(card).getByText("Awaiting payment")).toHaveAttribute(
    "data-tone",
    "action",
  );
  expect(within(card).getByText("Unread messages")).toBeInTheDocument();
  expect(within(card).getByText("USD 24.00")).toBeInTheDocument();
  // Round 12 (L7): the accepted total is a money value, so champagne.
  expect(
    within(card).getByText("USD 24.00").closest(".ui-price"),
  ).toHaveAttribute("data-tone", "champagne");
  const time = card.querySelector("time");
  expect(time).toHaveAttribute("datetime", order.updated_at);
  expect(time?.textContent).not.toMatch(/:\d\d:\d\d/);
  expect(
    screen.getByText("1 order · more on the next page"),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Next orders/ })).toHaveAttribute(
    "href",
    "/orders?after=page-two&state=&search=",
  );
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
  expect(container.querySelector(".order-card-id")).toHaveTextContent(
    "64b5829c",
  );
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
