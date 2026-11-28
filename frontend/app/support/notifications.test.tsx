import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import {
  activityReadEvent,
  useUnreadActivity,
} from "../account/activity-count";
import { command, get } from "../identity/api";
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
function Where() {
  return <output aria-label="route">{useLocation().pathname}</output>;
}
function page(portal: string) {
  document.body.dataset.portal = portal;
  vi.mocked(get).mockResolvedValue({ notifications: [notice], next: "next" });
  render(
    <MemoryRouter>
      <Notifications />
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

it("names the order, keeps its state outside the link and marks it read before opening", async () => {
  let finish = () => {};
  vi.mocked(command).mockReturnValue(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  page("booster");
  // R-016: the whole row is the link; unread is a dot, named for readers.
  const link = await screen.findByRole("link", {
    name: /^Booster accepted the pay\u00a0· Order order, unread/,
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
    name: /^Booster accepted the pay, unread/,
  });
  fireEvent.click(link);
  expect(command).not.toHaveBeenCalled();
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
      <Notifications />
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
  // R-016: one "Mark all read" marks every unread notice on the page.
  const mark = await screen.findByRole("button", { name: "Mark all read" });
  await act(async () => {
    fireEvent.click(mark);
    await Promise.resolve();
  });
  expect(command).toHaveBeenCalledWith("/me/notifications/one/read");
  expect(command).toHaveBeenCalledWith("/me/notifications/two/read");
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
