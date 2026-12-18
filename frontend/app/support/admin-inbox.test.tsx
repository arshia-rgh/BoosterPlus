import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useLocation,
} from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import AdminInbox from "./admin-inbox";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
vi.mock("./deliveries", () => ({
  default: () => <p>Delivery history list</p>,
}));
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
// The route (routes/support-admin.tsx) reserves the header slot with `afterSlot`.
function Page({ entry }: { entry: string }) {
  return (
    <MemoryRouter initialEntries={[entry]}>
      <PageTitleProvider>
        <PageHeader title="Messages" afterSlot />
        <AdminInbox />
      </PageTitleProvider>
      <Location />
    </MemoryRouter>
  );
}
const lastRequest = () =>
  new URLSearchParams(
    String(vi.mocked(get).mock.calls.at(-1)?.[0]).split("?")[1] ?? "",
  );

it("applies staff filters in the URL and carries the customer context into results and pages", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [thread],
    next: "next-page",
  });
  render(
    <Page entry="/admin/support?customer=customer-reference&after=old-page" />,
  );
  await screen.findByRole("link", { name: /^Owned conversation/ });
  expect(
    screen.getByText("Showing one customer’s conversations."),
  ).toBeInTheDocument();
  expect(lastRequest().get("customer")).toBe("customer-reference");
  const filters = screen.getByRole("search", { name: "Filter conversations" });
  fireEvent.change(within(filters).getByLabelText("Staff assignment"), {
    target: { value: "me" },
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "assigned=me",
    );
  });
  fireEvent.change(within(filters).getByLabelText("Conversation type"), {
    target: { value: "presales" },
  });
  fireEvent.change(
    within(filters).getByLabelText("Search subject or full reference"),
    { target: { value: " Needle " } },
  );
  fireEvent.submit(filters);
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "search=Needle",
    );
  });
  const query = new URLSearchParams(
    screen.getByLabelText("Current query").textContent,
  );
  expect(query.get("customer")).toBe("customer-reference");
  expect(query.get("kind")).toBe("presales");
  expect(query.get("assigned")).toBe("me");
  expect(query.has("after")).toBe(false);
  await waitFor(() => {
    expect(lastRequest().get("search")).toBe("Needle");
  });
  expect(String(vi.mocked(get).mock.calls.at(-1)?.[0])).toMatch(
    /^\/admin\/conversations\?/,
  );
  const request = lastRequest();
  expect(request.get("assigned")).toBe("me");
  expect(request.get("customer")).toBe("customer-reference");
  expect(request.get("kind")).toBe("presales");
  const next = new URL(
    screen
      .getByRole("link", { name: "Next conversations" })
      .getAttribute("href") ?? "",
    "https://example.invalid",
  ).searchParams;
  expect(next.get("assigned")).toBe("me");
  expect(next.get("customer")).toBe("customer-reference");
  expect(next.get("kind")).toBe("presales");
  expect(next.get("search")).toBe("Needle");
  expect(next.get("after")).toBe("next-page");
  fireEvent.click(screen.getByRole("button", { name: "Show all customers" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).not.toHaveTextContent(
      "customer=",
    );
  });
  expect(screen.queryByText("Showing one customer’s conversations.")).toBe(
    null,
  );
});

it("keeps staff filters across pages, forward and back", async () => {
  vi.mocked(get).mockResolvedValue({
    conversations: [thread],
    next: "next-page",
  });
  render(<Page entry="/admin/support?state=waiting" />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  fireEvent.click(screen.getByRole("link", { name: "Next conversations" }));
  await waitFor(() => {
    expect(lastRequest().get("after")).toBe("next-page");
  });
  expect(lastRequest().get("state")).toBe("waiting");
  expect(screen.getByLabelText("Conversation status")).toHaveValue("waiting");
  expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
    "href",
    "/admin/support?state=waiting",
  );
});

