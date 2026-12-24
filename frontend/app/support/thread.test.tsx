import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { APIError, command, get, post } from "../identity/api";
import { detailSchema } from "../orders/model";
import {
  OwnedPageTitle,
  PageHeader,
  PageTitleProvider,
} from "../ui/page-header";
import OrderMessages from "./order-messages";
import Thread from "./thread";
import { CustomerLink } from "../admin/customer-link";
import { ConnectionNotice } from "../ui/connection-notice";
import { setConnection } from "../ui/connection-notice-store";
import { StaffSlotsContext } from "../portal/staff-slots";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Conversation } from "./model";
import { composerAudience, readingPosition, type Message } from "./chat-state";

/**
 * The standalone page has no "Refresh conversation" button (card #568): a
 * reconnect asks again, and a failure is mentioned after about eight seconds.
 * Callers run with fake timers.
 */
async function refreshConversation() {
  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();
  });
}
/** Embedded chats keep "Refresh conversation" in the Details disclosure. */
function refreshFromDetails() {
  const details = screen.getByRole("button", { name: /^Details/ });
  if (details.getAttribute("aria-expanded") !== "true")
    fireEvent.click(details);
  fireEvent.click(screen.getByRole("button", { name: "Refresh conversation" }));
}
async function waitPastTroubleDelay() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(8100);
  });
}
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
  command: vi.fn(),
}));
vi.mock("../media/attachment", () => ({
  UploadImage: () => null,
  DownloadImage: () => null,
}));
beforeEach(() => {
  // Reading anchors live in module memory; each test starts with none.
  window.dispatchEvent(
    new CustomEvent("boosterplus:session-changed", {
      detail: { portal: "customer" },
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
const orderFixture = {
  order: {
    id: "order",
    version: 2,
    kind: "custom",
    state: "in_progress",
    slug: "game",
    service: "boost",
    package: "",
    variant: "",
    game_name: "Game",
    created_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-06T10:00:00Z",
  },
  offer: {
    id: "release",
    game_id: "game",
    slug: "game",
    version: 1,
    paused: false,
    created_at: "2026-11-01T10:00:00Z",
    configuration: emptyConfiguration("Game"),
  },
  answers: {},
  coupon_code: "",
  estimate: {
    release_id: "release",
    version: 1,
    evaluator: "manual-review-v1",
    expires_at: "2099-01-01T00:00:00Z",
    outcome: "manual_review",
    currency: "",
    amount_minor: "0",
    answers: {},
    lines: [],
    issues: [],
  },
};
it("keeps messages and drafts through an outage, and hides everything once access is denied", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const conversation: Conversation = {
    id: "thread",
    subject: "Private review",
    kind: "submission",
    submission_id: "submission",
    booster_shared: false,
    order_id: "",
    linked_order_id: "",
    slug: "game",
    state: "open",
    version: 1,
    sequence: 0,
    unread: 0,
    updated_at: "2026-09-10T00:00:00Z",
    created_at: "2026-09-10T00:00:00Z",
  };
  let connected = false,
    revoked = false;
  const refusal = new APIError("Access ended");
  refusal.status = 403;
  vi.mocked(get).mockImplementation((path) => {
    if (path.endsWith("/forms/legacy")) return Promise.resolve({ links: [] });
    if (revoked) return Promise.reject(refusal);
    if (!connected) return Promise.reject(new Error("Offline"));
    if (path === "/conversations")
      return Promise.resolve({ conversations: [], next: "" });
    if (path.includes("/messages"))
      return Promise.resolve({ messages: [], next: 0, latest: 0 });
    return Promise.resolve(conversation);
  });
  const view = render(
    <MemoryRouter>
      <Thread />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Retry conversation access" });
  expect(
    screen.queryByRole("heading", { name: "Private review" }),
  ).not.toBeInTheDocument();
  connected = true;
  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();
  });
  expect(
    await screen.findByRole("heading", { name: "Private review" }),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
    target: { value: "Keep my private draft" },
  });
  connected = false;
  await refreshConversation();
  expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
  await waitPastTroubleDelay();
  await screen.findByText("Connection lost. Your draft is safe.");
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue(
    "Keep my private draft",
  );
  expect(screen.getByLabelText("Message", { exact: true })).toBeEnabled();
  connected = true;
  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Message", { exact: true })).toBeEnabled();
  });
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue(
    "Keep my private draft",
  );
  await waitFor(() => {
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
  });
  revoked = true;
  await refreshConversation();
  await waitFor(() => {
    expect(
      screen.queryByRole("heading", { name: "Private review" }),
    ).not.toBeInTheDocument();
  });
  expect(
    screen.queryByDisplayValue("Keep my private draft"),
  ).not.toBeInTheDocument();
  const retry = screen.getByRole("button", {
    name: "Retry conversation access",
  });
  fireEvent.click(retry);
  expect(
    screen.queryByRole("heading", { name: "Private review" }),
  ).not.toBeInTheDocument();
  await screen.findByRole("button", { name: "Retry conversation access" });
  view.unmount();
});

