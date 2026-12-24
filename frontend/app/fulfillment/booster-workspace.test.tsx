import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get } from "../identity/api";
import { reconnectedEvent } from "../identity/portal";
import { setConnection } from "../ui/connection-notice-store";
import { BoosterOrder } from "./booster-workspace";
import type { Work } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
vi.mock("./secrets", () => ({
  StaffSecret: () => <p>Synthetic protected reveal</p>,
}));
vi.mock("../support/thread", () => ({
  default: () => (
    <label>
      Shared reply
      <textarea />
    </label>
  ),
}));
const ready = {
  ready: true,
  requirement: "ready",
  checked_at: "2026-09-27T00:00:00Z",
  blockers: [],
};
const work: Work = {
  coordination_id: "thread",
  coordination_shared: true,
  order_id: "work",
  order_version: 1,
  access_version: 1,
  version: 1,
  game: "Synthetic game",
  service: "Boost",
  state: "in_progress",
  mode: "account",
  secret_hours: 1,
  alias: "Assigned staff",
  progress: 20,
  completion_pending: false,
  note: "Reviewed",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-09-27T00:00:00Z",
};
afterEach(() => {
  vi.clearAllMocks();
});
function view() {
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/booster/orders/work",
          search: "?section=progress",
          state: { assignmentSearch: "state=active&search=game" },
        },
      ]}
    >
      <Routes>
        <Route path="/booster/orders/:id" element={<BoosterOrder />} />
      </Routes>
    </MemoryRouter>,
  );
}
it("keeps the page frame and offers Try again when the assignment cannot load (card #567)", async () => {
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/readiness")
      ? Promise.resolve(ready)
      : Promise.reject(new APIError("Synthetic outage")),
  );
  view();
  expect(
    await screen.findByText("We couldn't refresh this job just now."),
  ).toBeVisible();
  expect(
    screen.getByRole("heading", { level: 1, name: "Assigned order" }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  // A second failed try keeps one error with one retry: no notice about
  // hidden details that were never shown.
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled(),
  );
  expect(screen.queryByText(/details are hidden/)).toBeNull();
  expect(
    screen.getAllByRole("button", { name: /Try again|Retry/ }),
  ).toHaveLength(1);
});

it("holds the record until readiness first answers, so the status note never grows (card #567)", async () => {
  let answer: (value: unknown) => void = () => {};
  vi.mocked(get).mockImplementation((path) =>
    path.includes("/readiness")
      ? new Promise((resolve) => {
          answer = resolve;
        })
      : Promise.resolve(work),
  );
  view();
  // The work has loaded once readiness is asked for.
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      expect.stringContaining("/readiness"),
      expect.anything(),
    );
  });
  expect(screen.getByText("Loading assignment…")).toBeInTheDocument();
  // The header needs only the URL: it shows at once and stays (#567).
  const heading = screen.getByRole("heading", {
    level: 1,
    name: "Assigned order",
  });
  expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
  const record = () => screen.queryByText(/^Play (on account|together)$/);
  expect(record()).not.toBeInTheDocument();
  answer(ready);
  await waitFor(() => {
    expect(record()).toBeVisible();
  });
  expect(screen.queryByText("Loading assignment…")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { level: 1, name: "Assigned order" }),
  ).toBe(heading);
});

it("shows read-only progress while the work waits for approval (card #567)", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/readiness")
        ? ready
        : { ...work, progress: 80, completion_pending: true },
    ),
  );
  view();
  expect(
    await screen.findByRole("progressbar", { name: "Reported progress" }),
  ).toHaveAttribute("value", "80");
  expect(
    screen.queryByLabelText("Progress percent (0–99)"),
  ).not.toBeInTheDocument();
});

