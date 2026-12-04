import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { get, APIError, command } from "../identity/api";
import CustomerActivity from "./activity";
import { workspaceCounts } from "./activity-count";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  command: vi.fn(),
}));
const session = {
  portal: "customer" as const,
  user: { id: "a" },
  mfa_required: false,
  capabilities: ["account"],
};
const empty = {
  attention: [],
  active: [],
  upcoming: [],
  messages: [],
  progress: [],
  more_active: false,
  more_attention: false,
  more_upcoming: false,
  more_messages: false,
};
const order = {
  id: "owned-order",
  game_name: "Example game",
  kind: "custom",
  state: "in_progress",
  updated_at: "2026-09-27T00:00:00Z",
};
function desktop() {
  const measure = vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("matchMedia", measure);
  return measure;
}
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it("keeps anonymous and staff portal pages free of customer activity requests", async () => {
  desktop();
  vi.mocked(get).mockResolvedValue({ ...session, user: null });
  const view = render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  expect(screen.queryByRole("button", { name: "Account menu" })).toBeNull();
  expect(
    vi.mocked(get).mock.calls.some(([path]) => path === "/me/overview"),
  ).toBe(false);
  view.unmount();
  vi.mocked(get).mockClear();
  render(
    <MemoryRouter initialEntries={["/booster"]}>
      <CustomerActivity />
    </MemoryRouter>,
  );
  expect(get).not.toHaveBeenCalled();
});
it("gives a verified customer the account menu and drops it when the session ends", async () => {
  desktop();
  let signed = true;
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path === "/auth/session"
        ? {
            ...session,
            user: signed ? { ...session.user, display_name: "Sam" } : null,
          }
        : empty,
    ),
  );
  render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Account menu" });
  const menu = screen.getByRole("menu", { hidden: true });
  // Outside the workspace the menu also carries the primary destinations.
  for (const [name, href] of [
    ["Overview", "/account"],
    ["Orders", "/orders"],
    ["Messages", "/support"],
    ["Wallet", "/account/wallet"],
    ["Selling", "/sell"],
    ["Saved items", "/favorites"],
    ["Settings", "/account/settings"],
  ] as const)
    expect(
      within(menu).getByRole("menuitem", { name, hidden: true }),
    ).toHaveAttribute("href", href);
  expect(
    within(menu).getByRole("menuitem", { name: "Sign out", hidden: true }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute(
    "href",
    "/notifications",
  );
  signed = false;
  await act(() =>
    window.dispatchEvent(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "customer" },
      }),
    ),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Account menu" }),
    ).not.toBeInTheDocument(),
  );
});
it("publishes orders waiting for the customer and unread messages for the navigation", async () => {
  desktop();
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path === "/me/overview"
        ? {
            ...empty,
            attention: [{ ...order, state: "awaiting_payment" }],
            more_attention: true,
            messages: [
              { id: "t1", subject: "One", unread: 2 },
              { id: "t2", subject: "Two", unread: 1 },
            ],
          }
        : path.startsWith("/me/notifications")
          ? {
              notifications: [{ read: false }, { read: true }],
              next: "",
            }
          : session,
    ),
  );
  const view = render(
    <MemoryRouter>
      <CustomerActivity session={session} workspace />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(workspaceCounts()).toEqual({ orders: "1+", messages: "3" });
  });
  expect(
    await screen.findByRole("link", { name: "Notifications, 1 unread" }),
  ).toHaveAttribute("href", "/notifications");
  view.unmount();
  expect(workspaceCounts()).toEqual({ orders: "", messages: "" });
});
it("signs out of the customer portal from the avatar menu", async () => {
  desktop();
  vi.mocked(get).mockResolvedValue(empty);
  vi.mocked(command).mockResolvedValue(undefined);
  render(
    <MemoryRouter initialEntries={["/account"]}>
      <CustomerActivity session={session} workspace />
    </MemoryRouter>,
  );
  const menu = await screen.findByRole("menu", { hidden: true });
  // Inside the workspace the rail and bottom bar carry the primary items.
  expect(
    within(menu).queryByRole("menuitem", { name: "Orders", hidden: true }),
  ).toBeNull();
  fireEvent.click(
    within(menu).getByRole("menuitem", { name: "Sign out", hidden: true }),
  );
  await waitFor(() => {
    expect(command).toHaveBeenCalledWith("/auth/logout", {}, "customer");
  });
});

it("does not reopen an activity request after its API announces lost access", async () => {
  desktop();
  vi.mocked(get).mockImplementation((path) =>
    path === "/auth/session"
      ? Promise.resolve(session)
      : Promise.resolve().then(() => {
          window.dispatchEvent(
            new CustomEvent("boosterplus:session-changed", {
              detail: { portal: "customer" },
            }),
          );
          const error = new APIError("Access removed");
          error.status = 403;
          throw error;
        }),
  );
  render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(
      vi.mocked(get).mock.calls.some(([path]) => path === "/me/overview"),
    ).toBe(true);
  });
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Account menu" }),
    ).not.toBeInTheDocument(),
  );
  expect(
    vi.mocked(get).mock.calls.filter(([path]) => path === "/auth/session"),
  ).toHaveLength(1);
});

it("uses the protected workspace session without a second sign-in check", async () => {
  desktop();
  vi.mocked(get).mockResolvedValue(empty);
  render(
    <MemoryRouter initialEntries={["/account"]}>
      <CustomerActivity session={session} />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Account menu" });
  expect(
    vi.mocked(get).mock.calls.some(([path]) => path === "/auth/session"),
  ).toBe(false);
});
it("respects a public-page session cooldown on focus", async () => {
  desktop();
  const error = new APIError("Wait before retrying");
  error.status = 429;
  error.retryAt = Date.now() + 60000;
  vi.mocked(get).mockRejectedValue(error);
  render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(get).toHaveBeenCalledTimes(1);
  });
  await act(async () => {
    await Promise.resolve();
    window.dispatchEvent(new Event("focus"));
  });
  expect(get).toHaveBeenCalledTimes(1);
  expect(
    screen.queryByRole("button", { name: "Account menu" }),
  ).not.toBeInTheDocument();
});

it("ends the header's signed-in hint when the session answers signed out (R-007 public pages)", async () => {
  desktop();
  const root = document.documentElement;
  root.dataset.sessionHint = "checking";
  vi.mocked(get).mockResolvedValue({ ...session, user: null });
  const view = render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await waitFor(() => {
    expect(root.dataset.sessionHint).toBe("none");
  });
  view.unmount();
  // A signed-in answer keeps the reserved slots for the chips.
  root.dataset.sessionHint = "checking";
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path === "/auth/session" ? session : empty),
  );
  render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Account menu" });
  expect(root.dataset.sessionHint).toBe("checking");
  delete root.dataset.sessionHint;
});
