import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import {
  activityReadEvent,
  useUnreadActivity,
} from "../account/activity-count";
import { command, get } from "../identity/api";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import Notifications from "./notifications";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  command: vi.fn(),
}));
afterEach(() => {
  vi.resetAllMocks();
  document.body.removeAttribute("data-portal");
});
const notice = {
  id: "one",
  kind: "order_admin",
  href: "/admin/orders/order",
  read: false,
  created_at: "2026-11-06T00:00:00Z",
  label: "Booster accepted the pay",
};
// The route's header reserves the slots the page portals its actions into.
function Header({ children }: { children: ReactNode }) {
  return (
    <PageTitleProvider>
      <PageHeader title="Activity" afterSlot />
      {children}
    </PageTitleProvider>
  );
}
function Where() {
  return <output aria-label="route">{useLocation().pathname}</output>;
}
function page(portal: string) {
  document.body.dataset.portal = portal;
  vi.mocked(get).mockResolvedValue({ notifications: [notice], next: "next" });
  render(
    <MemoryRouter>
      <Header>
        <Notifications />
      </Header>
      <Where />
    </MemoryRouter>,
  );
}

it("shows each notice's fixed text and links to the order", async () => {
  page("admin");
  const link = await screen.findByRole("link", {
    name: /Booster accepted the pay/,
  });
  expect(link).toHaveAttribute("href", "/admin/orders/order");
});

it.each([
  ["admin", "/admin/account/preferences", "/admin/notifications?after=next"],
  [
    "booster",
    "/booster/account/preferences",
    "/booster/notifications?after=next",
  ],
  ["customer", "/account/preferences", "/notifications?after=next"],
])("keeps %s links inside that workspace", async (portal, settings, next) => {
  page(portal);
  await screen.findByText(/Booster accepted the pay/);
  expect(
    screen.getByRole("link", { name: "Manage email preferences" }),
  ).toHaveAttribute("href", settings);
  expect(screen.getByRole("link", { name: "Next notices" })).toHaveAttribute(
    "href",
    next,
  );
});

it("names the order and its unread state, and marks it read before opening", async () => {
  let finish = () => {};
  vi.mocked(command).mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  page("booster");
  // R-016: the whole row is the link; unread is a dot, named for readers.
  const link = await screen.findByRole("link", {
    name: /^Booster accepted the pay.*Order order · .*Unread$/,
  });
  expect(link.querySelector(".activity-dot")).not.toBeNull();
  const route = screen.getByRole("status", { name: "route" });
  const start = route.textContent;
  fireEvent.click(link);
  expect(command).toHaveBeenCalledWith("/me/notifications/one/read");
  // post() abandons its request if the route changes first, so it must wait.
  expect(route).toHaveTextContent(start);
  finish();
  await waitFor(() => {
    expect(route).toHaveTextContent("/admin/orders/order");
  });
});

it("still opens the notice when marking it read fails", async () => {
  vi.mocked(command).mockRejectedValue(new Error("down"));
  page("admin");
  fireEvent.click(
    await screen.findByRole("link", { name: /Booster accepted the pay/ }),
  );
  await waitFor(() => {
    expect(screen.getByRole("status", { name: "route" })).toHaveTextContent(
      "/admin/orders/order",
    );
  });
});

it("opens once, and leaves someone who went elsewhere where they are", async () => {
  let finish = () => {};
  vi.mocked(command).mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  document.body.dataset.portal = "booster";
  vi.mocked(get).mockResolvedValue({ notifications: [notice], next: "" });
  render(
    <MemoryRouter>
      <Routes>
        <Route
          path="/"
          element={
            <>
              <Notifications />
              <Link to="/elsewhere">Elsewhere</Link>
            </>
          }
        />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
  const link = await screen.findByRole("link", {
    name: /Booster accepted the pay/,
  });
  fireEvent.click(link);
  fireEvent.click(link);
  expect(command).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("link", { name: "Elsewhere" }));
  const route = screen.getByRole("status", { name: "route" });
  expect(route).toHaveTextContent("/elsewhere");
  finish();
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(route).toHaveTextContent("/elsewhere");
});

it("leaves customer notices as they were", async () => {
  page("customer");
  const link = await screen.findByRole("link", {
    name: /^Booster accepted the pay.*Order order · .*Unread$/,
  });
  fireEvent.click(link);
  expect(command).not.toHaveBeenCalled();
});

