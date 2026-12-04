import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LatestUpdate, StatusChange } from "./latest-update";
import {
  activitySentence,
  explanation,
  latestUpdate,
  whoLabel,
  type OrderUpdate,
} from "./order-activity";
import { OrderStatusBanner } from "./order-status-banner";
import { OrderTimeline } from "./order-timeline";
import { formatRelative } from "../ui/format";
import type { OrderEvent } from "./model";
import type { OrderActivity } from "./order-work";

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});
const update: OrderUpdate = {
  action: "hold",
  from: "queued",
  to: "on_hold",
  note: "Waiting for the customer.",
  byKind: "booster",
  byLabel: "Alex",
  at: "2026-11-06T14:32:00Z",
};
const event = (changes: Partial<OrderEvent>): OrderEvent => ({
  id: "event",
  version: 1,
  action: "progress",
  message: "",
  actor_role: "booster",
  actor_kind: "booster",
  actor_label: "Alex",
  created_at: "2026-11-06T10:00:00Z",
  ...changes,
});
const activity = (events: OrderEvent[]): OrderActivity => ({
  events,
  loading: false,
  error: null,
  reload: vi.fn(),
});

it("shows From and To as text, the note and who changed it", () => {
  vi.useFakeTimers({ now: new Date("2026-11-06T14:35:00Z") });
  render(<LatestUpdate update={update} viewer="customer" orderID="order" />);
  const section = screen.getByRole("region", { name: "Latest update" });
  expect(section).toHaveTextContent("In queue→On hold");
  expect(section).toHaveTextContent("Status changed from In queue to On hold.");
  expect(section).toHaveTextContent("Waiting for the customer.");
  expect(section).toHaveTextContent("By Alex (booster)");
  expect(section).toHaveTextContent("3 min ago");
  const time = section.querySelector("time");
  expect(time?.title).toBeTruthy();
  expect(time).toHaveAccessibleName(time?.title);
});

it("tags an update New only until it has been viewed", () => {
  const first = render(
    <LatestUpdate update={update} viewer="customer" orderID="order" />,
  );
  expect(screen.getByText("New")).toBeVisible();
  first.unmount();
  const second = render(
    <LatestUpdate update={update} viewer="customer" orderID="order" />,
  );
  expect(screen.queryByText("New")).not.toBeInTheDocument();
  second.rerender(
    <LatestUpdate
      update={{ ...update, at: "2026-11-06T15:00:00Z" }}
      viewer="customer"
      orderID="order"
    />,
  );
  expect(screen.getByText("New")).toBeVisible();
});

it("does not tag your own update New, and calls it yours", () => {
  render(<LatestUpdate update={update} viewer="booster" orderID="order" />);
  expect(screen.queryByText("New")).not.toBeInTheDocument();
  const actor = screen.getByText("You", { selector: "bdi" });
  expect(actor).toBeVisible();
  expect(actor.parentElement).toHaveTextContent(/^By You/);
});

it("survives a browser that refuses storage", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("Blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("Blocked");
  });
  render(<LatestUpdate update={update} viewer="customer" orderID="order" />);
  expect(screen.getByText("New")).toBeVisible();
  vi.restoreAllMocks();
});

it("shows only the sentence when replay can't settle From and To", () => {
  render(
    <LatestUpdate
      update={{ ...update, action: "progress", from: undefined, to: undefined }}
      viewer="admin"
      orderID="order"
      progress={42}
    />,
  );
  expect(screen.getByText("Progress updated: 42%")).toBeVisible();
  expect(screen.queryByText("In queue")).not.toBeInTheDocument();
});

it("renders chips with text as well as colour for any state", () => {
  render(<StatusChange from="in_progress" to="completed" />);
  expect(screen.getByText("In progress")).toHaveAttribute(
    "data-state",
    "in_progress",
  );
  expect(screen.getByText("Completed")).toBeVisible();
});

