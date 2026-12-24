import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "../i18n/provider";
import {
  Link,
  NavigationType,
  useLocation,
  useNavigationType,
} from "../portal-router";
import { usePageHeaderActions, usePageHeaderAfter } from "../ui/page-header";
import { usePageLinks } from "../ui/data-table";
import { tabRow } from "../ui/primitives/tabs";
import { Select, Text } from "../catalog/controls";
import { Icon, type IconName } from "../ui/icon";
import type { ListTone } from "../ui/list-rows";
import "../ui/list-rows.css";
import "../ui/primitives/surfaces.css";
import "./staff-page.css";

type LeadProps = {
  children: ReactNode;
  /** No 62ch measure: the line runs the page width (finance boards). */
  wide?: boolean;
};

/**
 * The page's lead line under its h1 (canvas staff boards), for a route's
 * `lead`: it shows with the title, before anyone is known to be signed in
 * (#939). So only fixed text: no data, and nothing about the person or role.
 */
export function StaffLead({ children, wide = false }: LeadProps) {
  return (
    <p className="staff-lead" data-wide={wide || undefined}>
      {children}
    </p>
  );
}

/**
 * The same line where it shows the page's own state: it waits for the page,
 * which fills the header slot the route reserves with `afterSlot`.
 */
export function PageLead(props: LeadProps) {
  const slot = usePageHeaderAfter();
  return slot ? createPortal(<StaffLead {...props} />, slot) : null;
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
  level = 2,
}: {
  id?: string;
  title: ReactNode;
  note?: ReactNode;
  children?: ReactNode;
  /** Heading level, for a card nested under a section heading. */
  level?: 2 | 3 | 4;
}) {
  const Heading = `h${String(level)}` as "h2" | "h3" | "h4";
  return (
    <div className="staff-card-head">
      <div className="staff-card-title">
        <Heading id={id} className="staff-h3">
          {title}
        </Heading>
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
  action,
  level = 3,
}: {
  icon?: IconName;
  title: string;
  /** 2 where the block stands in for a card whose head is an h2. */
  level?: 2 | 3;
  children?: ReactNode;
  /** The way forward, drawn inside the empty block (DESIGN §6.6). */
  action?: ReactNode;
}) {
  return (
    <div className="staff-empty">
      <span className="staff-empty-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      {level === 2 ? (
        <h2 className="staff-h3">{title}</h2>
      ) : (
        <h3 className="staff-h3">{title}</h3>
      )}
      {children && <p className="staff-muted">{children}</p>}
      {action}
    </div>
  );
}

/**
 * A filter row (canvas `role="search"`): the search applies on Enter, each
 * select as soon as it changes, after any search typed but not sent. Values
 * live in the URL (the caller's `apply`), so a filter is a link and survives
 * a refresh.
 */
export function StaffFilters({
  label,
  search,
  selects,
  apply,
}: {
  label: string;
  /** id: an exact identifier (mono, LTR, the boards' 320 px field). */
  search?: {
    key: string;
    label: string;
    value: string;
    id?: boolean;
    maxLength?: number;
    placeholder?: string;
  };
  selects: {
    key: string;
    label: string;
    value: string;
    options: readonly (readonly [string, string])[];
    disabled?: boolean;
  }[];
  /**
   * Must build on the latest URL (a functional update through
   * portal-router's useSearchParams), not this render's params: a select
   * applies while a search may still be loading (#658).
   */
  apply: (key: string, value: string) => void;
}) {
  const [query, setQuery] = useState(search?.value ?? "");
  const [shown, setShown] = useState(search?.value ?? "");
  // The search this form sent and the URL has not reached yet.
  const [sent, setSent] = useState<string | null>(null);
  // Selects changed while that search loads. Each applies at once and
  // callers build on the pending URL (portal-router's useSearchParams), so the
  // search is kept (#658); until the URL lands, show what was chosen.
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>({});
  const { key: at } = useLocation();
  const navigationType = useNavigationType();
  const [seen, setSeen] = useState(at);
  const applied = search?.value ?? "";
  // Any navigation settles what is pending. Only our own search landing
  // keeps what was typed since; anything else (a back or forward step, a page
  // link) replaced it, so the form follows the URL.
  if (seen !== at || shown !== applied) {
    // Back or Forward to an entry with the same search is not our landing.
    const ours =
      sent !== null &&
      applied === sent &&
      !(seen !== at && navigationType === NavigationType.Pop);
    setSeen(at);
    setShown(applied);
    // A sent search that never landed was dropped: show what applies.
    if (!ours && (shown !== applied || sent !== null)) setQuery(applied);
    // Our search landed: drop the spaces it was sent without.
    else if (ours && query.trim() === applied) setQuery(applied);
    setSent(null);
    setChosen({});
  }
  return (
    <form
      role="search"
      aria-label={label}
      className="staff-filters"
      onSubmit={(event) => {
        event.preventDefault();
        if (!search) return;
        const next = query.trim();
        setSent(next === search.value ? null : next);
        apply(search.key, next);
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
          <Text
            label={search.label}
            value={query}
            change={setQuery}
            {...(search.maxLength ? { maxLength: search.maxLength } : {})}
            {...(search.placeholder ? { placeholder: search.placeholder } : {})}
          />
        </div>
      )}
      {selects.map((select) => (
        <div className="staff-filter-select" key={select.key}>
          <Select
            label={select.label}
            value={chosen[select.key] ?? select.value}
            options={select.options}
            disabled={select.disabled ?? false}
            change={(value) => {
              // A search typed but not sent applies first, as if sent with
              // Enter, so the field never shows a search the results ignore
              // (#640) and the typing is kept.
              let pending = sent;
              const typed = query.trim();
              if (search) setQuery(typed);
              if (search && typed !== (sent ?? search.value)) {
                pending = typed === search.value ? null : typed;
                setSent(pending);
                apply(search.key, typed);
              }
              // Show the choice until a navigation pending before or after
              // this change lands.
              if (sent !== null || pending !== null)
                setChosen((was) => ({ ...was, [select.key]: value }));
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
          <Icon name="arrow-left" size="sm" directional />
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
          <Icon name="arrow-left" size="sm" directional />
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
          <Icon name="arrow-right" size="sm" directional />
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
          <Icon name="arrow-right" size="sm" directional />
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
  return (
    <nav ref={tabRow} className="staff-tabs" aria-label={label}>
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