it("recovers when online arrives before the initial request reports failure", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  let rejectInitial: (reason: Error) => void = () => {
    throw new Error("Initial request missing");
  };
  let waiting = true;
  const recovered = {
    id: "thread",
    subject: "Recovered pending request",
    kind: "presales",
    state: "open",
    version: 1,
    sequence: 0,
    unread: 0,
    order_id: "",
    linked_order_id: "",
    submission_id: "",
    booster_shared: false,
    slug: "",
    created_at: "2026-09-10T00:00:00Z",
    updated_at: "2026-09-10T00:00:00Z",
  };
  vi.mocked(get).mockImplementation((path) => {
    if (path.endsWith("/forms/legacy")) return Promise.resolve({ links: [] });
    if (path === "/conversations")
      return Promise.resolve({ conversations: [], next: "" });
    if (path.includes("/messages"))
      return Promise.resolve({ messages: [], next: 0, latest: 0 });
    if (waiting)
      return new Promise((_resolve, reject) => {
        rejectInitial = reject;
      });
    return Promise.resolve(recovered);
  });
  render(
    <MemoryRouter>
      <Thread />
    </MemoryRouter>,
  );
  await screen.findByText("Loading conversation…");
  waiting = false;
  await act(async () => {
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();
  });
  expect(
    await screen.findByRole("heading", { name: "Recovered pending request" }),
  ).toBeVisible();
  await act(async () => {
    rejectInitial(new Error("Late offline failure"));
    await Promise.resolve();
  });
  expect(
    screen.getByRole("heading", { name: "Recovered pending request" }),
  ).toBeVisible();
  waiting = true;
  await refreshConversation();
  waiting = false;
  await refreshConversation();
  await act(async () => {
    rejectInitial(new Error("Late stalled refresh"));
    await Promise.resolve();
  });
  await waitPastTroubleDelay();
  expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
  expect(screen.getByLabelText("Message", { exact: true })).toBeEnabled();
});

it("captures the latest reading position before an outage even when the scroll event is pending", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.mocked(command).mockResolvedValue(undefined);
  let offline = false;
  const date = "2026-09-25T10:00:00Z";
  vi.mocked(get).mockImplementation((path) => {
    if (path.endsWith("/forms/legacy")) return Promise.resolve({ links: [] });
    if (path === "/conversations")
      return Promise.resolve({ conversations: [], next: "" });
    if (offline) return Promise.reject(new Error("Offline"));
    if (path.includes("/messages"))
      return Promise.resolve({
        messages: [
          {
            id: "reading-message",
            sequence: 80,
            purpose: "message",
            body: "Keep this reading position",
            sender_role: "customer",
            sender_label: "Customer",
            visibility: "public",
            created_at: date,
          },
        ],
        next: 0,
        latest: 80,
      });
    return Promise.resolve({
      id: "thread",
      subject: "Reading recovery",
      kind: "presales",
      state: "open",
      version: 1,
      sequence: 80,
      unread: 0,
      order_id: "",
      linked_order_id: "",
      slug: "",
      booster_shared: false,
      created_at: date,
      updated_at: date,
    });
  });
  render(
    <MemoryRouter>
      <Thread />
    </MemoryRouter>,
  );
  await screen.findByText("Keep this reading position");
  const history = screen.getByRole("region", { name: "Conversation messages" });
  const bubble = screen
    .getByText("Keep this reading position")
    .closest(".message-bubble");
  if (!(bubble instanceof HTMLElement))
    throw new Error("Missing message bubble");
  Object.defineProperties(history, {
    scrollHeight: { configurable: true, value: 5000 },
    clientHeight: { configurable: true, value: 400 },
  });
  history.scrollTop = 2100;
  vi.spyOn(history, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 100, 300, 400),
  );
  vi.spyOn(bubble, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 76, 300, 100),
  );
  // Deliberately do not dispatch scroll: the response can win the browser frame.
  readingPosition("isolated-view", "", { sequence: 71, offset: 0 });
  offline = true;
  await refreshConversation();
  await waitPastTroubleDelay();
  await screen.findByText("Connection lost. Your draft is safe.");
  expect(screen.getByText("Keep this reading position")).toBeInTheDocument();
  expect(readingPosition("isolated-view", "")).toEqual({
    sequence: 80,
    offset: 24,
  });
  fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
  await waitFor(() => {
    expect(readingPosition("isolated-view", "")).toEqual({
      sequence: 80,
      offset: 24,
    });
  });
});

const shared: Conversation = {
  id: "thread",
  subject: "Order chat and proof",
  kind: "fulfillment",
  booster_shared: true,
  order_id: "order",
  linked_order_id: "",
  slug: "game",
  state: "open",
  version: 1,
  sequence: 3,
  unread: 0,
  updated_at: "2026-11-06T10:00:00Z",
  created_at: "2026-11-06T10:00:00Z",
};
function row(
  sequence: number,
  sender: {
    mine: boolean;
    sender_kind: "customer" | "booster" | "support";
    sender_label: string;
    sender_id?: string;
  },
  extra: Partial<Message> = {},
): Message {
  return {
    id: "m" + String(sequence),
    sequence,
    purpose: "message",
    body: "Body " + String(sequence),
    sender_role: sender.sender_kind === "customer" ? "customer" : "staff",
    visibility: "public",
    created_at: `2026-11-06T10:0${String(sequence)}:00Z`,
    ...sender,
    ...extra,
  };
}
function serve(
  messages: Message[],
  conversation: Conversation = shared,
  options: unknown = {
    open: true,
    booster: true,
    purposes: [],
    unavailable: [],
  },
) {
  vi.mocked(command).mockResolvedValue(undefined);
  vi.mocked(get).mockImplementation((path) => {
    if (path.endsWith("/forms/legacy")) return Promise.resolve({ links: [] });
    if (path.endsWith("/forms/options")) return Promise.resolve(options);
    if (path.endsWith("/users")) return Promise.resolve({ users: [] });
    if (path.endsWith("/conversations"))
      return Promise.resolve({ conversations: [], next: "" });
    if (path.includes("/messages")) {
      const after = /after=(\d+)/.exec(path)?.[1];
      return Promise.resolve({
        messages: messages.filter((item) => item.sequence > Number(after ?? 0)),
        next: 0,
        latest: messages.at(-1)?.sequence ?? 0,
      });
    }
    return Promise.resolve(conversation);
  });
}
const sideOf = (text: string) =>
  screen
    .getByText(text)
    .closest(".message")
    ?.classList.contains("outgoing-message")
    ? "right"
    : "left";