it("names the viewer, the booster and support correctly", () => {
  expect(whoLabel("customer", "customer", "Customer")).toBe("You");
  expect(whoLabel("admin", "customer", "Customer")).toBe("Customer");
  expect(whoLabel("customer", "booster", "Alex")).toBe("Alex (booster)");
  expect(whoLabel("customer", "booster", "Assigned booster")).toBe(
    "Assigned booster",
  );
  expect(whoLabel("booster", "booster", "Alex")).toBe("You");
  expect(whoLabel("customer", "support", "PLAYORA support")).toBe(
    "PLAYORA support",
  );
  expect(whoLabel("booster", "support", "PLAYORA support")).toBe(
    "PLAYORA support",
  );
  expect(whoLabel("admin", "support", "Sam")).toBe("Sam (support)");
  expect(whoLabel("admin", "system", "PLAYORA")).toBe("PLAYORA");
});

it("counts time in plain words under 24 hours only (R-006)", () => {
  const now = Date.parse("2026-11-06T14:32:00Z");
  expect(formatRelative("2026-11-06T14:31:50Z", now)).toBe("just now");
  expect(formatRelative("2026-11-06T14:29:00Z", now)).toBe("3 min ago");
  expect(formatRelative("2026-11-06T11:32:00Z", now)).toBe("3 h ago");
  expect(formatRelative("2026-11-05T14:32:00Z", now)).toBeNull();
  expect(formatRelative("2026-11-07T14:32:00Z", now)).toBeNull();
});

it("gives a relative time its absolute time as title and name", () => {
  vi.useFakeTimers({ now: new Date("2026-11-06T14:35:00Z") });
  render(<LatestUpdate update={update} viewer="customer" orderID="order" />);
  const time = screen.getByText("3 min ago");
  expect(time.tagName).toBe("TIME");
  expect(time).toHaveAttribute(
    "title",
    expect.stringMatching(/^6 Nov, \d\d:\d\d$/),
  );
  expect(time).toHaveAttribute("aria-label", time.getAttribute("title"));
});

it("maps every action to a sentence, with a fallback", () => {
  expect(activitySentence("reassigned")).toBe("Booster changed");
  expect(activitySentence("return_completion")).toBe("Sent back for more work");
  expect(activitySentence("something_new_v2")).toBe("Order updated");
});

it.each(["review_hold", "payment_reversed", "case_opened", "case_updated"])(
  "never tells a booster why work paused: %s",
  (action) => {
    expect(activitySentence(action, "booster")).toBe("Paused for review");
  },
);
it("keeps the plain sentences for customers and staff", () => {
  expect(activitySentence("case_resolved", "booster")).toBe("Review finished");
  expect(activitySentence("payment_reversed", "admin")).toBe(
    "Payment reversed",
  );
  expect(activitySentence("review_hold", "customer")).toBe("Paused for review");
  expect(activitySentence("review_finished", "booster")).toBe(
    "Review finished",
  );
});
it("renders the neutral sentence in a booster's latest update", () => {
  render(
    <LatestUpdate
      update={{
        ...update,
        action: "payment_reversed",
        from: undefined,
        to: undefined,
      }}
      viewer="booster"
      orderID="order"
    />,
  );
  expect(screen.getByText("Paused for review")).toBeVisible();
  expect(screen.queryByText(/Payment reversed/)).not.toBeInTheDocument();
});

it("prefers whichever update is newer", () => {
  const change = {
    action: "hold",
    note: "Paused",
    by_kind: "support" as const,
    by_label: "PLAYORA support",
    at: "2026-11-06T12:00:00Z",
  };
  expect(latestUpdate(change, [event({})])?.action).toBe("hold");
  expect(
    latestUpdate(change, [
      event({ action: "case_opened", created_at: "2026-11-06T13:00:00Z" }),
    ])?.action,
  ).toBe("case_opened");
  expect(latestUpdate(undefined, [])).toBeNull();
});

