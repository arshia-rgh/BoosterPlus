import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, Link } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import OrderList from "./list";
import AdminOrderList from "./admin-list";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
// R-090 (round 9, G2): the list restores the row's place with scrollBy.
const scrollToRow = vi.fn();
beforeEach(() => {
  vi.spyOn(window, "scrollBy").mockImplementation(scrollToRow);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
const order = {
  id: "11111111-1111-4111-8111-111111111111",
  version: 1,
  kind: "custom",
  state: "submitted",
  slug: "game",
  service: "boost",
  package: "",
  variant: "",
  game_name: "Test game",
  created_at: "2026-09-27T00:00:00Z",
  updated_at: "2026-09-27T00:00:00Z",
  staff: {
    customer_id: "customer123",
    assigned_id: "staff123456",
    payment_state: "no_agreement",
  },
};
function Detail() {
  const location = useLocation();
  const state = location.state as { orderListSearch: string };
  return (
    <Link to={"/admin/orders?" + state.orderListSearch}>Return to queue</Link>
  );
}
it("shows staff triage in the queue table and returns from a named action to the same filters", async () => {
  vi.mocked(get).mockResolvedValue({ orders: [order], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/orders?game=game&state=submitted"]}>
      <Routes>
        <Route path="/admin/orders" element={<AdminOrderList />} />
        <Route path="/admin/orders/:id" element={<Detail />} />
      </Routes>
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: "Orders" });
  const row = within(table).getAllByRole("row")[1] as HTMLElement;
  // 04 §14.2 columns: order, customer, product, status, total, assigned
  // booster, updated. Game is hidden by default (R-090, BT-09) and stays
  // available in the column chooser.
  expect(
    within(table)
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent),
  ).toEqual([
    "Order",
    "Customer",
    "Product",
    "Status",
    "Total",
    "Assigned booster",
    "Updated",
    "Actions",
  ]);
  expect(
    within(row).getByRole("link", { name: "Order 11111111" }),
  ).toHaveAttribute("href", "/admin/orders/" + order.id);
  expect(within(row).getByText("customer")).toBeInTheDocument();
  expect(within(row).getByText("staff123")).toBeInTheDocument();
  expect(within(row).getByText("Custom boost")).toBeInTheDocument();
  expect(within(row).getByText("Not agreed")).toBeInTheDocument();
  fireEvent.click(
    within(row).getByRole("button", {
      name: "Actions for order 11111111, Test game",
    }),
  );
  const action = within(row).getByRole("link", { name: "Review request" });
  expect(action).toHaveAttribute(
    "href",
    "/admin/orders/" + order.id + "?section=request",
  );
  fireEvent.click(action);
  fireEvent.click(screen.getByRole("link", { name: "Return to queue" }));
  await screen.findByRole("table", { name: "Orders" });
  expect(
    screen.getByRole("button", { name: "Remove game slug filter: game" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", {
      name: /Remove order status filter: /,
    }),
  ).toBeInTheDocument();
  await waitFor(() => {
    expect(scrollToRow).toHaveBeenCalled();
  });
  // Focus is back on the row's own link, so a keyboard keeps its place.
  const returned = screen.getByRole("table", { name: "Orders" });
  await waitFor(() => {
    expect(
      within(returned).getByRole("link", { name: "Order 11111111" }),
    ).toHaveFocus();
  });
});
it("offers saved views that the order API can filter", async () => {
  vi.mocked(get).mockResolvedValue({ orders: [order], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/orders?state=submitted"]}>
      <AdminOrderList />
    </MemoryRouter>,
  );
  const views = await screen.findByRole("navigation", {
    name: "Saved order views",
  });
  expect(
    within(views).getByRole("link", { name: "Needs quote" }),
  ).toHaveAttribute("aria-current", "page");
  expect(
    within(views).getByRole("link", { name: "Needs assignment" }),
  ).toHaveAttribute("href", "/admin/orders?state=queued&assigned=unassigned");
  expect(screen.getByText("Showing 1–1 of 1 order")).toBeInTheDocument();
});
it("uses staff no-match recovery for advanced filters", async () => {
  vi.mocked(get).mockResolvedValue({ orders: [], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/orders?assigned=unassigned"]}>
      <AdminOrderList />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText(/No orders match the current queue filters/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Clear order filters" }),
  ).toBeInTheDocument();
});

it.each([
  ["6375", "7500", 15, "−15%"],
  ["100", "101", 0, "−<1%"],
] as const)(
  "shows saved old and accepted total %s without recalculating from current offers",
  async (amount, original, percent, badge) => {
    vi.mocked(get).mockResolvedValue({
      orders: [
        {
          ...order,
          state: "awaiting_payment",
          accepted_price: {
            currency: "USD",
            amount_minor: amount,
            original_minor: original,
            discount_percent_off: percent,
          },
        },
      ],
      next: "",
    });
    const { container } = render(
      <MemoryRouter>
        <OrderList />
      </MemoryRouter>,
    );
    expect(await screen.findByText(badge)).toBeVisible();
    const price = container.querySelector(".order-list-price");
    expect(price?.querySelector("s")).toHaveTextContent("Original price USD");
    expect(price?.querySelector("strong")).toHaveTextContent(
      amount === "100" ? "USD 1.00" : "USD 63.75",
    );
    expect(price?.querySelectorAll(".ui-price-off")).toHaveLength(1);
  },
);

it("names the product, title first, on the phone card, and never starts a line with · (round 11, K1/K2)", async () => {
  vi.mocked(get).mockResolvedValue({
    orders: [
      {
        ...order,
        kind: "package",
        title: "Mythic to Honor · 25-star climb · account play",
        staff: { ...order.staff, customer_name: "Maya Lestari" },
      },
    ],
    next: "",
  });
  const { container } = render(
    <MemoryRouter initialEntries={["/admin/orders"]}>
      <Routes>
        <Route path="/admin/orders" element={<AdminOrderList />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole("table", { name: "Orders" });
  const line = container.querySelector(
    ".data-table-cards .data-table-card-line",
  );
  const text = line?.textContent ?? "";
  expect(text).toContain("Mythic to Honor");
  expect(text).not.toContain("Fixed package");
  // Every "·" is joined to the text before it with a no-break space.
  expect(text).not.toMatch(/[ \t\n]·/);
});
