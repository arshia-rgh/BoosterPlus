import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get, post } from "../identity/api";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import Inbox from "./inbox";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("./deliveries", () => ({ default: () => null }));
const originalShow = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
const originalClose = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "close",
);
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    },
  });
});
afterEach(() => {
  for (const [name, descriptor] of [
    ["showModal", originalShow],
    ["close", originalClose],
  ] as const) {
    if (descriptor)
      Object.defineProperty(HTMLDialogElement.prototype, name, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, name);
  }
  vi.resetAllMocks();
});
const thread = {
  id: "thread",
  subject: "Owned conversation",
  kind: "order",
  order_id: "order-reference",
  linked_order_id: "",
  slug: "mlbb",
  state: "open",
  version: 1,
  sequence: 2,
  unread: 1,
  booster_shared: false,
  created_at: "2026-09-27T00:00:00Z",
  updated_at: "2026-09-27T00:00:00Z",
};
function Location() {
  const value = useLocation();
  return (
    <>
      <output aria-label="Current query">{value.search}</output>
      <output aria-label="Current path">{value.pathname}</output>
      <output aria-label="Current state">{JSON.stringify(value.state)}</output>
    </>
  );
}
function Page({ entry = "/support" }: { entry?: string }) {
  return (
    <MemoryRouter initialEntries={[entry]}>
      <PageTitleProvider>
        <PageHeader title="Messages" afterSlot />
        <Inbox />
      </PageTitleProvider>
      <Location />
    </MemoryRouter>
  );
}
it("keeps results in the page heading hierarchy", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page />);
  expect(
    await screen.findByRole("heading", {
      name: "Conversation results",
      level: 2,
    }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Your conversations" })).toBe(
    null,
  );
});
it("searches on submit before pagination and preserves filters on next/first", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [thread],
    next: "next-page",
  });
  render(<Page entry="/support?state=open&after=old-page" />);
  await screen.findByText("Owned conversation");
  const filters = screen.getByRole("search", { name: "Filter conversations" });
  expect(within(filters).getByLabelText("Status")).toHaveValue("open");
  const search = within(filters).getByLabelText(
    "Search subject or full reference",
  );
  expect(search).toHaveAttribute("placeholder", "Subject or reference");
  fireEvent.change(search, { target: { value: " Needle " } });
  expect(get).toHaveBeenCalledTimes(1);
  fireEvent.submit(filters);
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "?state=open&search=Needle",
    );
  });
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringContaining("search=Needle"),
      expect.anything(),
      "customer",
    );
  });
  fireEvent.change(screen.getByLabelText("Type"), {
    target: { value: "order" },
  });
  fireEvent.click(screen.getByLabelText("Unread only"));
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "?state=open&search=Needle&kind=order&unread=true",
    );
  });
  // The address changes before the new list has loaded (#932).
  const next = await screen.findByRole("link", { name: /Next conversations/ });
  expect(next).toHaveAttribute(
    "href",
    expect.stringContaining("kind=order&unread=true&after=next-page"),
  );
  // A keyboard press starts on the link; the heading still has focus from the
  // filters.
  next.focus();
  fireEvent.click(next);
  expect(
    await screen.findByRole("link", { name: /First conversations/ }),
  ).toHaveAttribute("href", expect.stringContaining("search=Needle"));
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Conversation results" }),
    ).toHaveFocus();
  });
  expect(screen.getByLabelText("Search subject or full reference")).toHaveValue(
    "Needle",
  );
});
it.each([
  ["Orders", "order"],
  ["Shared order chat", "fulfillment"],
  ["Private seller review", "submission"],
  ["General", "presales"],
] as const)(
  "maps the customer Type filter %s to kind=%s",
  async (label, kind) => {
    vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
    render(<Page />);
    await screen.findByText("Owned conversation");
    const type = screen.getByLabelText("Type");
    expect(
      within(type)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual([
      "All types",
      "Orders",
      "Shared order chat",
      "Private seller review",
      "General",
    ]);
    fireEvent.change(type, {
      target: {
        value: within(type)
          .getByRole("option", { name: label })
          .getAttribute("value"),
      },
    });
    await waitFor(() => {
      expect(screen.getByLabelText("Current query")).toHaveTextContent(
        `?kind=${kind}`,
      );
    });
    await waitFor(() => {
      expect(get).toHaveBeenLastCalledWith(
        expect.stringContaining(`kind=${kind}`),
        expect.anything(),
        "customer",
      );
    });
  },
);
it("offers the customer statuses Open, Answered and Closed", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page />);
  await screen.findByText("Owned conversation");
  const status = screen.getByLabelText("Status");
  expect(
    within(status)
      .getAllByRole("option")
      .map((option) => [option.getAttribute("value"), option.textContent]),
  ).toEqual([
    ["", "Any status"],
    ["open", "Open"],
    ["waiting", "Answered"],
    ["resolved", "Closed"],
  ]);
  fireEvent.change(status, { target: { value: "waiting" } });
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "?state=waiting",
    );
  });
});

