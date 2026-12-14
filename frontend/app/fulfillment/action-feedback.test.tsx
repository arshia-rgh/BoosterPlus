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
// The booster's action review opens in a modal dialog.
import "../../tests/dialog";
import type { Blocker, Work } from "./model";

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
        name: "Update result",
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
        name: "Update result",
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

it("reviews completion in a dialog without sending, retains the shared update on Close, and submits only the chosen action (card #567)", async () => {
  const { reload } = mount();
  const trigger = screen.getByRole("button", {
    name: "Submit completion for review",
  });
  fireEvent.click(trigger);
  expect(
    screen.getByRole("heading", { name: "Review completion request" }),
  ).toHaveFocus();
  expect(
    screen.getByRole("dialog", { name: "Review completion request" }),
  ).toBeVisible();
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
    screen.queryByRole("button", { name: "Confirm approval" }),
  ).not.toBeInTheDocument();
});

it("asks for the shared update before the Pro review dialog opens (card #567)", () => {
  render(<ExecutionActions work={work} admin={false} reload={vi.fn()} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Submit completion for review" }),
  );
  // The note field stays reachable: no modal opens over it.
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Customer-visible update")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(post).not.toHaveBeenCalled();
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
  fireEvent.click(screen.getByRole("button", { name: "Approve work" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm approval" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Customer-visible update")).toHaveFocus();
  });
  expect(post).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Customer-visible update"), {
    target: { value: "Evidence needs one more update" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close review" }));
  fireEvent.click(screen.getByRole("button", { name: "Send back" }));
  vi.mocked(post).mockResolvedValue({ ...work, version: 2 });
  fireEvent.click(screen.getByRole("button", { name: "Confirm send back" }));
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
  expect(screen.getByRole("button", { name: "Approve work" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Send back" })).toBeEnabled();
  view.rerender(
    <MemoryRouter>
      <ExecutionActions
        work={{ ...work, state: "queued" }}
        admin={false}
        readiness={blocked_by([
          { requirement: "game_access", state: "no_form" },
        ])}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  const start = screen.getByRole("button", { name: "Start work" });
  expect(start).toHaveAttribute("aria-disabled", "true");
  expect(start).toHaveAccessibleDescription(
    /Can't start yet\. No game sign-in yet\. We'll get it from the customer\./,
  );
  fireEvent.click(start);
  expect(post).not.toHaveBeenCalled();
});

const blocked_by = (blockers: Blocker[]) => ({
  data: {
    ready: !blockers.length,
    requirement: blockers[0]?.requirement ?? "ready",
    checked_at: "2026-11-06T00:00:00Z",
    blockers,
  },
  error: null,
  reload: vi.fn(),
});

it("says what stops Start, with one fix link, instead of a bare grey button", () => {
  render(
    <MemoryRouter>
      <ExecutionActions
        work={{ ...work, state: "queued", earnings_id: "pay-share" }}
        admin={false}
        readiness={blocked_by([
          { requirement: "pay_agreement", state: "proposed" },
          { requirement: "details", fields: ["MLBB User ID"] },
        ])}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  const line = document.getElementById("work-start-block");
  expect(line).toHaveTextContent("Can't start yet. Accept your pay first.");
  expect(screen.getByRole("link", { name: "Review pay" })).toHaveAttribute(
    "href",
    "/booster/earnings/pay-share",
  );
});

it("sends session blockers to Sessions and skips sign-in for play-together work", () => {
  render(
    <MemoryRouter>
      <ExecutionActions
        work={{ ...work, state: "on_hold", mode: "together" }}
        admin={false}
        readiness={blocked_by([
          { requirement: "confirmed_session", state: "none_proposed" },
        ])}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(document.getElementById("work-start-block")).toHaveTextContent(
    "Can't resume yet. No play time suggested yet.",
  );
  expect(screen.getByRole("link", { name: "Open sessions" })).toHaveAttribute(
    "href",
    expect.stringContaining("section=sessions"),
  );
});

it("hides Put on hold from a booster who hasn't accepted the pay, but not after work starts", () => {
  const offered = {
    ...work,
    earnings_id: "pay-share",
    pay_agreement_state: "proposed",
  };
  const view = render(
    <MemoryRouter>
      <ExecutionActions
        work={{ ...offered, state: "queued" }}
        admin={false}
        reload={vi.fn()}
      />
    </MemoryRouter>,
  );
  expect(
    screen.queryByRole("button", { name: "Put on hold" }),
  ).not.toBeInTheDocument();
  view.rerender(
    <MemoryRouter>
      <ExecutionActions work={offered} admin={false} reload={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("button", { name: "Put on hold" })).toBeEnabled();
});

it("shows From and To and what Resume needs before a hold", () => {
  render(<ExecutionActions work={work} admin reload={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Put on hold" }));
  const review = screen.getByRole("region", { name: "Review hold" });
  expect(review).toHaveTextContent(
    "Status changed from In progress to On hold.",
  );
  expect(review).toHaveTextContent(
    "Resuming needs accepted pay, the customer's details, no open help request and current game sign-in.",
  );
});

it("reloads after a stale refusal and keeps the note", async () => {
  vi.mocked(post).mockRejectedValue(
    Object.assign(
      new APIError(
        "This order changed while you were viewing it. We've loaded the latest. Check it and try again.",
      ),
      { status: 409, code: "fulfillment_conflict" },
    ),
  );
  const { save, reload } = mount();
  fireEvent.click(save);
  await waitFor(() => {
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We've loaded the latest",
    );
  });
  expect(reload).toHaveBeenCalledOnce();
  expect(screen.getByLabelText("Customer-visible update")).toHaveValue(
    "Reached the next milestone",
  );
});
