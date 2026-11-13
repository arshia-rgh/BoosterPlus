import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import AdminShell from "../admin/shell";
import { get, sessionSchema } from "../identity/api";
import { invalidateRequestCount } from "./request-count";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  invalidateRequestCount();
});
const session = sessionSchema.parse({
  portal: "admin",
  user: {
    id: "staff",
    portal: "admin",
    email: "staff@example.test",
    display_name: "Staff",
    staff_alias: "Guide",
    role: "administrator",
    suspended: false,
    mfa_enabled: true,
    notify_updates: false,
  },
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["admin"],
  terms_version: "t",
  terms_url: "/terms",
});

it("lists Discounts directly after Coupons in Catalog (03 §2.5) with the waiting request count", async () => {
  vi.mocked(get).mockResolvedValue({ items: [], pending_count: 2, next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/discounts/new"]}>
      <AdminShell session={session} title="New discount">
        <main>Editor</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const navigation = screen.getAllByRole("navigation", {
    name: "Staff navigation",
  })[0];
  if (!navigation) throw new Error("Missing navigation");
  const links = within(navigation)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
  expect(links.indexOf("/admin/coupons") + 1).toBe(
    links.indexOf("/admin/discounts"),
  );
  await vi.waitFor(() => {
    expect(navigation.querySelector(".admin-rail-count")).not.toBeNull();
  });
  expect(
    await within(navigation).findByRole("link", {
      name: "Discounts, 2 seller requests waiting",
    }),
  ).toHaveAttribute("aria-current", "page");
  expect(get).toHaveBeenCalledWith(
    "/admin/seller-discounts?state=pending",
    expect.anything(),
  );
});

it("hides the pill when nothing waits or the count is unavailable", async () => {
  vi.mocked(get).mockRejectedValue(new Error("offline"));
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <AdminShell session={session} title="Overview">
        <main>Content</main>
      </AdminShell>
    </MemoryRouter>,
  );
  await vi.waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  expect(
    screen.getAllByRole("link", { name: "Discounts" }).length,
  ).toBeGreaterThan(0);
});
