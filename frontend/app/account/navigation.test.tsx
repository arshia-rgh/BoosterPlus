import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import type { Session } from "../identity/api";
import AccountNavigation from "./navigation";
import {
  boosterPrimary,
  boosterSecondary,
  currentItem,
  customerPrimary,
  customerSecondary,
  localizedItems,
} from "./nav-items";
import { createTranslator, type Translator } from "../i18n/runtime";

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

function show(path: string, session: Session) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AccountNavigation session={session} action={<button>Sign out</button>} />
    </MemoryRouter>,
  );
}

const linksOf = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

it("gives customers the five primary destinations, then More (DESIGN §7.3)", () => {
  show("/orders/7c10", customer);
  const nav = screen.getByRole("navigation", { name: "Your account" });
  expect(linksOf(nav)).toEqual([
    ["Overview", "/account"],
    ["Orders", "/orders"],
    ["Messages", "/support"],
    ["Wallet", "/account/wallet"],
    ["Selling", "/sell"],
    ["Saved items", "/favorites"],
    ["Reviews", "/reviews"],
    ["Availability alerts", "/availability"],
    ["Notifications", "/notifications"],
    ["Settings", "/account/settings"],
    ["Your data & privacy", "/privacy"],
  ]);
  // "More" heads the secondary group, between Selling and Saved items.
  const more = within(nav).getByText("More");
  expect(
    within(nav)
      .getByRole("link", { name: "Selling" })
      .compareDocumentPosition(more) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    more.compareDocumentPosition(
      within(nav).getByRole("link", { name: "Saved items" }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  // A record page keeps its list current.
  expect(within(nav).getByRole("link", { name: "Orders" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    within(nav).getByRole("link", { name: "Overview" }),
  ).not.toHaveAttribute("aria-current");
  expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
});

it("marks the secondary item a detail page belongs to, and shows no sign out to a verified customer", () => {
  show("/account/sessions", customer);
  const nav = screen.getByRole("navigation", { name: "Your account" });
  expect(within(nav).getByRole("link", { name: "Settings" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
});

it("gives the same destinations to the Account section picker, naming the current one", () => {
  show("/favorites", customer);
  expect(
    screen.getByRole("button", { name: "Account section Saved items" }),
  ).toBeInTheDocument();
  // The picker is the landmark (card #586); its list is a closed popover
  // until the field opens it.
  const picker = screen.getByRole("navigation", { name: "Account section" });
  expect(
    within(picker)
      .getAllByRole("link", { hidden: true })
      .map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual(linksOf(screen.getByRole("navigation", { name: "Your account" })));
  expect(
    within(picker).getByRole("link", { name: "Saved items", hidden: true }),
  ).toHaveAttribute("aria-current", "page");
});

it("leaves booster pages to the Pro staff shell", () => {
  const { container } = show("/booster/", booster);
  expect(container).toBeEmptyDOMElement();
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
  const customerAll = [...customerPrimary, ...customerSecondary];
  expect(currentItem(customerAll, "/account/settings")?.label).toBe("Settings");
  expect(currentItem(customerAll, "/account/recovery")?.label).toBe("Settings");
  const boosterAll = [...boosterPrimary, ...boosterSecondary];
  expect(currentItem(boosterAll, "/booster/")?.label).toBe("Today");
  expect(currentItem(boosterAll, "/booster/wallet")?.label).toBe("Wallet");
  expect(currentItem(boosterAll, "/booster/support/7c10")?.label).toBe(
    "Assigned work",
  );
  expect(currentItem(boosterAll, "/booster/account/recovery")?.label).toBe(
    "Security",
  );
  expect(currentItem(boosterAll, "/booster/unknown")).toBeUndefined();
});

it("localizes labels by their letters only, keeping destinations", () => {
  const t = createTranslator("en");
  expect(
    localizedItems(customerSecondary, t).map((item) => [item.label, item.to]),
  ).toEqual(customerSecondary.map((item) => [item.label, item.to]));
  const keys: string[] = [];
  localizedItems(customerSecondary, ((key: string) => {
    keys.push(key);
    return key;
  }) as unknown as Translator);
  expect(keys).toContain("account:navigation.Yourdataprivacy");
  expect(keys).toContain("account:navigation.Availabilityalerts");
});
