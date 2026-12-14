import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import OperationsOverview from "./overview";

const sessions = Array.from({ length: 6 }, (_, index) => ({
  label: `Session ${String(index + 1)}`,
  href: `/admin/orders/session-${String(index + 1)}`,
  at: `2099-11-1${String(index)}T19:00:00Z`,
}));
const overview = {
  observed_at: "2099-11-10T12:00:00Z",
  cards: [],
  withdrawals: [],
  requests: [],
  sessions,
  jobs: [
    {
      id: "job-1",
      kind: "payments.reconcile",
      state: "failed",
      attempts: 3,
      max_attempts: 3,
      retry_generation: 0,
      error_code: "handler_failed",
      created_at: "2099-11-10T10:00:00Z",
      available_at: "2099-11-10T10:00:00Z",
      lease_until: null,
      retryable: true,
    },
  ],
  oldest_runnable_at: null,
};
// The overview reads two resources: the operations read and the oldest
// submitted orders (card #573).
vi.mock("../orders/resource", () => ({
  useResource: (path: string) => ({
    loading: false,
    error: null,
    reload: vi.fn(),
    data: path === "/admin/operations" ? overview : { orders: [], next: "" },
  }),
}));

it("raises failing tasks as one alert and lists at most five sessions with weekday times (R-083)", () => {
  render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  // Card #573: one warning note with the count, each task's kind and failure
  // (engineer review round 1) and one recovery link.
  const alerts = screen
    .getAllByRole("status")
    .filter((node) => node.classList.contains("ui-note"));
  expect(alerts).toHaveLength(1);
  const alert = alerts[0] as HTMLElement;
  expect(alert).toHaveAttribute("data-tone", "warning");
  expect(alert).toHaveTextContent("1 background task needs attention");
  expect(within(alert).getAllByRole("listitem")).toHaveLength(1);
  expect(
    within(alert).getByRole("link", { name: /Inspect and recover tasks/ }),
  ).toHaveAttribute("href", "/admin/jobs");
  const list = screen.getByRole("region", { name: "Next confirmed sessions" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(5);
  // Absolute times with a weekday, never relative (R-006 session format).
  const first = within(list).getAllByRole("listitem")[0] as HTMLElement;
  const time = first.querySelector("time")?.textContent ?? "";
  expect(time).toMatch(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /);
  expect(time).toMatch(/, \d\d:\d\d$/);
  expect(first).not.toHaveTextContent(/ago|in \d/);
  expect(
    within(first).getByRole("link", { name: "View assignment" }),
  ).toHaveAttribute("href", "/admin/orders/session-1");
  expect(
    within(list).getByRole("link", { name: /View staff calendars/ }),
  ).toHaveAttribute("href", "/admin/calendar");
});

it("says when the monitored queues and the review list are empty (card #573)", () => {
  render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  const queues = screen.getByRole("region", { name: "Queues" });
  expect(queues).toHaveTextContent(
    "No activity in the monitored queues at this refresh.",
  );
  expect(queues.querySelector(".staff-tiles")).toBeNull();
  const requests = screen.getByRole("region", {
    name: "Oldest requests to review",
  });
  expect(requests).toHaveTextContent(
    "No submitted orders are waiting for review.",
  );
  expect(within(requests).queryByRole("table")).toBeNull();
});
