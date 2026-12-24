import "../../../tests/dialog";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError, actionVerifiedEvent, get, post } from "../../identity/api";
import { ChatFormCard } from "./card";
import { CreateChatForm } from "./create";
import type { ChatForm } from "./model";

vi.mock("../../identity/api", async (original) => ({
  ...(await original<typeof import("../../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const row: ChatForm = {
  id: "form",
  version: 1,
  title: "Access request",
  description: "",
  mode: "request",
  purpose: "information",
  recipient: "Customer",
  audience: "Customer and staff",
  state: "open",
  fields: [
    {
      key: "notes",
      label: "Access notes",
      kind: "multiline",
      secure: true,
      required: true,
    },
  ],
  answers: {},
  has_secure: true,
  can_respond: true,
  can_reveal: false,
  can_cancel: false,
  expires_at: "2099-01-01T00:00:00Z",
  answered_at: null,
};
function card(value = row) {
  vi.mocked(get).mockResolvedValue(value);
  return render(
    <MemoryRouter>
      <ChatFormCard
        base="/conversations/chat"
        id="form"
        revision={1}
        changed={vi.fn()}
      />
    </MemoryRouter>,
  );
}
it("keeps multiline protected answers intact and focuses a missing required field", async () => {
  card();
  fireEvent.click(await screen.findByRole("button", { name: "Complete form" }));
  fireEvent.click(screen.getByRole("button", { name: "Send response" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Edit Access notes" }),
    ).toHaveFocus(),
  );
  expect(post).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: "Edit Access notes" }),
  ).toHaveAccessibleDescription(
    "Encrypted; never shown in message previews. Complete this field using at most 2,000 characters.",
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit Access notes" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Access notes/ }), {
    target: { value: "line-one\nline-two" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Hide Access notes" }));
  vi.mocked(post).mockResolvedValue({
    ...row,
    state: "answered",
    can_respond: false,
  });
  fireEvent.click(screen.getByRole("button", { name: "Send response" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/conversations/chat/forms/form/reply",
      expect.objectContaining({ answers: { notes: "line-one\nline-two" } }),
      expect.anything(),
    );
  });
  await waitFor(() =>
    expect(
      screen.getByText("Response sent. Continue the conversation below."),
    ).toHaveFocus(),
  );
});
it("retains the same reply after uncertain delivery and preserves its draft when returning from close", async () => {
  card();
  fireEvent.click(await screen.findByRole("button", { name: "Complete form" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit Access notes" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Access notes/ }), {
    target: { value: "private fixture" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  expect(screen.getByText("Discard this draft?")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Return to form" }));
  expect(screen.getByRole("textbox", { name: /Access notes/ })).toHaveValue(
    "private fixture",
  );
  vi.mocked(post).mockRejectedValueOnce(new Error("Connection lost"));
  fireEvent.click(screen.getByRole("button", { name: "Send response" }));
  await screen.findByText(/couldn’t confirm this was sent/);
  const first = vi.mocked(post).mock.calls[0]?.[1];
  expect(screen.getByRole("textbox", { name: /Access notes/ })).toBeDisabled();
  vi.mocked(post).mockResolvedValue({
    ...row,
    state: "answered",
    can_respond: false,
  });
  fireEvent.click(screen.getByRole("button", { name: "Retry same action" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(first);
});
it("hides revealed answers on blur and ignores a late reveal response", async () => {
  card({
    ...row,
    version: 2,
    state: "answered",
    can_respond: false,
    can_reveal: true,
  });
  fireEvent.click(await screen.findByRole("button", { name: "View form" }));
  expect(screen.getByText("Hidden")).toBeVisible();
  vi.mocked(post).mockResolvedValue({
    value: btoa(JSON.stringify({ notes: "protected fixture" })),
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Reveal protected details" }),
  );
  await screen.findByText("protected fixture");
  fireEvent(window, new Event("blur"));
  expect(screen.queryByText("protected fixture")).not.toBeInTheDocument();
  let finish: ((value: unknown) => void) | undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Reveal protected details" }),
  );
  fireEvent(window, new Event("blur"));
  await act(async () => {
    finish?.({ value: btoa(JSON.stringify({ notes: "late fixture" })) });
    await Promise.resolve();
  });
  expect(screen.queryByText("late fixture")).not.toBeInTheDocument();
});
/** The chat of a record whose details are hidden for a while (#970). */
function hideable(value: ChatForm) {
  vi.mocked(get).mockResolvedValue(value);
  const view = (suspended: boolean) => (
    <MemoryRouter>
      <ChatFormCard
        base="/conversations/chat"
        id="form"
        revision={1}
        changed={vi.fn()}
        suspended={suspended}
      />
    </MemoryRouter>
  );
  const { rerender } = render(view(false));
  return (suspended: boolean) => {
    rerender(view(suspended));
  };
}
it("steps aside with its typed answers while the chat is hidden, and covers protected text", async () => {
  const hide = hideable(row);
  fireEvent.click(await screen.findByRole("button", { name: "Complete form" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit Access notes" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Access notes/ }), {
    target: { value: "private fixture" },
  });
  hide(true);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Send response" })).toBeNull();
  expect(screen.queryByDisplayValue("private fixture")).not.toBeInTheDocument();
  hide(false);
  expect(screen.getByRole("dialog", { name: "Access request" })).toBeVisible();
  expect(screen.getByText("Protected text entered")).toBeVisible();
  expect(screen.queryByDisplayValue("private fixture")).not.toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Edit Access notes" }),
  ).toHaveFocus();
  // An Enter that was held down meanwhile doesn't show the text again.
  expect(
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Edit Access notes" }),
      {
        key: "Enter",
        repeat: true,
      },
    ),
  ).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Edit Access notes" }));
  expect(screen.getByRole("textbox", { name: /Access notes/ })).toHaveValue(
    "private fixture",
  );
  expect(post).not.toHaveBeenCalled();
});
it("neither sends nor cancels a form that comes back under a held Enter", async () => {
  const open = { required: true, secure: false };
  const hide = hideable({
    ...row,
    fields: [
      { ...open, key: "name", label: "Character", kind: "text" },
      { ...open, key: "story", label: "Story", kind: "multiline" },
    ],
    can_cancel: true,
  });
  fireEvent.click(await screen.findByRole("button", { name: "Complete form" }));
  const field = screen.getByRole("textbox", { name: /Character/ });
  field.focus();
  hide(true);
  hide(false);
  expect(field).toHaveFocus();
  // A browser sends the form unless the key press is refused.
  const enter = (target: Element, repeat: boolean) =>
    fireEvent.keyDown(target, { key: "Enter", repeat });
  expect(enter(field, true)).toBe(false);
  expect(enter(field, false)).toBe(true);
  // Long text still takes one new line after another.
  expect(enter(screen.getByRole("textbox", { name: /Story/ }), true)).toBe(
    true,
  );
  fireEvent.click(screen.getByRole("button", { name: "Cancel this form" }));
  const cancel = screen.getByRole("button", { name: "Cancel form" });
  cancel.focus();
  hide(true);
  hide(false);
  expect(cancel).toHaveFocus();
  expect(enter(cancel, true)).toBe(false);
});
it("covers a revealed answer while the chat is hidden, and drops one still on its way", async () => {
  const hide = hideable({
    ...row,
    version: 2,
    state: "answered",
    can_respond: false,
    can_reveal: true,
  });
  fireEvent.click(await screen.findByRole("button", { name: "View form" }));
  const reveal = () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Reveal protected details" }),
    );
  };
  vi.mocked(post).mockResolvedValue({
    value: btoa(JSON.stringify({ notes: "protected fixture" })),
  });
  reveal();
  await screen.findByText("protected fixture");
  hide(true);
  expect(screen.queryByText("protected fixture")).not.toBeInTheDocument();
  hide(false);
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(screen.getByText("Hidden")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Reveal protected details" }),
  ).toHaveFocus();
  let finish: ((value: unknown) => void) | undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  reveal();
  hide(true);
  hide(false);
  await act(async () => {
    finish?.({ value: btoa(JSON.stringify({ notes: "late fixture" })) });
    await Promise.resolve();
  });
  expect(screen.queryByText("late fixture")).not.toBeInTheDocument();
  expect(screen.getByText("Hidden")).toBeVisible();
});
it("distinguishes a temporary read failure from removed permission", async () => {
  const error = Object.assign(new APIError("Temporary failure"), {
    status: 503,
  });
  vi.mocked(get).mockRejectedValue(error);
  render(
    <MemoryRouter>
      <ChatFormCard
        base="/conversations/chat"
        id="form"
        revision={1}
        changed={vi.fn()}
      />
    </MemoryRouter>,
  );
  await screen.findByText("We couldn’t load this form. Try again.");
  vi.mocked(get).mockRejectedValue(
    Object.assign(new APIError("Forbidden"), { status: 403 }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Check access again" }));
  await screen.findByText("This form is not available to your account.");
});
it("freezes an uncertain new form and blocks closing while it is sending", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [
      {
        key: "information",
        label: "Information",
        modes: ["request", "share"],
        max_hours: 720,
      },
    ],
    unavailable: [],
  });
  render(
    <MemoryRouter>
      <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Schedule" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Available time" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  expect(
    screen.getByRole("heading", { name: "What they’ll see" }),
  ).toHaveFocus();
  let reject: ((error: Error) => void) | undefined;
  vi.mocked(post).mockImplementation(
    () =>
      new Promise((_resolve, fail) => {
        reject = fail;
      }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Send form" }));
  expect(screen.getByRole("button", { name: "Close form" })).toBeDisabled();
  const first = vi.mocked(post).mock.calls[0]?.[1];
  await act(async () => {
    reject?.(new Error("Connection lost"));
    await Promise.resolve();
  });
  expect(screen.getByRole("button", { name: "Edit form" })).toBeDisabled();
  vi.mocked(post).mockResolvedValue(row);
  fireEvent.click(screen.getByRole("button", { name: "Retry same form" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  expect(vi.mocked(post).mock.calls[1]?.[1]).toEqual(first);
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});

it("focuses share-form answer errors and previews only safe values before returning to edit", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [
      {
        key: "information",
        label: "Information",
        modes: ["request", "share"],
        max_hours: 720,
      },
    ],
    unavailable: [],
  });
  render(
    <MemoryRouter>
      <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Recovery details" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Recovery notes" },
  });
  fireEvent.click(screen.getByRole("radio", { name: /Send details/ }));
  fireEvent.change(screen.getByLabelText("Input"), {
    target: { value: "multiline" },
  });
  fireEvent.click(screen.getByLabelText("Protected / sensitive"));
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Edit Recovery notes" }),
    ).toHaveFocus(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Edit Recovery notes" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Recovery notes/ }), {
    target: { value: "protected-line-one\nprotected-line-two" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  expect(screen.getByText("Protected value entered")).toBeVisible();
  expect(screen.queryByText(/protected-line-one/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Edit form" }));
  await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  fireEvent.click(screen.getByRole("button", { name: "Return to form" }));
  await waitFor(() => expect(screen.getByLabelText("Title")).toHaveFocus());
  expect(screen.getByLabelText("Title")).toHaveValue("Recovery details");
});

it("keeps focus while correcting one of multiple rejected response fields", async () => {
  card({
    ...row,
    fields: [
      {
        key: "first",
        label: "First detail",
        kind: "text",
        secure: false,
        required: true,
      },
      {
        key: "second",
        label: "Second detail",
        kind: "text",
        secure: false,
        required: true,
      },
    ],
  });
  fireEvent.click(await screen.findByRole("button", { name: "Complete form" }));
  fireEvent.click(screen.getByRole("button", { name: "Send response" }));
  const first = screen.getByRole("textbox", { name: /First detail/ });
  await waitFor(() => expect(first).toHaveFocus());
  fireEvent.change(first, { target: { value: "Keep typing" } });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(first).toHaveFocus();
  expect(first).not.toHaveAttribute("aria-invalid");
  fireEvent.change(screen.getByRole("textbox", { name: /Second detail/ }), {
    target: { value: "Ready" },
  });
  const error = Object.assign(new APIError("Check your details."), {
    status: 422,
    issues: [{ path: "answers.first", message: "Use the registered value." }],
  });
  vi.mocked(post).mockRejectedValueOnce(error);
  fireEvent.click(screen.getByRole("button", { name: "Send response" }));
  await waitFor(() =>
    expect(first).toHaveAccessibleDescription("Use the registered value."),
  );
  expect(first).toHaveFocus();
  expect(first).toBeEnabled();
  expect(first).toHaveValue("Keep typing");
});

it("reopens authoring and focuses a server-rejected share answer without losing it", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [
      {
        key: "information",
        label: "Information",
        modes: ["request", "share"],
        max_hours: 720,
      },
    ],
    unavailable: [],
  });
  render(
    <MemoryRouter>
      <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Instructions" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Note" },
  });
  fireEvent.click(screen.getByRole("radio", { name: /Send details/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /^Note/ }), {
    target: { value: "Retained note" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Check the answer."), {
      status: 422,
      issues: [{ path: "answers.field_1", message: "Complete the note." }],
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Send form" }));
  const field = await screen.findByRole("textbox", { name: /^Note/ });
  await waitFor(() => expect(field).toHaveFocus());
  expect(field).toHaveValue("Retained note");
  expect(field).toHaveAccessibleDescription("Complete the note.");
});

it("recalculates corrected expiry after a definitive rejection", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [
      {
        key: "information",
        label: "Information",
        modes: ["request"],
        max_hours: 720,
      },
    ],
    unavailable: [],
  });
  render(
    <MemoryRouter>
      <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Instructions" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Note" },
  });
  fireEvent.change(screen.getByLabelText(/Expires after/), {
    target: { value: "48" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Check expiry."), {
      status: 422,
      issues: [{ path: "expires_at", message: "Choose a later expiry." }],
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Send form" }));
  const hours = await screen.findByLabelText(/Expires after/);
  await waitFor(() => expect(hours).toHaveFocus());
  const first = vi.mocked(post).mock.calls.at(-1)?.[1] as {
    expires_at: string;
    request_key: string;
  };
  fireEvent.change(hours, { target: { value: "72" } });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  fireEvent.click(screen.getByRole("button", { name: "Send form" }));
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(2);
  });
  const second = vi.mocked(post).mock.calls.at(-1)?.[1] as {
    expires_at: string;
    request_key: string;
  };
  expect(
    Date.parse(second.expires_at) - Date.parse(first.expires_at),
  ).toBeGreaterThanOrEqual(24 * 3600000);
  expect(second.request_key).not.toBe(first.request_key);
});

it("focuses an unknown rejection after the authoring registry remounts", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [
      {
        key: "information",
        label: "Information",
        modes: ["request"],
        max_hours: 720,
      },
    ],
    unavailable: [],
  });
  render(
    <MemoryRouter>
      <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Instructions" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Note" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  vi.mocked(post).mockRejectedValueOnce(
    Object.assign(new APIError("Check request."), {
      status: 422,
      issues: [{ path: "request", message: "Reload the conversation." }],
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Send form" }));
  await waitFor(() =>
    expect(screen.getByRole("list", { name: "Fields to check" })).toHaveFocus(),
  );
  const title = screen.getByLabelText("Title");
  title.focus();
  fireEvent.change(title, { target: { value: "Keep editing" } });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(title).toHaveFocus();
});

const signIn = {
  key: "game_access",
  label: "Boosting account access",
  modes: ["request"],
  max_hours: 24,
  default_hours: 24,
  booster_bound: true,
};
const information = {
  key: "information",
  label: "Information",
  modes: ["request", "share"],
  max_hours: 720,
  default_hours: 72,
  booster_bound: false,
};
function Where() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output aria-label="address">{location.search}</output>
      <button
        onClick={() => {
          void navigate("?section=messages&form=game_access");
        }}
      >
        Request account access
      </button>
    </>
  );
}
function editor(start = "/orders/1", changed = vi.fn(), suspended = false) {
  return render(
    <MemoryRouter initialEntries={[start]}>
      <Where />
      <CreateChatForm
        base="/admin/conversations/chat"
        changed={changed}
        suspended={suspended}
      />
    </MemoryRouter>,
  );
}
const address = () => screen.getByLabelText("address").textContent;

it("says why game sign-in is not offered instead of leaving it out", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [information],
    unavailable: [
      {
        key: "game_access",
        reason: "no_booster",
        message: "No booster is assigned yet.",
      },
    ],
  });
  editor();
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  const blocked = await screen.findByRole("radio", { name: /Game sign-in/ });
  expect(blocked).toBeDisabled();
  expect(screen.getByText("No booster is assigned yet.")).toBeVisible();
  expect(screen.getByRole("radio", { name: /Ask a question/ })).toBeChecked();
});

it("offers no share choice when the server binds the booster, and keeps it for questions", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: true,
    purposes: [information, signIn],
    unavailable: [],
  });
  editor();
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  const share = /Also allow the currently assigned booster/;
  expect(await screen.findByLabelText(share)).not.toBeChecked();
  expect(screen.getByLabelText("Recipient")).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: /Game sign-in/ }));
  expect(screen.queryByLabelText(share)).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Recipient")).not.toBeInTheDocument();
  expect(screen.getByLabelText(/Expires after/)).toHaveValue(24);
  expect(screen.getByLabelText("Title")).toHaveValue("Share your game sign-in");
  // Choosing a purpose is not a draft; nothing was typed yet.
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("opens preset from the deep link, once, and removes the address parameter on close", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: true,
    purposes: [information, signIn],
    unavailable: [],
  });
  editor("/orders/1?section=messages&channel=coordination&form=game_access");
  expect(
    await screen.findByRole("radio", { name: /Game sign-in/ }),
  ).toBeChecked();
  expect(screen.getByRole("heading", { name: "Send a form" })).toHaveFocus();
  expect(screen.getByText("1. Write")).toHaveAttribute("aria-current", "step");
  fireEvent.click(screen.getByRole("button", { name: "Close form" }));
  await waitFor(() => {
    expect(address()).toBe("?section=messages&channel=coordination");
  });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("opens preset for a thread already on screen and clears the parameter after sending", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: true,
    purposes: [information, signIn],
    unavailable: [],
  });
  vi.mocked(post).mockResolvedValue(row);
  const changed = vi.fn();
  editor("/orders/1?section=messages", changed);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Request account access" }),
  );
  expect(
    await screen.findByRole("radio", { name: /Game sign-in/ }),
  ).toBeChecked();
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  expect(
    screen.getByRole("heading", { name: "What they’ll see" }),
  ).toHaveFocus();
  expect(screen.getByText("Assigned booster and PLAYORA staff")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Send form" }));
  await waitFor(() => {
    expect(address()).toBe("?section=messages");
  });
  expect(post).toHaveBeenCalledWith(
    "/admin/conversations/chat/forms",
    expect.objectContaining({ purpose: "game_access", recipient: "customer" }),
    expect.anything(),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText("Form sent to customer")).toBeVisible();
  expect(changed).toHaveBeenCalledTimes(1);
});