it("shows a conversation's subject in place of the order reference", async () => {
  document.body.dataset.portal = "customer";
  vi.mocked(get).mockResolvedValue({
    notifications: [
      {
        ...notice,
        id: "chat",
        kind: "conversation_customer",
        href: "/support/thread",
        label: "New support reply",
        subject: "Refund question שלום",
      },
    ],
    next: "",
  });
  render(
    <MemoryRouter>
      <Header>
        <Notifications />
      </Header>
    </MemoryRouter>,
  );
  const link = await screen.findByRole("link", {
    name: /^New support reply.*Refund question שלום · /,
  });
  expect(link).toHaveAttribute("href", "/support/thread");
  expect(screen.getByText("Refund question שלום").tagName).toBe("BDI");
  expect(link).not.toHaveTextContent(/Order /);
});

function Pill({ viewer = "first" }: { viewer?: string | false }) {
  return <output>{useUnreadActivity(viewer) || "none"}</output>;
}

it("counts unread notices and drops one when it's marked read", async () => {
  document.body.dataset.portal = "admin";
  vi.mocked(get).mockResolvedValue({
    notifications: [
      notice,
      { ...notice, id: "two" },
      { ...notice, id: "3", read: true },
    ],
    next: "",
  });
  vi.mocked(command).mockResolvedValue();
  render(
    <MemoryRouter>
      <Pill />
      <Header>
        <Notifications />
      </Header>
    </MemoryRouter>,
  );
  expect(await screen.findByText("2")).toBeVisible();
  vi.mocked(get).mockResolvedValue({
    notifications: [
      { ...notice, read: true },
      { ...notice, id: "two", read: true },
    ],
    next: "",
  });
  // Card #557: one call marks everything up to the newest listed notice.
  const mark = await screen.findByRole("button", { name: "Mark all read" });
  await act(async () => {
    fireEvent.click(mark);
    await Promise.resolve();
  });
  expect(command).toHaveBeenCalledExactlyOnceWith(
    "/me/notifications/read-all?up_to=one",
  );
  expect(await screen.findByText("none")).toBeVisible();
});

it("ignores an older poll after a read and hides counts when the viewer changes", async () => {
  let finish: (value: unknown) => void = () => {};
  const pending = new Promise<unknown>((resolve) => {
    finish = resolve;
  });
  vi.mocked(get)
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce({ notifications: [notice], next: "" });
  const view = render(<Pill />);
  await act(async () => {
    window.dispatchEvent(new Event(activityReadEvent));
    await Promise.resolve();
  });
  expect(screen.getByRole("status")).toHaveTextContent("1");
  await act(async () => {
    finish({ notifications: [notice, notice], next: "" });
    await Promise.resolve();
  });
  expect(screen.getByRole("status")).toHaveTextContent("1");
  view.rerender(<Pill viewer={false} />);
  expect(screen.getByRole("status")).toHaveTextContent("none");
  vi.mocked(get).mockReturnValue(new Promise(() => {}));
  view.rerender(<Pill viewer="second" />);
  expect(screen.getByRole("status")).toHaveTextContent("none");
});

// Engineer review r2 (card #568): "Mark all read" marks up to the newest
// notice listed, so it only appears on the newest page.
it("offers Mark all read on the first page only", async () => {
  document.body.dataset.portal = "admin";
  vi.mocked(get).mockResolvedValue({ notifications: [notice], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/notifications?after=cursor"]}>
      <Header>
        <Notifications />
      </Header>
    </MemoryRouter>,
  );
  await screen.findByText(/Booster accepted the pay/);
  expect(screen.queryByRole("button", { name: /Mark all read/ })).toBeNull();
});

// useResource drops cached data on a failed read (no stale private data), so
// a failed reload shows the load error in place of the old list.
it("shows the load error when a reload fails", async () => {
  page("admin");
  await screen.findByText(/Booster accepted the pay/);
  // Marking all read reloads the list; that reload fails.
  vi.mocked(command).mockResolvedValue();
  vi.mocked(get).mockRejectedValue(new Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: /Mark all read/ }));
  await screen.findByText("We couldn’t load your activity.");
  expect(screen.queryByText(/Booster accepted the pay/)).toBeNull();
});

