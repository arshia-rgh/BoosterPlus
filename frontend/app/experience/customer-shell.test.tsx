import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { sessionSchema } from "../identity/api";
import CustomerShell from "./customer-shell";

vi.mock("../account/activity", () => ({
  default: () => null,
  WorkspaceHeaderActions: () => null,
}));

const user = {
  id: "customer",
  portal: "customer",
  email: "customer@example.invalid",
  display_name: "Customer",
  staff_alias: "",
  role: "customer",
  suspended: false,
  mfa_enabled: false,
  notify_updates: true,
};
const base = {
  user,
  portal: "customer",
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["account"],
  terms_version: "test",
  terms_url: "/terms",
};

it("lays the customer workspace out as the side list beside the page inside .wrap (DESIGN §7.1)", () => {
  const session = sessionSchema.parse(base);
  const { container } = render(
    <MemoryRouter initialEntries={["/account"]}>
      <CustomerShell
        session={session}
        title="Overview"
        navigation={<aside className="ws-side">Navigation</aside>}
      >
        <main id="main">Page</main>
      </CustomerShell>
    </MemoryRouter>,
  );
  const shell = container.querySelector(".customer-shell.account-layout");
  expect(shell).toHaveAttribute("data-session", "signed-in");
  const layout = shell?.querySelector(":scope > .wrap.ws-layout");
  expect([...(layout?.children ?? [])].map((node) => node.tagName)).toEqual([
    "ASIDE",
    "MAIN",
  ]);
});

it("gives a booster the Pro staff shell with its own navigation", () => {
  const session = sessionSchema.parse({
    ...base,
    user: { ...user, id: "booster", portal: "booster", display_name: "Rin" },
    portal: "booster",
    capabilities: ["booster"],
  });
  const { container } = render(
    <MemoryRouter initialEntries={["/booster/support/7c10"]}>
      <CustomerShell session={session} title="Assigned work" navigation={null}>
        <main id="main">Page</main>
      </CustomerShell>
    </MemoryRouter>,
  );
  expect(container.querySelector(".customer-shell")).toBeNull();
  expect(container.querySelector(".staff-pill")).toHaveTextContent("Pro");
  expect(container.querySelector(".staff-person")).toHaveTextContent("Rin");
  expect(
    container.querySelector(".staff-tools #customer-activity-slot"),
  ).not.toBeNull();
  expect(container.querySelector(".staff-main main#main")).toHaveTextContent(
    "Page",
  );
  const nav = screen.getByRole("navigation", { name: "Pro navigation" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Today", "/booster"],
    ["Assigned work", "/booster/orders"],
    ["Calendar", "/booster/calendar"],
    ["Earnings", "/booster/earnings"],
    ["Wallet", "/booster/wallet"],
    ["Activity", "/booster/notifications"],
    ["Profile", "/booster/account/settings"],
    ["Security", "/booster/account/security"],
  ]);
  expect(within(nav).getByText("Account")).toHaveClass("side-h");
  // A Pro chat belongs to Assigned work.
  expect(
    within(nav).getByRole("link", { name: "Assigned work" }),
  ).toHaveAttribute("aria-current", "page");
  expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
});
