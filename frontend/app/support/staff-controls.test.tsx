import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import StaffControls from "./staff-controls";
import type { Conversation } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => vi.clearAllMocks());
it("keeps the edited revision across incoming messages and requires review after a stale save", async () => {
  vi.mocked(get).mockResolvedValue({ users: [] });
  const conflict = new APIError("The conversation changed. Reload and review.");
  conflict.status = 409;
  vi.mocked(post).mockRejectedValue(conflict);
  const done = vi.fn();
  const thread: Conversation = {
    id: "owned-thread",
    kind: "presales",
    subject: "Service question",
    state: "open",
    version: 2,
    sequence: 1,
    unread: 1,
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "",
    created_at: "2026-09-13T10:00:00Z",
    updated_at: "2026-09-13T10:00:00Z",
  };
  const view = render(<StaffControls thread={thread} done={done} />);
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  fireEvent.change(screen.getByLabelText("Set conversation status"), {
    target: { value: "resolved" },
  });
  view.rerender(
    <StaffControls
      thread={{ ...thread, version: 3, state: "waiting" }}
      done={done}
    />,
  );
  expect(screen.getByLabelText("Set conversation status")).toHaveValue(
    "resolved",
  );
  expect(
    screen.getByText(/Conversation changed while you were editing/),
  ).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "Save conversation status" }),
  );
  await screen.findByText("The conversation changed. Reload and review.");
  expect(post).toHaveBeenCalledWith(
    "/admin/conversations/owned-thread/state",
    expect.objectContaining({ version: 2, state: "resolved" }),
    expect.anything(),
  );
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Reload conversation controls" }),
  );
  expect(screen.getByLabelText("Set conversation status")).toHaveValue(
    "waiting",
  );
  expect(
    screen.queryByRole("button", { name: "Save conversation status" }),
  ).not.toBeInTheDocument();
  vi.mocked(post).mockResolvedValue({
    ...thread,
    version: 4,
    state: "resolved",
  });
  fireEvent.change(screen.getByLabelText("Set conversation status"), {
    target: { value: "resolved" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Save conversation status" }),
  );
  await waitFor(() => {
    expect(done).toHaveBeenCalledOnce();
  });
  expect(post).toHaveBeenLastCalledWith(
    "/admin/conversations/owned-thread/state",
    expect.objectContaining({ version: 3, state: "resolved" }),
    expect.anything(),
  );
});

