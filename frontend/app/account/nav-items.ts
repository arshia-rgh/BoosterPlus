import { createTranslator, type Translator } from "../i18n/runtime";
import type { IconName } from "../ui/icon";

/** One workspace destination (03 §2.5, DESIGN §7.3). */
export type WorkspaceItem = {
  to: string;
  label: string;
  icon: IconName;
  /** Which published count this item carries, if any. */
  count?: "orders" | "messages";
};

/** Customer primary navigation: rail, top tabs and the five-item bottom bar. */
export const customerPrimary: readonly WorkspaceItem[] = [
  { to: "/account", label: "Overview", icon: "house" },
  { to: "/orders", label: "Orders", icon: "receipt", count: "orders" },
  {
    to: "/support",
    label: "Messages",
    icon: "chats-circle",
    count: "messages",
  },
  { to: "/account/wallet", label: "Wallet", icon: "wallet" },
  { to: "/sell", label: "Selling", icon: "tag" },
];

/** Booster primary navigation (03 §2.5, DESIGN §7.3). */
export const boosterPrimary: readonly WorkspaceItem[] = [
  { to: "/booster", label: "Home", icon: "house" },
  { to: "/booster/orders", label: "Orders", icon: "list-checks" },
  { to: "/booster/calendar", label: "Calendar", icon: "calendar-dots" },
  {
    to: "/booster/earnings",
    label: "Earnings",
    icon: "coins",
  },
  { to: "/booster/wallet", label: "Wallet", icon: "wallet" },
];

/** Secondary items: the avatar menu and the rail foot (§7.3). */
export const customerSecondary: readonly WorkspaceItem[] = [
  { to: "/favorites", label: "Saved items", icon: "heart" },
  { to: "/reviews", label: "Reviews", icon: "star" },
  { to: "/availability", label: "Availability alerts", icon: "bell-ringing" },
  { to: "/notifications", label: "Notifications", icon: "bell" },
  { to: "/account/settings", label: "Settings", icon: "gear-six" },
  { to: "/account/security", label: "Security", icon: "shield-check" },
];

export const boosterSecondary: readonly WorkspaceItem[] = [
  { to: "/booster/notifications", label: "Notifications", icon: "bell" },
  { to: "/booster/account/settings", label: "Profile", icon: "user-gear" },
  { to: "/booster/account/security", label: "Security", icon: "shield-check" },
  { to: "/booster/account/sessions", label: "Sessions", icon: "list" },
  {
    to: "/booster/account/recovery",
    label: "Recovery codes",
    icon: "lock-simple",
  },
];

/** Workspace roots are current only on themselves, not on their children. */
export const workspaceRoots = new Set(["/account", "/booster"]);

/**
 * The primary item a path belongs to, so a record page (`/orders/7C10`)
 * keeps Orders current. Overview and Home match only their own path.
 */
export function currentItem(items: readonly WorkspaceItem[], pathname: string) {
  const path = pathname.replace(/\/+$/, "") || "/";
  let best: WorkspaceItem | undefined;
  for (const item of items) {
    const exact = path === item.to;
    const nested =
      !workspaceRoots.has(item.to) && path.startsWith(item.to + "/");
    if ((exact || nested) && (!best || item.to.length > best.to.length))
      best = item;
  }
  return best;
}

/** Other workspaces a verified identity may open (avatar menu, rail foot). */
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
    label: t(`account:navigation.${item.label.replaceAll(" ", "")}`, {
      defaultValue: item.label,
    }),
  }));
}