/** The visible header, without the decorative (aria-hidden) avatar initial. */
const headerOf = (text: string) => {
  const meta = screen
    .getByText(text)
    .closest(".message-bubble")
    ?.querySelector(".message-meta")
    ?.cloneNode(true);
  if (!(meta instanceof HTMLElement)) return "";
  meta.querySelector('.message-avatar[aria-hidden="true"]')?.remove();
  return meta.textContent;
};
const avatarOf = (text: string) =>
  screen
    .getByText(text)
    .closest(".message-bubble")
    ?.querySelector(".message-avatar");

it("puts only the viewer's own messages on the right for the customer", async () => {
  serve([
    row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    row(2, { mine: false, sender_kind: "booster", sender_label: "Alex" }),
    row(3, {
      mine: false,
      sender_kind: "support",
      sender_label: "PLAYORA support",
    }),
  ]);
  render(
    <MemoryRouter>
      <Thread embedded />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  expect(sideOf("Body 1")).toBe("right");
  expect(sideOf("Body 2")).toBe("left");
  expect(sideOf("Body 3")).toBe("left");
  expect(headerOf("Body 1")).toContain("You");
  expect(headerOf("Body 2")).toMatch(/AlexBooster/);
  expect(headerOf("Body 3")).toMatch(/^PLAYORA support\d/);
  expect(avatarOf("Body 3")).toHaveTextContent("P");
  expect(avatarOf("Body 1")).toBeFalsy();
  expect(
    screen.getByText("You, Alex (booster), PLAYORA support"),
  ).toBeVisible();
  expect(
    screen.getByText("To: Alex (booster) and PLAYORA support"),
  ).toBeVisible();
  expect(screen.queryByText("Needs staff reply")).not.toBeInTheDocument();
  expect(screen.queryByText("Staff")).not.toBeInTheDocument();
});

it.each([
  ["a customer's own page", 1, <Thread key="customer" />],
  ["a booster's own page", 1, <Thread key="booster" booster />],
  // The record's header shows it there.
  ["an order", 0, <Thread key="embedded" embedded />],
])(
  "shows the page's note once with the conversation on %s (#862)",
  async (_, count, thread) => {
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    render(
      <MemoryRouter>
        <PageTitleProvider note={<p>Not sent.</p>}>
          {count ? (
            <PageHeader title="Conversation" />
          ) : (
            <OwnedPageTitle>Order</OwnedPageTitle>
          )}
          {thread}
        </PageTitleProvider>
      </MemoryRouter>,
    );
    await screen.findByText("Body 1");
    // The conversation's subject is the page's one title by now.
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryAllByText("Not sent.")).toHaveLength(count);
  },
);

