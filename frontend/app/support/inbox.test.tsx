import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import Inbox from "./inbox";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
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
  return <output aria-label="Current query">{value.search}</output>;
}
it.each([false, true])(
  "keeps results in the page heading hierarchy (admin=%s)",
  async (admin) => {
    vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
    render(
      <MemoryRouter>
        <Inbox admin={admin} />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole("heading", {
        name: "Conversation results",
        level: admin ? 2 : 3,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Your conversations" }) !== null,
    ).toBe(!admin);
  },
);
it("searches on submit before pagination and preserves filters on next/first", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [thread],
    next: "next-page",
  });
  render(
    <MemoryRouter initialEntries={["/support?state=open&after=old-page"]}>
      <Inbox />
      <Location />
    </MemoryRouter>,
  );
  await screen.findByText("Owned conversation");
  expect(
    screen.getByRole("button", { name: "Remove status filter: With support" }),
  ).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Search subject or full reference"), {
    target: { value: "Needle" },
  });
  expect(get).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  fireEvent.change(screen.getByLabelText("Type"), {
    target: { value: "order" },
  });
  fireEvent.change(screen.getByLabelText("Messages"), {
    target: { value: "true" },
  });
  expect(get).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "unread=true",
    );
  });
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  fireEvent.change(screen.getByLabelText("Search subject or full reference"), {
    target: { value: "Needle" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  await waitFor(() => {
    expect(get).toHaveBeenCalledWith(
      expect.stringContaining("search=Needle"),
      expect.anything(),
      "customer",
    );
  });
  expect(
    screen.getByRole("link", { name: /Next conversations/ }),
  ).toHaveAttribute(
    "href",
    expect.stringContaining("kind=order&unread=true&after=next-page"),
  );
  fireEvent.click(screen.getByRole("link", { name: /Next conversations/ }));
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Conversation results" }),
    ).toHaveFocus();
  });
  expect(
    screen.getByRole("link", { name: /First conversations/ }),
  ).toHaveAttribute("href", expect.stringContaining("search=Needle"));
  fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
  expect(screen.getByLabelText("Search subject or full reference")).toHaveValue(
    "",
  );
});

it("shows customer wording, tone, unread badge and one link per row", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [
      { ...thread, state: "waiting", unread: 2 },
      {
        ...thread,
        id: "resolved",
        subject: "Done thread",
        state: "resolved",
        unread: 0,
      },
    ],
    next: "",
  });
  render(
    <MemoryRouter initialEntries={["/support"]}>
      <Inbox />
    </MemoryRouter>,
  );
  const row = (await screen.findByText("Owned conversation")).closest(
    "li",
  ) as HTMLElement;
  const links = within(row).getAllByRole("link");
  expect(links).toHaveLength(1);
  expect(links[0]).toHaveAccessibleName(
    expect.stringMatching(
      /^Owned conversation · Waiting for you · Order support · Order order-re · .+ · 2 unread$/,
    ),
  );
  expect(within(row).getByText("Waiting for you")).toHaveAttribute(
    "data-tone",
    "action",
  );
  expect(within(row).getByText("2 unread")).toBeInTheDocument();
  expect(
    within(
      screen.getByText("Done thread").closest("li") as HTMLElement,
    ).getByText("Resolved"),
  ).toHaveAttribute("data-tone", "done");
  expect(
    screen.queryByText(/Needs staff reply|Waiting for customer/),
  ).toBeNull();
  expect(screen.getByText("2 conversations")).toBeInTheDocument();
});

