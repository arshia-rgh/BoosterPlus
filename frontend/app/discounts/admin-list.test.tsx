import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { APIError, get } from "../identity/api";
import { DiscountsList } from "./admin-list";
import { invalidateRequestCount } from "./request-count";
import { rule, sellerRequest } from "./test-data";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  invalidateRequestCount();
});
// jsdom has no modal dialog; ListFilters opens its Filters dialog with it.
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
});
function open(path = "/admin/discounts") {
  const router = createMemoryRouter(
    [
      { path: "/admin/discounts", element: <DiscountsList /> },
      { path: "/admin/discounts/:id", element: <p>Record</p> },
      { path: "/admin/discounts/requests/:id", element: <p>Review page</p> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
function serve(handler: (path: string) => unknown) {
  vi.mocked(get).mockImplementation((path: string) => {
    const value = handler(path);
    return value instanceof Error
      ? Promise.reject(value)
      : Promise.resolve(value);
  });
}

it("lists active rules with scope, percent, schedule and a named open link", async () => {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-10-28T12:00:00Z"));
  serve((path) =>
    path.startsWith("/admin/seller-discounts")
      ? { items: [], pending_count: 2, next: "" }
      : { items: [rule()], next: "", seller_requests: 2 },
  );
  open();
  const table = await screen.findByRole("table");
  const row = within(table).getAllByRole("row")[1];
  if (!row) throw new Error("Missing row");
  expect(row).toHaveTextContent("Autumn boost sale");
  expect(row).toHaveTextContent("Sara");
  expect(row).toHaveTextContent("Boost services");
  expect(row).toHaveTextContent("15%");
  expect(row).toHaveTextContent("Ends in 8 days");
  expect(within(row).getByText("Active")).toBeInTheDocument();
  expect(
    within(row).getByRole("link", { name: "Autumn boost sale" }),
  ).toHaveAttribute("href", `/admin/discounts/${rule().id}`);
  fireEvent.click(
    within(row).getByRole("button", { name: "Actions for Autumn boost sale" }),
  );
  expect(within(row).getByRole("link", { name: "Duplicate" })).toHaveAttribute(
    "href",
    `/admin/discounts/new?duplicate=${rule().id}`,
  );
  expect(get).toHaveBeenCalledWith(
    "/admin/discounts?tab=active",
    expect.anything(),
    expect.anything(),
  );
  expect(
    await screen.findByRole("link", { name: "Seller requests, 2 waiting" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Discounts" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("keeps filters in the URL and shows per-tab empty and error states", async () => {
  let fail = true;
  serve((path) => {
    if (path.startsWith("/admin/seller-discounts"))
      return { items: [], pending_count: 0, next: "" };
    if (fail) return new APIError("Down");
    return { items: [], next: "", seller_requests: 0 };
  });
  const router = open("/admin/discounts?tab=paused&category=shop");
  expect(
    await screen.findByRole("heading", {
      name: "Discount rules could not be loaded",
    }),
  ).toBeVisible();
  expect(screen.getByText(/Your filters are kept/)).toBeVisible();
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No paused discounts")).toBeVisible();
  expect(get).toHaveBeenCalledWith(
    "/admin/discounts?tab=paused&category=shop",
    expect.anything(),
    expect.anything(),
  );
  // ListFilters (§6.9): status and category in the Filters dialog.
  const choose = (label: string, value: string) => {
    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    const filters = screen.getByRole("dialog", { name: "Filter discounts" });
    fireEvent.change(within(filters).getByLabelText(label), {
      target: { value },
    });
    fireEvent.click(
      within(filters).getByRole("button", { name: "Apply filters" }),
    );
  };
  choose("Category", "accounts");
  expect(router.state.location.search).toBe("?tab=paused&category=accounts");
  choose("Status", "archived");
  expect(await screen.findByText("No archived discounts")).toBeVisible();
  expect(router.state.location.search).toContain("tab=archived");
});

it("shows seller requests with now → new figures and a named Review link", async () => {
  serve((path) =>
    path.startsWith("/admin/seller-discounts")
      ? {
          items: [
            sellerRequest(),
            sellerRequest({
              id: "66666666-6666-4666-8666-666666666666",
              title: "Legend V",
              view: "on_hold",
              reservation_state: "reserved",
            }),
          ],
          pending_count: 2,
          next: "",
        }
      : { items: [], next: "", seller_requests: 2 },
  );
  open("/admin/discounts?tab=requests");
  const table = await screen.findByRole("table");
  expect(table).toHaveTextContent("Current USD 210.00 → Proposed USD 189.00");
  expect(table).toHaveTextContent("Current USD 180.00 → Proposed USD 162.00");
  expect(table).toHaveTextContent(/Expires in 5[01] h/);
  expect(table).toHaveTextContent("On hold · buyer reservation");
  expect(
    screen.getByRole("link", {
      name: "Review Mythical Glory · 132 heroes request",
    }),
  ).toHaveAttribute("href", `/admin/discounts/requests/${sellerRequest().id}`);
  expect(screen.queryByLabelText("Category")).not.toBeInTheDocument();
});

it("keeps the selected status and category when switching manager views", async () => {
  serve((path) =>
    path.startsWith("/admin/seller-discounts")
      ? { items: [], pending_count: 0, next: "" }
      : { items: [], next: "", seller_requests: 0 },
  );
  const router = open("/admin/discounts?tab=paused&category=shop");
  await screen.findByText("No paused discounts");
  fireEvent.click(screen.getByRole("link", { name: "Seller requests" }));
  await screen.findByText("No seller requests waiting");
  fireEvent.click(screen.getByRole("link", { name: "Discounts" }));
  expect(await screen.findByText("No paused discounts")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Remove category filter: Shop" }),
  ).toBeInTheDocument();
  expect(router.state.location.search).toContain("tab=paused");
});
