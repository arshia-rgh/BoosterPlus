import { useI18n } from "../i18n/provider";
import type { Translator } from "../i18n/runtime";
import { Anchor } from "../portal-router";
import "./operations.css";
import "./shell.css";
import { BrandLogo } from "../brand/brand";
import { LanguageSelector } from "../i18n/selector";
import "../ui/workspace.css";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate } from "../portal-router";
import type { FrameProps } from "../identity/frame";
import { useSellerRequestCount } from "../discounts/request-count";
import { useUnreadActivity } from "../account/activity-count";
import { Icon } from "../ui/icon";
import { useDismiss, useStoredPreference } from "../ui/data-table";
import { orderListCrumb } from "../orders/admin-views";
import { BreadcrumbReturn } from "../ui/record-return";
import { PageHeaderNote } from "../ui/page-header";
import { EditorLockContext } from "../ui/editor-lock";
import {
  adminBreadcrumbs,
  currentModule,
  searchModules,
  visibleGroups,
  type AdminModule,
  type Crumb,
} from "./modules";

export { isAdminOverview } from "./modules";

const collapseKey = "playora.admin.sidebar";
const noSubscription = () => () => undefined;
const wide = "(min-width: 768px)";
function subscribeWidth(callback: () => void) {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const query = window.matchMedia(wide);
  query.addEventListener("change", callback);
  return () => {
    query.removeEventListener("change", callback);
  };
}
/** Below 768 (DESIGN §7.4); the server and hydration assume a wide screen. */
function useNarrow() {
  return useSyncExternalStore(
    subscribeWidth,
    () =>
      typeof window.matchMedia === "function" &&
      !window.matchMedia(wide).matches,
    () => false,
  );
}

/**
 * Editor template pages (04 §14.1 C). Below 768 the admin is for reading
 * (DESIGN §12): these pages say so instead of offering a cramped editor.
 */
export function isEditorPath(pathname: string) {
  return /^\/admin\/(?:catalog|content|coupons|wanted-accounts|accounts\/[^/]+|discounts\/(?!requests\/)(?:new|[^/]+)|news\/[^/]+|shop\/(?!orders\/?$)[^/]+|finance\/(?:policy|wallet-settings))\/?$/.test(
    pathname,
  );
}

function ModuleLink({
  module,
  current,
  count,
  countLabel,
  onNavigate,
}: {
  module: AdminModule;
  current: boolean;
  count?: string;
  countLabel?: string;
  onNavigate?: (() => void) | undefined;
}) {
  return (
    <Link
      to={module.href}
      className="admin-rail-link"
      aria-current={current ? "page" : undefined}
      aria-label={count ? `${module.label}, ${countLabel ?? count}` : undefined}
      data-label={module.label}
      onClick={onNavigate}
    >
      <Icon name={module.icon} />
      <span className="admin-rail-text">{module.label}</span>
      {count && (
        <span className="admin-rail-count" aria-hidden="true">
          {/* AF1: the icon-only rail shows "9+" for two or more digits, so
              the pill keeps to the icon's corner; the link's label keeps
              the full count. */}
          <span className="admin-rail-count-full">{count}</span>
          <span className="admin-rail-count-short">
            {/^\d$/.test(count) ? count : "9+"}
          </span>
        </span>
      )}
    </Link>
  );
}

