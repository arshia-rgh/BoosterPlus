import { Anchor } from "../portal-router";
import { useEffect, useRef, type ReactNode } from "react";
import { NavLink, useLocation } from "../portal-router";
import type { Session } from "../identity/api";
import { useUnreadActivity } from "./activity-count";
import "./account.css";

const primary = [
  ["/account", "Overview"],
  ["/orders", "Orders"],
  ["/support", "Messages"],
] as const;
const secondary = [
  ["/account/wallet", "Wallet"],
  ["/sell", "Sell an account"],
  ["/favorites", "Favorites"],
  ["/reviews", "My reviews"],
  ["/availability", "Package alerts"],
  ["/notifications", "Activity"],
  ["/account/settings", "Settings"],
] as const;

export default function AccountNavigation({
  session,
  action,
}: {
  session: Session;
  action: ReactNode;
}) {
  const { pathname } = useLocation();
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const booster = pathname.startsWith("/booster");
  const verified =
    !!session.user &&
    session.portal === (booster ? "booster" : "customer") &&
    session.user.portal === session.portal &&
    !session.mfa_required &&
    session.capabilities.includes(booster ? "booster" : "account");
  const activity = useUnreadActivity(
    verified && booster && (session.user?.id ?? false),
  );
  const items = booster
    ? [
        ["/booster", "Overview"],
        ["/booster/orders", "Assigned work"],
        ["/booster/earnings", "Earnings"],
        ["/booster/wallet", "Wallet"],
        ["/booster/calendar", "My calendar"],
      ]
    : primary;
  useEffect(() => {
    if (drawer.current?.open) drawer.current.close();
  }, [pathname]);
  if (!verified) return <div className="account-entry-action">{action}</div>;
  const links = (entries: readonly (readonly string[])[]) =>
    entries.map(([to = "", label]) => (
      <NavLink
        key={to}
        to={to}
        end={to === "/account" || to === "/booster"}
        onClick={() => drawer.current?.close()}
      >
        {label}
      </NavLink>
    ));
  const extra = (
    <>
      {!booster && links(secondary)}
      {booster && (
        <>
          <NavLink
            to="/booster/notifications"
            aria-label={activity ? `Activity, ${activity} unread` : undefined}
          >
            Activity
            {activity && (
              <span className="account-nav-count" aria-hidden="true">
                {activity}
              </span>
            )}
          </NavLink>
          <NavLink to="/booster/account/settings">My profile</NavLink>
          <NavLink to="/booster/account/security">Security</NavLink>
          <NavLink to="/booster/account/sessions">Sessions</NavLink>
          <NavLink to="/booster/account/recovery">Recovery codes</NavLink>
        </>
      )}
      {!booster && session.capabilities.includes("booster") && (
        <NavLink end to="/booster">
          Booster workspace
        </NavLink>
      )}
      {session.capabilities.includes("admin") && (
        <Anchor href="/admin/">Administration ↗</Anchor>
      )}
    </>
  );
  return (
    <>
      <aside
        className="account-sidebar"
        aria-label={booster ? "Booster workspace" : "Account workspace"}
      >
        <p className="eyebrow">
          {booster ? "BOOSTER WORKSPACE" : "YOUR PLAYORA"}
        </p>
        <nav aria-label={booster ? "Booster navigation" : "Account navigation"}>
          {links(items)}
          <div className="account-nav-divider" />
          {extra}
        </nav>
        <div className="account-person">
          <strong>{session.user?.display_name || "Your account"}</strong>
          {action}
        </div>
      </aside>
      <nav
        className="account-mobile-nav"
        aria-label={booster ? "Booster shortcuts" : "Account shortcuts"}
      >
        {links(items)}
        <button
          ref={trigger}
          type="button"
          aria-haspopup="dialog"
          aria-label={activity ? `More, ${activity} unread` : undefined}
          onClick={() => drawer.current?.showModal()}
        >
          More
          {activity && (
            <span className="account-nav-count" aria-hidden="true">
              {activity}
            </span>
          )}
        </button>
      </nav>
      <dialog
        ref={drawer}
        className="account-drawer"
        aria-label={booster ? "Booster menu" : "Account menu"}
        onClose={() => trigger.current?.focus()}
      >
        <div className="account-drawer-header">
          <h2>{booster ? "Booster menu" : "Account menu"}</h2>
          <button type="button" onClick={() => drawer.current?.close()}>
            Close
          </button>
        </div>
        <nav
          aria-label={
            booster ? "Other workspaces" : "More account destinations"
          }
        >
          {extra}
        </nav>
        <div className="account-person">
          <strong>{session.user?.display_name || "Your account"}</strong>
          {action}
        </div>
      </dialog>
    </>
  );
}
