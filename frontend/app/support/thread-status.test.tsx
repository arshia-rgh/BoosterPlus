import "../../tests/dialog";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { command, get } from "../identity/api";
import Inbox from "./inbox";
import type { Conversation } from "./model";
import Thread from "./thread";
import { staffTone } from "./inbox";
import { StaffSlotsContext } from "../portal/staff-slots";
import { mediaReturn } from "../admin/directory-filters";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  command: vi.fn(),
}));
vi.mock("../media/attachment", () => ({
  UploadImage: () => null,
  DownloadImage: () => null,
}));
vi.mock("./deliveries", () => ({ default: () => null }));
afterEach(() => vi.resetAllMocks());

const conversation: Conversation = {
  id: "thread",
  subject: "Status vocabulary",
  kind: "presales",
  booster_shared: false,
  order_id: "",
  linked_order_id: "",
  slug: "game",
  state: "open",
  version: 1,
  sequence: 0,
  unread: 0,
  created_at: "2026-11-11T04:00:00Z",
  updated_at: "2026-11-11T04:00:00Z",
};
function serve(current: () => Conversation) {
  vi.mocked(command).mockResolvedValue(undefined);
  vi.mocked(get).mockImplementation((path) => {
    if (path.endsWith("/forms/legacy")) return Promise.resolve({ links: [] });
    if (path.endsWith("/forms/options"))
      return Promise.resolve({
        open: true,
        booster: true,
        purposes: [],
        unavailable: [],
      });
    if (path.endsWith("/users")) return Promise.resolve({ users: [] });
    if (path.split("?")[0]?.endsWith("/conversations"))
      return Promise.resolve({ conversations: [current()], next: "" });
    if (path.includes("/messages"))
      return Promise.resolve({ messages: [], next: 0, latest: 0 });
    return Promise.resolve(current());
  });
}

const customerStates = [
  ["open", "Open", "working"],
  ["waiting", "Answered", "done"],
  ["resolved", "Closed", "closed"],
] as const;

it.each(customerStates)(
  "uses %s customer wording in the inbox",
  async (state, label, tone) => {
    serve(() => ({ ...conversation, state }));
    render(
      <MemoryRouter>
        <Inbox />
      </MemoryRouter>,
    );
    const link = (await screen.findByText(conversation.subject)).closest("a");
    if (!link) throw new Error("Conversation row link missing");
    expect(within(link).getByText(label)).toBeVisible();
    expect(within(link).getByText(label)).toHaveAttribute("data-tone", tone);
    expect(
      screen.queryByText(/Needs staff reply|Waiting for customer/),
    ).not.toBeInTheDocument();
  },
);

it.each(customerStates)(
  "keeps %s customer wording in the standalone presales conversation",
  async (state, label, tone) => {
    serve(() => ({ ...conversation, state }));
    const view = render(
      <MemoryRouter>
        <Thread conversationID="thread" />
      </MemoryRouter>,
    );
    await screen.findByRole("heading", {
      name: conversation.subject,
      level: 1,
    });
    const pill = view.container.querySelector(".conv-card-head .list-pill");
    expect(pill).toHaveTextContent(label);
    expect(pill).toHaveAttribute("data-tone", tone);
    // The Details disclosure and its facts are gone from standalone pages (card #568).
    expect(screen.queryByRole("button", { name: "Details" })).toBeNull();
    expect(view.container.querySelector(".chat-details-facts")).toBeNull();
    const rail = screen.getByRole("navigation", {
      name: "Recent conversations",
    });
    expect(within(rail).getByText("Recent conversations")).toBeVisible();
    expect(
      await within(rail).findByRole("link", { current: "page" }),
    ).toHaveTextContent(conversation.subject);
    expect(
      screen.queryByText(/Needs staff reply|Waiting for customer/),
    ).not.toBeInTheDocument();
  },
);

for (const kind of ["fulfillment", "submission"] as const) {
  it.each(customerStates)(
    `keeps %s customer wording in the embedded ${kind} header and details`,
    async (state, label) => {
      serve(() => ({
        ...conversation,
        kind,
        state,
        booster_shared: kind === "fulfillment",
      }));
      const view = render(
        <MemoryRouter>
          <Thread conversationID="thread" embedded />
        </MemoryRouter>,
      );
      await screen.findByRole("heading", { name: conversation.subject });
      expect(view.container.querySelector(".chat-state")).toHaveTextContent(
        label,
      );
      // Card #568: the embedded header's status is the list pill (§3.6).
      expect(
        view.container.querySelector(".chat-state .list-pill"),
      ).toHaveTextContent(label);
      fireEvent.click(screen.getByRole("button", { name: "Details" }));
      expect(
        view.container.querySelector(".chat-details-facts"),
      ).toHaveTextContent(`Status${label}`);
      expect(
        screen.queryByText(/Needs staff reply|Waiting for customer/),
      ).not.toBeInTheDocument();
    },
  );
}