it("shows customer wording, tone, unread badge and one link per row", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [
      { ...thread, state: "waiting", unread: 2 },
      {
        ...thread,
        id: "resolved",
        subject: "Done thread",
        order_id: "",
        state: "resolved",
        unread: 0,
      },
      {
        ...thread,
        id: "open",
        subject: "Open thread",
        order_id: "",
        submission_id: "submission-reference",
        unread: 0,
      },
    ],
    next: "",
  });
  render(<Page />);
  const row = (await screen.findByText("Owned conversation")).closest(
    "li",
  ) as HTMLElement;
  const links = within(row).getAllByRole("link");
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveAttribute("href", "/support/thread");
  expect(links[0]).toHaveAccessibleName(
    expect.stringMatching(
      /^Owned conversation · Answered · Order order-re · .+ · 2 unread$/,
    ),
  );
  expect(within(row).getByText("Answered")).toHaveAttribute(
    "data-tone",
    "done",
  );
  expect(within(row).getByText("2")).toHaveAttribute("aria-hidden", "true");
  expect(within(row).getByText("Order order-re")).toBeInTheDocument();
  // One whole message, "Updated <time/>", so each language places the time.
  expect(row.querySelector(".msgs-meta")).toHaveTextContent(/· Updated 27 Sep/);
  const done = screen.getByText("Done thread").closest("li") as HTMLElement;
  expect(within(done).getAllByRole("link")).toHaveLength(1);
  expect(within(done).getByText("Closed")).toHaveAttribute(
    "data-tone",
    "closed",
  );
  // Engineer review r5: a bare game slug ("Account mlbb") is no reference.
  expect(done.querySelector(".msgs-meta")).toHaveTextContent(/^Updated /);
  // Card #638: each row's name is one message, per optional-part variant.
  expect(within(done).getByRole("link")).toHaveAccessibleName(
    expect.stringMatching(/^Done thread · Closed · [^·]+$/),
  );
  expect(done).not.toHaveTextContent("mlbb");
  const open = screen.getByText("Open thread").closest("li") as HTMLElement;
  expect(within(open).getByText("Open")).toHaveAttribute(
    "data-tone",
    "working",
  );
  expect(within(open).getByText("Submission submissi")).toBeInTheDocument();
  expect(within(open).getByRole("link")).toHaveAccessibleName(
    expect.stringMatching(/^Open thread · Open · Submission submissi · [^·]+$/),
  );
  expect(
    screen.queryByText(/Needs staff reply|Waiting for customer/),
  ).toBeNull();
  // The results count bar was removed with the redesign (card #568).
  expect(screen.queryByText("3 conversations")).toBeNull();
});

it("opens and closes the new conversation dialog with focus moves", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page />);
  await screen.findByText("No conversations yet");
  const trigger = screen.getByRole("button", { name: "New conversation" });
  expect(trigger).toHaveAttribute("aria-haspopup", "dialog");
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", {
    name: "Start a conversation",
  });
  await waitFor(() => {
    expect(within(dialog).getByLabelText("Conversation subject")).toHaveFocus();
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(
    screen.queryByRole("dialog", { name: "Start a conversation" }),
  ).not.toBeInTheDocument();
  await waitFor(() => {
    expect(trigger).toHaveFocus();
  });
});

