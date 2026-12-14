import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { usePageHeaderActions, usePageHeaderAfter } from "../ui/page-header";
import { usePageLinks } from "../ui/data-table";
import { revealInRow } from "../ui/primitives/tabs";
import { Select, Text } from "../catalog/controls";
import { Icon, type IconName } from "../ui/icon";
import type { ListTone } from "../ui/list-rows";
import "../ui/list-rows.css";
import "../ui/primitives/surfaces.css";
import "./staff-page.css";

/**
 * The page's lead line under its h1 (canvas staff boards): rendered into the
 * header slot the route reserves with `afterSlot`, so it sits in the header.
 */
export function PageLead({ children }: { children: ReactNode }) {
  const slot = usePageHeaderAfter();
  return slot
    ? createPortal(<p className="staff-lead">{children}</p>, slot)
    : null;
}

/** Header actions beside the h1 that need the page's state (route `afterSlot`). */
export function PageActions({ children }: { children: ReactNode }) {
  const slot = usePageHeaderActions();
  // The wrapper scopes this card's button type to its header actions.
  return slot
    ? createPortal(<span className="staff-page-actions">{children}</span>, slot)
    : null;
}

/** A card's head (canvas `.card > .between`): the h2 and its one link. */
export function CardHead({
  id,
  title,
  note,
  children,
}: {
  id?: string;
  title: ReactNode;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="staff-card-head">
      <div className="staff-card-title">
        <h2 id={id} className="staff-h3">
          {title}
        </h2>
        {note && <p className="staff-small staff-muted">{note}</p>}
      </div>
      {children && <div className="staff-card-tools">{children}</div>}
    </div>
  );
}

/** A small jade link with an arrow, in a card head (canvas `.link.small`). */
export function CardLink({ to, children }: { to: string; children: string }) {
  return (
    <Link to={to} className="staff-card-link">
      {children}
      <Icon name="arrow-right" size="sm" directional />
    </Link>
  );
}

/** A status pill: the canvas `act`, `warn`, `bad`, `info` and neutral tints. */
export function Pill({
  tone,
  children,
}: {
  tone: ListTone;
  children: ReactNode;
}) {
  return (
    <span className="list-pill" data-tone={tone}>
      {children}
    </span>
  );
}

/** The canvas `.empty` block: an icon disc, the title and one line. */
export function StaffEmpty({
  icon = "magnifying-glass",
  title,
  children,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="staff-empty">
      <span className="staff-empty-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <h3 className="staff-h3">{title}</h3>
      {children && <p className="staff-muted">{children}</p>}
    </div>
  );
}

/**
 * A filter row (canvas `role="search"`): the search applies on Enter, each
 * select as soon as it changes. Values live in the URL (the caller's
 * `apply`), so a filter is a link and survives a refresh.
 */
export function StaffFilters({
  label,
  search,
  selects,
  apply,
}: {
  label: string;
  /** id: an exact identifier (mono, LTR, the boards' 320 px field). */
  search?: { key: string; label: string; value: string; id?: boolean };
  selects: {
    key: string;
    label: string;
    value: string;
    options: readonly (readonly [string, string])[];
  }[];
  apply: (key: string, value: string) => void;
}) {
  const [query, setQuery] = useState(search?.value ?? "");
  const [shown, setShown] = useState(search?.value ?? "");
  // A back or forward navigation changes the applied search: follow it.
  if (search && shown !== search.value) {
    setShown(search.value);
    setQuery(search.value);
  }
  return (
    <form
      role="search"
      aria-label={label}
      className="staff-filters"
      onSubmit={(event) => {
        event.preventDefault();
        if (search) apply(search.key, query.trim());
      }}
    >
      {search && (
        <div
          className={
            search.id
              ? "staff-filter-search staff-filter-id"
              : "staff-filter-search"
          }
        >
          <Text label={search.label} value={query} change={setQuery} />
        </div>
      )}
      {selects.map((select) => (
        <div className="staff-filter-select" key={select.key}>
          <Select
            label={select.label}
            value={select.value}
            options={select.options}
            change={(value) => {
              apply(select.key, value);
            }}
          />
        </div>
      ))}
    </form>
  );
}

/**
 * Previous and Next as two small secondary buttons (DESIGN §8.2): no page
 * numbers; Previous is disabled on the first page.
 */
export function StaffPager({
  label,
  count,
  next,
  previousLabel,
  nextLabel,
}: {
  label: string;
  count: number;
  next: string;
  previousLabel?: string;
  nextLabel: string;
}) {
  const { t } = useI18n("admin");
  const links = usePageLinks(count, next);
  if (!links.previous && !links.next) return null;
  const previousText =
    previousLabel ?? t("staffPage.previous", { defaultValue: "Previous" });
  return (
    <nav className="staff-pager" aria-label={label}>
      {links.previous ? (
        <Link
          className="btn"
          data-variant="secondary"
          data-size="sm"
          to={links.previous}
          rel="prev"
        >
          {previousText}
        </Link>
      ) : (
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          data-size="sm"
          disabled
        >
          {previousText}
        </button>
      )}
      {links.next ? (
        <Link
          className="btn"
          data-variant="secondary"
          data-size="sm"
          to={links.next}
          rel="next"
        >
          {nextLabel}
        </Link>
      ) : (
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          data-size="sm"
          disabled
        >
          {nextLabel}
        </button>
      )}
    </nav>
  );
}

/**
 * A page's views as one row of link tabs (DESIGN §6.5): each view is a URL,
 * the row never wraps, and the current tab is scrolled into view on load.
 */
export function ViewTabs({
  label,
  items,
}: {
  label: string;
  items: { to: string; label: string; current: boolean; extra?: ReactNode }[];
}) {
  const row = useRef<HTMLElement>(null);
  const current = items.findIndex((item) => item.current);
  useEffect(() => {
    const element = row.current;
    const tab = element?.querySelector<HTMLElement>('[aria-current="page"]');
    if (element && tab) revealInRow(element, tab);
  }, [current]);
  return (
    <nav ref={row} className="staff-tabs" aria-label={label}>
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className="staff-tab"
          aria-current={item.current ? "page" : undefined}
        >
          {item.label}
          {item.extra}
        </Link>
      ))}
    </nav>
  );
}