it("lists what stops the start, without a pay row for older work (card #567)", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.includes("/readiness")
        ? {
            ...ready,
            ready: false,
            requirement: "details",
            blockers: [{ requirement: "details", fields: ["nickname"] }],
          }
        : { ...work, state: "queued", legacy_pay: true },
    ),
  );
  render(
    <MemoryRouter initialEntries={["/booster/orders/work?section=overview"]}>
      <Routes>
        <Route path="/booster/orders/:id" element={<BoosterOrder />} />
      </Routes>
    </MemoryRouter>,
  );
  const item = (await screen.findByText("Player information saved")).closest(
    "li",
  );
  expect(item).toHaveTextContent(
    "Can't start yet: waiting for the customer to add their nickname.",
  );
  expect(screen.queryByText("Pay accepted")).not.toBeInTheDocument();
});

it("retains ordinary progress and message drafts in one named assignment", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path.includes("/readiness") ? ready : work),
  );
  view();
  fireEvent.change(await screen.findByLabelText("Customer-visible update"), {
    target: { value: "Progress draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  fireEvent.change(screen.getByLabelText("Shared reply"), {
    target: { value: "Message draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Progress" }));
  expect(screen.getByLabelText("Customer-visible update")).toHaveValue(
    "Progress draft",
  );
  expect(
    screen.getByRole("heading", { name: "Progress update" }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  expect(screen.getByLabelText("Shared reply")).toHaveValue("Message draft");
  expect(screen.getByRole("link", { name: /Assigned work/ })).toHaveAttribute(
    "href",
    "/booster/orders?state=active&search=game",
  );
});
it("conceals recoverable drafts and clears them after access is removed", async () => {
  let status = 200;
  vi.mocked(get).mockImplementation((path) => {
    if (status === 200)
      return Promise.resolve(path.includes("/readiness") ? ready : work);
    const error = new APIError("Unavailable");
    error.status = status;
    return Promise.reject(error);
  });
  view();
  fireEvent.change(await screen.findByLabelText("Customer-visible update"), {
    target: { value: "Retained progress" },
  });
  status = 503;
  fireEvent.click(screen.getByRole("button", { name: "Refresh assignment" }));
  const retry = await screen.findByRole("button", { name: "Try again" });
  // The title, the way back and one notice with one small button (#919).
  expect(retry).toHaveAttribute("data-variant", "secondary");
  expect(
    screen.getByRole("heading", { level: 1, name: "Assigned order" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Assigned work" })).toBeVisible();
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(
    screen.queryByRole("button", { name: "Refresh assignment" }),
  ).toBeNull();
  expect(screen.getByLabelText("Customer-visible update")).not.toBeVisible();
  status = 200;
  fireEvent.click(retry);
  await waitFor(() =>
    expect(screen.getByLabelText("Customer-visible update")).toBeVisible(),
  );
  expect(screen.getByLabelText("Customer-visible update")).toHaveValue(
    "Retained progress",
  );
  status = 403;
  fireEvent.click(screen.getByRole("button", { name: "Refresh assignment" }));
  await screen.findByRole("region", { name: "Assignment access removed" });
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Assignment access changed" }),
    ).toHaveFocus(),
  );
  expect(
    screen.queryByLabelText("Customer-visible update"),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Synthetic game")).not.toBeInTheDocument();
});
it("keeps access exchange in messages instead of a standalone credential panel", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path.includes("/readiness") ? ready : work),
  );
  view();
  await screen.findByLabelText("Customer-visible update");
  expect(
    screen.queryByRole("link", { name: "Game access" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  expect(screen.getByLabelText("Shared reply")).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  expect(
    screen.queryByText("Synthetic protected reveal"),
  ).not.toBeInTheDocument();
});
it("leaves forms alone on a background poll, even when it fails", async () => {
  vi.useFakeTimers();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  try {
    let status = 200;
    vi.mocked(get).mockImplementation((path) => {
      if (status === 200)
        return Promise.resolve(path.includes("/readiness") ? ready : work);
      const error = new APIError("Unavailable");
      error.status = status;
      return Promise.reject(error);
    });
    view();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const note = screen.getByLabelText("Customer-visible update");
    fireEvent.change(note, { target: { value: "Half-written update" } });
    status = 503;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(note).toBeVisible();
    expect(note).toBeEnabled();
    expect(note).toHaveValue("Half-written update");
    // The refresh failure is its own status, beside the work's status note.
    expect(
      screen
        .getAllByRole("status")
        .some((status) =>
          status.textContent.includes("We couldn't refresh this job just now."),
        ),
    ).toBe(true);
  } finally {
    hidden.mockRestore();
    vi.useRealTimers();
  }
});
it("waits for fresh authority before remounting an assignment after a session event", async () => {
  let resolveWork: (value: Work) => void = () => {};
  let reads = 0;
  vi.mocked(get).mockImplementation((path) => {
    if (path.includes("/readiness")) return Promise.resolve(ready);
    reads++;
    return reads === 1
      ? Promise.resolve(work)
      : new Promise((resolve) => {
          resolveWork = resolve;
        });
  });
  view();
  await screen.findByLabelText("Customer-visible update");
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "booster" },
    }),
  );
  expect(
    screen.queryByLabelText("Customer-visible update"),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Check assignment access" }),
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Checking current assignment access",
  );
  expect(
    screen.queryByLabelText("Customer-visible update"),
  ).not.toBeInTheDocument();
  await act(async () => {
    resolveWork({ ...work, coordination_shared: false });
    await Promise.resolve();
  });
  expect(await screen.findByLabelText("Customer-visible update")).toHaveValue(
    "",
  );
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  expect(
    screen.getByText(/There's no shared chat for this job yet/),
  ).toBeVisible();
  expect(screen.queryByLabelText("Shared reply")).not.toBeInTheDocument();
});