it("opens and closes the new conversation panel with focus moves", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(
    <MemoryRouter initialEntries={["/support"]}>
      <Inbox />
    </MemoryRouter>,
  );
  await screen.findByText("No conversations yet");
  const trigger = screen.getByRole("button", { name: "New conversation" });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(trigger);
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "New conversation" }),
    ).toHaveFocus();
  });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(trigger).toHaveTextContent("Close new conversation");
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(
    screen.queryByRole("heading", { name: "New conversation" }),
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

it("keeps staff filter drafts until applied and carries the customer context into results and pages", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [thread],
    next: "next-page",
  });
  render(
    <MemoryRouter
      initialEntries={[
        "/admin/support?customer=customer-reference&after=old-page",
      ]}
    >
      <Inbox admin />
      <Location />
    </MemoryRouter>,
  );
  await screen.findByRole("link", { name: "Owned conversation" });
  expect(
    screen.getByRole("button", {
      name: "Remove customer id filter: customer-reference",
    }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  const dialog = screen.getByRole("dialog", { name: "Filter conversations" });
  fireEvent.change(within(dialog).getByLabelText("Staff assignment"), {
    target: { value: "me" },
  });
  fireEvent.change(within(dialog).getByLabelText("Conversation type"), {
    target: { value: "presales" },
  });
  expect(get).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "assigned=",
  );
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Apply filters" }),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "assigned=me",
    );
  });
  const query = screen.getByLabelText("Current query");
  expect(query).toHaveTextContent("customer=customer-reference");
  expect(query).toHaveTextContent("kind=presales");
  expect(query).not.toHaveTextContent("after=");
  expect(screen.getByLabelText("Applied filters")).toHaveTextContent(
    "Staff assignment: Assigned to me",
  );
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      expect.stringMatching(
        /assigned=me&customer=customer-reference.*kind=presales/,
      ),
      expect.anything(),
      "customer",
    );
  });
  const next = new URL(
    screen.getByRole("link", { name: /Next/ }).getAttribute("href") ?? "",
    "https://example.invalid",
  ).searchParams;
  expect(next.get("assigned")).toBe("me");
  expect(next.get("customer")).toBe("customer-reference");
  expect(next.get("kind")).toBe("presales");
  expect(next.get("after")).toBe("next-page");
});

it("lists staff conversations as one link per row with staff wording, unread and linked-record actions", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [
      { ...thread, state: "open", unread: 3 },
      {
        ...thread,
        id: "waiting",
        subject: "Customer owes reply",
        state: "waiting",
        unread: 0,
        order_id: "",
        submission_id: "submission-reference",
        assigned_to: "staff-member-id",
      },
    ],
    next: "",
  });
  render(
    <MemoryRouter initialEntries={["/admin/support?state=open"]}>
      <Inbox admin />
    </MemoryRouter>,
  );
  const link = await screen.findByRole("link", { name: "Owned conversation" });
  expect(link).toHaveAttribute("href", "/admin/support/thread");
  const row = link.closest("tr") as HTMLElement;
  expect(row).toHaveAttribute("data-unread", "");
  expect(within(row).getAllByRole("link")).toHaveLength(1);
  expect(within(row).getByText("Needs staff reply")).toHaveAttribute(
    "data-tone",
    "action",
  );
  expect(within(row).getByText("3 unread")).toBeInTheDocument();
  expect(within(row).getByText("Unassigned")).toBeInTheDocument();
  const other = screen
    .getByRole("link", { name: "Customer owes reply" })
    .closest("tr") as HTMLElement;
  expect(other).not.toHaveAttribute("data-unread");
  expect(within(other).getByText("Waiting for customer")).toHaveAttribute(
    "data-tone",
    "working",
  );
  // The word stays in the sans face; only the ID is mono (§2.1).
  expect(within(other).getByText("submissi")).toHaveClass("data-table-mono");
  expect(within(other).getByText("submissi").parentElement).toHaveTextContent(
    "Submission submissi",
  );
  fireEvent.click(
    within(other).getByRole("button", {
      name: "Actions for conversation Customer owes reply",
    }),
  );
  expect(
    within(other).getByRole("link", { name: "Open linked submission" }),
  ).toHaveAttribute("href", "/admin/submissions/submission-reference");
  expect(
    screen.getByRole("link", { name: "Needs staff reply" }),
  ).toHaveAttribute("aria-current", "page");
  expect(screen.queryByText(/Waiting for you|With support/)).toBeNull();
});