it.each([
  ["open", "Needs staff reply", "action"],
  ["waiting", "Waiting for customer", "closed"],
  ["resolved", "Resolved", "closed"],
] as const)(
  "preserves admin %s meaning on the standalone page, with the always-visible Details & actions aside",
  async (state, label, tone) => {
    serve(() => ({
      ...conversation,
      state,
      kind: "fulfillment",
      booster_shared: true,
    }));
    const view = render(
      <MemoryRouter>
        <Thread conversationID="thread" admin />
      </MemoryRouter>,
    );
    await screen.findByRole("heading", {
      name: conversation.subject,
      level: 2,
    });
    const pill = view.container.querySelector(".conv-card-head .list-pill");
    expect(pill).toHaveTextContent(label);
    expect(pill).toHaveAttribute("data-tone", tone);
    const aside = screen.getByRole("complementary", {
      name: "Details & actions",
    });
    expect(aside).toBeVisible();
    expect(
      within(aside).getByRole("heading", { name: "Staff controls", level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Details & actions" }),
    ).toBeNull();
    expect(screen.queryByText(/Waiting for you|Answered/)).toBeNull();
  },
);

for (const embedded of [false, true]) {
  it.each(
    (
      [
        ["admin", "open", "Needs staff reply"],
        ["admin", "waiting", "Waiting for customer"],
        ["admin", "resolved", "Resolved"],
        ["booster", "open", ""],
        ["booster", "waiting", "Waiting for customer"],
        ["booster", "resolved", "Resolved"],
      ] as const
    )
      // A standalone admin page has no header disclosure (tested above).
      .filter(([viewer]) => embedded || viewer === "booster"),
  )(
    `preserves %s %s meaning in the chat header (embedded=${String(embedded)})`,
    async (viewer, state, label) => {
      const admin = viewer === "admin";
      serve(() => ({
        ...conversation,
        state,
        kind: "fulfillment",
        booster_shared: true,
      }));
      const view = render(
        <MemoryRouter>
          <Thread
            conversationID="thread"
            admin={admin}
            booster={!admin}
            embedded={embedded}
          />
        </MemoryRouter>,
      );
      await screen.findByRole("heading", { name: conversation.subject });
      const details = screen.getByRole("button", {
        name: admin ? "Details & actions" : "Details",
      });
      const room = view.container.querySelector(".chat-room");
      expect(room).not.toHaveAttribute("data-staff-details-open");
      fireEvent.click(details);
      expect(room?.hasAttribute("data-staff-details-open")).toBe(admin);
      if (label) {
        expect(view.container.querySelector(".chat-state")).toHaveTextContent(
          label,
        );
        expect(
          view.container.querySelector(".chat-details-facts"),
        ).toHaveTextContent(`Status${label}`);
      } else {
        expect(view.container.querySelector(".chat-state")).toBeNull();
        expect(
          within(
            view.container.querySelector(".chat-details-facts") as HTMLElement,
          ).queryByText("Status"),
        ).not.toBeInTheDocument();
      }
      expect(screen.queryByText("Waiting for you")).not.toBeInTheDocument();
    },
  );
}

it("updates the customer status pill without resetting the reply", async () => {
  let current = { ...conversation };
  serve(() => current);
  const view = render(
    <MemoryRouter>
      <Thread conversationID="thread" />
    </MemoryRouter>,
  );
  await screen.findByRole("heading", { name: conversation.subject });
  fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
    target: { value: "Keep my reply draft" },
  });
  expect(
    screen.queryByRole("button", { name: "Refresh conversation" }),
  ).toBeNull();
  current = { ...current, state: "waiting", version: 2 };
  // The manual refresh button is gone; a reconnect refreshes the thread.
  fireEvent(window, new Event("online"));
  await waitFor(() => {
    expect(
      view.container.querySelector(".conv-card-head .list-pill"),
    ).toHaveTextContent("Answered");
  });
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue(
    "Keep my reply draft",
  );
});

// Engineer review r1 (card #568): the standalone page still tells the
// customer whether the assigned booster can read the order chat.
it.each([
  [true, /assigned booster can read shared messages/],
  [false, /Booster sharing is paused/],
])(
  "tells the customer who can read a standalone order chat (shared %s)",
  async (shared, notice) => {
    serve(() => ({
      ...conversation,
      kind: "fulfillment",
      booster_shared: shared,
    }));
    render(
      <MemoryRouter>
        <Thread conversationID="thread" />
      </MemoryRouter>,
    );
    await screen.findByRole("heading", {
      name: conversation.subject,
      level: 1,
    });
    expect(screen.getByText(notice)).toBeVisible();
  },
);