it("keeps a panel-local verification return after clearing a sensitive assignment", async () => {
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path.includes("/readiness") ? ready : work),
  );
  view();
  await screen.findByLabelText("Customer-visible update");
  expect(
    screen.queryByRole("link", { name: "Game access" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("link", { name: "Messages & proof" }));
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "booster", verification: "recent_auth_required" },
    }),
  );
  expect(
    screen.queryByText("Synthetic protected reveal"),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Synthetic game")).not.toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Verify to continue" }),
  ).toHaveFocus();
  expect(
    screen.getByRole("button", { name: "Verify to continue here" }),
  ).toBeVisible();
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "admin" },
    }),
  );
  expect(
    screen.getByRole("button", { name: "Verify to continue here" }),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Check assignment access" }),
  );
  await screen.findByLabelText("Shared reply");
  expect(
    screen.queryByRole("button", { name: "Verify to continue here" }),
  ).not.toBeInTheDocument();
  fireEvent(
    window,
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "booster" },
    }),
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Access changed");
  expect(
    screen.queryByRole("button", { name: "Verify to continue here" }),
  ).not.toBeInTheDocument();
});

it("leaves the lost connection to the page's notice and reads again once it is back (#907)", async () => {
  let down = false;
  vi.mocked(get).mockImplementation((path) =>
    down
      ? Promise.reject(new TypeError("Failed to fetch"))
      : Promise.resolve(path.includes("/readiness") ? ready : work),
  );
  view();
  await screen.findByLabelText("Customer-visible update");
  down = true;
  fireEvent(document, new Event("visibilitychange"));
  const quiet = () => screen.queryByText(/couldn't refresh this job/);
  await waitFor(() => {
    expect(quiet()).toBeVisible();
  });
  const lost = {
    phase: "lost" as const,
    trying: false,
    tries: 0,
    closesAt: null,
    entry: false,
    retry: vi.fn(),
    dismiss: vi.fn(),
  };
  act(() => {
    setConnection(lost);
  });
  expect(quiet()).toBeNull();
  expect(screen.getByLabelText("Customer-visible update")).toBeVisible();
  act(() => {
    setConnection({ ...lost, phase: "back" });
  });
  // Still failing after that: the page says so itself again.
  expect(quiet()).toBeVisible();
  down = false;
  fireEvent(window, new Event(reconnectedEvent));
  await waitFor(() => {
    expect(quiet()).toBeNull();
  });
  act(() => {
    setConnection(null);
  });
});