it("shows the staff error state with a retry and keeps filters", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(new Error("Network unavailable"))
    .mockResolvedValue({ conversations: [], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/support?kind=presales"]}>
      <Inbox admin />
    </MemoryRouter>,
  );
  await screen.findByText("Conversations could not be loaded");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No conversations match these filters");
  expect(vi.mocked(get).mock.calls[1]?.[0]).toContain("kind=presales");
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
    await waitFor(() => {
      expect(target).toHaveFocus();
    });
  },
);
it("sorts staff conversations on the server: longest waiting first in a triage view (card #150)", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [
      {
        ...thread,
        assigned_to: "staff-member-id",
        assigned_name: "Lina Haddad",
        state_changed_at: new Date(
          Date.now() - 2 * 86_400_000 - 60_000,
        ).toISOString(),
      },
      {
        ...thread,
        id: "resolved",
        subject: "Closed out",
        state: "resolved",
        unread: 0,
        state_changed_at: new Date(Date.now() - 9 * 86_400_000).toISOString(),
      },
    ],
    next: "",
  });
  render(
    <MemoryRouter initialEntries={["/admin/support?assigned=unassigned"]}>
      <Inbox admin />
      <Location />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: /conversations/i });
  expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
    "sort=waiting&dir=desc",
  );
  const waiting = within(table).getByRole("columnheader", { name: "Waiting" });
  expect(waiting).toHaveAttribute("aria-sort", "descending");
  const open = screen
    .getByRole("link", { name: "Owned conversation" })
    .closest("tr") as HTMLElement;
  expect(within(open).getByText("2 days")).toBeInTheDocument();
  // R-090: the assignee by name, never an ID fragment.
  expect(
    within(open).getByRole("button", { name: /Lina Haddad/ }),
  ).toHaveTextContent(/^Lina Haddad$/);
  // A resolved thread waits on no one.
  const closed = screen
    .getByRole("link", { name: "Closed out" })
    .closest("tr") as HTMLElement;
  expect(within(closed).queryByText("9 days")).toBeNull();
  fireEvent.click(within(waiting).getByRole("button"));
  await waitFor(() => {
    expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
      "sort=waiting&dir=asc",
    );
  });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "?assigned=unassigned&sort=waiting&dir=asc",
  );
});
it("lists all staff conversations by recent activity (card #150)", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/support"]}>
      <Inbox admin />
    </MemoryRouter>,
  );
  await screen.findByRole("link", { name: "Owned conversation" });
  expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
    "sort=updated&dir=desc",
  );
});
it.each(["/admin/support", "/admin/support?after=abc"])(
  "keeps focus on the pressed sort header, not the results heading, from %s (card #150, WCAG 2.4.3)",
  async (entry) => {
    vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
    render(
      <MemoryRouter initialEntries={[entry]}>
        <Inbox admin />
      </MemoryRouter>,
    );
    const table = await screen.findByRole("table", { name: /conversations/i });
    const button = within(
      within(table).getByRole("columnheader", { name: "Updated" }),
    ).getByRole("button");
    button.focus();
    fireEvent.click(button);
    await waitFor(() => {
      expect(vi.mocked(get).mock.calls.at(-1)?.[0]).toContain(
        "sort=updated&dir=asc",
      );
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /^Updated/ })).toHaveFocus();
    });
  },
);
it.each(["Needs staff reply", "Unassigned"])(
  "moves focus to the results after choosing %s from All, though its default sort differs (card #150)",
  async (name) => {
    vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
    render(
      <MemoryRouter initialEntries={["/admin/support"]}>
        <Inbox admin />
      </MemoryRouter>,
    );
    await screen.findByRole("link", { name: "Owned conversation" });
    const [view] = screen.getAllByRole("link", {
      name: (accessible) => accessible.startsWith(name),
    });
    if (!view) throw new Error("no view link");
    view.focus();
    fireEvent.click(view);
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Conversation results" }),
      ).toHaveFocus();
    });
  },
);
it("moves focus to the results when a sort ends in an error (card #150)", async () => {
  vi.mocked(get).mockResolvedValueOnce({ conversations: [thread], next: "" });
  vi.mocked(get).mockRejectedValue(new Error("offline"));
  render(
    <MemoryRouter initialEntries={["/admin/support"]}>
      <Inbox admin />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", { name: /conversations/i });
  const button = within(
    within(table).getByRole("columnheader", { name: "Updated" }),
  ).getByRole("button");
  button.focus();
  fireEvent.click(button);
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Conversation results" }),
    ).toHaveFocus();
  });
});
it("keeps the chosen sort on the way back to the first staff page (card #150)", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(
    <MemoryRouter
      initialEntries={["/admin/support?after=old-page&sort=waiting&dir=asc"]}
    >
      <Inbox admin />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("link", {
      name: "Back to the first conversations",
    }),
  ).toHaveAttribute("href", "/admin/support?sort=waiting&dir=asc");
});
