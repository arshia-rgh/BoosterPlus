import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import OperationsOverview from "./overview";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";

const overview = {
  observed_at: "2026-09-13T12:00:00Z",
  cards: [
    {
      key: "waiting",
      label: "Waiting reviews",
      count: 2,
      detail: "Submitted orders",
      href: "/admin/orders?state=submitted",
    },
    {
      key: "empty",
      label: "Quiet queue",
      count: 0,
      detail: "No items",
      href: "/admin/submissions",
    },
  ],
  withdrawals: [
    {
      portal: "customer",
      state: "pending",
      count: 2,
      amount_minor: "2500",
      oldest_at: "2026-09-13T11:00:00Z",
      href: "/admin/finance?view=withdrawals&portal=customer&state=pending",
    },
    {
      portal: "customer",
      state: "processing",
      count: 0,
      amount_minor: "0",
      oldest_at: null,
      href: "/admin/finance?view=withdrawals&portal=customer&state=processing",
    },
    {
      portal: "booster",
      state: "pending",
      count: 0,
      amount_minor: "0",
      oldest_at: null,
      href: "/admin/finance?view=withdrawals&portal=booster&state=pending",
    },
    {
      portal: "booster",
      state: "processing",
      count: 1,
      amount_minor: "1000",
      oldest_at: "2026-09-13T11:45:00Z",
      href: "/admin/finance?view=withdrawals&portal=booster&state=processing",
    },
  ],
  requests: [],
  sessions: [],
  jobs: [],
  oldest_runnable_at: null,
};
const orders = {
  next: "",
  orders: [
    {
      id: "0a1b2c3d-0000-4000-8000-000000000001",
      version: 1,
      kind: "package",
      state: "submitted",
      slug: "mobile-legends",
      service: "rank",
      package: "mythic",
      variant: "",
      title: "Mythic rank boost",
      game_name: "Mobile Legends",
      created_at: "2026-09-13T09:00:00Z",
      updated_at: "2026-09-13T09:00:00Z",
      staff: {
        customer_id: "customer-1",
        assigned_id: "",
        customer_name: "Mina Customer",
        payment_state: "paid",
      },
    },
  ],
};
const paths: string[] = [];
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => {
    paths.push(path);
    return {
      loading: false,
      error: null,
      reload: vi.fn(),
      data: path === "/admin/operations" ? overview : orders,
    };
  },
}));

// The tile ages count from the browser's minute clock: hold it at the read.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(overview.observed_at));
});
afterEach(() => {
  vi.useRealTimers();
});

it("keeps withdrawal queues visible as compact figures and hides other zero queues (R-083, card #573)", () => {
  const view = render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  const waiting = screen.getByRole("link", { name: /^Waiting reviews/ });
  expect(waiting).toHaveAttribute("href", "/admin/orders?state=submitted");
  // Four withdrawal tiles always, plus the non-board queue with work waiting.
  expect(view.container.querySelectorAll(".staff-tile")).toHaveLength(5);
  for (const [label, portal, state, amount, age] of [
    ["Customer", "customer", "pending", "USD 25.00", "Oldest 1 hr ago"],
    ["Customer", "customer", "processing", "USD 0.00", ""],
    ["Booster", "booster", "pending", "USD 0.00", ""],
    ["Booster", "booster", "processing", "USD 10.00", "Oldest 15 min ago"],
  ] as const) {
    const stateWord = state === "pending" ? "Awaiting" : "Processing";
    const link = view.container.querySelector<HTMLAnchorElement>(
      `a[href="/admin/finance?view=withdrawals&portal=${portal}&state=${state}"]`,
    );
    expect(link).not.toBeNull();
    // F-08: the distinguishing state leads, so a portal's two tiles never
    // share a name; the line is the oldest request's age.
    expect(link?.querySelector(".staff-tile-label")).toHaveTextContent(
      `${stateWord} · ${label.toLowerCase()} withdrawals`,
    );
    const line = link?.querySelector(".staff-tile-line");
    if (age) expect(line).toHaveTextContent(age);
    else expect(line).toBeNull();
    // The held amount is shown on the tile.
    expect(link).toHaveTextContent(`${amount} held`);
  }
  // Board order (canvas AdmOverview, designer round 1): the board's two
  // withdrawal tiles in place, the other two after the board's tiles.
  const labels = [...view.container.querySelectorAll(".staff-tile-label")].map(
    (node) => node.textContent,
  );
  expect(labels.indexOf("Processing · customer withdrawals")).toBe(
    labels.indexOf("Awaiting · booster withdrawals") + 1,
  );
  expect(labels.indexOf("Awaiting · customer withdrawals")).toBeGreaterThan(
    labels.indexOf("Processing · customer withdrawals"),
  );
  // No failed tasks: no warning note.
  expect(view.container.querySelector(".ui-note")).toBeNull();
  // Card #573: a zero queue outside the board is not drawn (no disclosure).
  expect(
    screen.queryByRole("link", { name: /Quiet queue/, hidden: true }),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: /Queues with no/ })).toBeNull();
});

it("always draws the shop deliveries that need a person after completion reviews (card #1162)", () => {
  const card = (key: string, label: string) => ({
    key,
    label,
    count: 0,
    detail:
      "Failed or unclear shop deliveries that nobody has claimed, and late deliveries.",
    href:
      key === "deliveries"
        ? "/admin/shop/orders?queue=attention"
        : "/admin/orders",
  });
  overview.cards.push(
    card("completion", "Completion reviews"),
    card("deliveries", "Shop deliveries needing attention"),
    card("unassigned", "Unassigned support conversations"),
  );
  const view = render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  overview.cards.splice(-3);
  expect(
    [...view.container.querySelectorAll(".staff-tile-label")]
      .slice(0, 3)
      .map((node) => node.textContent),
  ).toEqual([
    "Completion reviews",
    "Shop deliveries needing attention",
    "Unassigned support conversations",
  ]);
  expect(
    screen.getByRole("link", {
      name: /^Shop deliveries needing attention\s*0\s*Failed or unclear/,
    }),
  ).toHaveAttribute("href", "/admin/shop/orders?queue=attention");
});

it("lists the oldest submitted orders to review with their customer and product (card #573)", () => {
  paths.length = 0;
  render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  expect(paths).toContain("/admin/orders?state=submitted&sort=created&dir=asc");
  const table = screen.getByRole("table", {
    name: "Oldest requests to review",
  });
  const rows = within(table).getAllByRole("row").slice(1);
  expect(rows).toHaveLength(1);
  const row = rows[0] as HTMLElement;
  expect(within(row).getByRole("link", { name: "0a1b2c3d" })).toHaveAttribute(
    "href",
    "/admin/orders/0a1b2c3d-0000-4000-8000-000000000001",
  );
  expect(row).toHaveTextContent("Mina Customer");
  expect(row).toHaveTextContent("Mythic rank boost");
  expect(row).toHaveTextContent("3 hr");
  expect(row).toHaveTextContent("Review request");
});

it("translates the request's next step from the route's own catalog (card #573)", async () => {
  // The admin root route loads only `operations` (route-namespaces.ts).
  const resources = await loadResources("ar", ["operations"]);
  render(
    <MemoryRouter>
      <I18nProvider locale="ar" resources={resources}>
        <OperationsOverview />
      </I18nProvider>
    </MemoryRouter>,
  );
  const table = screen.getAllByRole("table").at(-1) as HTMLElement;
  expect(table).toHaveTextContent("مراجعة الطلب");
  expect(table).not.toHaveTextContent("Review request");
});
