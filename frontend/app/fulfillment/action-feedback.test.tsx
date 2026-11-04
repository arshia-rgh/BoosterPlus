import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { APIError, post } from "../identity/api";
import { ExecutionActions } from "./actions";
import type { Work } from "./model";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());
const work: Work = {
  coordination_id: "conversation",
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
  alias: "Assigned booster",
  progress: 20,
  completion_pending: false,
  note: "Reviewed",
  estimated_start: null,
  estimated_finish: null,
  forecast_review: false,
  shared: [],
  updated_at: "2026-10-12T00:00:00Z",
};
function mount() {
  const reload = vi.fn();
  render(
    <>
      <ExecutionActions work={work} admin={false} reload={reload} />
      <button>Another task</button>
    </>,
  );
  fireEvent.change(screen.getByLabelText("Customer-visible update"), {
    target: { value: "Reached the next milestone" },
  });
  fireEvent.change(screen.getByLabelText("Progress percent (0–99)"), {
    target: { value: "42" },
  });
  const save = screen.getByRole("button", { name: "Save progress" });
  save.focus();
  return { save, reload };
}
it("announces confirmed progress, focuses its result and blocks duplicate clicks", async () => {
  let resolve: (value: Work) => void = () => {};
  vi.mocked(post).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { save, reload } = mount();
  fireEvent.click(save);
  fireEvent.click(save);
  expect(save).toBeDisabled();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  await act(async () => {
    resolve({ ...work, version: 2, progress: 42 });
    await Promise.resolve();
  });
  await waitFor(() =>
    expect(
      screen.getByRole("group", {
        name: "Fulfillment update result",
      }),
    ).toHaveFocus(),
  );
  expect(screen.getByRole("status")).toHaveTextContent("Progress saved: 42%");
  expect(screen.getByLabelText("Customer-visible update")).toHaveValue("");
  expect(post).toHaveBeenCalledOnce();
  expect(reload).toHaveBeenCalledOnce();
});
it("retains an unsuccessful update and focuses recovery without claiming success", async () => {
  vi.mocked(post).mockRejectedValue(
    new APIError("Unable to save. Retry this update."),
  );
  const { save, reload } = mount();
  fireEvent.click(save);
  await waitFor(() =>
    expect(
      screen.getByRole("group", {
        name: "Fulfillment update result",
      }),
    ).toHaveFocus(),
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Unable to save");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Customer-visible update")).toHaveValue(
    "Reached the next milestone",
  );
  expect(screen.getByLabelText("Progress percent (0–99)")).toHaveValue("42");
  expect(save).toBeEnabled();
  expect(reload).not.toHaveBeenCalled();
});
it("announces success without stealing focus from another task", async () => {
  let resolve: (value: Work) => void = () => {};
  vi.mocked(post).mockReturnValue(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const { save } = mount();
  fireEvent.click(save);
  const other = screen.getByRole("button", { name: "Another task" });
  other.focus();
  await act(async () => {
    resolve({ ...work, version: 2, progress: 42 });
    await Promise.resolve();
  });
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Progress saved: 42%",
  );
  expect(other).toHaveFocus();
});

it("reviews completion inline without sending, retains the shared update on Back, and submits only the chosen action", async () => {
  const { reload } = mount();
  const trigger = screen.getByRole("button", {
    name: "Submit completion for review",
  });
  fireEvent.click(trigger);
  expect(
    screen.getByRole("heading", { name: "Review completion request" }),
  ).toHaveFocus();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(
    screen.getByRole("region", { name: "Review completion request" }),
  ).toHaveTextContent("Reached the next milestone");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Close review" }));
  expect(trigger).toHaveFocus();
  expect(screen.getByLabelText("Customer-visible update")).toHaveValue(
    "Reached the next milestone",
  );
  expect(screen.getByLabelText("Progress percent (0–99)")).toHaveValue("42");
  fireEvent.click(trigger);
  vi.mocked(post).mockResolvedValue({
    ...work,
    completion_pending: true,
    version: 2,
  });
  fireEvent.click(screen.getByRole("button", { name: "Submit completion" }));
  await waitFor(() => {
    expect(reload).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/booster/fulfillment/work/submit_completion",
    expect.objectContaining({
      note: "Reached the next milestone",
      version: 1,
      progress: 0,
    }),
    expect.anything(),
  );
  expect(
    screen.queryByRole("button", { name: "Approve completion" }),
  ).not.toBeInTheDocument();
});

it("invalidates an open review on a new work revision while preserving the note", () => {
  const view = render(<ExecutionActions work={work} admin reload={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Customer-visible update"), {
    target: { value: "The task needs review" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Put on hold" }));
  expect(screen.getByRole("button", { name: "Confirm hold" })).toBeVisible();
  view.rerender(
    <ExecutionActions work={{ ...work, version: 2 }} admin reload={vi.fn()} />,
  );
  expect(
    screen.queryByRole("button", { name: "Confirm hold" }),
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText("Customer-visible update")).toHaveValue(
    "The task needs review",
  );
  expect(post).not.toHaveBeenCalled();
});

it("requires the shared update for staff approval and preserves return-for-more-work as a separate review", async () => {
  render(
    <ExecutionActions
      work={{ ...work, completion_pending: true }}
      admin
      reload={vi.fn()}
    />,
  );
  expect(
    screen.queryByLabelText("Progress percent (0–99)"),
  ).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Review completion approval" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Approve completion" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Customer-visible update")).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Customer-visible update"), {
    target: { value: "Evidence needs one more update" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close review" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Review return for more work" }),
  );
  vi.mocked(post).mockResolvedValue({ ...work, version: 2 });
  fireEvent.click(screen.getByRole("button", { name: "Return for more work" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/fulfillment/work/return_completion",
    expect.objectContaining({ note: "Evidence needs one more update" }),
    expect.anything(),
  );
});

it("preserves pay and readiness blockers while leaving hold and staff return review available", () => {
  const blocked = {
    ...work,
    earnings_id: "pay-share",
    pay_agreement_state: "proposed" as const,
  };
  const view = render(
    <MemoryRouter>
      <ExecutionActions work={blocked} admin reload={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("button", { name: "Save progress" })).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Submit completion for review" }),
  ).toBeDisabled();
  expect(screen.getByRole("button", { name: "Put on hold" })).toBeEnabled();
  view.rerender(
    <MemoryRouter>
      <ExecutionActions
        work={{ ...blocked, completion_pending: true }}
        admin
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("button", { name: "Review completion approval" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Review return for more work" }),
  ).toBeEnabled();
  view.rerender(
    <MemoryRouter>
      <ExecutionActions
        work={{ ...work, state: "queued" }}
        admin={false}
        startAllowed={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole("button", { name: "Start work" })).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
