import { Anchor } from "../portal-router";
import "./operations.css";
import { BrandLogo } from "../brand/brand";
import "../ui/workspace.css";
import { useId, useRef, useState } from "react";
import { NavLink, useLocation, usePortalDestination } from "../portal-router";
import type { FrameProps } from "../identity/frame";
import { useSellerRequestCount } from "../discounts/request-count";
import { useUnreadActivity } from "../account/activity-count";
import "../discounts/nav.css";

const groups = [
  {
    label: "Overview",
    items: [["/admin", "Overview", "◈"]],
  },
  {
    label: "Work",
    items: [
      ["/admin/orders", "Order queue", "▤"],
      ["/admin/support", "Support inbox", "◌"],
      ["/admin/notifications", "Activity", "◍"],
      ["/admin/submissions", "Account submissions", "▣"],
    ],
  },
  {
    label: "Customers",
    items: [["/admin/customers", "Customers", "◎"]],
  },
  {
    label: "Team",
    items: [
      ["/admin/team/boosters", "Boosters", "◎"],
      ["/admin/team/staff", "Staff access", "◎"],
      ["/admin/calendar", "Staff calendars", "▦"],
    ],
  },
  {
    label: "Finance",
    items: [
      ["/admin/finance", "Finance", "◉"],
      ["/admin/reports", "Reports", "▥"],
    ],
  },
  {
    label: "Catalog & content",
    items: [
      ["/admin/catalog", "Catalog editor", "◇"],
      ["/admin/accounts", "Account inventory", "▣"],
      ["/admin/wanted-accounts", "Wanted accounts", "▣"],
      ["/admin/shop", "Shop products", "◇"],
      ["/admin/news", "News & guides", "▤"],
      ["/admin/discounts", "Discounts", "↓"],
      ["/admin/coupons", "Coupons", "%"],
      ["/admin/reviews", "Review moderation", "☆"],
      ["/admin/content", "Content and policies", "◇"],
      ["/admin/media", "Media directory", "▣"],
    ],
  },
  {
    label: "Settings & system",
    items: [
      ["/admin/privacy", "Privacy requests", "◎"],
      ["/admin/alerts", "Availability alerts", "◌"],
      ["/admin/jobs", "Background tasks", "↻"],
    ],
  },
] as const;
function Navigation({
  close,
  owner,
  requests = 0,
  activity = "",
}: {
  close?: () => void;
  owner: boolean;
  requests?: number;
  activity?: string;
}) {
  const [search, setSearch] = useState("");
  const id = useId();
  const filtered = groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        ([href, label]) =>
          (href !== "/admin/privacy" || owner) &&
          label.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    }))
    .filter((group) => group.items.length > 0);
  return (
    <nav aria-label="Staff navigation" className="admin-navigation">
      <label className="admin-module-search" htmlFor={id}>
        Find a module
        <input
          id={id}
          type="search"
          value={search}
          maxLength={80}
          placeholder="Search modules…"
          onChange={(event) => {
            setSearch(event.target.value);
          }}
        />
      </label>
      {filtered.length === 0 && (
        <p role="status">
          No matching module. Clear the search to see all tools.
        </p>
      )}
      {search && (
        <button
          type="button"
          className="button compact"
          onClick={() => {
            setSearch("");
          }}
        >
          Clear module search
        </button>
      )}
      {filtered.map((group) => (
        <div key={group.label}>
          <p>{group.label}</p>
          {group.items
            .filter(([href]) => href !== "/admin/privacy" || owner)
            .map(([href, label, icon]) => (
              <NavLink
                key={href}
                end={href === "/admin"}
                to={href}
                onClick={close}
                aria-label={
                  href === "/admin/discounts" && requests > 0
                    ? `${label}, ${String(requests)} seller ${requests === 1 ? "request" : "requests"} waiting`
                    : href === "/admin/notifications" && activity
                      ? `${label}, ${activity} unread`
                      : undefined
                }
              >
                <span aria-hidden="true">{icon}</span>
                {label}
                {href === "/admin/discounts" && requests > 0 && (
                  <span className="admin-nav-count" aria-hidden="true">
                    {requests}
                  </span>
                )}
                {href === "/admin/notifications" && activity && (
                  <span className="admin-nav-count" aria-hidden="true">
                    {activity}
                  </span>
                )}
              </NavLink>
            ))}
        </div>
      ))}
      <div>
        <p>My admin account</p>
        <NavLink to="/admin/account/settings" onClick={close}>
          Profile
        </NavLink>
        <NavLink to="/admin/account/security" onClick={close}>
          Security
        </NavLink>
        <NavLink to="/admin/account/sessions" onClick={close}>
          Sessions
        </NavLink>
        <NavLink to="/admin/account/recovery" onClick={close}>
          Recovery codes
        </NavLink>
      </div>
      <Anchor className="admin-external" href="/">
        View storefront ↗
      </Anchor>
    </nav>
  );
}
export default function AdminShell({
  session,
  title,
  children,
  navigation,
}: FrameProps) {
  const drawer = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { pathname } = useLocation();
  const orderSearch = usePortalDestination()("/admin/orders");
  const authorized =
    !!session?.user &&
    session.portal === "admin" &&
    session.user.portal === "admin" &&
    !session.mfa_required &&
    session.capabilities.includes("admin");
  const requests = useSellerRequestCount(authorized);
  const activity = useUnreadActivity(authorized && (session.user?.id ?? false));
  return (
    <div className={authorized ? "admin-workspace" : "admin-entry"}>
      {authorized && (
        <aside className="admin-sidebar" aria-label="Staff modules">
          <Anchor
            href="/admin"
            className="brand"
            aria-label="PLAYORA administration"
          >
            <BrandLogo />
          </Anchor>
          <span className="admin-edition">STAFF CONSOLE</span>
          <Navigation
            owner={session.user?.role === "owner"}
            requests={requests}
            activity={activity}
          />
          <div className="admin-session-action">{navigation}</div>
          <div className="admin-staff-card">
            <span className="admin-avatar" aria-hidden="true">
              {(session.user?.staff_alias || session.user?.display_name || "S")
                .slice(0, 1)
                .toUpperCase()}
            </span>
            <div>
              <strong>
                {session.user?.staff_alias ||
                  session.user?.display_name ||
                  "Staff member"}
              </strong>
              <small>
                {session.user?.role === "owner" ? "Owner" : "Administrator"} ·
                MFA verified
              </small>
            </div>
          </div>
        </aside>
      )}
      <div className="admin-body">
        <header className="admin-topbar">
          {authorized ? (
            <>
              <button
                ref={menuButton}
                className="admin-menu-button button"
                type="button"
                onClick={() => drawer.current?.showModal()}
                aria-haspopup="dialog"
              >
                Menu
              </button>
              <nav aria-label="Breadcrumb">
                <NavLink end to="/admin">
                  Workspace
                </NavLink>
                <span aria-hidden="true">/</span>
                <span aria-current="page">
                  {pathname === "/admin" ? "Overview" : title}
                </span>
              </nav>
              <form
                action={
                  typeof orderSearch === "string" ? orderSearch : undefined
                }
                method="get"
                role="search"
              >
                <label className="sr-only" htmlFor="staff-search">
                  Search orders
                </label>
                <input
                  id="staff-search"
                  name="search"
                  type="search"
                  placeholder="Search orders…"
                  maxLength={200}
                />
                <button type="submit" aria-label="Search orders">
                  ↗
                </button>
              </form>
            </>
          ) : (
            <>
              <Anchor href="/admin" className="brand">
                <BrandLogo />
              </Anchor>
              <Anchor href="/">Visit storefront ↗</Anchor>
            </>
          )}
        </header>
        {children}
      </div>
      {authorized && (
        <dialog
          ref={drawer}
          className="admin-drawer"
          aria-label="Staff menu"
          onClose={() => menuButton.current?.focus()}
        >
          <div className="admin-drawer-heading">
            <BrandLogo />
            <button
              className="button"
              type="button"
              onClick={() => drawer.current?.close()}
            >
              Close menu
            </button>
          </div>
          <Navigation
            owner={session.user?.role === "owner"}
            requests={requests}
            activity={activity}
            close={() => drawer.current?.close()}
          />
          <div className="admin-session-action">{navigation}</div>
        </dialog>
      )}
    </div>
  );
}
