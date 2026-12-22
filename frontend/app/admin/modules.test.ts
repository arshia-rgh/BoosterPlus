import { expect, it } from "vitest";
import {
  adminBreadcrumbs,
  adminGroups,
  currentModule,
  isAdminOverview,
  searchModules,
  visibleGroups,
} from "./modules";

it("marks Overview current on the admin root only (§6.5)", () => {
  expect(isAdminOverview("/admin")).toBe(true);
  expect(isAdminOverview("/admin/")).toBe(true);
  expect(isAdminOverview("/admin/orders")).toBe(false);
});

it("gives every module a distinct icon (DESIGN §6.10)", () => {
  const icons = adminGroups.flatMap((group) =>
    group.modules.map((module) => module.icon),
  );
  expect(new Set(icons).size).toBe(icons.length);
});

it("picks the most specific module for a path", () => {
  const label = (path: string) => currentModule(path)?.label;
  expect(label("/admin")).toBe("Overview");
  expect(label("/admin/orders/abc")).toBe("Orders");
  expect(label("/admin/shop")).toBe("Shop products");
  expect(label("/admin/shop/orders")).toBe("Shop deliveries");
  expect(label("/admin/shop/suppliers")).toBe("Suppliers");
  expect(label("/admin/shop/abc")).toBe("Shop products");
  expect(label("/admin/finance/withdrawals")).toBe("Finance");
  expect(label("/admin/finance/cases")).toBe("Refunds");
  expect(label("/admin/finance/wallets/abc")).toBe("Finance");
  expect(label("/admin/discounts/requests/abc")).toBe("Discounts");
  expect(label("/admin/account/security")).toBeUndefined();
  expect(label("/administrator")).toBeUndefined();
});

it("hides owner-only modules from other roles", () => {
  const hrefs = (owner: boolean) =>
    visibleGroups(owner).flatMap((group) =>
      group.modules.map((module) => module.href),
    );
  expect(hrefs(false)).not.toContain("/admin/privacy");
  expect(hrefs(true)).toContain("/admin/privacy");
  expect(searchModules("privacy", false)).toEqual([]);
  expect(searchModules("privacy", true).map((m) => m.href)).toEqual([
    "/admin/privacy",
  ]);
});

it("searches labels, groups and former names", () => {
  expect(searchModules("support inbox", false).map((m) => m.label)).toEqual([
    "Messages",
  ]);
  expect(searchModules("money", false).map((m) => m.label)).toEqual([
    "Finance",
    "Refunds",
  ]);
  expect(searchModules("   ", false)).toEqual([]);
});

it("builds breadcrumbs from the module and page", () => {
  expect(adminBreadcrumbs("/admin", "Administration")).toEqual([
    { label: "Overview" },
  ]);
  expect(adminBreadcrumbs("/admin/orders", "Order queue")).toEqual([
    { label: "Admin", href: "/admin" },
    { label: "Orders" },
  ]);
  expect(adminBreadcrumbs("/admin/orders/abc", "Manage order")).toEqual([
    { label: "Admin", href: "/admin" },
    { label: "Orders", href: "/admin/orders" },
    { label: "Manage order" },
  ]);
  // #570 boards: a finance view's crumbs end at "Finance"; the tab row
  // names the view.
  expect(adminBreadcrumbs("/admin/finance/withdrawals", "Finance")).toEqual([
    { label: "Admin", href: "/admin" },
    { label: "Finance" },
  ]);
  expect(
    adminBreadcrumbs("/admin/finance/booster-earnings/abc", "Booster pay"),
  ).toEqual([
    { label: "Admin", href: "/admin" },
    { label: "Finance", href: "/admin/finance" },
    { label: "Booster earnings", href: "/admin/finance/booster-earnings" },
    { label: "Booster pay" },
  ]);
  // Settings draw their own plain trail (SettingsCrumbs); the shell's needs three.
  expect(
    adminBreadcrumbs("/admin/account/security", "Account security"),
  ).toEqual([
    { label: "Admin", href: "/admin" },
    { label: "Account security" },
  ]);
});