// Engineer review r3 (card #568): staff who opened the conversation from the
// media directory get back to its filters; the rail's Inbox stays the inbox.
it("returns staff to the filtered media directory they came from", async () => {
  serve(() => conversation);
  render(
    <StaffSlotsContext value={{ mediaReturn }}>
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/admin/support/thread",
            state: { mediaSearch: "state=rejected" },
          },
        ]}
      >
        <Thread conversationID="thread" admin />
      </MemoryRouter>
    </StaffSlotsContext>,
  );
  const back = await screen.findByRole("link", { name: /Media directory/ });
  expect(back).toHaveAttribute("href", "/admin/media?state=rejected");
  expect(screen.getByRole("link", { name: /Inbox/ })).toHaveAttribute(
    "href",
    "/admin/support",
  );
});

// Engineer review r4 (card #568): a customer reading one conversation sees that
// another has a new reply; staff rails mark unread rows in their own way.
it("shows customers a visible unread count in the conversation rail", async () => {
  serve(() => conversation);
  const listed = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.split("?")[0]?.endsWith("/conversations")
      ? Promise.resolve({
          conversations: [
            conversation,
            {
              ...conversation,
              id: "other",
              subject: "Other thread",
              unread: 2,
            },
          ],
          next: "",
        })
      : (listed?.(path, ...rest) ?? Promise.resolve(null)),
  );
  render(
    <MemoryRouter>
      <Thread conversationID="thread" />
    </MemoryRouter>,
  );
  const row = await screen.findByRole("link", { name: /Other thread/ });
  const badge = row.querySelector(".conv-rail-badge");
  expect(badge).toHaveTextContent("2");
  expect(badge).toHaveAttribute("aria-hidden", "true");
  expect(row).toHaveAccessibleName(/2 unread/);
});

// Engineer review r4 (card #568): the customer profile keeps its own status
// colours; only the staff Messages list uses the board's two tones.
it("keeps the customer profile's three conversation tones", () => {
  expect(staffTone("open")).toBe("action");
  expect(staffTone("waiting")).toBe("working");
  expect(staffTone("resolved")).toBe("done");
});

// Designer review r7 (card #568): stacked above the chat, the rail keeps the
// board's three rows plus the current conversation, and links to the list.
it("marks rail rows past the board's count, keeping the current one", async () => {
  serve(() => conversation);
  const listed = vi.mocked(get).getMockImplementation();
  const others = Array.from({ length: 5 }, (_, index) => ({
    ...conversation,
    id: "other-" + String(index),
    subject: "Other " + String(index),
  }));
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path.split("?")[0]?.endsWith("/conversations")
      ? Promise.resolve({
          conversations: [...others, conversation],
          next: "",
        })
      : (listed?.(path, ...rest) ?? Promise.resolve(null)),
  );
  render(
    <MemoryRouter>
      <Thread conversationID="thread" />
    </MemoryRouter>,
  );
  const current = await screen.findByRole("link", {
    name: /Status vocabulary/,
    current: "page",
  });
  const rail = current.closest("nav") as HTMLElement;
  const kept = [...rail.querySelectorAll(".conv-rail-row")]
    .filter((row) => !row.hasAttribute("data-overflow"))
    .map((row) => row.querySelector(".conv-rail-subject")?.textContent);
  expect(kept).toEqual(["Other 0", "Other 1", "Status vocabulary"]);
  expect(
    within(rail).getByRole("link", { name: "All conversations" }),
  ).toHaveAttribute("href", "/support");
});

// Engineer review r9 (card #568): "Conversation started" names the day it
// began; a first message on a later day still gets its own day divider.
it.each([
  ["a later day", "2026-12-01T12:00:00Z", 2],
  ["the same day", "2026-12-05T09:00:00Z", 1],
] as const)(
  "gives a first message on %s the right day divider",
  async (_, created, dividers) => {
    const thread = { ...conversation, created_at: created };
    serve(() => thread);
    const listed = vi.mocked(get).getMockImplementation();
    vi.mocked(get).mockImplementation((path, ...rest) =>
      path.includes("/messages")
        ? Promise.resolve({
            messages: [
              {
                purpose: "message",
                id: "first",
                sequence: 1,
                sender_label: "You",
                sender_role: "customer",
                mine: true,
                visibility: "public",
                body: "First message",
                created_at: "2026-12-05T12:00:00Z",
              },
            ],
            next: 0,
            latest: 1,
          })
        : (listed?.(path, ...rest) ?? Promise.resolve(null)),
    );
    const view = render(
      <MemoryRouter>
        <Thread conversationID="thread" />
      </MemoryRouter>,
    );
    await screen.findByText("First message");
    const days = [...view.container.querySelectorAll(".chat-day")].map(
      (node) => node.textContent,
    );
    expect(days).toHaveLength(dividers);
    expect(days[0]).toMatch(/^Conversation started · /);
    if (dividers === 2) {
      expect(days[0]).toMatch(/1 Dec/);
      expect(days[1]).toMatch(/5 Dec/);
    }
  },
);
