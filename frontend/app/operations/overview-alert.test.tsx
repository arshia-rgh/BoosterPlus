import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import OperationsOverview from "./overview";

const sessions = Array.from({ length: 6 }, (_, index) => ({
  label: `Session ${String(index + 1)}`,
  href: `/admin/orders/session-${String(index + 1)}`,
  at: `2099-11-1${String(index)}T19:00:00Z`,
}));
vi.mock("../orders/resource", () => ({
  useResource: () => ({
    loading: false,
    error: null,
    reload: vi.fn(),
    data: {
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
    },
  }),
}));

it("raises failing tasks as one alert and lists at most five sessions with weekday times (R-083)", () => {
  render(
    <MemoryRouter>
      <OperationsOverview />
    </MemoryRouter>,
  );
  const alert = screen.getByRole("region", {
    name: "1 background task needs attention",
  });
  expect(alert).toHaveTextContent(
    "Payment evidence reconciliation: The task could not finish successfully.",
  );
  expect(
    within(alert).getByRole("link", { name: /Inspect and recover tasks/ }),
  ).toHaveAttribute("href", "/admin/jobs");
  // No repeated "Operations overview" h2.
  expect(
    screen.queryByRole("heading", { name: "Operations overview" }),
  ).toBeNull();
  const list = screen.getByRole("region", { name: "Next confirmed sessions" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(5);
  // Absolute times with a weekday, never relative (R-006 session format).
  const first = within(list).getAllByRole("listitem")[0] as HTMLElement;
  const time = first.querySelector("time")?.textContent ?? "";
  expect(time).toMatch(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /);
  expect(time).toMatch(/, \d\d:\d\d$/);
  expect(first).not.toHaveTextContent(/ago|in \d/);
  expect(
    within(list).getByRole("link", { name: /View staff calendars/ }),
  ).toHaveAttribute("href", "/admin/calendar");
});
