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
  await screen.findByText("Conversations could not be loaded.");
  expect(screen.queryByText(/No conversations match/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No conversations match these filters");
  expect(get).toHaveBeenCalledTimes(2);
  expect(vi.mocked(get).mock.calls[1]?.[0]).toContain("search=Missing");
});

it("keeps staff assignment drafts while collapsed and submits them with customer context from the adjacent action", async () => {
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
  await screen.findByText("Owned conversation");
  const assignment = screen.getByLabelText("Staff assignment");
  expect(assignment).not.toBeVisible();
  fireEvent.click(screen.getByText("Filters"));
  fireEvent.change(assignment, { target: { value: "me" } });
  fireEvent.change(screen.getByLabelText("Conversation type"), {
    target: { value: "presales" },
  });
  fireEvent.click(screen.getByText("Filters"));
  expect(assignment).toHaveValue("me");
  expect(screen.getByText("Filter edits are not applied yet.")).toBeVisible();
  expect(get).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByText("Filters"));
  const disclosure = assignment.closest("details");
  if (!disclosure) throw new Error("Staff filters missing");
  fireEvent.click(
    within(disclosure).getByRole("button", { name: "Search conversations" }),
  );
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "assigned=me",
    );
  });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "customer=customer-reference",
  );
  expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
    "after=",
  );
  expect(screen.getByLabelText("Applied filters")).toHaveTextContent(
    "Assigned to me",
  );
  expect(
    screen.getByRole("link", { name: "Next conversations" }),
  ).toHaveAttribute(
    "href",
    expect.stringContaining("assigned=me&customer=customer-reference"),
  );
  expect(screen.getByLabelText("Staff assignment")).not.toBeVisible();
});