it("lists staff conversations with staff wording, tone, unread and linked-record links", async () => {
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
      {
        ...thread,
        id: "general",
        subject: "General question",
        kind: "presales",
        state: "resolved",
        unread: 0,
        order_id: "",
      },
    ],
    next: "",
  });
  render(<Page entry="/admin/support?state=open" />);
  const link = await screen.findByRole("link", {
    name: "Owned conversation, 3 unread",
  });
  expect(link).toHaveAttribute("href", "/admin/support/thread");
  const row = link.closest("tr") as HTMLElement;
  expect(row).toHaveAttribute("data-unread", "");
  // One mono line; the full reference stays in its title (design-taste r1).
  const reference = within(row).getByText("thread").closest(".staff-mono");
  expect(reference).toHaveAttribute("title", "thread");
  expect(within(row).getByText("Needs staff reply")).toHaveAttribute(
    "data-tone",
    "action",
  );
  expect(within(row).getByText("Unassigned")).toBeInTheDocument();
  expect(
    within(row).getByRole("link", { name: "Open linked order" }),
  ).toHaveAttribute("href", "/admin/orders/order-reference");
  const other = screen
    .getByRole("link", { name: "Customer owes reply" })
    .closest("tr") as HTMLElement;
  expect(other).not.toHaveAttribute("data-unread");
  expect(within(other).getByText("Waiting for customer")).toHaveAttribute(
    "data-tone",
    "closed",
  );
  expect(within(other).getByText("staff-member-id")).toBeInTheDocument();
  expect(
    within(other).getByRole("link", { name: "Open linked submission" }),
  ).toHaveAttribute("href", "/admin/submissions/submission-reference");
  // One link to the conversation per row; a row with no linked record has only it.
  const general = screen
    .getByRole("link", { name: "General question" })
    .closest("tr") as HTMLElement;
  expect(within(general).getAllByRole("link")).toHaveLength(1);
  expect(within(general).getByText("Resolved")).toHaveAttribute(
    "data-tone",
    "closed",
  );
  expect(
    screen.getByRole("link", { name: "Needs staff reply" }),
  ).toHaveAttribute("aria-current", "page");
  expect(screen.queryByText(/Answered|Waiting for you|With support/)).toBe(
    null,
  );
});

it("shows the staff error state with a retry and keeps filters", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(new Error("Network unavailable"))
    .mockResolvedValue({ conversations: [], next: "" });
  render(<Page entry="/admin/support?kind=presales" />);
  await screen.findByText("We couldn't load your conversations.");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  await screen.findByText("No conversations match these filters");
  expect(vi.mocked(get).mock.calls[1]?.[0]).toContain("kind=presales");
  // Clearing every filter shows every status (engineer review r3).
  expect(screen.getByRole("link", { name: "Clear filters" })).toHaveAttribute(
    "href",
    "/admin/support?state=all",
  );
});

it("lands on Needs staff reply: open conversations, longest waiting first (card #150)", async () => {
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
  render(<Page entry="/admin/support" />);
  const table = await screen.findByRole("table", { name: "Conversations" });
  const request = lastRequest();
  expect(request.get("state")).toBe("open");
  expect(request.get("sort")).toBe("waiting");
  // The API takes asc or desc (conversations/list.go); desc on waiting is the longest wait.
  expect(request.get("dir")).toBe("desc");
  expect(
    screen.getByRole("link", { name: "Needs staff reply" }),
  ).toHaveAttribute("aria-current", "page");
  expect(screen.getByLabelText("Conversation status")).toHaveValue("open");
  expect(
    within(table)
      .getAllByRole("columnheader")
      .map((cell) => cell.textContent),
  ).toEqual([
    "Conversation",
    "Linked record",
    "Status",
    "Assigned",
    "Waiting",
    "Updated",
  ]);
  const open = screen
    .getByRole("link", { name: /^Owned conversation/ })
    .closest("tr") as HTMLElement;
  expect(within(open).getByText("2 days")).toBeInTheDocument();
  // R-090: the assignee by name, never an ID fragment.
  expect(within(open).getByText("Lina Haddad")).toBeInTheDocument();
  expect(within(open).queryByText("staff-member-id")).toBe(null);
  // A resolved thread waits on no one.
  const closed = screen
    .getByRole("link", { name: "Closed out" })
    .closest("tr") as HTMLElement;
  expect(within(closed).queryByText("9 days")).toBe(null);
});

