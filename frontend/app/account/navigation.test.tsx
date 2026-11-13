import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";
import type { Session } from "../identity/api";
import AccountNavigation from "./navigation";
import { publishWorkspaceCounts } from "./activity-count";
import { currentItem, customerPrimary } from "./nav-items";

const customer = {
  portal: "customer",
  user: {
    id: "u1",
    portal: "customer",
    display_name: "Sam",
    email: "sam@example.com",
  },
  csrf_token: "x".repeat(40),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: ["account"],
  terms_version: "1",
  terms_url: "/terms",
} as unknown as Session;
const booster = {
  ...customer,
  portal: "booster",
  user: { ...customer.user, portal: "booster" },
  capabilities: ["booster"],
} as unknown as Session;

afterEach(() => {
  publishWorkspaceCounts(null);
});

function show(path: string, session: Session) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AccountNavigation session={session} action={<button>Sign out</button>} />
    </MemoryRouter>,
  );
}

it("gives customers the five primary destinations in one list (03 §2.5)", () => {
  show("/orders/7c10", customer);
  const nav = screen.getByRole("navigation", { name: "Account navigation" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Overview", "/account"],
    ["Orders", "/orders"],
    ["Messages", "/support"],
    ["Wallet", "/account/wallet"],
    ["Selling", "/sell"],
  ]);
  // A record page keeps its list current.
  expect(within(nav).getByRole("link", { name: "Orders" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    within(nav).getByRole("link", { name: "Overview" }),
  ).not.toHaveAttribute("aria-current");
});

it("keeps every secondary destination at the rail foot with sign out", () => {
  show("/favorites", customer);
  const more = screen.getByRole("navigation", { name: "More account pages" });
  for (const [name, href] of [
    ["Saved items", "/favorites"],
    ["Reviews", "/reviews"],
    ["Availability alerts", "/availability"],
    ["Notifications", "/notifications"],
    ["Settings", "/account/settings"],
    ["Security", "/account/security"],
  ] as const)
    expect(within(more).getByRole("link", { name })).toHaveAttribute(
      "href",
      href,
    );
  expect(
    within(more).getByRole("link", { name: "Saved items" }),
  ).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
});

it("shows orders waiting for the customer and unread messages as badges", () => {
  show("/account", customer);
  act(() => {
    publishWorkspaceCounts({ orders: "2", messages: "5+" });
  });
  const nav = screen.getByRole("navigation", { name: "Account navigation" });
  expect(
    within(nav).getByRole("link", { name: "Orders, 2 waiting for you" }),
  ).toHaveTextContent("Orders2");
  expect(
    within(nav).getByRole("link", { name: "Messages, 5+ unread" }),
  ).toBeInTheDocument();
  expect(within(nav).getByRole("link", { name: "Overview" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

it("gives boosters Home, Orders, Calendar, Earnings and Wallet", () => {
  show("/booster/", booster);
  const nav = screen.getByRole("navigation", { name: "Booster navigation" });
  expect(
    within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent),
  ).toEqual(["Home", "Orders", "Calendar", "Earnings", "Wallet"]);
  expect(within(nav).getByRole("link", { name: "Home" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    within(
      screen.getByRole("navigation", { name: "More booster pages" }),
    ).getByRole("link", { name: "Recovery codes" }),
  ).toHaveAttribute("href", "/booster/account/recovery");
});

it("keeps an unverified identity to its sign-in action", () => {
  show("/account", { ...customer, mfa_required: true });
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
});

it("matches nested paths but keeps workspace roots exact", () => {
  expect(currentItem(customerPrimary, "/account/wallet")?.label).toBe("Wallet");
  expect(currentItem(customerPrimary, "/account/settings")).toBeUndefined();
  expect(currentItem(customerPrimary, "/sell/new")?.label).toBe("Selling");
  expect(currentItem(customerPrimary, "/account/")?.label).toBe("Overview");
});
