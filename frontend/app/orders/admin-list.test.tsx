import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation, Link } from "react-router";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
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
  // available in the column chooser. Card #150: outside a saved triage
  // view, Waiting starts hidden too, so the table fits from 1280.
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
    "Booster",
    "Updated",
    "Actions",
  ]);
  expect(
    within(row).getByRole("link", { name: "Order 11111111" }),
  ).toHaveAttribute("href", "/admin/orders/" + order.id);
  // R-090 (card #150): people by name, never an ID fragment.
  expect(within(row).getAllByRole("button", { name: /No name/ })).toHaveLength(
    2,
  );
  expect(within(row).queryByText("customer")).toBeNull();
  expect(within(row).queryByText("staff123")).toBeNull();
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
it("sorts on the server: longest waiting first in an action view, a header re-queries from page 1", async () => {
  vi.mocked(get).mockResolvedValue({
    orders: [
      {
        ...order,
        staff: {
          ...order.staff,
          customer_name: "Maya Lestari",
          state_changed_at: new Date(
            Date.now() - 3 * 86_400_000 - 60_000,
          ).toISOString(),
        },
      },
    ],
    next: "",
  });
  render(
    <MemoryRouter initialEntries={["/admin/orders?state=submitted&after=abc"]}>
      <AdminOrderList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: "Orders" });
  // dir follows the waiting time shown: longest first is descending.
  expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
    "sort=waiting&dir=desc",
  );
  expect(screen.queryByText("Sorting applies to this page")).toBeNull();
  const waiting = within(table).getByRole("columnheader", { name: "Waiting" });
  expect(waiting).toHaveAttribute("aria-sort", "descending");
  expect(within(table).getByText("3 days")).toBeInTheDocument();
  // The phone card says it as one message (jsdom renders both layouts).
  expect(screen.getByText("Waiting 3 days")).toBeInTheDocument();
  expect(
    within(table).getByRole("button", { name: /Maya Lestari/ }),
  ).toHaveTextContent(/^Maya Lestari$/);
  fireEvent.click(within(waiting).getByRole("button"));
  await waitFor(() => {
    const path = vi.mocked(get).mock.calls.at(-1)?.[0] ?? "";
    expect(path).toContain("sort=waiting&dir=asc");
    expect(path).toContain("after=&");
  });
  fireEvent.click(
    within(screen.getByRole("table", { name: "Orders" })).getByRole("button", {
      name: "Waiting",
    }),
  );
  await waitFor(() => {
    expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
      "sort=waiting&dir=desc",
    );
  });
  // A triage view shows one time column: Updated stays under Columns.
  expect(
    within(screen.getByRole("table", { name: "Orders" })).queryByRole(
      "columnheader",
      { name: "Updated" },
    ),
  ).toBeNull();
  // The keyboard stays on the pressed header once the new rows arrive.
  await waitFor(() => {
    expect(
      within(screen.getByRole("table", { name: "Orders" })).getByRole(
        "button",
        { name: "Waiting" },
      ),
    ).toHaveFocus();
  });
});
it("opens All orders on recent activity and ignores a sort it does not offer (card #150)", async () => {
  vi.mocked(get).mockResolvedValue({
    orders: [
      {
        ...order,
        staff: {
          ...order.staff,
          state_changed_at: new Date(
            Date.now() - 3 * 86_400_000 - 60_000,
          ).toISOString(),
        },
      },
    ],
    next: "",
  });
  render(
    <MemoryRouter initialEntries={["/admin/orders?sort=bogus&dir=asc"]}>
      <AdminOrderList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: "Orders" });
  expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
    "sort=updated&dir=desc",
  );
  expect(
    within(table).getByRole("columnheader", { name: "Updated" }),
  ).toHaveAttribute("aria-sort", "descending");
  expect(
    within(table).queryByRole("columnheader", { name: "Waiting" }),
  ).toBeNull();
  // The phone card follows the sort: Updated, not the waiting time.
  expect(screen.queryByText("Waiting 3 days")).toBeNull();
});
it("dates the phone card by creation when sorted by Created (card #150)", async () => {
  vi.mocked(get).mockResolvedValue({ orders: [order], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/orders?sort=created&dir=desc"]}>
      <AdminOrderList />
    </MemoryRouter>,
  );
  await screen.findByRole("table", { name: "Orders" });
  const card = document.querySelector(".data-table-cards");
  // (toHaveTextContent folds the no-break space before "·".)
  expect(card).toHaveTextContent(/ · Created /);
  expect(card).not.toHaveTextContent(/Updated/);
});
it("keeps only the hides from a column list saved before per-view defaults (card #150)", async () => {
  // What `main` saved on any Density or column press: the whole hidden set.
  localStorage.setItem(
    "playora.table.admin-orders",
    JSON.stringify({ density: "comfortable", hidden: ["game", "booster"] }),
  );
  onTestFinished(() => {
    localStorage.removeItem("playora.table.admin-orders");
  });
  vi.mocked(get).mockResolvedValue({ orders: [order], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/orders"]}>
      <AdminOrderList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: "Orders" });
  expect(
    within(table).getByRole("columnheader", { name: "Updated" }),
  ).toBeInTheDocument();
  expect(
    within(table).queryByRole("columnheader", { name: "Waiting" }),
  ).toBeNull();
  expect(
    within(table).queryByRole("columnheader", { name: "Created" }),
  ).toBeNull();
  // The person's own hide survives.
  expect(
    within(table).queryByRole("columnheader", { name: "Booster" }),
  ).toBeNull();
  // Density is still remembered.
  expect(document.querySelector(".data-table")).toHaveAttribute(
    "data-density",
    "comfortable",
  );
});
it("sorts a first press on Waiting longest first (card #150)", async () => {
  vi.mocked(get).mockResolvedValue({ orders: [order], next: "" });
  render(
    <MemoryRouter
      initialEntries={["/admin/orders?state=submitted&sort=updated&dir=desc"]}
    >
      <AdminOrderList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: "Orders" });
  fireEvent.click(
    within(
      within(table).getByRole("columnheader", { name: "Waiting" }),
    ).getByRole("button"),
  );
  await waitFor(() => {
    expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
      "sort=waiting&dir=desc",
    );
  });
});
it("keeps the Created from filter apart from the page offset on page 2 (card #150)", async () => {
  vi.mocked(get).mockResolvedValue({ orders: [order], next: "" });
  render(
    <MemoryRouter
      initialEntries={["/admin/orders?from=2026-12-01&after=abc&offset=50"]}
    >
      <AdminOrderList />
    </MemoryRouter>,
  );
  await screen.findByRole("table", { name: "Orders" });
  const path = vi.mocked(get).mock.calls.at(-1)?.[0] ?? "";
  expect(path).toContain("from=2026-12-01");
  expect(path).not.toContain("offset");
  expect(screen.getByText("Showing 51–51 of 51 orders")).toBeInTheDocument();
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
    // Card #566: the row's price column (canvas Orders).
    const price = container.querySelector(".op-row-price");
    expect(price?.querySelector("s")).toHaveTextContent("Original price USD");
    expect(price?.querySelector(".money")).toHaveTextContent(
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
it("always shows the column the list is sorted by, whatever another view saved (card #150)", async () => {
  // Saved on All orders, where Waiting starts hidden.
  localStorage.setItem(
    "playora.table.admin-orders",
    JSON.stringify({ columns: { waiting: false } }),
  );
  onTestFinished(() => {
    localStorage.removeItem("playora.table.admin-orders");
  });
  vi.mocked(get).mockResolvedValue({ orders: [order], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/orders?state=submitted"]}>
      <AdminOrderList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: "Orders" });
  expect(
    within(table).getByRole("columnheader", { name: "Waiting" }),
  ).toHaveAttribute("aria-sort", "descending");
  const choice = screen.getByRole("checkbox", {
    name: "Waiting",
    hidden: true,
  });
  expect(choice).toBeChecked();
  expect(choice).toBeDisabled();
  // A locked box says why (DESIGN: disabled only with the reason shown).
  expect(choice).toHaveAccessibleDescription(
    "Shown while the list is sorted by this column",
  );
});
