import { createTranslator, type Translator } from "../i18n/runtime";
import type { IconName } from "../ui/icon";
import { financeViewLabel } from "../payments/finance-views";

/**
 * Admin modules, grouped as in 03 §2.5 (DESIGN §7.3). Each module has its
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

function moduleGroups(t: Translator): AdminGroup[] {
  return [
    {
      label: t("admin:copy.workspace", { defaultValue: "Workspace" }),
      modules: [
        {
          href: "/admin",
          label: t("admin:copy.overview", { defaultValue: "Overview" }),
          icon: "gauge",
          keywords:
            "home" +
            " " +
            t("admin:search.keywords1", { defaultValue: "home" }),
        },
        {
          href: "/admin/orders",
          label: t("admin:copy.orders", { defaultValue: "Orders" }),
          icon: "receipt",
          keywords:
            "order queue boosts" +
            " " +
            t("admin:search.keywords2", { defaultValue: "order queue boosts" }),
        },
        {
          href: "/admin/support",
          label: t("admin:copy.messages", { defaultValue: "Messages" }),
          icon: "chats-circle",
          keywords:
            "support inbox conversations chat" +
            " " +
            t("admin:search.keywords3", {
              defaultValue: "support inbox conversations chat",
            }),
        },
        {
          href: "/admin/calendar",
          label: t("admin:copy.calendar", { defaultValue: "Calendar" }),
          icon: "calendar-dots",
          keywords:
            "staff calendars sessions schedule" +
            " " +
            t("admin:search.keywords4", {
              defaultValue: "staff calendars sessions schedule",
            }),
        },
        {
          href: "/admin/notifications",
          label: t("admin:copy.activity", { defaultValue: "Activity" }),
          icon: "pulse",
          keywords:
            "notifications" +
            " " +
            t("admin:search.keywords5", { defaultValue: "notifications" }),
        },
      ],
    },
    {
      label: t("ui:workspaceNavigation.people", { defaultValue: "People" }),
      modules: [
        {
          href: "/admin/customers",
          label: t("admin:copy.customers", { defaultValue: "Customers" }),
          icon: "users",
        },
        {
          href: "/admin/team/boosters",
          label: t("ui:workspaceNavigation.boosters", {
            defaultValue: "Boosters",
          }),
          icon: "user-gear",
          keywords:
            "team" +
            " " +
            t("admin:search.keywords6", { defaultValue: "team" }),
        },
        {
          href: "/admin/team/staff",
          label: t("ui:workspaceNavigation.staff", { defaultValue: "Staff" }),
          icon: "identification-badge",
          keywords:
            "team staff access administrators" +
            " " +
            t("admin:search.keywords7", {
              defaultValue: "team staff access administrators",
            }),
        },
      ],
    },
    {
      label: t("admin:copy.catalog", { defaultValue: "Catalog" }),
      modules: [
        {
          href: "/admin/catalog",
          label: t("admin:copy.catalogEditor", {
            defaultValue: "Catalog editor",
          }),
          icon: "books",
          keywords:
            "games services forms" +
            " " +
            t("admin:search.keywords8", {
              defaultValue: "games services forms",
            }),
        },
        {
          href: "/admin/coupons",
          label: t("admin:copy.coupons", { defaultValue: "Coupons" }),
          icon: "ticket",
        },
        {
          href: "/admin/discounts",
          label: t("admin:copy.discounts", { defaultValue: "Discounts" }),
          icon: "percent",
          keywords:
            "seller requests" +
            " " +
            t("admin:search.keywords9", { defaultValue: "seller requests" }),
        },
      ],
    },
    {
      label: t("admin:copy.commerce", { defaultValue: "Commerce" }),
      modules: [
        {
          href: "/admin/shop",
          label: t("admin:copy.shopProducts", {
            defaultValue: "Shop products",
          }),
          icon: "storefront",
        },
        {
          href: "/admin/shop/orders",
          label: t("admin:copy.shopDeliveries", {
            defaultValue: "Shop deliveries",
          }),
          icon: "package",
          keywords:
            "shop orders delivery queue fulfilment" +
            " " +
            t("admin:search.keywords10", {
              defaultValue: "shop orders delivery queue fulfilment",
            }),
        },
        {
          href: "/admin/shop/suppliers",
          label: t("admin:copy.suppliers", { defaultValue: "Suppliers" }),
          icon: "plugs-connected",
          keywords:
            "supplier catalog library routing automation" +
            " " +
            t("admin:search.keywords11", {
              defaultValue: "supplier catalog library routing automation",
            }),
        },
        {
          href: "/admin/accounts",
          label: t("admin:copy.accountsInventory", {
            defaultValue: "Accounts inventory",
          }),
          icon: "user-square",
          keywords:
            "account listings" +
            " " +
            t("admin:search.keywords12", { defaultValue: "account listings" }),
        },
        {
          href: "/admin/wanted-accounts",
          label: t("admin:copy.wantedAccounts", {
            defaultValue: "Wanted accounts",
          }),
          icon: "magnifying-glass",
        },
        {
          href: "/admin/submissions",
          label: t("admin:copy.submissions", { defaultValue: "Submissions" }),
          icon: "tray-arrow-down",
          keywords:
            "account sales sellers" +
            " " +
            t("admin:search.keywords13", {
              defaultValue: "account sales sellers",
            }),
        },
      ],
    },
    {
      label: t("admin:copy.money", { defaultValue: "Money" }),
      modules: [
        {
          href: "/admin/finance",
          label: t("admin:copy.finance", { defaultValue: "Finance" }),
          icon: "bank",
          keywords:
            "payments withdrawals deposits wallets payouts earnings policy reconcile" +
            " " +
            t("admin:search.keywords14", {
              defaultValue:
                "payments withdrawals deposits wallets payouts earnings policy reconcile",
            }),
        },
        {
          href: "/admin/finance/cases",
          label: t("admin:copy.refunds", { defaultValue: "Refunds" }),
          icon: "arrow-u-up-left",
          keywords:
            "refund reviews cases" +
            " " +
            t("admin:search.keywords15", {
              defaultValue: "refund reviews cases",
            }),
        },
      ],
    },
    {
      label: t("admin:copy.content", { defaultValue: "Content" }),
      modules: [
        {
          href: "/admin/news",
          label: t("admin:copy.news", { defaultValue: "News" }),
          icon: "newspaper",
          keywords:
            "articles guides" +
            " " +
            t("admin:search.keywords16", { defaultValue: "articles guides" }),
        },
        {
          href: "/admin/content",
          label: t("admin:copy.siteContent", { defaultValue: "Site content" }),
          icon: "layout",
          keywords:
            "content policies homepage terms" +
            " " +
            t("admin:search.keywords17", {
              defaultValue: "content policies homepage terms",
            }),
        },
        {
          href: "/admin/media",
          label: t("admin:copy.media", { defaultValue: "Media" }),
          icon: "images",
          keywords:
            "media directory uploads" +
            " " +
            t("admin:search.keywords18", {
              defaultValue: "media directory uploads",
            }),
        },
        {
          href: "/admin/reviews",
          label: t("admin:copy.reviews", { defaultValue: "Reviews" }),
          icon: "star",
          keywords:
            "review moderation" +
            " " +
            t("admin:search.keywords19", { defaultValue: "review moderation" }),
        },
      ],
    },
    {
      label: t("admin:copy.operations", { defaultValue: "Operations" }),
      modules: [
        {
          href: "/admin/reports",
          label: t("admin:copy.reports", { defaultValue: "Reports" }),
          icon: "chart-bar",
        },
        {
          href: "/admin/jobs",
          label: t("admin:copy.jobs", { defaultValue: "Jobs" }),
          icon: "gear-six",
          keywords:
            "background tasks" +
            " " +
            t("admin:search.keywords20", { defaultValue: "background tasks" }),
        },
        {
          href: "/admin/alerts",
          label: t("admin:copy.alerts", { defaultValue: "Alerts" }),
          icon: "bell-ringing",
          keywords:
            "availability alerts" +
            " " +
            t("admin:search.keywords21", {
              defaultValue: "availability alerts",
            }),
        },
        {
          href: "/admin/privacy",
          label: t("admin:copy.privacy", { defaultValue: "Privacy" }),
          icon: "shield-check",
          owner: true,
          keywords:
            "privacy requests deletion" +
            " " +
            t("admin:search.keywords22", {
              defaultValue: "privacy requests deletion",
            }),
        },
      ],
    },
  ];
}
export const adminGroups = moduleGroups(createTranslator("en"));

/** Groups with owner-only modules removed for other roles. */
export function visibleGroups(
  owner: boolean,
  t: Translator = createTranslator("en"),
): AdminGroup[] {
  return moduleGroups(t)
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

/**
 * The one module a path belongs to: the longest module path that is the
 * path itself or a parent of it. Overview only matches the admin root, so
 * every other page marks its own module (Shop deliveries is not Shop
 * products, Refunds is not Finance).
 */
export function currentModule(
  pathname: string,
  t: Translator = createTranslator("en"),
): AdminModule | undefined {
  const allModules = moduleGroups(t).flatMap((group) => group.modules);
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
export function searchModules(
  query: string,
  owner: boolean,
  t: Translator = createTranslator("en"),
): AdminModule[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return visibleGroups(owner, t).flatMap((group) =>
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
  t: Translator = createTranslator("en"),
): Crumb[] {
  const path = pathname.replace(/\/+$/, "") || "/admin";
  const root: Crumb = {
    label: t("admin:copy.admin", { defaultValue: "Admin" }),
    href: "/admin",
  };
  if (isAdminOverview(pathname))
    return [{ label: t("admin:copy.overview", { defaultValue: "Overview" }) }];
  if (path.startsWith("/admin/account/"))
    return [
      root,
      {
        label: t("admin:copy.account", { defaultValue: "Account" }),
        href: "/admin/account/settings",
      },
      { label: title },
    ];
  const module = currentModule(path, t);
  if (!module) return [root, { label: title }];
  if (module.href === path) return [root, { label: module.label }];
  const [segment, ...deeper] = path.startsWith("/admin/finance/")
    ? path.slice("/admin/finance/".length).split("/")
    : [];
  const view = segment ? financeViewLabel(segment, t) : undefined;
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
