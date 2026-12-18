import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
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
  // AdmDiscounts board: Duplicate is a small secondary button in the row.
  expect(
    within(row).getByRole("link", { name: "Duplicate Autumn boost sale" }),
  ).toHaveAttribute("href", `/admin/discounts/new?duplicate=${rule().id}`);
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
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /Your filters are kept/,
  );
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("No paused discounts")).toBeVisible();
  // The page header holds the primary New discount; the empty state's is secondary.
  expect(screen.getByRole("link", { name: "New discount" })).toHaveAttribute(
    "data-variant",
    "secondary",
  );
  expect(get).toHaveBeenCalledWith(
    "/admin/discounts?tab=paused&category=shop",
    expect.anything(),
    expect.anything(),
  );
  // AdmDiscounts board: status segments and a Category select, applied at once.
  expect(screen.getByRole("button", { name: "Paused" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  fireEvent.change(screen.getByLabelText("Category"), {
    target: { value: "accounts" },
  });
  expect(router.state.location.search).toBe("?tab=paused&category=accounts");
  fireEvent.click(screen.getByRole("button", { name: "Archived" }));
  expect(await screen.findByText("No archived discounts")).toBeVisible();
  expect(router.state.location.search).toContain("tab=archived");
});

it("keeps Previous on a later discount page that came back empty", async () => {
  serve((path) =>
    path.startsWith("/admin/seller-discounts")
      ? { items: [], pending_count: 0, next: "" }
      : path.includes("after=")
        ? { items: [], next: "", seller_requests: 0 }
        : { items: [rule()], next: "page-2", seller_requests: 0 },
  );
  open();
  fireEvent.click(await screen.findByRole("link", { name: "Next" }));
  expect(await screen.findByRole("link", { name: "Previous" })).toBeVisible();
});

it("draws no empty expiry pill for a request without an expiry", async () => {
  const noExpiry = { ...sellerRequest(), expires_at: undefined };
  serve((path) =>
    path.startsWith("/admin/seller-discounts")
      ? { items: [noExpiry], pending_count: 1, next: "" }
      : { items: [], next: "", seller_requests: 1 },
  );
  open("/admin/discounts?tab=requests");
  const table = await screen.findByRole("table");
  expect(table).toHaveTextContent("Mythical Glory");
  for (const pill of table.querySelectorAll(".list-pill"))
    expect(pill.textContent.trim()).not.toBe("");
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
  // Each empty state heads the page's content, straight under its h1.
  await screen.findByRole("heading", { level: 2, name: "No paused discounts" });
  fireEvent.click(screen.getByRole("link", { name: "Seller requests" }));
  await screen.findByRole("heading", {
    level: 2,
    name: "No seller requests waiting",
  });
  fireEvent.click(screen.getByRole("link", { name: "Discounts" }));
  expect(await screen.findByText("No paused discounts")).toBeVisible();
  expect(screen.getByLabelText("Category")).toHaveValue("shop");
  expect(router.state.location.search).toContain("tab=paused");
});

it("draws the no-stacking note under the list only once the list has loaded (no layout shift)", async () => {
  let answer: (value: unknown) => void = () => undefined;
  vi.mocked(get).mockImplementation((path: string) =>
    path.startsWith("/admin/seller-discounts")
      ? Promise.resolve({ items: [], pending_count: 0, next: "" })
      : new Promise((resolve) => {
          answer = resolve;
        }),
  );
  open();
  expect(await screen.findByText("Loading discounts…")).toBeVisible();
  expect(
    screen.queryByText(/Discounts do not combine/),
  ).not.toBeInTheDocument();
  await act(async () => {
    answer({ items: [rule()], next: "", seller_requests: 0 });
    await Promise.resolve();
  });
  expect(await screen.findByText(/Discounts do not combine/)).toBeVisible();
});
it("isolates the editor's name in the Edited cell and names a missing one", async () => {
  serve((path) =>
    path.startsWith("/admin/seller-discounts")
      ? { items: [], pending_count: 0, next: "" }
      : {
          items: [
            rule(),
            {
              ...rule(),
              id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
              name: "Unnamed editor sale",
              updated_by_name: "",
            },
          ],
          next: "",
          seller_requests: 0,
        },
  );
  open();
  const table = await screen.findByRole("table");
  const [, named, unnamed] = within(table).getAllByRole("row");
  if (!named || !unnamed) throw new Error("Missing rows");
  const edited = (row: HTMLElement) => row.querySelector("time")?.parentElement;
  expect(edited(named)).toHaveTextContent(/ · \u2068Sara\u2069$/);
  expect(edited(unnamed)).toHaveTextContent(/ · a staff member$/);
});
