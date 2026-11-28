import { useSyncExternalStore, type ReactNode } from "react";
import { Anchor, Link, useLocation } from "../portal-router";
import type { Session } from "../identity/api";
import { Icon } from "../ui/icon";
import {
  serverWorkspaceCounts,
  subscribeWorkspaceCounts,
  workspaceCounts,
} from "./activity-count";
import {
  boosterPrimary,
  boosterSecondary,
  currentItem,
  otherWorkspaces,
  customerPrimary,
  customerSecondary,
  type WorkspaceItem,
} from "./nav-items";
import "./account.css";

/** A destination that can carry a count keeps an empty, hidden slot until
 * the count loads, so the tabs never move when it arrives (R-007). */
function Count({ value }: { value: string }) {
  return (
    <span
      className="workspace-nav-count"
      data-empty={value ? undefined : true}
      aria-hidden="true"
    >
      {value}
    </span>
  );
}

/**
 * Workspace navigation (DESIGN §7.1, §7.3; 04 §1.2). One list of the five
 * primary destinations is a 240 px rail at 1024+, top tabs at 768–1023 and a
 * bottom bar with labels below 768. Secondary destinations and Sign out sit
 * at the foot of the rail and in the header avatar menu.
 */
export default function AccountNavigation({
  session,
  action,
}: {
  /** null while the session request is pending: the frame still renders (R-007). */
  session: Session | null;
  action: ReactNode;
}) {
  const { pathname } = useLocation();
  const booster = pathname.startsWith("/booster");
  const counts = useSyncExternalStore(
    subscribeWorkspaceCounts,
    workspaceCounts,
    serverWorkspaceCounts,
  );
  const pending = session === null;
  const verified =
    !!session?.user &&
    session.portal === (booster ? "booster" : "customer") &&
    session.user.portal === session.portal &&
    !session.mfa_required &&
    session.capabilities.includes(booster ? "booster" : "account");
  if (!pending && !verified)
    return <div className="account-entry-action">{action}</div>;
  const primary = booster ? boosterPrimary : customerPrimary;
  const secondary = booster ? boosterSecondary : customerSecondary;
  const current = currentItem(primary, pathname);
  const label = (item: WorkspaceItem) => {
    const count = item.count ? counts[item.count] : "";
    if (!count) return undefined;
    return item.count === "orders"
      ? `${item.label}, ${count} waiting for you`
      : `${item.label}, ${count} unread`;
  };
  const workspaces = session ? otherWorkspaces(session, booster) : [];
  return (
    <aside
      className="workspace-rail"
      aria-label={booster ? "Booster workspace" : "Account workspace"}
    >
      <div className="workspace-rail-inner">
        <nav
          className="workspace-nav"
          aria-label={booster ? "Booster navigation" : "Account navigation"}
        >
          <ul>
            {primary.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="workspace-nav-link"
                  aria-current={item === current ? "page" : undefined}
                  aria-label={label(item)}
                >
                  <Icon name={item.icon} />
                  <span className="workspace-nav-label">{item.label}</span>
                  {item.count && <Count value={counts[item.count]} />}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="workspace-rail-foot">
          <nav
            aria-label={booster ? "More booster pages" : "More account pages"}
          >
            <ul>
              {secondary.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="workspace-rail-link"
                    aria-current={
                      pathname.replace(/\/+$/, "") === item.to
                        ? "page"
                        : undefined
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {workspaces.map((item) => (
                <li key={item.href}>
                  <Anchor className="workspace-rail-link" href={item.href}>
                    {item.label}
                  </Anchor>
                </li>
              ))}
            </ul>
          </nav>
          {session ? (
            <div className="account-person">
              <strong>{session.user?.display_name || "Your account"}</strong>
              {action}
            </div>
          ) : (
            // The person block keeps its height while the session loads.
            <div className="account-person" aria-hidden="true">
              <span className="account-person-placeholder" />
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
