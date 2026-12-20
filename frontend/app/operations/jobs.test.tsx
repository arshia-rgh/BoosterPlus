import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import BackgroundJobs from "./jobs";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
// The attempt history has its own test (attempts.test.tsx).
vi.mock("./attempts", () => ({ AttemptHistory: () => null }));
afterEach(() => {
  vi.clearAllMocks();
});
function setup(retryable = true, state = retryable ? "failed" : "running") {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: {
      items: [
        {
          id: "task",
          kind: "activity.email",
          state,
          attempts: 5,
          max_attempts: 5,
          retry_generation: 3,
          error_code: "handler_failed",
          created_at: "2026-09-10T00:00:00Z",
          available_at: "2026-09-10T01:00:00Z",
          lease_until: null,
          retryable,
        },
      ],
      next: "",
    },
    loading: false,
    error: null,
    reload,
  });
  render(
    <MemoryRouter initialEntries={["/admin/jobs?state=failed"]}>
      <BackgroundJobs />
    </MemoryRouter>,
  );
  // Template A: the task opens from its row link, keeping the filters.
  const table = screen.getByRole("table", { name: "Background tasks" });
  const link = within(table).getByRole("link", {
    name: "Account activity email task task",
  });
  expect(link).toHaveAttribute("href", "/admin/jobs?state=failed&task=task");
  fireEvent.click(link);
  expect(screen.getByRole("region", { name: "Task task" })).toHaveFocus();
  return reload;
}
it("submits only the observed generation and an explicit audit reason", async () => {
  const reload = setup();
  vi.mocked(post).mockResolvedValue({});
  const submit = screen.getByRole("button", { name: "Queue another attempt" });
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  expect(screen.getByText("Use 1–2,000 characters.")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Reason for retry"), {
    target: { value: "SMTP connectivity restored; retry reviewed." },
  });
  fireEvent.click(submit);
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(
    screen.getByText("Another attempt queued. Audited task recovery recorded."),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Queue another attempt" }),
  ).not.toBeInTheDocument();
  expect(post).toHaveBeenCalledWith(
    "/admin/jobs/task/retry",
    { generation: 3, reason: "SMTP connectivity restored; retry reviewed." },
    expect.anything(),
  );
});
it("keeps the confirmation when the retried task leaves the failed list (card #573)", async () => {
  const reload = setup();
  vi.mocked(post).mockResolvedValue({});
  // The reload drops the task from the failed list, as the API does.
  reload.mockImplementation(() => {
    vi.mocked(useResource).mockReturnValue({
      data: { items: [], next: "" },
      loading: false,
      error: null,
      reload,
    });
  });
  fireEvent.change(screen.getByLabelText("Reason for retry"), {
    target: { value: "SMTP connectivity restored; retry reviewed." },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Queue another attempt" }),
  );
  expect(
    await screen.findByText(
      "Another attempt queued. Audited task recovery recorded.",
    ),
  ).toBeVisible();
  expect(
    screen.queryByText(/That task is not on this page/),
  ).not.toBeInTheDocument();
  // A manual refresh reads the task's own state again.
  fireEvent.click(
    screen.getByRole("button", { name: "Refresh background tasks" }),
  );
  expect(
    screen.queryByText(
      "Another attempt queued. Audited task recovery recorded.",
    ),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/That task is not on this page/)).toBeVisible();
});
it("retains the audit explanation on a stale generation and never guesses a new one", async () => {
  const reload = setup();
  vi.mocked(post).mockRejectedValue(
    new APIError("This task changed. Refresh it."),
  );
  fireEvent.change(screen.getByLabelText("Reason for retry"), {
    target: { value: "Investigated outage" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Queue another attempt" }),
  );
  await waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent("This task changed.");
  });
  expect(screen.getByLabelText("Reason for retry")).toHaveValue(
    "Investigated outage",
  );
  expect(reload).not.toHaveBeenCalled();
  expect(post).toHaveBeenCalledOnce();
});
it("does not offer manual retry for a running task", () => {
  setup(false);
  expect(
    screen.getByText("Scheduled and running tasks cannot be manually retried."),
  ).toBeVisible();
  expect(
    screen.queryByText("Review and retry this task"),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Queue another attempt" }),
  ).not.toBeInTheDocument();
});

it("says a failed task that cannot be retried needs investigation", () => {
  setup(false, "failed");
  expect(
    screen.getByText(
      "This task requires operator investigation before it can be recovered.",
    ),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Queue another attempt" }),
  ).not.toBeInTheDocument();
});
it("shows the loading, empty and error states of the task list", () => {
  const reload = vi.fn();
  vi.mocked(useResource).mockReturnValue({
    data: null,
    loading: true,
    error: null,
    reload,
  });
  const view = render(
    <MemoryRouter initialEntries={["/admin/jobs"]}>
      <BackgroundJobs />
    </MemoryRouter>,
  );
  expect(screen.getByRole("status")).toHaveTextContent(
    "Loading background tasks…",
  );
  vi.mocked(useResource).mockReturnValue({
    data: { items: [], next: "" },
    loading: false,
    error: null,
    reload,
  });
  view.rerender(
    <MemoryRouter initialEntries={["/admin/jobs"]}>
      <BackgroundJobs />
    </MemoryRouter>,
  );
  expect(screen.getByText("No tasks match this view")).toBeInTheDocument();
  vi.mocked(useResource).mockReturnValue({
    data: null,
    loading: false,
    error: new APIError("Task list unavailable."),
    reload,
  });
  view.rerender(
    <MemoryRouter initialEntries={["/admin/jobs"]}>
      <BackgroundJobs />
    </MemoryRouter>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Task list unavailable.");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reload).toHaveBeenCalled();
});
it("applies the state and kind filters through the URL and drops the open task", () => {
  setup();
  fireEvent.change(screen.getByLabelText("Task kind"), {
    target: { value: "media.scan" },
  });
  expect(useResource).toHaveBeenLastCalledWith(
    "/admin/jobs?state=failed&kind=media.scan&after=",
    expect.anything(),
  );
  expect(
    screen.queryByRole("region", { name: "Task task" }),
  ).not.toBeInTheDocument();
});

it("keeps focus on the busy retry and ignores a second press (#681)", async () => {
  setup();
  let finish: (value: unknown) => void = () => undefined;
  vi.mocked(post).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  fireEvent.change(screen.getByLabelText("Reason for retry"), {
    target: { value: "SMTP connectivity restored; retry reviewed." },
  });
  const submit = screen.getByRole("button", { name: "Queue another attempt" });
  submit.focus();
  fireEvent.click(submit);
  const busy = await screen.findByRole("button", { name: "Queuing…" });
  expect(busy).toBe(submit);
  expect(busy).toHaveFocus();
  expect(busy).not.toBeDisabled();
  expect(busy).toHaveAttribute("aria-disabled", "true");
  // Only the reason locks.
  expect(screen.getByLabelText("Reason for retry")).toBeDisabled();
  fireEvent.click(busy);
  expect(post).toHaveBeenCalledOnce();
  finish({});
  await screen.findByText(
    "Another attempt queued. Audited task recovery recorded.",
  );
});