it("keeps the choices and the draft while options reload or fail", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [information],
    unavailable: [],
  });
  editor();
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Keep this draft" },
  });
  // An action verification reloads every resource on the page.
  vi.mocked(get).mockReturnValue(new Promise(() => undefined));
  act(() => {
    window.dispatchEvent(
      new CustomEvent(actionVerifiedEvent, { detail: { portal: "customer" } }),
    );
  });
  expect(
    screen.queryByText("Checking available forms…"),
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("Keep this draft");
  vi.mocked(get).mockRejectedValue(
    Object.assign(new APIError("Busy"), { status: 503 }),
  );
  await act(async () => {
    window.dispatchEvent(
      new CustomEvent(actionVerifiedEvent, { detail: { portal: "customer" } }),
    );
    await Promise.resolve();
  });
  await screen.findByText(/Couldn’t refresh the form choices/);
  expect(screen.getByLabelText("Title")).toHaveValue("Keep this draft");
});

it("says the draft is safe when the connection drops while sending", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [information],
    unavailable: [],
  });
  editor();
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Schedule" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Available time" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  vi.mocked(post).mockRejectedValue(new TypeError("Failed to fetch"));
  fireEvent.click(screen.getByRole("button", { name: "Send form" }));
  await screen.findByText(/Connection lost\. Your draft is safe\./);
  expect(screen.getByRole("button", { name: "Retry same form" })).toBeEnabled();
});