it("leaves the heading to the page aside and shows each save only once its value changed", async () => {
  vi.mocked(get).mockResolvedValue({
    users: [
      {
        id: "staff-1",
        role: "administrator",
        mfa_enabled: true,
        suspended: false,
        staff_alias: "Nora",
        display_name: "",
        email: "nora@example.test",
      },
    ],
  });
  const thread: Conversation = {
    id: "heading-thread",
    kind: "presales",
    subject: "Service question",
    state: "open",
    version: 1,
    sequence: 1,
    unread: 0,
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "",
    created_at: "2026-09-13T10:00:00Z",
    updated_at: "2026-09-13T10:00:00Z",
  };
  render(<StaffControls thread={thread} done={vi.fn()} />);
  await screen.findByRole("option", { name: "Nora" });
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Save conversation status" }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Save assignment" }),
  ).not.toBeInTheDocument();
  const status = screen.getByLabelText("Set conversation status");
  fireEvent.change(status, { target: { value: "waiting" } });
  expect(
    screen.getByRole("button", { name: "Save conversation status" }),
  ).toBeEnabled();
  fireEvent.change(status, { target: { value: "open" } });
  expect(
    screen.queryByRole("button", { name: "Save conversation status" }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Assign support staff"), {
    target: { value: "staff-1" },
  });
  expect(screen.getByRole("button", { name: "Save assignment" })).toBeEnabled();
  expect(
    screen.queryByRole("button", { name: "Save conversation status" }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

// Engineer review r1 (card #568): the save button leaves once saved, so focus
// returns to the select that was saved instead of falling to the page.
it("returns focus to the saved select when its save button goes away", async () => {
  vi.mocked(get).mockResolvedValue({ users: [] });
  const thread: Conversation = {
    id: "owned-thread",
    kind: "presales",
    subject: "Service question",
    state: "open",
    version: 2,
    sequence: 1,
    unread: 0,
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "",
    created_at: "2026-09-13T10:00:00Z",
    updated_at: "2026-09-13T10:00:00Z",
  };
  vi.mocked(post).mockResolvedValue({
    ...thread,
    state: "resolved",
    version: 3,
  });
  const view = render(<StaffControls thread={thread} done={() => {}} />);
  fireEvent.change(screen.getByLabelText("Set conversation status"), {
    target: { value: "resolved" },
  });
  const save = screen.getByRole("button", { name: "Save conversation status" });
  save.focus();
  fireEvent.click(save);
  view.rerender(
    <StaffControls
      thread={{ ...thread, state: "resolved", version: 3 }}
      done={() => {}}
    />,
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Set conversation status")).toHaveFocus();
  });
  expect(
    screen.queryByRole("button", { name: "Save conversation status" }),
  ).toBe(null);
});

// Engineer review r2 (card #568): a colleague's status change never shows a
// save (that would revert it) for a select this person did not touch.
it("offers only the save for the select that was edited", () => {
  vi.mocked(get).mockResolvedValue({ users: [] });
  const thread: Conversation = {
    id: "owned-thread",
    kind: "presales",
    subject: "Service question",
    state: "open",
    version: 2,
    sequence: 1,
    unread: 0,
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "",
    created_at: "2026-09-13T10:00:00Z",
    updated_at: "2026-09-13T10:00:00Z",
  };
  const view = render(<StaffControls thread={thread} done={() => {}} />);
  fireEvent.change(screen.getByLabelText("Assign support staff"), {
    target: { value: "" },
  });
  view.rerender(
    <StaffControls
      thread={{ ...thread, state: "waiting", version: 3 }}
      done={() => {}}
    />,
  );
  expect(screen.getByLabelText("Set conversation status")).toHaveValue(
    "waiting",
  );
  expect(
    screen.queryByRole("button", { name: "Save conversation status" }),
  ).toBeNull();
});

// Engineer review r5 (card #568): saving one select keeps a pending change in
// the other, and its later save sends the version just saved.
it("keeps the other select's pending change after one is saved", async () => {
  vi.mocked(get).mockResolvedValue({
    users: [
      {
        id: "staff-1",
        portal: "admin",
        email: "staff@example.test",
        email_verified: true,
        deleted: false,
        display_name: "Sam",
        role: "administrator",
        staff_alias: "Sam",
        suspended: false,
        mfa_enabled: true,
        notify_updates: true,
      },
    ],
  });
  const thread: Conversation = {
    id: "owned-thread",
    kind: "presales",
    subject: "Service question",
    state: "open",
    version: 2,
    sequence: 1,
    unread: 0,
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "",
    created_at: "2026-09-13T10:00:00Z",
    updated_at: "2026-09-13T10:00:00Z",
  };
  vi.mocked(post).mockResolvedValueOnce({
    ...thread,
    state: "resolved",
    version: 3,
  });
  const view = render(<StaffControls thread={thread} done={() => {}} />);
  await screen.findByRole("option", { name: "Sam" });
  fireEvent.change(screen.getByLabelText("Set conversation status"), {
    target: { value: "resolved" },
  });
  fireEvent.change(screen.getByLabelText("Assign support staff"), {
    target: { value: "staff-1" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Save conversation status" }),
  );
  // Before the refresh lands: the save is done and no false conflict shows.
  await waitFor(() => {
    expect(
      screen.queryByRole("button", { name: "Save conversation status" }),
    ).toBeNull();
  });
  expect(post).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Conversation changed while/)).toBeNull();
  const fresh = { ...thread, state: "resolved" as const, version: 3 };
  view.rerender(<StaffControls thread={fresh} done={() => {}} />);
  await waitFor(() => {
    expect(
      screen.queryByRole("button", { name: "Save conversation status" }),
    ).toBeNull();
  });
  expect(screen.getByLabelText("Assign support staff")).toHaveValue("staff-1");
  expect(screen.queryByText(/Conversation changed while/)).toBeNull();
  vi.mocked(post).mockResolvedValueOnce({
    ...fresh,
    assigned_to: "staff-1",
    version: 4,
  });
  fireEvent.click(await screen.findByRole("button", { name: /^Save assign/i }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toMatchObject({
    version: 3,
    assigned_to: "staff-1",
  });
});

// Engineer review r9 (card #568): editing again before the refresh lands keeps
// the version just saved, so the next save does not conflict.
it("saves a second edit made before the refresh against the saved version", async () => {
  vi.mocked(get).mockResolvedValue({
    users: [
      {
        id: "staff-1",
        portal: "admin",
        email: "staff@example.test",
        email_verified: true,
        deleted: false,
        display_name: "Sam",
        role: "administrator",
        staff_alias: "Sam",
        suspended: false,
        mfa_enabled: true,
        notify_updates: true,
      },
    ],
  });
  const thread: Conversation = {
    id: "owned-thread",
    kind: "presales",
    subject: "Service question",
    state: "open",
    version: 2,
    sequence: 1,
    unread: 0,
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "",
    created_at: "2026-09-13T10:00:00Z",
    updated_at: "2026-09-13T10:00:00Z",
  };
  vi.mocked(post)
    .mockResolvedValueOnce({ ...thread, state: "resolved", version: 3 })
    .mockResolvedValueOnce({
      ...thread,
      state: "resolved",
      assigned_to: "staff-1",
      version: 4,
    });
  render(<StaffControls thread={thread} done={() => {}} />);
  await screen.findByRole("option", { name: "Sam" });
  fireEvent.change(screen.getByLabelText("Set conversation status"), {
    target: { value: "resolved" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Save conversation status" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Assign support staff")).toBeEnabled();
  });
  // The refresh has not arrived: the thread prop is still version 2.
  fireEvent.change(screen.getByLabelText("Assign support staff"), {
    target: { value: "staff-1" },
  });
  fireEvent.click(
    await screen.findByRole("button", { name: "Save assignment" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toMatchObject({ version: 3 });
});

// Engineer review r11 (card #568): picking the conversation's own value again
// ends this person's change, so a colleague's later change shows.
it("lets a select picked back to the saved value follow a colleague's change", () => {
  vi.mocked(get).mockResolvedValue({ users: [] });
  const thread: Conversation = {
    id: "owned-thread",
    kind: "presales",
    subject: "Service question",
    state: "open",
    version: 2,
    sequence: 1,
    unread: 0,
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "",
    created_at: "2026-09-13T10:00:00Z",
    updated_at: "2026-09-13T10:00:00Z",
  };
  const view = render(<StaffControls thread={thread} done={() => {}} />);
  const status = screen.getByLabelText("Set conversation status");
  fireEvent.change(status, { target: { value: "resolved" } });
  fireEvent.change(status, { target: { value: "open" } });
  view.rerender(
    <StaffControls
      thread={{ ...thread, state: "waiting", version: 3 }}
      done={() => {}}
    />,
  );
  expect(screen.getByLabelText("Set conversation status")).toHaveValue(
    "waiting",
  );
  expect(
    screen.queryByRole("button", { name: "Save conversation status" }),
  ).toBeNull();
  expect(screen.queryByText(/Conversation changed while/)).toBeNull();
});
