import { useI18n } from "../i18n/provider";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { Anchor, Link } from "../portal-router";
import { command, errorMessage } from "../identity/api";
import type { Portal } from "../identity/portal";
import { clearConfigurationDraft } from "../catalog/configuration-draft";
import { Icon } from "../ui/icon";
import { clearGoogleReturn } from "./return-path";
import { useUnreadActivity } from "./activity-count";
import {
  localizedItems,
  boosterPrimary,
  boosterSecondary,
  customerPrimary,
  customerSecondary,
} from "./nav-items";
import "./header-account.css";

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

/** The header bell (03 §2.5): notifications, with the unread count. */
export function NotificationBell({
  booster,
  viewer,
}: {
  booster: boolean;
  viewer: string;
}) {
  const { t, formatNumber } = useI18n("account");
  const unread = useUnreadActivity(viewer);
  return (
    <Link
      className="header-bell"
      to={booster ? "/booster/notifications" : "/notifications"}
      aria-label={
        unread
          ? t("account:navigation.notificationsUnread", {
              defaultValue: "Notifications, {{countLabel}} unread",
              countLabel: unread.replace(/\d+/, (value) =>
                formatNumber(Number(value)),
              ),
            })
          : t("account:copy.notifications", { defaultValue: "Notifications" })
      }
    >
      <Icon name="bell" />
      {unread && (
        <span className="header-bell-count" aria-hidden="true">
          {unread.replace(/\d+/, (value) => formatNumber(Number(value)))}
        </span>
      )}
    </Link>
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
 * the rail and the bottom bar are not on storefront pages.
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
  const menu = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  useEffect(() => {
    const element = menu.current;
    if (!element) return;
    const toggled = (event: Event) => {
      if ((event as ToggleEvent).newState !== "open") return;
      setFailure("");
      element.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    };
    element.addEventListener("toggle", toggled);
    return () => {
      element.removeEventListener("toggle", toggled);
    };
  }, []);
  const primary = localizedItems(booster ? boosterPrimary : customerPrimary, t);
  const secondary = localizedItems(
    booster ? boosterSecondary : customerSecondary,
    t,
  );
  const items = workspace ? secondary : [...primary, ...secondary];
  const initial = name.trim().charAt(0).toUpperCase();
  return (
    <div className="avatar-menu">
      <button
        type="button"
        className="avatar-trigger"
        popoverTarget={menuId}
        aria-haspopup="menu"
        aria-label={t("headerAccount.accountMenu", {
          defaultValue: "Account menu",
        })}
      >
        <span className="avatar-initial" aria-hidden="true">
          {initial || <Icon name="user-circle" />}
        </span>
        <Icon name="caret-down" size="sm" />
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
        <button
          type="button"
          role="menuitem"
          className="avatar-menu-item"
          aria-busy={busy}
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
          {busy
            ? t("account:copy.signingOut", { defaultValue: "Signing out…" })
            : t("account:copy.signOut", { defaultValue: "Sign out" })}
        </button>
        {failure && (
          <p className="avatar-menu-error" role="alert">
            {failure}
          </p>
        )}
      </div>
    </div>
  );
}