it("keeps an open answer dialog and its draft through a failed reload, and closes it when access is lost", async () => {
  const view = card();
  fireEvent.click(await screen.findByRole("button", { name: "Complete form" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit Access notes" }));
  fireEvent.change(screen.getByRole("textbox", { name: /Access notes/ }), {
    target: { value: "private fixture" },
  });
  const rerender = (revision: number) => {
    view.rerender(
      <MemoryRouter>
        <ChatFormCard
          base="/conversations/chat"
          id="form"
          revision={revision}
          changed={vi.fn()}
        />
      </MemoryRouter>,
    );
  };
  vi.mocked(get).mockRejectedValue(
    Object.assign(new APIError("Busy"), { status: 503 }),
  );
  rerender(2);
  await act(async () => {
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(2);
  });
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(screen.getByRole("textbox", { name: /Access notes/ })).toHaveValue(
    "private fixture",
  );
  vi.mocked(get).mockRejectedValue(
    Object.assign(new APIError("Forbidden"), { status: 403 }),
  );
  rerender(3);
  await waitFor(() => {
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  expect(screen.queryByDisplayValue("private fixture")).not.toBeInTheDocument();
  expect(
    screen.getByText("This form is not available to your account."),
  ).toBeVisible();
});

const signInForm: ChatForm = {
  ...row,
  title: "Share your game sign-in",
  purpose: "game_access",
  recipient: "Customer",
  audience: "Customer, selected booster and PLAYORA staff",
  expires_at: "2099-11-07T05:30:00",
};
function viewed(value: ChatForm, viewer: "customer" | "booster" | "admin") {
  vi.mocked(get).mockResolvedValue(value);
  return render(
    <MemoryRouter>
      <ChatFormCard
        base="/conversations/chat"
        id="form"
        revision={1}
        viewer={viewer}
        changed={vi.fn()}
      />
    </MemoryRouter>,
  );
}
it("speaks to the customer as you on the form where they enter a password", async () => {
  viewed(signInForm, "customer");
  await screen.findByText(
    "For you. Your booster and PLAYORA support can see your answers.",
  );
  expect(screen.getByText("Waiting for your answer")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Complete form" }));
  expect(
    screen.getByText(
      "Who can see this: you, your booster and PLAYORA support.",
    ),
  ).toBeVisible();
  expect(screen.getByText("Waiting for your answer.")).toBeVisible();
  expect(screen.getByText("Answer by 7 Nov 2099, 05:30.")).toBeVisible();
});
it("never claims a booster sees answers on a form that isn't shared", async () => {
  const unshared = { ...signInForm, audience: "Recipient and PLAYORA staff" };
  const customer = viewed(unshared, "customer");
  await screen.findByText("For you. PLAYORA support can see your answers.");
  fireEvent.click(screen.getByRole("button", { name: "Complete form" }));
  expect(
    screen.getByText("Who can see this: you and PLAYORA support."),
  ).toBeVisible();
  customer.unmount();
  const staff = viewed({ ...unshared, can_respond: false }, "admin");
  await screen.findByText(
    "For the customer. PLAYORA support can see the answers.",
  );
  staff.unmount();
  viewed({ ...unshared, can_respond: false }, "booster");
  await screen.findByText("For the customer.");
  expect(screen.queryByText(/You and PLAYORA/)).not.toBeInTheDocument();
});
it("keeps staff and booster wording in the third person on a shared form", async () => {
  const shared = { ...signInForm, can_respond: false };
  const staff = viewed(shared, "admin");
  await screen.findByText(
    "For the customer. The assigned booster and PLAYORA support can see the answers.",
  );
  expect(screen.getByText("Waiting for the customer")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "View form" }));
  expect(
    screen.getByText(
      "Who can see this: the customer, the assigned booster and PLAYORA support.",
    ),
  ).toBeVisible();
  staff.unmount();
  viewed(shared, "booster");
  await screen.findByText(
    "For the customer. You and PLAYORA support can see the answers.",
  );
});

// Card #568: the staff page puts "Send a form" inside the composer's form;
// the editor's own submits must never reach it (it would send the draft).
it("keeps the form editor's submits away from an enclosing composer form", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [
      {
        key: "information",
        label: "Information",
        modes: ["request", "share"],
        max_hours: 720,
      },
    ],
    unavailable: [],
  });
  const composer = vi.fn((event: { preventDefault: () => void }) => {
    event.preventDefault();
  });
  render(
    <MemoryRouter>
      <form onSubmit={composer}>
        <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
      </form>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  fireEvent.change(await screen.findByLabelText("Title"), {
    target: { value: "Schedule" },
  });
  fireEvent.change(screen.getByLabelText("Field label"), {
    target: { value: "Available time" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Check and send" }));
  expect(
    screen.getByRole("heading", { name: "What they’ll see" }),
  ).toBeInTheDocument();
  expect(composer).not.toHaveBeenCalled();
});

// Designer review r1 (card #568): the footer Cancel asks before it drops a
// draft, as the close button does, and closes at once when nothing is typed.
it("guards the Send a form Cancel like the close button", async () => {
  vi.mocked(get).mockResolvedValue({
    open: true,
    booster: false,
    purposes: [
      {
        key: "information",
        label: "Information",
        modes: ["request", "share"],
        max_hours: 720,
      },
    ],
    unavailable: [],
  });
  render(
    <MemoryRouter>
      <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  expect(
    await screen.findByText("They answer here in the chat."),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Schedule" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("Schedule");
});

// Engineer review r12 (card #568): no empty footer strip until the form can
// be sent; a closed conversation only says to reopen it.
it("shows no footer in the Send a form dialog of a closed conversation", async () => {
  vi.mocked(get).mockResolvedValue({
    open: false,
    booster: false,
    purposes: [],
    unavailable: [],
  });
  render(
    <MemoryRouter>
      <CreateChatForm base="/admin/conversations/chat" changed={vi.fn()} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: /Send a form/ }));
  const dialog = await screen.findByRole("dialog", { name: "Send a form" });
  expect(
    await within(dialog).findByText(
      "Reopen the conversation before sending a form.",
    ),
  ).toBeVisible();
  expect(dialog.querySelector(".form-dialog-foot")).toBeNull();
});
