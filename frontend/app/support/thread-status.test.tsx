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
  ["open", "With support"],
  ["waiting", "Waiting for you"],
  ["resolved", "Resolved"],
] as const;

it.each(customerStates)(
  "uses %s customer wording in the inbox",
  async (state, label) => {
    serve(() => ({ ...conversation, state }));
    render(
      <MemoryRouter>
        <Inbox />
      </MemoryRouter>,
    );
    const link = (await screen.findByText(conversation.subject)).closest("a");
    if (!link) throw new Error("Conversation row link missing");
    expect(within(link).getByText(label)).toBeVisible();
    expect(
      screen.queryByText(/Needs staff reply|Waiting for customer/),
    ).not.toBeInTheDocument();
  },
);

for (const kind of ["presales", "fulfillment", "submission"] as const) {
  it.each(customerStates)(
    `keeps %s customer wording in ${kind} header, details and available rail`,
    async (state, label) => {
      const embedded = kind !== "presales";
      serve(() => ({
        ...conversation,
        kind,
        state,
        booster_shared: kind === "fulfillment",
      }));
      const view = render(
        <MemoryRouter>
          <Thread conversationID="thread" embedded={embedded} />
        </MemoryRouter>,
      );
      await screen.findByRole("heading", { name: conversation.subject });
      expect(view.container.querySelector(".chat-state")).toHaveTextContent(
        label,
      );
      fireEvent.click(screen.getByRole("button", { name: "Details" }));
      expect(
        view.container.querySelector(".chat-details-facts"),
      ).toHaveTextContent(`Status${label}`);
      if (!embedded) {
        const rail = screen.getByRole("navigation", {
          name: "Recent conversations",
        });
        expect(await within(rail).findByText(label)).toBeVisible();
      }
      expect(
        screen.queryByText(/Needs staff reply|Waiting for customer/),
      ).not.toBeInTheDocument();
    },
  );
}

for (const embedded of [false, true]) {
  it.each([
    ["admin", "open", "Needs staff reply"],
    ["admin", "waiting", "Waiting for customer"],
    ["admin", "resolved", "Resolved"],
    ["booster", "open", ""],
    ["booster", "waiting", "Waiting for customer"],
    ["booster", "resolved", "Resolved"],
  ] as const)(
    `preserves %s %s meaning (embedded=${String(embedded)})`,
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
        if (admin && !embedded) {
          const rail = screen.getByRole("navigation", {
            name: "Recent conversations",
          });
          expect(await within(rail).findByText(label)).toBeVisible();
        }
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

it("updates the customer header, details and active rail together without resetting the reply", async () => {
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
  fireEvent.click(screen.getByRole("button", { name: "Details" }));
  current = { ...current, state: "waiting", version: 2 };
  fireEvent.click(screen.getByRole("button", { name: "Refresh conversation" }));
  await waitFor(() =>
    expect(view.container.querySelector(".chat-state")).toHaveTextContent(
      "Waiting for you",
    ),
  );
  expect(view.container.querySelector(".chat-details-facts")).toHaveTextContent(
    "StatusWaiting for you",
  );
  expect(
    within(
      screen.getByRole("navigation", { name: "Recent conversations" }),
    ).getByText("Waiting for you"),
  ).toBeVisible();
  expect(screen.getByLabelText("Message", { exact: true })).toHaveValue(
    "Keep my reply draft",
  );
});