it("finds the explanation that belongs to the state", () => {
  const events = [
    event({ action: "created", message: "Order created." }),
    event({ action: "clarify", message: "Which server?", actor_label: "Sam" }),
    event({ action: "revised", message: "" }),
  ];
  expect(explanation("needs_information", events)).toEqual({
    message: "Which server?",
    by: "Sam",
  });
  expect(explanation("rejected", [events[0] as OrderEvent])).toBeNull();
});

it("lists newest first, five at a time, with status changes standing out", () => {
  const events = Array.from({ length: 7 }, (_, index) =>
    event({
      id: String(index),
      version: index + 1,
      action: index === 6 ? "hold" : "progress",
      message: `Note ${String(index)}`,
      created_at: `2026-11-06T1${String(index)}:00:00Z`,
      ...(index === 6 ? { from_state: "queued", to_state: "on_hold" } : {}),
    }),
  );
  render(<OrderTimeline activity={activity(events)} viewer="customer" />);
  const list = screen.getByRole("list");
  const items = within(list).getAllByRole("listitem");
  expect(items).toHaveLength(5);
  expect(items[0]).toHaveTextContent("Status changed: In queue → On hold");
  expect(items[0]).toHaveTextContent("Note 6");
  expect(items[1]).toHaveTextContent("Progress updated: Note 5");
  fireEvent.click(screen.getByRole("button", { name: "Show earlier" }));
  expect(within(list).getAllByRole("listitem")).toHaveLength(7);
  expect(
    screen.queryByRole("button", { name: "Show earlier" }),
  ).not.toBeInTheDocument();
});

it("reads ID changes as the server's sentence, never a raw action", () => {
  render(
    <OrderTimeline
      activity={activity([
        event({
          action: "handoff_updated",
          message: "Details updated: MLBB User ID.",
          actor_kind: "customer",
          actor_label: "Customer",
        }),
      ])}
      viewer="admin"
    />,
  );
  expect(screen.getByText("Details updated: MLBB User ID.")).toBeVisible();
  expect(screen.queryByText(/handoff/i)).not.toBeInTheDocument();
});

it("banner: one primary action, a filled chip for your turn and a blocked edge", () => {
  const { container } = render(
    <MemoryRouter initialEntries={["/orders/one?section=help&channel=support"]}>
      <OrderStatusBanner
        clarity={{
          chip: "Your turn",
          headline: "Add your Zone ID.",
          reason: "Your booster can't start without them.",
          action: {
            label: "Add details",
            section: "progress",
            focus: "order-game-id",
          },
          blocked: true,
        }}
        viewer="customer"
        orderID="one"
        update={null}
      />
    </MemoryRouter>,
  );
  const banner = screen.getByRole("region", { name: "Order status" });
  expect(banner).toHaveAttribute("data-blocked", "true");
  expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
    "Add your Zone ID.",
  );
  // Round 8 (F3): the customer's banner has no chip; the pill by the h1
  // states whose move it is.
  expect(screen.queryByText("Your turn")).toBeNull();
  // Earlier channel and form params never leak into another section's link.
  expect(screen.getByRole("link", { name: "Add details" })).toHaveAttribute(
    "href",
    "/orders/one/progress",
  );
  expect(container.querySelectorAll("a.button")).toHaveLength(1);
});

it("banner: a staff decision's way in is an edit entry, hidden on an admin phone (round 14, S2)", () => {
  const banner = (edit?: boolean) =>
    render(
      <MemoryRouter initialEntries={["/admin/orders/one"]}>
        <OrderStatusBanner
          clarity={{
            chip: "Your turn",
            headline: "New request to price.",
            reason: "The customer is waiting.",
            action: {
              label: "Prepare quote",
              section: "quote",
              ...(edit ? { edit } : {}),
            },
            blocked: false,
          }}
          viewer="admin"
          orderID="one"
          update={null}
        />
      </MemoryRouter>,
    ).container;
  expect(
    banner(true).querySelector(".order-status-action[data-edit-entry]"),
  ).not.toBeNull();
  expect(
    banner().querySelector(".order-status-action[data-edit-entry]"),
  ).toBeNull();
});

