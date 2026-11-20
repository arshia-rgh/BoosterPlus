import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { formatDate, useTimeZone } from "./format";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import "./list-rows.css";

/** Colour says whose move it is; the pill always carries its own text. */
export type ListTone = "action" | "working" | "done" | "closed" | "problem";

const toneIcons: Record<ListTone, IconName> = {
  action: "hand-pointing",
  working: "hourglass-medium",
  done: "check-circle",
  closed: "minus-circle",
  problem: "warning-octagon",
};

/**
 * Pill words are sentence case (§2.3): "Submitted", "In queue". Raw states
 * such as `in_progress` read as words.
 */
export function pillText(text: string) {
  const words = text.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** StatusPill: colour, icon and word together (DESIGN §3.6). */
export function ListPill({
  tone,
  children,
}: {
  tone: ListTone;
  children: ReactNode;
}) {
  return (
    <span className="list-pill" data-tone={tone}>
      {/* eslint-disable-next-line security/detect-object-injection -- tone is the closed ListTone union. */}
      <Icon name={toneIcons[tone]} size="sm" />
      {typeof children === "string" ? pillText(children) : children}
    </span>
  );
}

export function UnreadBadge({ children }: { children: ReactNode }) {
  return <span className="list-unread">{children}</span>;
}

export function Chevron() {
  return (
    <svg
      className="list-chevron"
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 5l5 5-5 5" />
    </svg>
  );
}

/** Day, month and time without seconds; the year only when it is not this year. */
export function listDate(
  iso: string,
  now = new Date(),
  timeZone = "UTC",
  locale: Locale = "en",
) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  // The viewer's zone comes from useTimeZone (§2.4); UTC until hydrated.
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    ...(date.getFullYear() === now.getFullYear()
      ? {}
      : { year: "numeric" as const }),
  }).format(date);
}

export function ListTime({
  iso,
  prefix = "",
}: {
  iso: string;
  prefix?: string;
}) {
  const { locale } = useI18n();
  const timeZone = useTimeZone();
  const full = formatDate(iso, { style: "date-time", timeZone, locale });
  return (
    <time dateTime={iso} title={full || undefined}>
      {prefix}
      {listDate(iso, new Date(), timeZone, locale)}
    </time>
  );
}

function RefreshIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

/** Count on the left, Refresh on the right. The count is hidden when the list is empty. */
export function ResultsBar({
  count,
  singular,
  plural,
  more,
  loading,
  reload,
}: {
  count: number | null;
  singular: string;
  plural: string;
  more: boolean;
  loading: boolean;
  reload: () => void;
}) {
  const { t, locale, formatNumber } = useI18n("ui");
  return (
    <div className="list-results-bar">
      <p className="quiet" role="status">
        {count
          ? locale !== "en"
            ? t(
                more
                  ? "ui:listRows.resultCountMore"
                  : "ui:listRows.resultCount",
                {
                  defaultValue: more
                    ? "Results: {{value}} · more on the next page"
                    : "Results: {{value}}",
                  value: formatNumber(count),
                },
              )
            : more
              ? t("ui:listRows.resultsMore", {
                  defaultValue: "{{value}} {{noun}} · more on the next page",
                  value: formatNumber(count),
                  noun: count === 1 ? singular : plural,
                })
              : t("ui:listRows.results", {
                  defaultValue: "{{value}} {{noun}}",
                  value: formatNumber(count),
                  noun: count === 1 ? singular : plural,
                })
          : ""}
      </p>
      <button
        type="button"
        className="button secondary compact list-refresh"
        disabled={loading}
        onClick={reload}
      >
        <RefreshIcon />
        {loading
          ? t("ui:listRows.refreshing", { defaultValue: "Refreshing…" })
          : t("ui:listRows.refresh", { defaultValue: "Refresh" })}
      </button>
    </div>
  );
}

export function ListPager({ children }: { children: ReactNode }) {
  const { t } = useI18n("ui");
  return (
    <nav
      className="list-pager"
      aria-label={t("listRows.pages", { defaultValue: "Pages" })}
    >
      {children}
    </nav>
  );
}

export function EmptyPanel({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="list-empty">
      <p className="list-empty-title">{title}</p>
      {children}
    </div>
  );
}

/** Card-height placeholders while the first page loads. */
export function ListSkeleton({
  label,
  rows = 3,
  variant,
}: {
  label: string;
  rows?: number;
  variant: "cards" | "rows";
}) {
  return (
    <div className={`list-skeleton list-skeleton-${variant}`} role="status">
      <span className="ui-visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}

/** Inline items with "·" separators that never start or end a wrapped line. */
export function Segments({ children }: { children: ReactNode }) {
  return (
    <span className="list-segments">
      <span>{children}</span>
    </span>
  );
}