it("writes state=all when All statuses is chosen on the landing view, and asks for every status", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page entry="/admin/support" />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  fireEvent.change(screen.getByLabelText("Conversation status"), {
    target: { value: "" },
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      /^\?state=all$/,
    );
  });
  await waitFor(() => {
    expect(lastRequest().get("state")).toBe("");
  });
  expect(lastRequest().has("sort")).toBe(false);
  expect(screen.getByLabelText("Conversation status")).toHaveValue("");
  expect(
    screen.getByRole("link", { name: "Needs staff reply" }),
  ).not.toHaveAttribute("aria-current");
});

it.each([
  ["Unassigned", "?assigned=unassigned"],
  ["Assigned to me", "?assigned=me"],
  ["Unread", "?unread=true"],
] as const)("offers the %s saved view as a link tab", async (name, search) => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page entry="/admin/support" />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  const views = screen.getByRole("navigation", {
    name: "Saved conversation views",
  });
  const tab = within(views).getByRole("link", { name });
  expect(tab).toHaveAttribute("href", "/admin/support" + search);
  fireEvent.click(tab);
  await waitFor(() => {
    expect(tab).toHaveAttribute("aria-current", "page");
  });
  const request = lastRequest();
  for (const [key, value] of new URLSearchParams(search))
    expect(request.get(key)).toBe(value);
  expect(request.get("state")).toBe("");
  // Card #150: a triage view lists who has waited longest first.
  expect(request.get("sort")).toBe("waiting");
  expect(request.get("dir")).toBe("desc");
});

it("opens the notification delivery history in a dialog from the header", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page entry="/admin/support" />);
  await screen.findByText("No conversation needs a staff reply.");
  expect(screen.queryByText("Delivery history list")).toBe(null);
  const trigger = screen.getByRole("button", {
    name: "Notification delivery history",
  });
  expect(trigger.closest("header")).toHaveClass("page-heading");
  trigger.focus();
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", {
    name: "Notification delivery history",
  });
  expect(within(dialog).getByText("Delivery history list")).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).toBe(null);
  await waitFor(() => {
    expect(trigger).toHaveFocus();
  });
});

// Engineer review r1 (card #568): the status shown stays the status asked for.
it("keeps Needs staff reply when another filter is chosen on the landing view", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page entry="/admin/support" />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  fireEvent.change(screen.getByLabelText("Conversation type"), {
    target: { value: "order" },
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "?kind=order&state=open",
    );
  });
  await waitFor(() => {
    expect(lastRequest().get("state")).toBe("open");
  });
  expect(screen.getByLabelText("Conversation status")).toHaveValue("open");
});

it("reaches every status from ?state=open and keeps it when the last filter clears", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page entry="/admin/support?state=open&customer=person" />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  fireEvent.change(screen.getByLabelText("Conversation status"), {
    target: { value: "" },
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      /^\?customer=person$/,
    );
  });
  fireEvent.click(screen.getByRole("button", { name: "Show all customers" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      /^\?state=all$/,
    );
  });
  await waitFor(() => {
    expect(lastRequest().get("state")).toBe("");
  });
});

it("moves focus to the results once a filter's results load", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page entry="/admin/support" />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  fireEvent.change(screen.getByLabelText("Read status"), {
    target: { value: "true" },
  });
  await waitFor(() => {
    expect(
      screen.getByRole("heading", { name: "Conversation results" }),
    ).toHaveFocus();
  });
});

// Engineer review r2 (card #568): an empty later page is not "nothing waiting".
it("offers the way back from an empty later page", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page entry="/admin/support?state=open&after=cursor" />);
  expect(await screen.findByText("No more conversations")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Back to the first conversations" }),
  ).toHaveAttribute("href", "/admin/support?state=open");
  expect(screen.queryByText("No conversation needs a staff reply.")).toBeNull();
});

// Engineer review r3 (card #568): the default view filters nothing by hand.
it("says nothing is waiting on an empty default view, with no Clear filters", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page entry="/admin/support" />);
  expect(
    await screen.findByRole("heading", {
      name: "No conversation needs a staff reply.",
    }),
  ).toBeVisible();
  expect(screen.queryByRole("link", { name: "Clear filters" })).toBeNull();
});

