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
import { get, APIError, command, post, sessionSchema } from "../identity/api";
import CustomerActivity, { WorkspaceHeaderActions } from "./activity";
import { SheetAccount } from "./header-account";
import { z } from "../validation";
import { anotherPersonSignedIn, liveSession } from "../../tests/another-person";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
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
  expect(screen.queryByRole("button", { name: "Your account" })).toBeNull();
  expect(
    vi.mocked(get).mock.calls.some(([path]) => path.startsWith("/me/")),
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
  await screen.findByRole("button", { name: "Your account" });
  const menu = screen.getByRole("menu", { hidden: true });
  expect(menu).toHaveAttribute("aria-label", "Account menu");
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
  expect(
    screen.getByRole("link", { name: "Account activity" }),
  ).toHaveAttribute("href", "/notifications");
  expect(screen.getByRole("link", { name: "Messages" })).toHaveAttribute(
    "href",
    "/support",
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
      screen.queryByRole("button", { name: "Your account" }),
    ).not.toBeInTheDocument(),
  );
});
// Card #558: the navigation has no counts any more (canvas), so the
// `/me/overview` poll that fed them is gone; the bell keeps its unread count.
it("names unread account activity on the bell without polling the overview", async () => {
  desktop();
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.startsWith("/me/notifications")
        ? {
            notifications: [{ read: false }, { read: true }],
            next: "",
          }
        : session,
    ),
  );
  render(
    <MemoryRouter>
      <CustomerActivity session={session} workspace />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("link", { name: "Account activity, 1 unread" }),
  ).toHaveAttribute("href", "/notifications");
  expect(
    vi.mocked(get).mock.calls.some(([path]) => path === "/me/overview"),
  ).toBe(false);
});
// Card #659: the bell counts the API's unread total, older pages included,
// up to 99.
it.each([
  [3, "3"],
  [120, "99+"],
])(
  "counts %i unread notices on older pages on the bell",
  async (unread, label) => {
    desktop();
    vi.mocked(get).mockImplementation((path) =>
      Promise.resolve(
        path.startsWith("/me/notifications")
          ? { notifications: [{ read: true }], next: "older", unread }
          : session,
      ),
    );
    render(
      <MemoryRouter>
        <CustomerActivity session={session} workspace />
      </MemoryRouter>,
    );
    expect(
      await screen.findByRole("link", {
        name: `Account activity, ${label} unread`,
      }),
    ).toBeInTheDocument();
  },
);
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
  // Inside the workspace the side list carries the primary items.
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
      vi
        .mocked(get)
        .mock.calls.some(([path]) => path.startsWith("/me/notifications")),
    ).toBe(true);
  });
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Your account" }),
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
  await screen.findByRole("button", { name: "Your account" });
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
    screen.queryByRole("button", { name: "Your account" }),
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
  await screen.findByRole("button", { name: "Your account" });
  expect(root.dataset.sessionHint).toBe("checking");
  delete root.dataset.sessionHint;
});

it("lists the five account pages the Pro boards draw in the booster avatar menu", async () => {
  desktop();
  const booster = {
    portal: "booster" as const,
    user: { id: "b", display_name: "Rin" },
    mfa_required: false,
    capabilities: ["booster"],
  };
  vi.mocked(get).mockResolvedValue(empty);
  render(
    <MemoryRouter initialEntries={["/booster"]}>
      <WorkspaceHeaderActions session={booster} booster workspace />
    </MemoryRouter>,
  );
  const menu = await screen.findByRole("menu", { hidden: true });
  expect(
    within(menu)
      .getAllByRole("menuitem", { hidden: true })
      .map((item) => [
        // Sign out also holds its busy words, hidden until it works (#865).
        (item.querySelector('[data-visible="true"]') ?? item).textContent,
        item.getAttribute("href"),
      ]),
  ).toEqual([
    ["Profile", "/booster/account/settings"],
    ["Security", "/booster/account/security"],
    ["Sessions", "/booster/account/sessions"],
    ["Recovery codes", "/booster/account/recovery"],
    ["Preferences", "/booster/account/preferences"],
    ["Sign out", null],
  ]);
});

