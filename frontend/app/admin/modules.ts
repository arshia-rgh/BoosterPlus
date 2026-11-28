import type { IconName } from "../ui/icon";
import { financeViewLabel } from "../payments/finance-views";

/**
 * Admin modules in six groups (R-082: Work, People, Money, Catalog & shop,
 * Content, System), from 03 §2.5 (DESIGN §7.3). Each module has its
 * own icon. `owner` modules are hidden for other roles, never disabled.
 */
export type AdminModule = {
  href: string;
  label: string;
  icon: IconName;
  owner?: boolean;
  /** Extra words the module search matches (former names, synonyms). */
  keywords?: string;
};
export type AdminGroup = { label: string; modules: AdminModule[] };

export const adminGroups: AdminGroup[] = [
  {
    label: "Work",
    modules: [
      { href: "/admin", label: "Overview", icon: "gauge", keywords: "home" },
      {
        href: "/admin/orders",
        label: "Orders",
        icon: "receipt",
        keywords: "order queue boosts",
      },
      {
        href: "/admin/support",
        label: "Messages",
        icon: "chats-circle",
        keywords: "support inbox conversations chat",
      },
      {
        href: "/admin/calendar",
        label: "Calendar",
        icon: "calendar-dots",
        keywords: "staff calendars sessions schedule",
      },
      {
        href: "/admin/notifications",
        label: "Activity",
        icon: "pulse",
        keywords: "notifications",
      },
    ],
  },
  {
    label: "People",
    modules: [
      { href: "/admin/customers", label: "Customers", icon: "users" },
      {
        href: "/admin/team/boosters",
        label: "Boosters",
        icon: "user-gear",
        keywords: "team",
      },
      {
        href: "/admin/team/staff",
        label: "Staff",
        icon: "identification-badge",
        keywords: "team staff access administrators",
      },
    ],
  },
  {
    label: "Money",
    modules: [
      {
        href: "/admin/finance",
        label: "Finance",
        icon: "bank",
        keywords:
          "payments withdrawals deposits wallets payouts earnings policy reconcile",
      },
      {
        href: "/admin/finance/cases",
        label: "Refunds",
        icon: "arrow-u-up-left",
        keywords: "refund reviews cases",
      },
    ],
  },
  {
    label: "Catalog & shop",
    modules: [
      {
        href: "/admin/catalog",
        label: "Catalog editor",
        icon: "books",
        keywords: "games services forms",
      },
      { href: "/admin/coupons", label: "Coupons", icon: "ticket" },
      {
        href: "/admin/discounts",
        label: "Discounts",
        icon: "percent",
        keywords: "seller requests",
      },
      { href: "/admin/shop", label: "Shop products", icon: "storefront" },
      {
        href: "/admin/shop/orders",
        label: "Shop deliveries",
        icon: "package",
        keywords: "shop orders delivery queue fulfilment",
      },
      {
        href: "/admin/shop/suppliers",
        label: "Suppliers",
        icon: "plugs-connected",
        keywords: "supplier catalog library routing automation",
      },
      {
        href: "/admin/accounts",
        label: "Accounts inventory",
        icon: "user-square",
        keywords: "account listings",
      },
      {
        href: "/admin/wanted-accounts",
        label: "Wanted accounts",
        icon: "magnifying-glass",
      },
      {
        href: "/admin/submissions",
        label: "Submissions",
        icon: "tray-arrow-down",
        keywords: "account sales sellers",
      },
    ],
  },
  {
    label: "Content",
    modules: [
      {
        href: "/admin/news",
        label: "News",
        icon: "newspaper",
        keywords: "articles guides",
      },
      {
        href: "/admin/content",
        label: "Site content",
        icon: "layout",
        keywords: "content policies homepage terms",
      },
      {
        href: "/admin/media",
        label: "Media",
        icon: "images",
        keywords: "media directory uploads",
      },
      {
        href: "/admin/reviews",
        label: "Reviews",
        icon: "star",
        keywords: "review moderation",
      },
    ],
  },
  {
    label: "System",
    modules: [
      { href: "/admin/reports", label: "Reports", icon: "chart-bar" },
      {
        href: "/admin/jobs",
        label: "Jobs",
        icon: "gear-six",
        keywords: "background tasks",
      },
      {
        href: "/admin/alerts",
        label: "Alerts",
        icon: "bell-ringing",
        keywords: "availability alerts",
      },
      {
        href: "/admin/privacy",
        label: "Privacy",
        icon: "shield-check",
        owner: true,
        keywords: "privacy requests deletion",
      },
    ],
  },
];

/** Groups with owner-only modules removed for other roles. */
export function visibleGroups(owner: boolean): AdminGroup[] {
  return adminGroups
    .map((group) => ({
      ...group,
      modules: group.modules.filter((module) => owner || !module.owner),
    }))
    .filter((group) => group.modules.length > 0);
}

/** Overview is current on /admin and /admin/, and nowhere else. */
export function isAdminOverview(pathname: string) {
  return /^\/admin\/?$/.test(pathname);
}

const allModules = adminGroups.flatMap((group) => group.modules);

/**
 * The one module a path belongs to: the longest module path that is the
 * path itself or a parent of it. Overview only matches the admin root, so
 * every other page marks its own module (Shop deliveries is not Shop
 * products, Refunds is not Finance).
 */
export function currentModule(pathname: string): AdminModule | undefined {
  if (isAdminOverview(pathname)) return allModules[0];
  const path = pathname.replace(/\/+$/, "");
  let best: AdminModule | undefined;
  for (const module of allModules) {
    if (module.href === "/admin") continue;
    if (path !== module.href && !path.startsWith(`${module.href}/`)) continue;
    if (!best || module.href.length > best.href.length) best = module;
  }
  return best;
}

/** Module search: matches label, group and keywords, case-insensitive. */
export function searchModules(query: string, owner: boolean): AdminModule[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return visibleGroups(owner).flatMap((group) =>
    group.modules.filter((module) => {
      const text =
        `${module.label} ${group.label} ${module.keywords ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    }),
  );
}

export type Crumb = { label: string; href?: string };

/**
 * Breadcrumbs (DESIGN §6.5): Admin › Module › Page. The last item is the
 * page itself (aria-current, not a link). A module's own page shows
 * Admin › Module; account pages show Admin › Account › Page.
 */
export function adminBreadcrumbs(
  pathname: string,
  title: string,
  /** The filtered list a record was opened from (04 §14.2). */
  from?: Crumb,
): Crumb[] {
  const path = pathname.replace(/\/+$/, "") || "/admin";
  const root: Crumb = { label: "Admin", href: "/admin" };
  if (isAdminOverview(pathname)) return [{ label: "Overview" }];
  if (path.startsWith("/admin/account/"))
    return [
      root,
      { label: "Account", href: "/admin/account/settings" },
      { label: title },
    ];
  const module = currentModule(path);
  if (!module) return [root, { label: title }];
  if (module.href === path) return [root, { label: module.label }];
  const [segment, ...deeper] = path.startsWith("/admin/finance/")
    ? path.slice("/admin/finance/".length).split("/")
    : [];
  const view = segment ? financeViewLabel(segment) : undefined;
  if (module.href === "/admin/finance" && segment && view)
    return deeper.length
      ? [
          root,
          { label: module.label, href: module.href },
          { label: view, href: `/admin/finance/${segment}` },
          { label: title },
        ]
      : [root, { label: module.label, href: module.href }, { label: view }];
  return [
    root,
    { label: module.label, href: module.href },
    ...(from ? [from] : []),
    { label: title },
  ];
}