it("puts the booster's own messages right and support left for the booster", async () => {
  serve([
    row(1, { mine: false, sender_kind: "customer", sender_label: "Customer" }),
    row(2, { mine: true, sender_kind: "booster", sender_label: "Alex" }),
    row(3, {
      mine: false,
      sender_kind: "support",
      sender_label: "PLAYORA support",
    }),
  ]);
  render(
    <MemoryRouter>
      <Thread booster embedded />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  expect(sideOf("Body 1")).toBe("left");
  expect(sideOf("Body 2")).toBe("right");
  expect(sideOf("Body 3")).toBe("left");
  expect(headerOf("Body 1")).toMatch(/^Customer\d/);
  expect(headerOf("Body 2")).toContain("You");
  expect(avatarOf("Body 1")).toHaveTextContent("C");
  expect(avatarOf("Body 2")).toBeFalsy();
  expect(screen.getByText("You, Customer, PLAYORA support")).toBeVisible();
  expect(
    screen.getByText("To: the customer and PLAYORA support"),
  ).toBeVisible();
});

it("puts a booster and another admin on the left for an admin, with internal notes on the same rule", async () => {
  serve([
    row(1, { mine: false, sender_kind: "customer", sender_label: "Customer" }),
    row(2, { mine: false, sender_kind: "booster", sender_label: "Alex" }),
    row(3, { mine: false, sender_kind: "support", sender_label: "Dana" }),
    row(
      4,
      { mine: true, sender_kind: "support", sender_label: "Me" },
      { visibility: "internal" },
    ),
    row(
      5,
      { mine: false, sender_kind: "support", sender_label: "Dana" },
      { visibility: "internal" },
    ),
  ]);
  render(
    <MemoryRouter>
      <Thread admin embedded />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  expect(sideOf("Body 1")).toBe("left");
  expect(sideOf("Body 2")).toBe("left");
  expect(sideOf("Body 3")).toBe("left");
  expect(sideOf("Body 4")).toBe("right");
  expect(sideOf("Body 5")).toBe("left");
  expect(headerOf("Body 1")).toMatch(/^Customer\d/);
  expect(headerOf("Body 2")).toMatch(/AlexBooster/);
  expect(headerOf("Body 3")).toMatch(/DanaSupport/);
  expect(headerOf("Body 4")).toContain("Internal · staff only");
  expect(headerOf("Body 5")).toContain("Internal · staff only");
  expect(
    screen.getByText("To: Customer, assigned booster and PLAYORA staff"),
  ).toBeVisible();
  expect(screen.getAllByText("Needs staff reply")[0]).toBeVisible();
});

it("keeps the role chip when a customer or booster uses a support-like name (card 526)", async () => {
  serve([
    row(1, {
      mine: false,
      sender_kind: "customer",
      sender_label: "PLAYORA support",
      sender_id: "a",
    }),
    row(2, {
      mine: false,
      sender_kind: "booster",
      sender_label: "PLAYORA support",
      sender_id: "b",
    }),
    row(3, {
      mine: false,
      sender_kind: "support",
      sender_label: "PLAYORA support",
      sender_id: "c",
    }),
    row(4, {
      mine: false,
      sender_kind: "customer",
      sender_label: "Customer",
      sender_id: "d",
    }),
  ]);
  render(
    <MemoryRouter>
      <Thread admin embedded />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  expect(headerOf("Body 1")).toMatch(/^PLAYORA supportCustomer\d/);
  expect(headerOf("Body 2")).toMatch(/^PLAYORA supportBooster\d/);
  expect(headerOf("Body 3")).toMatch(/^PLAYORA support\d/);
  expect(headerOf("Body 4")).toMatch(/^Customer\d/);
  expect(
    screen
      .getByText("Body 1")
      .closest(".message-bubble")
      ?.querySelector(".message-meta strong"),
  ).toHaveAttribute("dir", "auto");
});

it("groups by sender identity, hides the repeated header and keeps it for a different person", async () => {
  serve([
    row(1, {
      mine: false,
      sender_kind: "support",
      sender_label: "Dana",
      sender_id: "a",
    }),
    row(2, {
      mine: false,
      sender_kind: "support",
      sender_label: "Dana",
      sender_id: "a",
    }),
    // Same display name, different person.
    row(3, {
      mine: false,
      sender_kind: "support",
      sender_label: "Dana",
      sender_id: "b",
    }),
    row(4, {
      mine: true,
      sender_kind: "support",
      sender_label: "Dana",
      sender_id: "c",
    }),
    row(
      5,
      {
        mine: true,
        sender_kind: "support",
        sender_label: "Dana",
        sender_id: "c",
      },
      { purpose: "proof" },
    ),
  ]);
  render(
    <MemoryRouter>
      <Thread admin embedded />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  const grouped = (text: string) =>
    screen
      .getByText(text)
      .closest(".message")
      ?.classList.contains("grouped-message");
  expect(grouped("Body 1")).toBe(false);
  expect(grouped("Body 2")).toBe(true);
  expect(headerOf("Body 2")).toBe("");
  expect(grouped("Body 3")).toBe(false);
  expect(grouped("Body 4")).toBe(false);
  // Proof always says who can see it.
  expect(grouped("Body 5")).toBe(false);
  expect(headerOf("Body 5")).toContain("Published proof");
});

it("falls back to your booster before the booster has written, and to support on private chats", () => {
  expect(
    composerAudience(
      { kind: "fulfillment", booster_shared: true },
      [],
      "customer",
    ),
  ).toBe("your booster and PLAYORA support");
  expect(
    composerAudience({ kind: "order", booster_shared: false }, [], "customer"),
  ).toBe("PLAYORA support");
  expect(
    composerAudience({ kind: "order", booster_shared: false }, [], "admin"),
  ).toBe("Customer and PLAYORA support");
});

it("shows a sent message at once, before any poll returns", async () => {
  serve([row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" })]);
  render(
    <MemoryRouter>
      <Thread embedded />
    </MemoryRouter>,
  );
  const input = await screen.findByLabelText("Message", { exact: true });
  await screen.findByText("Body 1");
  // From here every read hangs, so only the send can add this row.
  vi.mocked(get).mockReturnValue(new Promise(() => undefined));
  vi.mocked(post).mockResolvedValue(
    row(
      2,
      { mine: true, sender_kind: "customer", sender_label: "Sam" },
      { body: "Sent just now" },
    ),
  );
  fireEvent.change(input, { target: { value: "Sent just now" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText("Sent just now")).toBeVisible();
  expect(sideOf("Sent just now")).toBe("right");
});

function stubResizeObserver() {
  const notify: (() => void)[] = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        notify.push(callback);
      }
      observe() {
        return undefined;
      }
      disconnect() {
        return undefined;
      }
    },
  );
  return () => {
    notify.forEach((callback) => {
      callback();
    });
  };
}

it("keeps a pinned reader at the bottom when content grows, and leaves one who scrolled up alone", async () => {
  const grow = stubResizeObserver();
  serve([
    row(1, { mine: false, sender_kind: "booster", sender_label: "Alex" }),
  ]);
  render(
    <MemoryRouter>
      <Thread embedded />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  const history = screen.getByRole("region", { name: "Conversation messages" });
  Object.defineProperties(history, {
    scrollHeight: { configurable: true, value: 1000 },
    clientHeight: { configurable: true, value: 400 },
  });
  history.scrollTop = 600;
  fireEvent.scroll(history);
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  Object.defineProperty(history, "scrollHeight", {
    configurable: true,
    value: 1300,
  });
  grow();
  expect(history.scrollTop).toBe(1300);
  history.scrollTop = 200;
  fireEvent.scroll(history);
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  Object.defineProperty(history, "scrollHeight", {
    configurable: true,
    value: 1600,
  });
  grow();
  expect(history.scrollTop).toBe(200);
});

it("closes an open form window while the chat is hidden (#970)", async () => {
  serve([
    row(
      1,
      { mine: false, sender_kind: "support", sender_label: "PLAYORA" },
      { purpose: "form", form_id: "form" },
    ),
  ]);
  const working = vi.mocked(get).getMockImplementation();
  vi.mocked(get).mockImplementation((...request) =>
    request[0].endsWith("/forms/form")
      ? Promise.resolve({
          id: "form",
          version: 1,
          title: "Schedule",
          description: "",
          mode: "request",
          purpose: "information",
          recipient: "Customer",
          audience: "Customer and staff",
          state: "open",
          fields: [
            {
              key: "when",
              label: "When",
              kind: "text",
              secure: false,
              required: true,
            },
          ],
          answers: {},
          has_secure: false,
          can_respond: true,
          can_reveal: false,
          can_cancel: false,
          expires_at: "2099-01-01T00:00:00Z",
          answered_at: null,
        } as never)
      : (working?.(...request) as never),
  );
  const chat = (visible: boolean) => (
    <MemoryRouter>
      <Thread embedded visible={visible} />
    </MemoryRouter>
  );
  const view = render(chat(true));
  fireEvent.click(await screen.findByRole("button", { name: "Complete form" }));
  fireEvent.change(screen.getByRole("textbox", { name: /When/ }), {
    target: { value: "Evenings" },
  });
  view.rerender(chat(false));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  view.rerender(chat(true));
  expect(screen.getByRole("dialog", { name: "Schedule" })).toBeVisible();
  expect(screen.getByRole("textbox", { name: /When/ })).toHaveValue("Evenings");
});

it("marks messages read only once their box is on screen, where a page asks for that", async () => {
  let show: (on: boolean) => void = () => undefined;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
        show = (isIntersecting) => {
          notify([{ isIntersecting }]);
        };
      }
      observe = () => undefined;
      disconnect = () => undefined;
    },
  );
  serve([
    row(1, { mine: false, sender_kind: "customer", sender_label: "Sam" }),
  ]);
  const read = () =>
    vi.mocked(command).mock.calls.filter(([path]) => path.endsWith("/read"));
  render(
    <MemoryRouter>
      <Thread embedded readOnScreen />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  act(() => {
    show(false);
  });
  expect(read()).toHaveLength(0);
  act(() => {
    show(true);
  });
  expect(read()).toHaveLength(1);
});

it.each([
  ["smoothly", false],
  ["instantly under reduced motion", true],
])("brings a pinned reader to a new arrival %s", async (_name, reduced) => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduced && query.includes("reduced-motion"),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  const rows = [
    row(1, { mine: false, sender_kind: "booster", sender_label: "Alex" }),
  ];
  serve(rows);
  render(
    <MemoryRouter>
      <Thread embedded />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  const history = screen.getByRole("region", { name: "Conversation messages" });
  const scrollTo = vi.fn();
  Object.defineProperties(history, {
    scrollTo: { configurable: true, value: scrollTo },
    scrollHeight: { configurable: true, value: 900 },
  });
  scrollTo.mockClear();
  rows.push(
    row(2, { mine: false, sender_kind: "booster", sender_label: "Alex" }),
  );
  refreshFromDetails();
  await screen.findByText("Body 2");
  if (reduced) {
    expect(scrollTo).not.toHaveBeenCalled();
    expect(history.scrollTop).toBe(900);
  } else {
    expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: "smooth" });
    // A stalled or interrupted animation still ends at the newest message.
    await waitFor(() => {
      expect(history.scrollTop).toBe(900);
    });
  }
});

describe("with fake timers", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const unavailable = () =>
    Object.assign(new APIError("Busy"), { status: 503 });
  async function openForm() {
    fireEvent.click(await screen.findByRole("button", { name: /Send a form/ }));
    fireEvent.change(await screen.findByLabelText("Title"), {
      target: { value: "Draft survives" },
    });
  }
  const failReads = () => {
    vi.mocked(get).mockRejectedValue(unavailable());
  };

  it("keeps an open form through order reloads past 30 seconds", async () => {
    const order = detailSchema.parse(orderFixture);
    vi.mocked(post).mockResolvedValue({ id: "thread" });
    serve([
      row(1, {
        mine: false,
        sender_kind: "customer",
        sender_label: "Customer",
      }),
    ]);
    const view = render(
      <MemoryRouter>
        <OrderMessages detail={order} visible admin />
      </MemoryRouter>,
    );
    await openForm();
    // Each 30-second order reload hands the section a new detail object.
    for (const version of [3, 4]) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(31000);
      });
      view.rerender(
        <MemoryRouter>
          <OrderMessages
            detail={{ ...order, order: { ...order.order, version } }}
            visible
            admin
          />
        </MemoryRouter>,
      );
    }
    expect(screen.getByRole("dialog", { name: "Send a form" })).toBeVisible();
    expect(screen.getByLabelText("Title")).toHaveValue("Draft survives");
  });

  it("keeps an open form and the messages through failed polls past 30 seconds", async () => {
    serve([
      row(1, {
        mine: false,
        sender_kind: "customer",
        sender_label: "Customer",
      }),
    ]);
    render(
      <MemoryRouter>
        <Thread admin embedded />
      </MemoryRouter>,
    );
    await openForm();
    failReads();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(35000);
    });
    expect(screen.getByRole("dialog", { name: "Send a form" })).toBeVisible();
    expect(screen.getByLabelText("Title")).toHaveValue("Draft survives");
    expect(screen.getByText("Body 1")).toBeInTheDocument();
  });

  it("hides nothing on a failed poll and only mentions trouble after about eight seconds", async () => {
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    render(
      <MemoryRouter>
        <Thread embedded />
      </MemoryRouter>,
    );
    const input = await screen.findByLabelText("Message", { exact: true });
    await screen.findByText("Body 1");
    fireEvent.change(input, { target: { value: "Still typing" } });
    expect(screen.queryByText(/Live updates/)).not.toBeInTheDocument();
    failReads();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10100);
    });
    expect(screen.getByText("Body 1")).toBeVisible();
    expect(input).toBeEnabled();
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    expect(
      screen.getByText("Connection lost. Your draft is safe."),
    ).toBeVisible();
    expect(input).toHaveValue("Still typing");
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10100);
    });
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
  });

  it("shows the page's lost connection in its place, and tries both checks", async () => {
    const retry = vi.fn();
    const lost = {
      phase: "lost" as const,
      trying: false,
      tries: 0,
      closesAt: null,
      entry: false,
      retry,
      dismiss: vi.fn(),
    };
    // Before the conversation loads, the page says it.
    failReads();
    render(
      <MemoryRouter>
        <ConnectionNotice />
        <Thread embedded />
      </MemoryRouter>,
    );
    act(() => {
      setConnection(lost);
    });
    const pageNotice = () => document.querySelector(".connection-notice");
    expect(pageNotice()).toBeInTheDocument();
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    await refreshConversation();
    await screen.findByText("Body 1");
    expect(pageNotice()).toBeNull();
    expect(
      screen.getByText("Connection lost. Your draft is safe."),
    ).toBeVisible();
    vi.mocked(get).mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalled();
    act(() => {
      setConnection({ ...lost, trying: true });
    });
    const busy = screen.getByRole("button", { name: "Trying…" });
    busy.focus();
    const again = () =>
      [...document.querySelectorAll(".ui-visually-hidden[role=status]")]
        .map((region) => region.textContent)
        .join("");
    // The notice announces the first loss itself.
    await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
    expect(again()).toBe("");
    act(() => {
      setConnection({ ...lost, phase: "failed", tries: 1 });
    });
    await waitFor(() => {
      expect(again()).toBe("Connection lost. Your draft is safe.");
    });
    act(() => {
      setConnection(null);
    });
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
    expect(document.querySelector(".chat-history")).toHaveFocus();
  });

  /** Reads wait until the test answers them, as on a slow connection. */
  function slowReads() {
    const answers = vi.mocked(get).getMockImplementation();
    const waiting: (() => void)[] = [];
    vi.mocked(get).mockImplementation((...request) =>
      new Promise<void>((resolve) => waiting.push(resolve)).then(
        () => answers?.(...request) as never,
      ),
    );
    return async () => {
      await act(async () => {
        for (const go of waiting.splice(0)) go();
        await vi.advanceTimersByTimeAsync(0);
      });
    };
  }
  const draftSafe = "Connection lost. Your draft is safe.";
  /** What the page says again to a screen reader, beside the notice itself. */
  const saidAgain = async () => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60);
    });
    return [...document.querySelectorAll(".ui-visually-hidden[role=status]")]
      .map((region) => region.textContent)
      .join("");
  };
  const pageLost = {
    phase: "lost" as const,
    trying: false,
    tries: 0,
    closesAt: null as number | null,
    entry: false,
    retry: vi.fn(),
    dismiss: vi.fn(),
  };
  it.each([
    ["customer", <Thread key="customer" />, null, draftSafe],
    [
      "booster",
      <Thread key="booster" booster />,
      Date.parse("2026-12-24T12:30:00Z"),
      /^Connection lost\. Reconnect by /,
    ],
    [
      "staff",
      <Thread key="staff" admin />,
      Date.parse("2026-12-24T12:30:00Z"),
      /^Connection lost\. Reconnect by /,
    ],
  ])(
    "keeps a %s chat's button on Trying… until the chat itself is back",
    async (_, chat, closesAt, words) => {
      serve([
        row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
      ]);
      const lost = { ...pageLost, closesAt };
      render(<MemoryRouter>{chat}</MemoryRouter>);
      await screen.findByText("Body 1");
      act(() => {
        setConnection(lost);
      });
      const said = screen.getByText(words).textContent;
      const answer = slowReads();
      screen.getByRole("button", { name: "Reconnect" }).focus();
      fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
      act(() => {
        setConnection({ ...lost, trying: true });
      });
      expect(screen.getByRole("button", { name: "Trying…" })).toBeVisible();
      // The sign-in check is back first; the chat needs two answers more.
      act(() => {
        setConnection({ ...lost, phase: "back" as const });
      });
      for (let step = 0; step < 2; step++) {
        expect(screen.getByRole("button", { name: "Trying…" })).toBeVisible();
        expect(screen.getByText(said)).toBeVisible();
        await answer();
      }
      expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
      expect(document.querySelector(".chat-history")).toHaveFocus();
      act(() => {
        setConnection(null);
      });
    },
  );

  it.each([
    ["customer", <Thread key="customer" />],
    ["booster", <Thread key="booster" booster />],
    ["staff", <Thread key="staff" admin />],
  ])(
    "gives a %s chat its button back when only the chat keeps failing",
    async (_, chat) => {
      serve([
        row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
      ]);
      render(<MemoryRouter>{chat}</MemoryRouter>);
      await screen.findByText("Body 1");
      failReads();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10100);
      });
      await waitPastTroubleDelay();
      const answer = slowReads();
      for (let round = 0; round < 2; round++) {
        fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
        expect(screen.getByRole("button", { name: "Trying…" })).toBeVisible();
        expect(await saidAgain()).toBe("");
        await answer();
        expect(screen.getByRole("button", { name: "Reconnect" })).toBeVisible();
        expect(await saidAgain()).toBe(draftSafe);
      }
    },
  );

  it("waits for the slower sign-in check too, and says a failed try once", async () => {
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    const lost = { ...pageLost, closesAt: Date.parse("2026-12-24T12:30:00Z") };
    render(
      <MemoryRouter>
        <Thread admin />
      </MemoryRouter>,
    );
    await screen.findByText("Body 1");
    act(() => {
      setConnection(lost);
    });
    const words = screen.getByText(/Reconnect by /).textContent;
    // The chat fails first, then the sign-in check: one failed try.
    failReads();
    const answer = slowReads();
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
    act(() => {
      setConnection({ ...lost, trying: true });
    });
    await answer();
    expect(screen.getByRole("button", { name: "Trying…" })).toBeVisible();
    expect(await saidAgain()).toBe("");
    act(() => {
      setConnection({ ...lost, phase: "failed" as const, tries: 1 });
    });
    expect(screen.getByRole("button", { name: "Reconnect" })).toBeVisible();
    expect(await saidAgain()).toBe(words);
    // The page is back by itself: the notice says its new words, nothing else.
    act(() => {
      setConnection(null);
    });
    expect(screen.getByText(draftSafe)).toBeVisible();
    expect(await saidAgain()).toBe("");
    // The words of that failed try return by themselves: no second time either.
    act(() => {
      setConnection({ ...lost, phase: "failed" as const, tries: 1 });
    });
    expect(screen.getByText(words)).toBeVisible();
    expect(await saidAgain()).toBe("");
  });

  it.each([
    ["is back", true],
    ["still fails", false],
  ])(
    "ends a try pressed with Enter only when the key is up: the chat %s",
    async (_, works) => {
      serve([
        row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
      ]);
      render(
        <MemoryRouter>
          <Thread embedded />
        </MemoryRouter>,
      );
      await screen.findByText("Body 1");
      act(() => {
        setConnection(pageLost);
      });
      if (!works) failReads();
      const button = screen.getByRole("button", { name: "Reconnect" });
      fireEvent.keyDown(button, { key: "Enter" });
      fireEvent.click(button);
      // The page's answers wait for the key as well, so none is here yet.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByRole("button", { name: "Trying…" })).toBeVisible();
      expect(await saidAgain()).toBe("");
      act(() => {
        setConnection(null);
      });
      fireEvent.keyUp(button, { key: "Enter" });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(await saidAgain()).toBe(works ? "" : draftSafe);
      expect(screen.queryAllByText(draftSafe)).toHaveLength(works ? 0 : 2);
    },
  );

  it("doesn't end a try with a read that failed while the button went down", async () => {
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    render(
      <MemoryRouter>
        <Thread embedded />
      </MemoryRouter>,
    );
    await screen.findByText("Body 1");
    act(() => {
      setConnection(pageLost);
    });
    failReads();
    const button = screen.getByRole("button", { name: "Reconnect" });
    fireEvent.pointerDown(button);
    await refreshConversation();
    const answer = slowReads();
    fireEvent.pointerUp(button);
    fireEvent.click(button);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    act(() => {
      setConnection(null);
    });
    expect(screen.getByRole("button", { name: "Trying…" })).toBeVisible();
    await answer();
    expect(screen.getByRole("button", { name: "Reconnect" })).toBeVisible();
  });

  it("forgets a try that lost access, so the chat returns without a notice", async () => {
    const rows = [
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ];
    serve(rows);
    render(
      <MemoryRouter>
        <Thread embedded />
      </MemoryRouter>,
    );
    await screen.findByText("Body 1");
    act(() => {
      setConnection(pageLost);
    });
    vi.mocked(get).mockRejectedValue(
      Object.assign(new APIError("Access ended"), { status: 403 }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
    act(() => {
      setConnection(null);
    });
    const again = await screen.findByRole("button", {
      name: "Retry conversation access",
    });
    serve(rows);
    fireEvent.keyDown(again, { key: "Enter" });
    fireEvent.click(again);
    await screen.findByText("Body 1");
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
    fireEvent.keyUp(document.body, { key: "Enter" });
  });

  it.each(["another read takes over", "the section is hidden for a while"])(
    "keeps the notice of a chat that still fails when %s",
    async (what) => {
      serve([
        row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
      ]);
      const chat = (visible: boolean) => (
        <MemoryRouter>
          <Thread embedded visible={visible} />
        </MemoryRouter>
      );
      const view = render(chat(true));
      await screen.findByText("Body 1");
      act(() => {
        setConnection(pageLost);
      });
      // Only the messages fail; the conversation itself answers.
      const working = vi.mocked(get).getMockImplementation();
      vi.mocked(get).mockImplementation((...request) =>
        request[0].includes("/messages")
          ? Promise.reject(unavailable())
          : (working?.(...request) as never),
      );
      const answer = slowReads();
      fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));
      act(() => {
        setConnection(null);
      });
      if (what.startsWith("another")) await refreshConversation();
      else {
        view.rerender(chat(false));
        await answer();
        view.rerender(chat(true));
        await act(async () => {
          await vi.advanceTimersByTimeAsync(0);
        });
      }
      expect(screen.getByRole("button", { name: "Trying…" })).toBeVisible();
      await answer();
      await answer();
      expect(screen.getByRole("button", { name: "Reconnect" })).toBeVisible();
      expect(screen.getByText(draftSafe)).toBeVisible();
    },
  );

  it("shows no connection notice when Details refreshes a working chat", async () => {
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    render(
      <MemoryRouter>
        <Thread embedded />
      </MemoryRouter>,
    );
    await screen.findByText("Body 1");
    const answer = slowReads();
    refreshFromDetails();
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
    await answer();
    await answer();
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
  });

  it("clears a single failed poll quietly with one quick retry", async () => {
    serve([
      row(1, { mine: true, sender_kind: "customer", sender_label: "Sam" }),
    ]);
    render(
      <MemoryRouter>
        <Thread embedded />
      </MemoryRouter>,
    );
    await screen.findByText("Body 1");
    vi.mocked(get).mockRejectedValueOnce(unavailable());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10100);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000);
    });
    expect(screen.queryByText(/Connection lost/)).not.toBeInTheDocument();
  });

  it("wipes the messages, the form and every draft when access is lost", async () => {
    serve([
      row(1, {
        mine: false,
        sender_kind: "customer",
        sender_label: "Customer",
      }),
    ]);
    render(
      <MemoryRouter>
        <Thread admin embedded />
      </MemoryRouter>,
    );
    await openForm();
    fireEvent.change(screen.getByLabelText("Message", { exact: true }), {
      target: { value: "Private draft" },
    });
    vi.mocked(get).mockRejectedValue(
      Object.assign(new APIError("Forbidden"), { status: 403 }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10100);
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Body 1")).not.toBeInTheDocument();
    expect(
      screen.queryByDisplayValue("Draft survives"),
    ).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue("Private draft")).not.toBeInTheDocument();
    expect(
      screen.getByText("Conversation access is unavailable."),
    ).toBeVisible();
  });
});