it("banner: staff see the turn chip; other turns are outlined, with no button when none is needed", () => {
  const { rerender } = render(
    <MemoryRouter>
      <OrderStatusBanner
        clarity={{
          chip: "Your turn",
          headline: "Assign a booster.",
          reason: "",
          blocked: false,
        }}
        viewer="admin"
        orderID="one"
        update={null}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Your turn")).toHaveAttribute("data-mine", "true");
  rerender(
    <MemoryRouter>
      <OrderStatusBanner
        clarity={{
          chip: "Customer's turn",
          headline: "Nothing to do until the customer pays.",
          reason: "",
          blocked: true,
        }}
        viewer="admin"
        orderID="one"
        update={null}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText("Customer's turn")).not.toHaveAttribute("data-mine");
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

it("banner: the sign-in link carries the agreed chat parameters", () => {
  render(
    <MemoryRouter initialEntries={["/admin/orders/one"]}>
      <OrderStatusBanner
        clarity={{
          chip: "Your turn",
          headline: "The booster needs game sign-in.",
          reason: "",
          action: {
            label: "Send sign-in form",
            section: "messages",
            params: { channel: "coordination", form: "game_access" },
          },
          blocked: true,
        }}
        viewer="admin"
        orderID="one"
        update={null}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("link", { name: "Send sign-in form" }),
  ).toHaveAttribute(
    "href",
    "/admin/orders/one?section=messages&channel=coordination&form=game_access",
  );
});

it("staff banner chip only names a turn, never repeats the status (round 9, G7)", () => {
  for (const chip of ["Finished", "Closed", "Paused", "In progress"] as const) {
    const { unmount } = render(
      <MemoryRouter>
        <OrderStatusBanner
          clarity={{ chip, headline: "Status.", reason: "", blocked: false }}
          viewer="admin"
          orderID="one"
          update={null}
        />
      </MemoryRouter>,
    );
    expect(screen.queryByText(chip)).toBeNull();
    unmount();
  }
});

it("banner: its action steps back to secondary on the section it leads to (Y6)", () => {
  const banner = (entry: string) =>
    render(
      <MemoryRouter initialEntries={[entry]}>
        <OrderStatusBanner
          clarity={{
            chip: "Your turn",
            headline: "Work is paused.",
            reason: "",
            action: { label: "Resume work", section: "fulfillment" },
            blocked: false,
          }}
          viewer="admin"
          orderID="one"
          update={null}
        />
      </MemoryRouter>,
    ).container.querySelector(".order-status-action a");
  // Elsewhere it is the record's one primary.
  expect(banner("/admin/orders/one")).toHaveAttribute("class", "button");
  // On the Work section, that section's own control is the primary.
  expect(banner("/admin/orders/one?section=fulfillment")).toHaveAttribute(
    "class",
    "button secondary",
  );
});

it("banner: on a staff record's working section, a link elsewhere steps back but a decision stays primary (Y6)", () => {
  const banner = (entry: string, edit: boolean) =>
    render(
      <MemoryRouter initialEntries={[entry]}>
        <OrderStatusBanner
          clarity={{
            chip: "Your turn",
            headline: "Waiting on you.",
            reason: "",
            action: edit
              ? { label: "Prepare quote", section: "quote", edit: true }
              : { label: "Message customer", section: "messages" },
            blocked: false,
          }}
          viewer="admin"
          orderID="one"
          update={null}
        />
      </MemoryRouter>,
    ).container.querySelector(".order-status-action a");
  // A link elsewhere: primary on Overview, secondary on the Quote section.
  expect(banner("/admin/orders/one", false)).toHaveAttribute("class", "button");
  expect(banner("/admin/orders/one?section=quote", false)).toHaveAttribute(
    "class",
    "button secondary",
  );
  // A decision stays the primary on another section (Request).
  expect(banner("/admin/orders/one?section=request", true)).toHaveAttribute(
    "class",
    "button",
  );
});
