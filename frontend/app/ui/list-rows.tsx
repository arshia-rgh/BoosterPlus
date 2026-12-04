import type { Locale } from "../i18n/locale";
import { useI18n } from "../i18n/provider";
import { formatDate, formatUpdated, useTimeZone } from "./format";
import { useMinuteClock } from "./local-time";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import "./list-rows.css";

/**
 * Whose move it is (register R-004): amber your move, rose failed or
 * blocked, a green dot for done, neutral while PLAYORA is working, muted
 * text with no dot once ended. Jade is never a status colour.
 */
export type ListTone = "action" | "working" | "done" | "closed" | "problem";

/** Amber and rose carry a 14 px icon in place of the dot; nothing else does. */
const toneIcons: Partial<Record<ListTone, IconName>> = {
  action: "hand-pointing",
  problem: "warning-octagon",
};

/**
 * Status words are sentence case: "Submitted", "In queue". Raw states such
 * as `in_progress` read as words.
 */
export function pillText(text: string) {
  const words = text.replaceAll("_", " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function StatusMark({ tone }: { tone: ListTone }) {
  // eslint-disable-next-line security/detect-object-injection -- tone is the closed ListTone union.
  const icon = toneIcons[tone];
  if (icon) return <Icon name={icon} size="sm" />;
  if (tone === "closed") return null;
  return <span className="list-status-dot" aria-hidden="true" />;
}

/**
 * The status of a list row or card: one word plus one 8 px dot (R-004).
 * Every list row and card uses this; the tinted pill is `StatusPill`.
 */
export function ListPill({
  tone,
  children,
}: {
  tone: ListTone;
  children: ReactNode;
}) {
  return (
    <span className="list-pill" data-tone={tone}>
      <StatusMark tone={tone} />
      {typeof children === "string" ? pillText(children) : children}
    </span>
  );
}

/**
 * The one tinted status pill, for the order-record header only, at most
 * one per record (R-004).
 */
export function StatusPill({
  tone,
  children,
}: {
  tone: ListTone;
  children: ReactNode;
}) {
  return (
    <span className="status-pill" data-tone={tone}>
      <StatusMark tone={tone} />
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

/** "15 Nov, 09:12": the one formatter (R-006); the year only outside this year. */
export function listDate(
  iso: string,
  now = new Date(),
  timeZone = "UTC",
  locale: Locale = "en",
) {
  return formatDate(iso, { style: "date-time", timeZone, now, locale }) || iso;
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
  const full = formatDate(iso, {
    style: "date-time",
    timeZone,
    year: "always",
    locale,
  });
  return (
    <time dateTime={iso} title={full || undefined}>
      {prefix}
      {full}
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

/**
 * The result count (register R-013): customer lists carry no Refresh control
 * and re-read their data on return (useRefreshOnReturn). Staff queues pass
 * `staff` and get one quiet 16 px refresh icon with its "Updated …" line.
 */
export function ResultsBar({
  count,
  singular,
  plural,
  more,
  staff,
}: {
  count: number | null;
  singular: string;
  plural: string;
  more: boolean;
  staff?: { loading: boolean; reload: () => void };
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
      {staff && <StaffRefresh loading={staff.loading} reload={staff.reload} />}
    </div>
  );
}

/**
 * Staff-queue refresh (R-013, PR-4): a 16 px icon button named and
 * tooltipped "Refresh", and beside it a muted "Updated 2 min ago" whose
 * absolute time is in `title` and the accessible name.
 */
export function StaffRefresh({
  loading,
  reload,
  requestedAt,
  disabled = false,
}: {
  loading: boolean;
  reload: () => void;
  /** `useResource().requestedAt`: when the shown data was requested. */
  requestedAt?: number | undefined;
  /** Held while a decision on the queue is being saved. */
  disabled?: boolean;
}) {
  const { t, locale } = useI18n("ui");
  const timeZone = useTimeZone();
  const now = useMinuteClock();
  const at =
    requestedAt === undefined
      ? null
      : Math.round(performance.timeOrigin + requestedAt);
  const updated =
    at !== null && now !== null
      ? formatUpdated(at, { now: Math.max(now, at), timeZone, locale, t })
      : null;
  return (
    <div className="staff-refresh">
      <button
        type="button"
        className="staff-refresh-button"
        aria-label={t("ui:listRows.refresh", { defaultValue: "Refresh" })}
        title={t("ui:listRows.refresh", { defaultValue: "Refresh" })}
        disabled={loading || disabled}
        onClick={reload}
      >
        <RefreshIcon />
      </button>
      {updated && (
        <span
          className="staff-refresh-time"
          title={updated.label}
          aria-label={updated.label}
        >
          {loading
            ? t("ui:listRows.updating", { defaultValue: "Updating…" })
            : updated.text}
        </span>
      )}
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

/**
 * The empty block of a list (register R-017): centred, at most 360 px, a
 * 40 px icon, the title, one line and one action.
 */
export function EmptyPanel({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  return (
    <div className="list-empty">
      {icon && <Icon name={icon} className="list-empty-icon" />}
      {/* A list's retry focuses this when the result is empty (useListRetry). */}
      <p className="list-empty-title" data-list-result tabIndex={-1}>
        {title}
      </p>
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