it("translates the most recent screen-reader announcement without another arrival or read", async () => {
  const resources = await loadResources("ar", ["support"]);
  const arabic = createTranslator("ar", resources, "support");
  const viewFor = (locale: "ar" | "en") => (
    <I18nProvider locale={locale} resources={resources}>
      <MemoryRouter>
        <Thread embedded />
      </MemoryRouter>
    </I18nProvider>
  );
  const sender = {
    mine: false,
    sender_kind: "booster" as const,
    sender_label: "Alex",
  };
  const rows = [row(1, sender)];
  serve(rows);
  const view = render(viewFor("en"));
  await screen.findByText("Body 1");
  rows.push(row(2, sender), row(3, sender));
  refreshFromDetails();
  const notice = await screen.findByText(
    "2 new messages in this conversation.",
  );
  expect(notice).toHaveAttribute("role", "status");
  const readCount = vi.mocked(command).mock.calls.length;
  view.rerender(viewFor("ar"));
  expect(notice).toHaveTextContent(
    arabic("thread.added", {
      count: 2,
      countLabel: new Intl.NumberFormat("ar").format(2),
    }),
  );
  expect(command).toHaveBeenCalledTimes(readCount);
  expect(screen.getByText("Body 3")).toBeVisible();
});

it("links the customer's name to their profile in the staff header only (#527)", async () => {
  const thread = {
    ...shared,
    customer_id: "cust-1",
    customer_name: "Pat Buyer",
  };
  serve(
    [row(1, { mine: false, sender_kind: "customer", sender_label: "Pat" })],
    thread,
  );
  const view = render(
    <StaffSlotsContext value={{ CustomerLink }}>
      <MemoryRouter>
        <Thread admin embedded />
      </MemoryRouter>
    </StaffSlotsContext>,
  );
  expect(
    await screen.findByRole("link", { name: "Pat Buyer" }),
  ).toHaveAttribute("href", "/admin/customers/cust-1");
  view.unmount();
  // The customer's own view has no staff slot and never shows the link.
  serve(
    [row(1, { mine: true, sender_kind: "customer", sender_label: "Pat" })],
    thread,
  );
  render(
    <MemoryRouter>
      <Thread />
    </MemoryRouter>,
  );
  await screen.findByText("Body 1");
  expect(screen.queryByRole("link", { name: "Pat Buyer" })).toBeNull();
});
