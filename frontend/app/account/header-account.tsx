import { useI18n } from "../i18n/provider";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { Anchor, Link, useLocation } from "../portal-router";
import { command, errorMessage } from "../identity/api";
import type { Portal } from "../identity/portal";
import { clearConfigurationDraft } from "../catalog/configuration-draft";
import { Icon } from "../ui/icon";
import { useAnchoredPopover } from "../ui/popover-anchor";
import { clearGoogleReturn } from "./return-path";
import { useUnreadActivity } from "./activity-count";
import {
  localizedItems,
  boosterAccountMenu,
  boosterPrimary,
  customerPrimary,
  customerSecondary,
} from "./nav-items";
import "./header-account.css";
import { ButtonLabels } from "../ui/primitives";

/**
 * Ends the current portal session from the avatar menu. The session-changed
 * event that `command` dispatches lets every reader (header, workspace,
 * identity pages) drop the signed-in state.
 */
export async function signOut(portal: Portal) {
  await command("/auth/logout", {}, portal);
  clearGoogleReturn(portal);
  if (portal === "customer") clearConfigurationDraft();
}

/** The header bell (03 §2.5, DESIGN §7.2): account activity, with the
 * unread count in a jade badge. */
export function NotificationBell({
  booster,
  viewer,
}: {
  booster: boolean;
  viewer: string;
}) {
  const { t, formatNumber } = useI18n("account");
  const unread = useUnreadActivity(viewer);
  const count = unread.replace(/\d+/, (value) => formatNumber(Number(value)));
  const name = booster
    ? t("account:copy.notifications", { defaultValue: "Notifications" })
    : t("account:navigation.accountActivity", {
        defaultValue: "Account activity",
      });
  return (
    <Link
      className="btn icon-btn header-bell"
      data-variant="quiet"
      to={booster ? "/booster/notifications" : "/notifications"}
      aria-label={
        unread
          ? t("account:navigation.activityUnread", {
              defaultValue: "{{name}}, {{countLabel}} unread",
              name,
              countLabel: count,
            })
          : name
      }
    >
      <Icon name="bell" />
      {unread && (
        <span className="header-bell-count" aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}

/** Messages in the storefront header, from 1024 (DESIGN §7.2). */
export function MessagesLink() {
  const { t } = useI18n("account");
  return (
    <Link
      className="btn icon-btn header-messages"
      data-variant="quiet"
      to="/support"
      aria-label={t("account:navigation.Messages", {
        defaultValue: "Messages",
      })}
    >
      <Icon name="chats-circle" />
    </Link>
  );
}

/** Sign out of this portal; a failure is said under the control. */
export function SignOut({
  booster,
  className,
  menuItem = false,
}: {
  booster: boolean;
  className: string;
  menuItem?: boolean;
}) {
  const { t } = useI18n("account");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  return (
    <>
      <button
        type="button"
        role={menuItem ? "menuitem" : undefined}
        className={className}
        aria-busy={busy}
        aria-disabled={busy || undefined}
        onClick={() => {
          if (busy) return;
          setBusy(true);
          setFailure("");
          void signOut(booster ? "booster" : "customer")
            .catch((error: unknown) => {
              setFailure(errorMessage(error, t));
            })
            .finally(() => {
              setBusy(false);
            });
        }}
      >
        <Icon name="sign-out" size="sm" />
        <span className="busy-text">
          <ButtonLabels
            busy={busy}
            busyLabel={t("account:copy.signingOut", {
              defaultValue: "Signing out…",
            })}
          >
            {t("account:copy.signOut", { defaultValue: "Sign out" })}
          </ButtonLabels>
        </span>
      </button>
      {failure && (
        <p className="avatar-menu-error" role="alert">
          {failure}
        </p>
      )}
    </>
  );
}

/**
 * The signed-in rows of the storefront menu sheet below 1024 (§7.2):
 * Messages, the account and Sign out.
 */
export function SheetAccount({ name }: { name: string }) {
  const { t } = useI18n("account");
  const { pathname } = useLocation();
  // Messages covers its conversations, as the side list does; /account's
  // sub-pages are their own side-list items.
  const current = (path: string, nested = false) =>
    pathname === path || (nested && pathname.startsWith(`${path}/`))
      ? "page"
      : undefined;
  const close = (event: MouseEvent<HTMLElement>) => {
    closeMenu(event);
  };
  return (
    <ul className="site-menu-rows">
      <li>
        <Link
          to="/support"
          className="navl"
          aria-current={current("/support", true)}
          onClick={close}
        >
          <Icon name="chats-circle" size="sm" />
          {t("account:navigation.Messages", { defaultValue: "Messages" })}
        </Link>
      </li>
      <li>
        <Link
          to="/account"
          className="navl"
          aria-current={current("/account")}
          onClick={close}
        >
          <Icon name="user-circle" size="sm" />
          {name ||
            t("account:copy.yourAccount", { defaultValue: "Your account" })}
        </Link>
      </li>
      <li>
        <SignOut booster={false} className="navl" />
      </li>
    </ul>
  );
}

function closeMenu(event: MouseEvent<HTMLElement>) {
  const popover = event.currentTarget.closest<HTMLElement>("[popover]");
  try {
    popover?.hidePopover();
  } catch {
    // Already hidden.
  }
}

/** Tab out of the menu closes it, as a menu should (WAI-ARIA menu). */
function leaveMenu(event: FocusEvent<HTMLElement>) {
  const menu = event.currentTarget;
  const next = event.relatedTarget;
  // No next target: a click away, which light dismiss already handles. Its
  // own button toggles it on click (as in the language list, selector.tsx).
  if (
    !(next instanceof Element) ||
    menu.contains(next) ||
    next.getAttribute("popovertarget") === menu.id
  )
    return;
  try {
    menu.hidePopover();
  } catch {
    // Already hidden.
  }
}

/**
 * Menu keyboard model (DESIGN §6.4): arrows move between items, Home/End
 * jump, letters jump to the next item that starts with them. Escape and
 * light dismiss come from the popover itself.
 */
function onMenuKey(event: KeyboardEvent<HTMLElement>) {
  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'),
  ).filter((item) => !item.hasAttribute("disabled"));
  if (!items.length) return;
  const index = items.indexOf(document.activeElement as HTMLElement);
  let next: HTMLElement | undefined;
  if (event.key === "ArrowDown") next = items[(index + 1) % items.length];
  else if (event.key === "ArrowUp")
    next = items.at(index <= 0 ? -1 : index - 1);
  else if (event.key === "Home") next = items[0];
  else if (event.key === "End") next = items.at(-1);
  else if (/^\p{L}$/u.test(event.key) && !event.ctrlKey && !event.metaKey) {
    const letter = event.key.toLowerCase();
    const ordered = [...items.slice(index + 1), ...items.slice(0, index + 1)];
    next = ordered.find((item) =>
      item.textContent.trim().toLowerCase().startsWith(letter),
    );
  }
  if (!next) return;
  event.preventDefault();
  next.focus();
}

/**
 * The avatar menu (DESIGN §7.1, §7.3): secondary destinations and Sign out.
 * Outside the workspace it also carries the primary destinations, because
 * the workspace side list is not on storefront pages.
 */
export function AvatarMenu({
  booster,
  name,
  workspace,
  extra = [],
}: {
  booster: boolean;
  name: string;
  workspace: boolean;
  /** Other workspaces this identity may open, e.g. Administration. */
  extra?: readonly { href: string; label: string }[];
}) {
  const { t } = useI18n("account");
  const id = useId().replace(/:/g, "");
  const menuId = `avatar-menu-${id}`;
  // The storefront menu ends under its button; Pro's at the bar's end.
  useAnchoredPopover(menuId, !booster);
  const menu = useRef<HTMLDivElement>(null);
  // Each opening gets a fresh Sign out: an old failure is not shown again.
  const [opened, setOpened] = useState(0);
  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    const toggled = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      setOpened((count) => count + 1);
      element.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    };
    element.addEventListener("toggle", toggled);
    return () => {
      element.removeEventListener("toggle", toggled);
    };
  }, []);
  const primary = localizedItems(booster ? boosterPrimary : customerPrimary, t);
  const secondary = localizedItems(
    booster ? boosterAccountMenu : customerSecondary,
    t,
  );
  const items = workspace ? secondary : [...primary, ...secondary];
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <div className="avatar-menu">
      {/* §7.2: the storefront's Account icon button; §7.1: the staff
          shell's avatar. Both open this menu. */}
      <button
        type="button"
        className="btn icon-btn avatar-trigger"
        data-variant="quiet"
        popoverTarget={menuId}
        aria-haspopup="menu"
        aria-label={
          booster
            ? t("headerAccount.accountMenu", { defaultValue: "Account menu" })
            : t("account:copy.yourAccount", { defaultValue: "Your account" })
        }
      >
        {booster ? (
          <span className="avatar-initial" aria-hidden="true">
            {initial || <Icon name="user-circle" />}
          </span>
        ) : (
          <Icon name="user-circle" />
        )}
      </button>
      <div
        ref={menu}
        id={menuId}
        className="avatar-menu-popover"
        popover="auto"
        role="menu"
        tabIndex={-1}
        aria-label={t("headerAccount.accountMenu", {
          defaultValue: "Account menu",
        })}
        onKeyDown={onMenuKey}
        onBlur={leaveMenu}
      >
        <p className="avatar-menu-name" role="presentation">
          {name ||
            (booster
              ? t("account:copy.boosterAccount", {
                  defaultValue: "Booster account",
                })
              : t("account:copy.yourAccount", {
                  defaultValue: "Your account",
                }))}
        </p>
        {items.map((item) => (
          <Link
            key={item.to}
            role="menuitem"
            className="avatar-menu-item"
            to={item.to}
            onClick={closeMenu}
          >
            {item.label}
          </Link>
        ))}
        {extra.map((item) => (
          <Anchor
            key={item.href}
            role="menuitem"
            className="avatar-menu-item"
            href={item.href}
          >
            {item.label}
          </Anchor>
        ))}
        <hr className="avatar-menu-divider" />
        <SignOut
          key={opened}
          booster={booster}
          className="avatar-menu-item"
          menuItem
        />
      </div>
    </div>
  );
}