it("closes the avatar menu when focus leaves it, not when it moves inside", async () => {
  desktop();
  const booster = {
    portal: "booster" as const,
    user: { id: "b", display_name: "Rin" },
    mfa_required: false,
    capabilities: ["booster"],
  };
  vi.mocked(get).mockResolvedValue(empty);
  render(
    <MemoryRouter initialEntries={["/booster"]}>
      <WorkspaceHeaderActions session={booster} booster workspace />
      <button type="button">Elsewhere</button>
    </MemoryRouter>,
  );
  const menu = await screen.findByRole("menu", { hidden: true });
  const hide = vi.fn();
  menu.hidePopover = hide;
  const first = within(menu).getByRole("menuitem", {
    name: "Profile",
    hidden: true,
  });
  const second = within(menu).getByRole("menuitem", {
    name: "Security",
    hidden: true,
  });
  fireEvent.blur(first, { relatedTarget: second });
  expect(hide).not.toHaveBeenCalled();
  // Its own button toggles it on the click that follows this focus move.
  fireEvent.blur(second, {
    relatedTarget: screen.getByRole("button", { name: "Account menu" }),
  });
  expect(hide).not.toHaveBeenCalled();
  fireEvent.blur(second, {
    relatedTarget: screen.getByRole("button", { name: "Elsewhere" }),
  });
  expect(hide).toHaveBeenCalledOnce();
});

it("marks the menu sheet's account row as the current page on /account", () => {
  render(
    <MemoryRouter initialEntries={["/account"]}>
      <SheetAccount name="Sam Rivera" />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Sam Rivera" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByRole("link", { name: "Messages" })).not.toHaveAttribute(
    "aria-current",
  );
});

it("marks the menu sheet's Messages row on a conversation page", () => {
  render(
    <MemoryRouter initialEntries={["/support/123"]}>
      <SheetAccount name="Sam Rivera" />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Messages" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByRole("link", { name: "Sam Rivera" })).not.toHaveAttribute(
    "aria-current",
  );
});

it("binds what a public page saves to the person its header names (#862)", async () => {
  desktop();
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(path === "/auth/session" ? session : empty),
  );
  render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Your account" });
  const writes = await anotherPersonSignedIn();
  await act(async () => {
    await expect(
      post("/availability", { email_consent: true }, z.unknown(), "customer"),
    ).rejects.toThrow("signed in as someone else");
  });
  expect(writes).not.toHaveBeenCalled();
});

it("keeps the account button when a focus finds someone else signed in (#862)", async () => {
  desktop();
  const live = await liveSession("customer", () => empty);
  render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  await screen.findByRole("button", { name: "Your account" });
  expect(await screen.findByText("first-person")).toBeInTheDocument();
  live.id = "second-person";
  // A focus is skipped while a read is still running, so it may take another.
  await waitFor(() => {
    fireEvent.focus(window);
    expect(screen.getByText("second-person")).toBeInTheDocument();
  });
  expect(screen.queryByText("first-person")).toBeNull();
  // It stays: nothing hides it until the next focus or page.
  await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  expect(screen.getByRole("button", { name: "Your account" })).toBeVisible();
});
it("names the new person as soon as another part of the page finds them (#862)", async () => {
  desktop();
  const live = await liveSession("customer", () => empty);
  render(
    <MemoryRouter>
      <CustomerActivity />
    </MemoryRouter>,
  );
  expect(await screen.findByText("first-person")).toBeInTheDocument();
  live.id = "second-person";
  await act(async () => {
    await get("/auth/session", sessionSchema, "customer");
  });
  expect(await screen.findByText("second-person")).toBeInTheDocument();
});
