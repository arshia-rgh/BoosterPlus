import { createTranslator, type Translator } from "../i18n/runtime";
import type { IconName } from "../ui/icon";

/** One workspace destination (03 §2.5, DESIGN §7.3). */
export type WorkspaceItem = {
  to: string;
  label: string;
  icon: IconName;
  /** Detail pages that mark this item (§7.3: a page marks its parent). */
  also?: readonly string[];
};

/** Customer side list, first group (DESIGN §7.3). */
export const customerPrimary: readonly WorkspaceItem[] = [
  { to: "/account", label: "Overview", icon: "layout" },
  { to: "/orders", label: "Orders", icon: "package" },
  { to: "/support", label: "Messages", icon: "chats-circle" },
  { to: "/account/wallet", label: "Wallet", icon: "wallet" },
  { to: "/sell", label: "Selling", icon: "users" },
];

/** Customer side list, "More" (DESIGN §7.3). */
export const customerSecondary: readonly WorkspaceItem[] = [
  { to: "/favorites", label: "Saved items", icon: "heart" },
  { to: "/reviews", label: "Reviews", icon: "star" },
  { to: "/availability", label: "Availability alerts", icon: "bell-ringing" },
  { to: "/notifications", label: "Notifications", icon: "bell" },
  {
    to: "/account/settings",
    label: "Settings",
    icon: "gear-six",
    also: [
      "/account/security",
      "/account/sessions",
      "/account/recovery",
      "/account/preferences",
    ],
  },
  { to: "/privacy", label: "Your data & privacy", icon: "shield-check" },
];

/** Pro menu (DESIGN §7.3): Today … Activity. */
export const boosterPrimary: readonly WorkspaceItem[] = [
  { to: "/booster", label: "Today", icon: "house" },
  {
    to: "/booster/orders",
    label: "Assigned work",
    icon: "list-checks",
    also: ["/booster/support"],
  },
  { to: "/booster/calendar", label: "Calendar", icon: "calendar-dots" },
  { to: "/booster/earnings", label: "Earnings", icon: "coins" },
  { to: "/booster/wallet", label: "Wallet", icon: "wallet" },
  { to: "/booster/notifications", label: "Activity", icon: "pulse" },
];

/** Pro menu, "Account" (DESIGN §7.3). */
export const boosterSecondary: readonly WorkspaceItem[] = [
  {
    to: "/booster/account/settings",
    label: "Profile",
    icon: "user-gear",
    also: ["/booster/account/preferences"],
  },
  {
    to: "/booster/account/security",
    label: "Security",
    icon: "shield-check",
    also: ["/booster/account/sessions", "/booster/account/recovery"],
  },
];

/**
 * The Pro avatar menu: the five account pages the ProProfile and
 * ProSecurity boards draw as tabs (owner, 13 December 2026, #558).
 */
export const boosterAccountMenu: readonly WorkspaceItem[] = [
  { to: "/booster/account/settings", label: "Profile", icon: "user-gear" },
  { to: "/booster/account/security", label: "Security", icon: "shield-check" },
  {
    to: "/booster/account/sessions",
    label: "Sessions",
    icon: "identification-badge",
  },
  {
    to: "/booster/account/recovery",
    label: "Recovery codes",
    icon: "lock-simple",
  },
  {
    to: "/booster/account/preferences",
    label: "Preferences",
    icon: "gear-six",
  },
];

/** Workspace roots are current only on themselves, not on their children. */
export const workspaceRoots = new Set(["/account", "/booster"]);

/**
 * The item a path belongs to, so a record page (`/orders/7C10`) keeps
 * Orders current and Sessions keeps Settings current. Overview and Today
 * match only their own path.
 */
export function currentItem(items: readonly WorkspaceItem[], pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  const under = (root: string) => path === root || path.startsWith(root + "/");
  let best: WorkspaceItem | undefined;
  let length = 0;
  for (const item of items) {
    const roots = [item.to, ...(item.also ?? [])];
    for (const root of roots) {
      const hit = workspaceRoots.has(root) ? path === root : under(root);
      if (hit && root.length > length) {
        best = item;
        length = root.length;
      }
    }
  }
  return best;
}

/** Other workspaces a verified identity may open (the avatar menu). */
export function otherWorkspaces(
  value: { capabilities: readonly string[] },
  booster: boolean,
  t: Translator = createTranslator("en"),
) {
  return [
    ...(!booster && value.capabilities.includes("booster")
      ? [
          {
            href: "/booster",
            label: t("account:navigation.Boosterworkspace", {
              defaultValue: "Booster workspace",
            }),
          },
        ]
      : []),
    ...(value.capabilities.includes("admin")
      ? [
          {
            href: "/admin/",
            label: t("account:navigation.Administration", {
              defaultValue: "Administration",
            }),
          },
        ]
      : []),
  ];
}

/** Localized presentation only; destinations and capabilities remain unchanged. */
export function localizedItems(
  items: readonly WorkspaceItem[],
  t: Translator,
): WorkspaceItem[] {
  return items.map((item) => ({
    ...item,
    label: t(`account:navigation.${item.label.replace(/[^A-Za-z]/g, "")}`, {
      defaultValue: item.label,
    }),
  }));
}
