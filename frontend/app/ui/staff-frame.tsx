import {
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { Anchor, Link, useLocation } from "../portal-router";
import { BrandLogo } from "../brand/brand";
import { useI18n } from "../i18n/provider";
import { Icon, type IconName } from "./icon";
import { Dialog } from "./primitives/dialog";
import "./nav-link.css";
import "./staff-frame.css";

export type StaffLink = {
  to: string;
  label: string;
  icon: IconName;
  current: boolean;
};
export type StaffGroup = { label?: string; links: readonly StaffLink[] };

const desktop = "(min-width: 1024px)";
function subscribeDesktop(callback: () => void) {
  if (typeof window.matchMedia !== "function") return () => undefined;
  const query = window.matchMedia(desktop);
  query.addEventListener("change", callback);
  return () => {
    query.removeEventListener("change", callback);
  };
}
/** From 1024 the side menu shows; the server assumes a wide screen. */
function useDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () =>
      typeof window.matchMedia !== "function" ||
      window.matchMedia(desktop).matches,
    () => true,
  );
}

function StaffNav({
  label,
  groups,
  currentRef,
  onNavigate,
}: {
  label: string;
  groups: readonly StaffGroup[];
  currentRef?: RefObject<HTMLAnchorElement | null>;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label={label} className="side staff-nav">
      {groups.map((group, index) => (
        // Keyed by the first link, not the translated label, so a language
        // change keeps the links (and focus) mounted.
        <div key={group.links[0]?.to ?? index} className="staff-group">
          {group.label && <span className="side-h">{group.label}</span>}
          {group.links.map((link) => (
            <Link
              key={link.to}
              ref={link.current ? currentRef : undefined}
              to={link.to}
              className="navl"
              aria-current={link.current ? "page" : undefined}
              onClick={onNavigate}
            >
              <Icon name={link.icon} />
              <span>{link.label}</span>
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

/**
 * The Pro and admin shell (DESIGN §7.1, §7.3): a 248 px side menu, sticky
 * and full height, whose list scrolls inside it under a 56 px bottom fade;
 * beside it a 64 px top bar and the page. Below 1024 the menu is hidden and
 * "Open navigation" opens the same list as a modal sheet from the inline
 * start.
 */
export function StaffFrame({
  home,
  pill,
  navLabel,
  groups,
  search,
  tools,
  person,
  foot,
  children,
}: {
  home: string;
  /** "Admin" or "Pro". */
  pill: string;
  navLabel: string;
  groups: readonly StaffGroup[];
  search?: ReactNode;
  /** Notifications and the avatar menu. */
  tools: ReactNode;
  /** "[Staff name] · Owner", hidden below 1024. */
  person?: ReactNode;
  /** Under the list, e.g. the language selector. */
  foot?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n("ui");
  const { pathname } = useLocation();
  const wide = useDesktop();
  const [open, setOpen] = useState(false);
  // A new page or a screen that grows to 1024 closes the sheet.
  const [openedOn, setOpenedOn] = useState(pathname);
  if (openedOn !== pathname) {
    setOpenedOn(pathname);
    setOpen(false);
  }
  // Closed for good, so narrowing again does not bring it back unasked.
  if (open && wide) setOpen(false);
  const shown = open && !wide;
  const current = useRef<HTMLAnchorElement>(null);
  const mark = (
    <div className="staff-mark">
      <Anchor href={home} className="staff-brand">
        <BrandLogo />
      </Anchor>
      <span className="staff-pill">{pill}</span>
    </div>
  );
  return (
    <div className="staff-frame">
      <aside className="staff-aside">
        <div className="staff-scroll">
          {mark}
          <StaffNav label={navLabel} groups={groups} />
          {foot && <div className="staff-foot">{foot}</div>}
        </div>
      </aside>
      {/* Below 1024 the list opens as a modal sheet (the shared Dialog:
          top layer, inert page, Escape, focus back on "Open navigation"). */}
      <Dialog
        open={shown}
        className="staff-sheet"
        aria-label={navLabel}
        initialFocus={current}
        // Not when the screen widened: "Open navigation" is hidden then.
        returnFocus={!wide}
        onCancel={() => {
          setOpen(false);
        }}
      >
        {shown && (
          <div className="staff-sheet-body">
            <div className="staff-sheet-head">
              {mark}
              <button
                type="button"
                className="btn icon-btn"
                data-variant="quiet"
                aria-label={t("staffShell.closeNavigation", {
                  defaultValue: "Close navigation",
                })}
                onClick={() => {
                  setOpen(false);
                }}
              >
                <Icon name="x" />
              </button>
            </div>
            {/* Closed on the press, not the route change: a page may hold
                the navigation behind its own "discard changes?" prompt. */}
            <StaffNav
              label={navLabel}
              groups={groups}
              currentRef={current}
              onNavigate={() => {
                setOpen(false);
              }}
            />
            {foot && <div className="staff-foot">{foot}</div>}
          </div>
        )}
      </Dialog>
      <div className="staff-column">
        <header className="staff-top">
          <button
            type="button"
            className="btn icon-btn staff-open"
            data-variant="quiet"
            aria-haspopup="dialog"
            aria-expanded={shown}
            aria-label={t("staffShell.openNavigation", {
              defaultValue: "Open navigation",
            })}
            onClick={() => {
              setOpen(true);
            }}
          >
            <Icon name="list" />
          </button>
          {search && <div className="staff-search">{search}</div>}
          <div className="staff-tools">
            {tools}
            {person && <span className="staff-person">{person}</span>}
          </div>
        </header>
        <div className="staff-main" data-register="ledger">
          {children}
        </div>
      </div>
    </div>
  );
}