// Engineer review r4 (card #568): a keyboard retry never drops focus to the
// page; it lands on the results once they load.
it("moves focus to the results after a keyboard retry of a failed staff list", async () => {
  vi.mocked(get)
    .mockRejectedValueOnce(new Error("503"))
    .mockResolvedValue({ conversations: [], next: "" });
  render(<Page entry="/admin/support?state=all" />);
  const retry = await screen.findByRole("button", { name: "Try again" });
  retry.focus();
  fireEvent.click(retry);
  await screen.findByText("No conversations match these filters");
  // Focus moves in a passive effect after the list renders; under the
  // commit gate's load that can take longer than waitFor's 1 s default.
  await waitFor(
    () => {
      expect(
        screen.getByRole("heading", { name: "Conversation results" }),
      ).toHaveFocus();
    },
    { timeout: 3000 },
  );
});

// Engineer review r4 (card #568): the first page drops every paging parameter.
it("drops stale paging parameters from the first-page link", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(
    <Page entry="/admin/support?state=open&after=cursor&offset=20&pages=2" />,
  );
  expect(
    await screen.findByRole("link", {
      name: "Back to the first conversations",
    }),
  ).toHaveAttribute("href", "/admin/support?state=open");
});

// Engineer review r5 (card #568): every triage view keeps card #150's order,
// longest wait first; the All view keeps the newest first.
it.each([
  ["/admin/support?assigned=unassigned", "waiting"],
  ["/admin/support?assigned=me", "waiting"],
  ["/admin/support?unread=true", "waiting"],
  ["/admin/support?state=all", null],
] as const)("orders %s by %s", async (entry, sort) => {
  vi.mocked(get).mockResolvedValue({ conversations: [], next: "" });
  render(<Page entry={entry} />);
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  const request = lastRequest();
  expect(request.get("sort")).toBe(sort);
  expect(request.get("dir")).toBe(sort ? "desc" : null);
});

// A search applied on Enter stays when a select changes afterwards. The
// race behind it (a change before the Enter navigation renders, card #568)
// needs the data router: support.spec covers that in a real browser.
it("keeps an applied search when a select changes on the landing view", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  render(<Page entry="/admin/support" />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  const filters = screen.getByRole("search", { name: "Filter conversations" });
  fireEvent.change(
    within(filters).getByLabelText("Search subject or full reference"),
    { target: { value: "Pre-sales desktop" } },
  );
  fireEvent.submit(filters);
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "search=Pre-sales",
    );
  });
  fireEvent.change(within(filters).getByLabelText("Conversation type"), {
    target: { value: "presales" },
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Current query")).toHaveTextContent(
      "kind=presales",
    );
  });
  expect(screen.getByLabelText("Current query")).toHaveTextContent(
    "search=Pre-sales",
  );
  expect(lastRequest().get("search")).toBe("Pre-sales desktop");
});

it("keeps a search still loading when a select changes (#658)", async () => {
  vi.mocked(get).mockResolvedValue({ conversations: [thread], next: "" });
  let land = () => {};
  const gate = new Promise<null>((resolve) => {
    land = () => {
      resolve(null);
    };
  });
  const router = createMemoryRouter(
    [
      {
        path: "/admin/support",
        element: (
          <PageTitleProvider>
            <PageHeader title="Messages" afterSlot />
            <AdminInbox />
          </PageTitleProvider>
        ),
        // The search navigation stays pending until the test lets it land.
        loader: ({ request }) =>
          new URL(request.url).searchParams.has("search") ? gate : null,
      },
    ],
    { initialEntries: ["/admin/support"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("link", { name: /^Owned conversation/ });
  const filters = screen.getByRole("search", { name: "Filter conversations" });
  fireEvent.change(
    within(filters).getByLabelText("Search subject or full reference"),
    { target: { value: "Needle" } },
  );
  fireEvent.submit(filters);
  fireEvent.change(within(filters).getByLabelText("Conversation type"), {
    target: { value: "presales" },
  });
  await act(async () => {
    land();
    await gate;
  });
  await waitFor(() => {
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get("search")).toBe("Needle");
    expect(params.get("kind")).toBe("presales");
    expect(params.get("state")).toBe("open");
  });
});