function Navigation({
  owner,
  requests,
  activity,
  onNavigate,
}: {
  owner: boolean;
  requests: number;
  activity: string;
  onNavigate?: (() => void) | undefined;
}) {
  const { t, formatNumber } = useI18n("admin");
  const { pathname } = useLocation();
  const current = currentModule(pathname, t);
  const groups = visibleGroups(owner, t);
  // Translated labels change with the language; the first module is stable.
  const groupKey = (group: (typeof groups)[number]) =>
    group.modules[0]?.href ?? "";
  const currentEntry = groups.find((group) =>
    group.modules.some((module) => module.href === current?.href),
  );
  const currentGroup = currentEntry && groupKey(currentEntry);
  // R-082: only the current group is open; the others are one 32 px header
  // each. Opening another keeps it open until it is closed again, and a
  // page in a new group opens that group too.
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(currentGroup ? [currentGroup] : []),
  );
  const [openedFor, setOpenedFor] = useState(currentGroup);
  if (openedFor !== currentGroup) {
    setOpenedFor(currentGroup);
    if (currentGroup && !open.has(currentGroup))
      setOpen(new Set(open).add(currentGroup));
  }
  // A fade at the top or bottom shows that the list scrolls (R-082).
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const list = nav.current;
    if (!list) return;
    const mark = () => {
      const more = list.scrollHeight - list.clientHeight;
      list.toggleAttribute("data-fade-top", more > 1 && list.scrollTop > 1);
      list.toggleAttribute(
        "data-fade-bottom",
        more > 1 && list.scrollTop < more - 1,
      );
    };
    mark();
    list.addEventListener("scroll", mark, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(mark);
    observer?.observe(list);
    for (const child of list.children) observer?.observe(child);
    return () => {
      list.removeEventListener("scroll", mark);
      observer?.disconnect();
    };
  }, [open]);
  const id = useId();
  return (
    <nav
      ref={nav}
      aria-label={t("shell.staffNavigation", {
        defaultValue: "Staff navigation",
      })}
      className="admin-rail-nav"
    >
      {groups.map((group, index) => {
        const expanded = open.has(groupKey(group));
        const listId = `${id}-group-${String(index)}`;
        return (
          <div
            className="admin-rail-group"
            key={groupKey(group)}
            data-open={expanded || undefined}
          >
            <button
              type="button"
              className="admin-rail-heading"
              aria-expanded={expanded}
              aria-controls={listId}
              onClick={() => {
                const next = new Set(open);
                if (expanded) next.delete(groupKey(group));
                else next.add(groupKey(group));
                setOpen(next);
              }}
            >
              <span>{group.label}</span>
              <Icon name="caret-down" size="sm" className="admin-rail-caret" />
            </button>
            <ul id={listId} className="admin-rail-list">
              {group.modules.map((module) => (
                <li key={module.href}>
                  <ModuleLink
                    module={module}
                    current={current?.href === module.href}
                    onNavigate={onNavigate}
                    {...(module.href === "/admin/discounts" && requests > 0
                      ? {
                          count: formatNumber(requests),
                          countLabel: t("admin:shell.sellerRequests", {
                            defaultValue:
                              "{{countLabel}} seller requests waiting",
                            count: requests,
                            countLabel: formatNumber(requests),
                          }),
                        }
                      : module.href === "/admin/notifications" && activity
                        ? {
                            count: activity,
                            countLabel: t("admin:shell.unread", {
                              defaultValue: "{{countLabel}} unread",
                              countLabel: activity,
                            }),
                          }
                        : {})}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/**
 * Module search in the header, focused with Ctrl+K or ⌘K (04 §1.3). At
 * 768+ the field sits in the header; below 768 a search button keeps the
 * header to one row and opens the field in a row under it (focus moves in,
 * Escape returns it). Results close on an outside click or when focus
 * leaves the search.
 */
function ModuleSearch({ owner }: { owner: boolean }) {
  const { t, formatNumber } = useI18n("admin");
  const [query, setQuery] = useState("");
  const [listOpen, setListOpen] = useState(false);
  const [rowOpen, setRowOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  // Escape from the row returns focus to the search button; from the
  // header field (768+) it stays on the field.
  const escapeTarget = useRef<HTMLElement | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const navigate = useNavigate();
  const id = useId();
  const results = searchModules(query, owner, t);
  // The server and hydration say "Ctrl K"; Apple devices then say "⌘ K".
  const mac = useSyncExternalStore(
    noSubscription,
    () => /mac|iphone|ipad/i.test(navigator.userAgent),
    () => false,
  );
  const showResults = listOpen && !!query;
  const close = useCallback(() => {
    setListOpen(false);
    setRowOpen(false);
  }, []);
  useEffect(() => {
    escapeTarget.current = rowOpen ? toggle.current : input.current;
  }, [rowOpen]);
  useDismiss(rowOpen || showResults, close, root, escapeTarget);
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        // Below 768 the field lives in the row; open it first.
        if (input.current?.offsetParent === null) setRowOpen(true);
        requestAnimationFrame(() => {
          input.current?.focus();
          input.current?.select();
        });
        input.current?.focus();
        input.current?.select();
      }
    };
    document.addEventListener("keydown", focus);
    return () => {
      document.removeEventListener("keydown", focus);
    };
  }, []);
  useEffect(() => {
    if (rowOpen) input.current?.focus();
  }, [rowOpen]);
  const links = () => [
    ...(list.current?.querySelectorAll<HTMLAnchorElement>("a") ?? []),
  ];
  function done() {
    setQuery("");
    setRowOpen(false);
  }
  function moveIn(event: ReactKeyboardEvent<HTMLUListElement>) {
    const items = links();
    const index = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "Escape") {
      event.preventDefault();
      setQuery("");
      input.current?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = index + (event.key === "ArrowDown" ? 1 : -1);
      if (next < 0) input.current?.focus();
      else items[Math.min(next, items.length - 1)]?.focus();
    }
  }
  return (
    <div
      ref={root}
      className="admin-module-finder"
      role="search"
      data-open={rowOpen || undefined}
    >
      <button
        ref={toggle}
        type="button"
        className="admin-finder-toggle"
        aria-expanded={rowOpen}
        aria-controls={`${id}-row`}
        aria-label={t("shell.findAModule", { defaultValue: "Find a module" })}
        onClick={() => {
          setRowOpen(!rowOpen);
        }}
      >
        <Icon name={rowOpen ? "x" : "magnifying-glass"} />
      </button>
      <div id={`${id}-row`} className="admin-finder-row">
        <div className="admin-finder-field">
          <label className="sr-only" htmlFor={id}>
            {t("shell.findAModule", { defaultValue: "Find a module" })}
          </label>
          <Icon name="magnifying-glass" />
          <input
            ref={input}
            id={id}
            type="search"
            value={query}
            maxLength={80}
            placeholder={t("shell.findAModule", {
              defaultValue: "Find a module",
            })}
            autoComplete="off"
            aria-describedby={`${id}-hint`}
            aria-controls={showResults ? `${id}-results` : undefined}
            onFocus={() => {
              setListOpen(true);
            }}
            onChange={(event) => {
              setQuery(event.target.value);
              setListOpen(true);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query) {
                event.preventDefault();
                setQuery("");
              } else if (event.key === "ArrowDown" && results.length > 0) {
                event.preventDefault();
                setListOpen(true);
                links()[0]?.focus();
              } else if (event.key === "Enter" && results[0]) {
                event.preventDefault();
                void navigate(results[0].href);
                done();
              }
            }}
          />
          <kbd id={`${id}-hint`} className="admin-finder-hint">
            <span className="sr-only">
              {t("shell.shortcut", { defaultValue: "Shortcut:" })}
            </span>
            {mac ? "⌘ K" : t("admin:copy.ctrlK", { defaultValue: "Ctrl K" })}
          </kbd>
        </div>
        {showResults && (
          <div className="admin-finder-results">
            <p role="status" className="sr-only">
              {results.length === 0
                ? t("admin:copy.noMatchingModule", {
                    defaultValue: "No matching module",
                  })
                : t("admin:shell.moduleCount", {
                    defaultValue: "{{countLabel}} modules",
                    count: results.length,
                    countLabel: formatNumber(results.length),
                  })}
            </p>
            {results.length === 0 ? (
              <p className="admin-finder-empty">
                {t("shell.noMatchingModuleClearTheSearchTo", {
                  defaultValue:
                    "No matching module. Clear the search to see all tools.",
                })}
              </p>
            ) : (
              // Arrow keys move between the result links (no composite role).
              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the list only forwards arrow keys between its own links
              <ul
                id={`${id}-results`}
                ref={list}
                aria-label={t("shell.matchingModules", {
                  defaultValue: "Matching modules",
                })}
                onKeyDown={moveIn}
              >
                {results.map((module) => (
                  <li key={module.href}>
                    <Link to={module.href} onClick={done}>
                      <Icon name={module.icon} />
                      {module.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Avatar menu: who is signed in, account pages, storefront, sign out. */
function AvatarMenu({
  name,
  role,
  signOut,
}: {
  name: string;
  role: string;
  signOut: ReactNode;
}) {
  const { t } = useI18n("admin");
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setOpen(false);
  }, []);
  useDismiss(open, close, root, button);
  return (
    <div className="admin-avatar-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="admin-avatar-button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={t("admin:shell.accountMenu", {
          defaultValue: "Account menu, {{name}}",
          name,
        })}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className="admin-avatar" aria-hidden="true">
          {name.slice(0, 1).toUpperCase()}
        </span>
      </button>
      <div id={id} className="admin-avatar-panel" hidden={!open}>
        <p className="admin-avatar-identity">
          <strong>{name}</strong>
          <small>
            {t("admin:shell.verifiedRole", {
              defaultValue: "{{role}} · MFA verified",
              role,
            })}
          </small>
        </p>
        <LanguageSelector showLabel />
        <ul
          aria-label={t("shell.myAdminAccount", {
            defaultValue: "My admin account",
          })}
        >
          {(
            [
              [
                "/admin/account/settings",
                t("admin:copy.profile", { defaultValue: "Profile" }),
              ],
              [
                "/admin/account/security",
                t("admin:copy.security", { defaultValue: "Security" }),
              ],
              [
                "/admin/account/sessions",
                t("admin:copy.sessions", { defaultValue: "Sessions" }),
              ],
              [
                "/admin/account/recovery",
                t("admin:copy.recoveryCodes", {
                  defaultValue: "Recovery codes",
                }),
              ],
              [
                "/admin/account/preferences",
                t("admin:copy.preferences", { defaultValue: "Preferences" }),
              ],
            ] as const
          ).map(([href, label]) => (
            <li key={href}>
              <Link to={href} onClick={close}>
                {label}
              </Link>
            </li>
          ))}
          <li>
            <Anchor href="/" onClick={close}>
              {t("shell.viewStorefront", { defaultValue: "View storefront" })}
              <Icon
                name="arrow-square-out"
                label={t("shell.opensTheStorefront", {
                  defaultValue: "(opens the storefront)",
                })}
              />
            </Anchor>
          </li>
        </ul>
        <div className="admin-session-action">{signOut}</div>
      </div>
    </div>
  );
}

const recordListSearch = new Map(
  Object.entries({
    "/admin/reviews": "reviewSearch",
    "/admin/accounts": "inventorySearch",
    "/admin/news": "newsSearch",
    "/admin/shop": "shopSearch",
    "/admin/discounts": "discountSearch",
    "/admin/submissions": "submissionListSearch",
    "/admin/support": "inboxSearch",
    "/admin/finance/booster-earnings": "earningsSearch",
  }),
);

function recordBreadcrumbs(
  pathname: string,
  title: string,
  state: unknown,
  t: Translator,
) {
  // An order opened from a saved view or filtered list keeps that list in
  // its trail: Orders › Needs quote › Order 4f2a… (04 §14.2).
  const record =
    /^\/admin\/orders\/[^/]+\/?$/.test(pathname) &&
    state !== null &&
    typeof state === "object"
      ? (state as { orderListSearch?: unknown; shopQueueSearch?: unknown })
      : null;
  const from =
    typeof record?.shopQueueSearch === "string"
      ? {
          label: t("admin:copy.shopDeliveries", {
            defaultValue: "Shop deliveries",
          }),
          href: `/admin/shop/orders${record.shopQueueSearch ? `?${record.shopQueueSearch}` : ""}`,
        }
      : typeof record?.orderListSearch === "string"
        ? orderListCrumb(record.orderListSearch, t)
        : undefined;
  const listed = adminBreadcrumbs(pathname, title, from, t);
  const parent = listed.at(-2)?.href;
  // Y9: a seller request's list is the Discounts module's Requests tab, so
  // the breadcrumb leads there even on a direct visit; the record's own
  // "Seller requests" return then has the same destination and stays hidden.
  const fallback =
    parent === "/admin/discounts" &&
    /^\/admin\/discounts\/requests\/[^/]+\/?$/.test(pathname)
      ? parent + "?tab=requests"
      : parent;
  // N-1 (round 19): a crumb that lands on the Requests tab is named for it.
  const requestsTab = (href: string) =>
    href.startsWith("/admin/discounts?") &&
    new URLSearchParams(href.slice(href.indexOf("?"))).get("tab") ===
      "requests";
  const withParent = (href: string | undefined) =>
    listed.map((crumb) =>
      crumb.href === parent && href
        ? {
            ...crumb,
            href,
            ...(requestsTab(href)
              ? {
                  label: t("discounts:sellerRequests.sellerRequests", {
                    defaultValue: "Seller requests",
                  }),
                }
              : {}),
          }
        : crumb,
    );
  const key = parent && recordListSearch.get(parent);
  if (!key || !parent || !state || typeof state !== "object")
    return withParent(fallback);
  const source = new Map<string, unknown>(Object.entries(state));
  const query = source.get(key);
  const explicit = source.get("discountReturn");
  const filtered =
    parent === "/admin/discounts" &&
    typeof explicit === "string" &&
    explicit.startsWith(parent + "?") &&
    explicit.length < 2048
      ? explicit
      : typeof query === "string" && query.length > 0 && query.length <= 2048
        ? parent + "?" + new URLSearchParams(query).toString()
        : fallback;
  return withParent(filtered);
}

function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const { t } = useI18n("admin");
  // §6.5: breadcrumbs from depth 3; phones show only "← Parent".
  if (crumbs.length < 3) return null;
  const parent = crumbs.at(-2);
  return (
    <nav
      aria-label={t("shell.breadcrumb", { defaultValue: "Breadcrumb" })}
      className="admin-breadcrumbs"
    >
      <ol>
        {crumbs.map((crumb, index) =>
          index === crumbs.length - 1 || !crumb.href ? (
            <li key={crumb.href ?? index} aria-current="page">
              {crumb.label}
            </li>
          ) : (
            <li key={crumb.href}>
              <Link to={crumb.href}>{crumb.label}</Link>
            </li>
          ),
        )}
      </ol>
      {parent?.href && (
        <Link className="admin-breadcrumb-parent" to={parent.href}>
          <Icon name="arrow-left" directional />
          {parent.label}
        </Link>
      )}
    </nav>
  );
}

// Round 13 (M1): the last authorized staff session in this tab, so the shell
// keeps its chrome while the next page's session read is pending. Each route
// mounts its own identity, and the shell used to swap to the signed-out tree
// for that read and rebuild itself about 35 ms later, dropping route focus to
// <body>. Written only in an effect, so it never exists on the server.
let lastAuthorized: FrameProps["session"] = null;

export default function AdminShell({
  session: current,
  pending = false,
  title,
  children,
  navigation,
}: FrameProps) {
  const { t } = useI18n("admin");
  const session = current ?? (pending ? lastAuthorized : null);
  const location = useLocation();
  const { pathname } = location;
  const [menuOpen, setMenuOpen] = useState(false);
  const [stored, setStored] = useStoredPreference(collapseKey);
  const collapsed = stored === "collapsed";
  const narrow = useNarrow();
  // A new page closes the phone menu (state adjusted while rendering).
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setMenuOpen(false);
  }
  // Only below 768 is the menu a modal sheet; a screen that grows past it
  // shows the sidebar and releases the page.
  const sheet = menuOpen && narrow;
  const menuButton = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const authorized =
    !!session?.user &&
    session.portal === "admin" &&
    session.user.portal === "admin" &&
    !session.mfa_required &&
    session.capabilities.includes("admin");
  useEffect(() => {
    // A settled read decides: an authorized session is kept for the next
    // navigation, anything else (signed out, no access) forgets it.
    if (pending) return;
    lastAuthorized = authorized ? current : null;
  }, [pending, authorized, current]);
  const requests = useSellerRequestCount(authorized);
  const activity = useUnreadActivity(authorized && (session.user?.id ?? false));
  useEffect(() => {
    if (!sheet) return;
    // The phone menu is a sheet (DESIGN §6.4): focus moves in, the rest of
    // the page is inert (set on the elements below), page scrolling stops
    // (CSS), and Escape or Menu closes it and returns focus to Menu.
    const panel = sidebar.current;
    (
      panel?.querySelector<HTMLElement>('[aria-current="page"]') ??
      panel?.querySelector<HTMLElement>("a[href]")
    )?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    // Focus that lands outside the sheet and its Menu button returns to it.
    const contain = (event: FocusEvent) => {
      const target = event.target as Node | null;
      if (
        !target ||
        panel?.contains(target) ||
        menuButton.current?.contains(target)
      )
        return;
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", escape);
    document.addEventListener("focusin", contain);
    return () => {
      document.removeEventListener("keydown", escape);
      document.removeEventListener("focusin", contain);
    };
  }, [sheet]);
  if (!authorized)
    return (
      <div className="admin-entry">
        <div className="admin-body">
          <header className="admin-topbar">
            <Anchor href="/admin" className="brand">
              <BrandLogo />
            </Anchor>
            <LanguageSelector />
            <Anchor href="/">
              {t("shell.visitStorefront", {
                defaultValue: "Visit storefront ↗",
              })}
            </Anchor>
          </header>
          {children}
        </div>
      </div>
    );
  const owner = session.user?.role === "owner";
  const name =
    session.user?.staff_alias ||
    session.user?.display_name ||
    t("admin:copy.staffMember", { defaultValue: "Staff member" });
  const toggleCollapsed = () => {
    setStored(collapsed ? "expanded" : "collapsed");
    // Keep the current module in view after the rail changes width.
    requestAnimationFrame(() => {
      sidebar.current
        ?.querySelector('[aria-current="page"]')
        ?.scrollIntoView({ block: "nearest" });
    });
  };
  const locked = narrow && isEditorPath(pathname);
  const crumbs = recordBreadcrumbs(pathname, title, location.state, t);
  return (
    <div
      className="admin-shell"
      data-collapsed={collapsed || undefined}
      data-menu-open={menuOpen || undefined}
    >
      <header className="admin-header">
        <button
          ref={menuButton}
          type="button"
          className="admin-menu-toggle btn"
          data-variant="secondary"
          aria-expanded={menuOpen}
          aria-controls="admin-sidebar"
          onClick={() => {
            setMenuOpen(!menuOpen);
          }}
        >
          <Icon name={menuOpen ? "x" : "list"} />
          <span className="admin-menu-label">
            {t("shell.menu", { defaultValue: "Menu" })}
          </span>
        </button>
        {/* R-082: the rail's collapse toggle is a 32 px icon button in the
            header (from 1024), so it never covers a module. */}
        <button
          type="button"
          className="admin-collapse"
          aria-label={t("shell.collapseSidebar", {
            defaultValue: "Collapse sidebar",
          })}
          aria-pressed={collapsed}
          aria-controls="admin-sidebar"
          onClick={toggleCollapsed}
        >
          <Icon name="sidebar-simple" />
        </button>
        <Anchor
          href="/admin"
          className="admin-mark"
          aria-label={t("shell.pLAYORAAdminOverview", {
            defaultValue: "PLAYORA admin, overview",
          })}
          inert={sheet}
        >
          <BrandLogo />
          <span aria-hidden="true">
            {t("shell.admin", { defaultValue: "Admin" })}
          </span>
        </Anchor>
        <div className="admin-header-tools" inert={sheet}>
          <ModuleSearch owner={owner} />
          <AvatarMenu
            name={name}
            role={
              owner
                ? t("admin:copy.owner", { defaultValue: "Owner" })
                : t("admin:copy.administrator", {
                    defaultValue: "Administrator",
                  })
            }
            signOut={navigation}
          />
        </div>
      </header>
      <aside
        ref={sidebar}
        id="admin-sidebar"
        className="admin-sidebar"
        aria-label={t("shell.staffModules", { defaultValue: "Staff modules" })}
      >
        <Navigation
          owner={owner}
          requests={requests}
          activity={activity}
          onNavigate={() => {
            setMenuOpen(false);
          }}
        />
      </aside>
      <div
        className="admin-body"
        data-density="compact"
        data-register="ledger"
        data-editor-locked={locked || undefined}
        inert={sheet}
      >
        <Breadcrumbs crumbs={crumbs} />
        {/* Editors are read-only below 768 (DESIGN §7.4, R-088): the notice
            card sits under the page header, and each editor's form region
            and tabs are not shown (data-editor-region), so search, filters,
            reload, Try again and navigation keep working. */}
        <EditorLockContext value={locked}>
          <PageHeaderNote
            value={
              locked ? (
                <div className="admin-small-screen" role="note">
                  <Icon name="warning-circle" />
                  <p>
                    <strong>
                      {t("shell.editingNeedsALargerScreen", {
                        defaultValue: "Editing needs a larger screen.",
                      })}
                    </strong>{" "}
                    {t("shell.openThisPageOnAComputer", {
                      defaultValue:
                        "Open this page on a computer to make changes.",
                    })}
                  </p>
                </div>
              ) : null
            }
          >
            <BreadcrumbReturn
              value={crumbs.length >= 3 ? crumbs.at(-2)?.href : undefined}
            >
              {children}
            </BreadcrumbReturn>
          </PageHeaderNote>
        </EditorLockContext>
      </div>
    </div>
  );
}
