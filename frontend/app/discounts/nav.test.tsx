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

// Card #558: the canvas draws the admin menu without counts, so the shell
// no longer asks for the waiting seller-request count.
it("lists Discounts directly after Coupons in Catalog (03 §2.5), without a count", async () => {
  vi.mocked(get).mockResolvedValue({ items: [], pending_count: 2, next: "" });
  render(
    <MemoryRouter initialEntries={["/admin/discounts/new"]}>
      <AdminShell session={session} title="New discount">
        <main>Editor</main>
      </AdminShell>
    </MemoryRouter>,
  );
  const navigation = screen.getByRole("navigation", {
    name: "Admin navigation",
  });
  const links = within(navigation)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
  expect(links.indexOf("/admin/coupons") + 1).toBe(
    links.indexOf("/admin/discounts"),
  );
  expect(
    within(navigation).getByRole("link", { name: "Discounts" }),
  ).toHaveAttribute("aria-current", "page");
  await vi.waitFor(() => {
    expect(get).toHaveBeenCalled();
  });
  expect(get).not.toHaveBeenCalledWith(
    "/admin/seller-discounts?state=pending",
    expect.anything(),
  );
});
