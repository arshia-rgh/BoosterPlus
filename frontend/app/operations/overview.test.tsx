import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import OperationsOverview from "./overview";
vi.mock("../orders/resource", () => ({
  useResource: () => ({
    loading: false,
    error: null,
    reload: vi.fn(),
    data: {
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
    },
  }),
}));
it("keeps withdrawal queues visible and other zero queues available in a disclosure", () => {
  const view = render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Waiting reviews" })).toHaveAttribute(
    "href",
    "/admin/orders?state=submitted",
  );
  expect(view.container.querySelectorAll(".operation-metric")).toHaveLength(5);
  for (const [label, portal, state, amount, age] of [
    ["Customer", "customer", "pending", "USD 25.00", "Oldest: 1 hr"],
    ["Customer", "customer", "processing", "USD 0.00", "No waiting requests"],
    ["Booster", "booster", "pending", "USD 0.00", "No waiting requests"],
    ["Booster", "booster", "processing", "USD 10.00", "Oldest: 15 min"],
  ] as const) {
    const link = screen.getByRole("link", {
      name: `${label} withdrawals · ${state === "pending" ? "Awaiting staff" : "Processing"}`,
    });
    expect(link).toBeVisible();
    expect(link).toHaveAttribute(
      "href",
      `/admin/finance?view=withdrawals&portal=${portal}&state=${state}`,
    );
    expect(link.closest("section")).toHaveTextContent(`${amount} held`);
    expect(link.closest("section")).toHaveTextContent(age);
  }
  expect(
    screen.getByRole("link", { name: "Quiet queue: 0", hidden: true }),
  ).not.toBeVisible();
  const quiet = screen.getByRole("button", {
    name: "Queues with no current items (1)",
  });
  expect(quiet).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(quiet);
  expect(quiet).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("link", { name: "Quiet queue: 0" })).toHaveAttribute(
    "href",
    "/admin/submissions",
  );
});
