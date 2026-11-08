import type { ReactNode } from "react";
import "./list-rows.css";

/** Colour says whose move it is; the pill always carries its own text. */
export type ListTone = "action" | "working" | "done" | "closed" | "problem";

export function ListPill({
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
export function listDate(iso: string, now = new Date()) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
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
  const full = new Date(iso);
  return (
    <time
      dateTime={iso}
      title={Number.isNaN(full.getTime()) ? undefined : full.toLocaleString()}
    >
      {prefix}
      {listDate(iso)}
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
  return (
    <div className="list-results-bar">
      <p className="quiet" role="status">
        {count
          ? `${String(count)} ${count === 1 ? singular : plural}${more ? " · more on the next page" : ""}`
          : ""}
      </p>
      <button
        type="button"
        className="button secondary compact list-refresh"
        disabled={loading}
        onClick={reload}
      >
        <RefreshIcon />
        {loading ? "Refreshing…" : "Refresh"}
      </button>
    </div>
  );
}

export function ListPager({ children }: { children: ReactNode }) {
  return (
    <nav className="list-pager" aria-label="Pages">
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