it("distinguishes failure from a filtered empty page and retries current criteria", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(new Error("Network unavailable"))
    .mockResolvedValue({ conversations: [], next: "" });
  render(
    <MemoryRouter initialEntries={["/support?search=Missing&kind=submission"]}>
      <Inbox />
    </MemoryRouter>,
  );
  await screen.findByText("We couldn't load your conversations.");
  expect(screen.queryByText(/No conversations match/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No conversations match these filters");
  expect(get).toHaveBeenCalledTimes(2);
  expect(vi.mocked(get).mock.calls[1]?.[0]).toContain("search=Missing");
});

it.each([
  ["the first restored conversation", [thread]],
  ["the empty state", []],
] as const)(
  "moves focus to %s after a keyboard retry of a failed inbox (Y4)",
  async (_, conversations) => {
    let failed = false;
    vi.mocked(get).mockImplementation((path: string) => {
      if (!path.startsWith("/conversations"))
        return Promise.resolve({ conversations: [], next: "" });
      if (!failed) {
        failed = true;
        return Promise.reject(new Error("503"));
      }
      return Promise.resolve({ conversations: [...conversations], next: "" });
    });
    render(
      <MemoryRouter initialEntries={["/support"]}>
        <Inbox />
      </MemoryRouter>,
    );
    const retry = await screen.findByRole("button", { name: "Try again" });
    retry.focus();
    fireEvent.click(retry);
    const target = conversations.length
      ? await screen.findByRole("link", { name: /^Owned conversation/ })
      : await screen.findByText("No conversations yet");
    // Focus moves in a passive effect after the list renders; allow for load.
    await waitFor(
      () => {
        expect(target).toHaveFocus();
      },
      { timeout: 3000 },
    );
  },
);

// Engineer review r4 (card #568): a select applies the search already in the
// URL, never a draft that was typed but not submitted.
it("applies a status change without an unsubmitted search draft", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page />);
  await screen.findByText("Owned conversation");
  fireEvent.change(screen.getByLabelText("Search subject or full reference"), {
    target: { value: "refund" },
  });
  fireEvent.change(screen.getByLabelText("Status"), {
    target: { value: "resolved" },
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "?state=resolved",
    );
  });
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "refund",
  );
});

// Engineer review r4 (card #568): closing the dialog once the conversation
// exists opens it, so an empty conversation never sits in the list unexplained.
it("opens the created conversation when the dialog closes after its message failed", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  const rejected = new APIError("Message rejected");
  rejected.status = 422;
  vi.mocked(post)
    .mockResolvedValueOnce({ id: "open-thread" })
    .mockRejectedValueOnce(rejected);
  render(<Page />);
  await screen.findByText("No conversations yet");
  fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Start a conversation",
  });
  fireEvent.change(within(dialog).getByLabelText("Conversation subject"), {
    target: { value: "Account question" },
  });
  fireEvent.change(within(dialog).getByLabelText("Message"), {
    target: { value: "Is it still available?" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Start conversation" }),
  );
  await within(dialog).findByRole("button", { name: "Retry sending" });
  // The failed message is still only here, so leaving it asks first (#936).
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Open conversation" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Current path")).toHaveTextContent(
      "/support/open-thread",
    );
  });
});

// Engineer review r7 (card #568): Escape during a pending start never closes
// the dialog, so the request finishes where the customer can see it.
it("keeps the start dialog open while its request is in flight", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  let finish: (value: { id: string }) => void = () => {};
  vi.mocked(post)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValue({ id: "message" });
  render(<Page />);
  await screen.findByText("No conversations yet");
  fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Start a conversation",
  });
  fireEvent.change(within(dialog).getByLabelText("Conversation subject"), {
    target: { value: "Account question" },
  });
  fireEvent.change(within(dialog).getByLabelText("Message"), {
    target: { value: "Is it still available?" },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Start conversation" }),
  );
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  // Engineer review r8: the X says it can't close yet.
  expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
  expect(
    screen.getByRole("dialog", { name: "Start a conversation" }),
  ).toBeInTheDocument();
  finish({ id: "open-thread" });
  await waitFor(() => {
    expect(screen.getByLabelText("Current path")).toHaveTextContent(
      "/support/open-thread",
    );
  });
});

