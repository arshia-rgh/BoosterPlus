import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get } from "../identity/api";
import AdminSubmissionList from "./admin-list";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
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
const row = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  version: 1,
  title: "Mythic main account",
  game: "Mobile Legends",
  state: "submitted",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-02T00:00:00Z",
};
it("lists staff submissions in a queue table that starts with the ones waiting for review", async () => {
  vi.mocked(get).mockResolvedValue({ items: [row], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/submissions"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  const table = await screen.findByRole("table", {
    name: "Account submissions",
  });
  expect(get).toHaveBeenCalledWith(
    "/admin/submissions?after=&state=submitted",
    expect.anything(),
    expect.anything(),
  );
  expect(
    within(table).getByRole("link", { name: "Mythic main account" }),
  ).toHaveAttribute("href", `/admin/submissions/${row.id}?section=overview`);
  expect(within(table).getByText("Mobile Legends")).toBeInTheDocument();
  const views = screen.getByRole("navigation", { name: "Submission views" });
  expect(
    within(views).getByRole("link", { name: "Waiting for review" }),
  ).toHaveAttribute("aria-current", "page");
  expect(within(views).getByRole("link", { name: "All" })).toHaveAttribute(
    "href",
    "/admin/submissions?state=",
  );
  expect(screen.getByText("Showing 1–1 of 1 submission")).toBeInTheDocument();
});

it("filters by any submission status with ListFilters beside the saved views", async () => {
  vi.mocked(get).mockResolvedValue({ items: [row], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/submissions"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  await screen.findByRole("table", { name: "Account submissions" });
  // The default view (waiting for review) is not an applied filter chip.
  expect(
    screen.queryByRole("button", { name: /^Remove submission status/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
  const filters = screen.getByRole("dialog", { name: "Filter submissions" });
  fireEvent.change(within(filters).getByLabelText("Submission status"), {
    target: { value: "accepted" },
  });
  fireEvent.click(
    within(filters).getByRole("button", { name: "Apply filters" }),
  );
  await waitFor(() => {
    expect(get).toHaveBeenLastCalledWith(
      "/admin/submissions?after=&state=accepted",
      expect.anything(),
      expect.anything(),
    );
  });
  expect(
    screen.getByRole("button", { name: /^Remove submission status filter/ }),
  ).toBeInTheDocument();
});

it("keeps a customer's filter from their profile (#527)", async () => {
  vi.mocked(get).mockResolvedValue({ items: [row], next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/submissions?state=&customer=c-1"]}>
      <AdminSubmissionList />
    </MemoryRouter>,
  );
  await screen.findByRole("table", { name: "Account submissions" });
  expect(get).toHaveBeenCalledWith(
    "/admin/submissions?after=&state=&customer=c-1",
    expect.anything(),
    expect.anything(),
  );
});