// Engineer review r9 (card #568): a failed Mark all read belongs to the newest
// page; its error and Retry never follow the reader to older notices.
it("drops a failed Mark all read error on older pages", async () => {
  page("admin");
  await screen.findByText(/Booster accepted the pay/);
  vi.mocked(command).mockRejectedValue(new Error("offline"));
  fireEvent.click(screen.getByRole("button", { name: /Mark all read/ }));
  expect(
    await screen.findByText("We couldn't mark your activity as read."),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Next notices" }));
  await waitFor(() => {
    expect(
      screen.queryByText("We couldn't mark your activity as read."),
    ).toBeNull();
  });
  expect(await screen.findByText(/Booster accepted the pay/)).toBeVisible();
});

// Designer review r11 (card #568): with nothing unread in sight, the button
// would contradict the empty bell and come back after every use.
it.each([
  ["more pages follow", "next"],
  ["this is the only page", ""],
] as const)(
  "offers no Mark all read on a read newest page when %s",
  async (_, next) => {
    document.body.dataset.portal = "admin";
    vi.mocked(get).mockResolvedValue({
      notifications: [{ ...notice, read: true }],
      next,
    });
    render(
      <MemoryRouter>
        <Header>
          <Notifications />
        </Header>
      </MemoryRouter>,
    );
    await screen.findByText(/Booster accepted the pay/);
    expect(screen.queryByRole("button", { name: /Mark all read/ })).toBeNull();
  },
);

// Card #659: unread notices on older pages still offer Mark all read on the
// newest page, and the button goes once the total says nothing is unread.
it("offers Mark all read while older pages hold unread notices", async () => {
  vi.mocked(get)
    .mockResolvedValueOnce({
      notifications: [{ ...notice, read: true }],
      next: "older",
      unread: 2,
    })
    .mockResolvedValue({
      notifications: [{ ...notice, read: true }],
      next: "older",
      unread: 0,
    });
  vi.mocked(command).mockResolvedValue(undefined);
  render(
    <MemoryRouter>
      <main>
        <Header>
          <Notifications />
        </Header>
      </main>
      <div className="toast-region">
        <p data-announcer aria-live="polite" />
      </div>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /Mark all read/ }));
  await waitFor(() => {
    expect(command).toHaveBeenCalledWith(
      "/me/notifications/read-all?up_to=one",
    );
  });
  await waitFor(() => {
    expect(screen.queryByRole("button", { name: /Mark all read/ })).toBeNull();
  });
  // The list looks the same, so the result is said and focus stays on the page.
  await waitFor(() => {
    expect(document.querySelector("[data-announcer]")?.textContent).toBe(
      "All notices marked as read",
    );
  });
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1 }),
  );
  // Sighted people see it too: the list may look the same as before.
  expect(document.querySelector(".activity-done")?.textContent).toBe(
    "All notices marked as read",
  );
});

it("says nothing and keeps focus once the person has left the page", async () => {
  vi.mocked(get).mockResolvedValue({
    notifications: [{ ...notice, read: true }],
    next: "older",
    unread: 2,
  });
  let finish = () => {};
  vi.mocked(command).mockReturnValue(
    new Promise((resolve) => {
      finish = () => {
        resolve(undefined);
      };
    }),
  );
  const view = render(
    <MemoryRouter>
      <main>
        <Header>
          <Notifications />
        </Header>
      </main>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /Mark all read/ }));
  view.unmount();
  const other = document.createElement("div");
  other.innerHTML =
    '<main><h1>Elsewhere</h1><input aria-label="typing" /></main><div class="toast-region"><p data-announcer></p></div>';
  document.body.append(other);
  try {
    screen.getByLabelText("typing").focus();
    await act(async () => {
      finish();
      await Promise.resolve();
    });
    await new Promise((done) =>
      window.requestAnimationFrame(() => {
        done(null);
      }),
    );
    expect(other.querySelector("[data-announcer]")?.textContent).toBe("");
    expect(document.activeElement).toBe(screen.getByLabelText("typing"));
  } finally {
    other.remove();
  }
});

// Speed check (card #568): staff headers wrap differently per language and
// width, so Mark all read arrives with the list instead of pushing it down.
it("puts staff Mark all read with the list, not in the header", async () => {
  document.body.dataset.portal = "admin";
  let land: (value: unknown) => void = () => {};
  vi.mocked(get).mockReturnValue(
    new Promise((resolve) => {
      land = resolve;
    }),
  );
  render(
    <MemoryRouter>
      <Header>
        <Notifications />
      </Header>
    </MemoryRouter>,
  );
  await screen.findByText("Loading activity…");
  expect(screen.queryByRole("button", { name: /Mark all read/ })).toBeNull();
  await act(async () => {
    land({ notifications: [notice], next: "" });
    await Promise.resolve();
  });
  const mark = await screen.findByRole("button", { name: /Mark all read/ });
  expect(mark.closest(".activity-toolbar")).not.toBeNull();
  expect(mark.closest(".page-heading-actions")).toBeNull();
});