// Engineer review r8 (card #568): the way back from a conversation keeps the
// filters but never a start-dialog link, which would reopen the dialog.
it("leaves start-dialog parameters out of the conversation's way back", async () => {
  vi.mocked(get).mockImplementation((path: string) =>
    path.startsWith("/catalog")
      ? Promise.reject(new Error("unavailable"))
      : Promise.resolve({ conversations: [thread], next: "" }),
  );
  render(
    <Page entry="/support?state=open&listing=00000000-0000-4000-8000-000000000009&account_request=mlbb" />,
  );
  const dialog = await screen.findByRole("dialog", {
    name: "Start a conversation",
  });
  fireEvent.click(
    await within(dialog).findByRole("button", { name: "Cancel" }),
  );
  fireEvent.click(
    await screen.findByRole("link", { name: /^Owned conversation/ }),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Current path")).toHaveTextContent(
      "/support/thread",
    );
  });
  expect(screen.getByLabelText("Current state")).toHaveTextContent(
    '{"inboxSearch":"state=open"}',
  );
});

// Card #936: closing asks once before it throws away a typed message.
it("asks before it throws away a typed message, and keeps it on request", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page />);
  await screen.findByText("No conversations yet");
  fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Start a conversation",
  });
  const message = within(dialog).getByLabelText("Message");
  fireEvent.change(message, { target: { value: "Can you start tonight?" } });
  message.focus();
  const question = () =>
    screen.queryByRole("alertdialog", { name: "Discard your message?" });
  const ways = [
    () => fireEvent(dialog, new Event("cancel", { cancelable: true })),
    () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" })),
    () =>
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" })),
  ];
  for (const leave of ways) {
    leave();
    expect(question()).toHaveAccessibleDescription(
      "What you typed will be lost.",
    );
    const keep = screen.getByRole("button", { name: "Keep writing" });
    await waitFor(() => {
      expect(keep).toHaveFocus();
    });
    fireEvent.click(keep);
    expect(question()).toBeNull();
    await waitFor(() => {
      expect(message).toHaveFocus();
    });
  }
  expect(message).toHaveValue("Can you start tonight?");
  ways[0]?.();
  // Escape on the question keeps the message too.
  fireEvent(
    screen.getByRole("alertdialog"),
    new Event("cancel", { cancelable: true }),
  );
  expect(question()).toBeNull();
  expect(dialog).toBeInTheDocument();
  ways[0]?.();
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(dialog).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});

it("asks even when Escape comes right after the first character", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page />);
  await screen.findByText("No conversations yet");
  fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Start a conversation",
  });
  const message = within(dialog).getByLabelText<HTMLTextAreaElement>("Message");
  // act() would finish every effect first, which a real key press doesn't.
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", false);
  try {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )?.set?.call(message, "a");
    message.dispatchEvent(new Event("input", { bubbles: true }));
    await Promise.resolve();
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    await screen.findByRole("alertdialog", { name: "Discard your message?" });
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([
  ["the conversation's answer", false, "Is it still available?", true],
  ["the message's answer", true, "Is it still available?", true],
  ["the conversation's answer, without a message", false, "", false],
])("closes after losing %s", async (_, created, text, asks) => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  vi.mocked(post).mockRejectedValue(new Error("Lost response"));
  if (created) vi.mocked(post).mockResolvedValueOnce({ id: "open-thread" });
  render(<Page />);
  await screen.findByText("No conversations yet");
  fireEvent.click(screen.getByRole("button", { name: "New conversation" }));
  const dialog = await screen.findByRole("dialog", {
    name: "Start a conversation",
  });
  fireEvent.change(within(dialog).getByLabelText("Conversation subject"), {
    target: { value: "Account question" },
  });
  fireEvent.change(within(dialog).getByLabelText("Message"), {
    target: { value: text },
  });
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Start conversation" }),
  );
  await within(dialog).findByRole("button", {
    name: created ? "Retry sending" : "Retry same conversation",
  });
  const close = within(dialog).getByRole("button", { name: "Close" });
  await waitFor(() => {
    expect(close).toBeEnabled();
  });
  fireEvent.click(close);
  if (asks) {
    const question = screen.getByRole("alertdialog", {
      name: "We don’t know yet if your message was sent",
    });
    fireEvent.click(within(question).getByRole("button", { name: "Go back" }));
    expect(dialog).toBeInTheDocument();
    fireEvent.click(close);
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: created ? "Open conversation" : "Close",
      }),
    );
  }
  expect(screen.queryByRole("alertdialog")).toBeNull();
  await waitFor(() => {
    expect(dialog).not.toBeInTheDocument();
  });
  if (created)
    expect(screen.getByLabelText("Current path")).toHaveTextContent(
      "/support/open-thread",
    );
});
