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
it("keeps withdrawal queues visible as compact figures and other zero queues in a disclosure (R-083)", () => {
  const view = render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  const waiting = screen.getByRole("link", { name: /^Waiting reviews/ });
  expect(waiting).toHaveAttribute("href", "/admin/orders?state=submitted");
  expect(view.container.querySelectorAll(".ops-figure")).toHaveLength(5);
  for (const [label, portal, state, amount, age] of [
    ["Customer", "customer", "pending", "USD 25.00", "oldest 1 hr ago"],
    ["Customer", "customer", "processing", "USD 0.00", ""],
    ["Booster", "booster", "pending", "USD 0.00", ""],
    ["Booster", "booster", "processing", "USD 10.00", "oldest 15 min ago"],
  ] as const) {
    const stateLabel = state === "pending" ? "Awaiting staff" : "Processing";
    const stateWord = state === "pending" ? "Awaiting" : "Processing";
    const link = view.container.querySelector<HTMLAnchorElement>(
      `a[href="/admin/finance?view=withdrawals&portal=${portal}&state=${state}"]`,
    );
    expect(link).not.toBeNull();
    // One-line label; the full text, with the held amount, in the title.
    // Round 9 (taste note 1): the state is in the label, so a portal's two
    // tiles never share a name; the sub-line is the oldest request's age.
    expect(link?.querySelector(".ops-figure-label")).toHaveTextContent(
      // F-08: the distinguishing state leads.
      `${stateWord} · ${label.toLowerCase()} withdrawals`,
    );
    expect(link?.querySelector(".ops-figure-sub")).toHaveTextContent(
      age ? age.replace(/^o/, "O") : stateLabel,
    );
    expect(link).toHaveAttribute(
      "title",
      expect.stringContaining(`${amount} held`),
    );
  }
  // No failed tasks: no banner.
  expect(
    screen.queryByRole("heading", { name: /background task/ }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Quiet queue", hidden: true }),
  ).not.toBeVisible();
  const quiet = screen.getByRole("button", {
    name: "Queues with no current items (1)",
  });
  expect(quiet).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(quiet);
  expect(quiet).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("link", { name: "Quiet queue" })).toHaveAttribute(
    "href",
    "/admin/submissions",
  );
});
