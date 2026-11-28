import { useSyncExternalStore } from "react";
import { money } from "./money";

/**
 * One SSR-safe formatter per kind (DESIGN §2.4): fixed locale en-US and an
 * explicit time zone, so server and client render the same text.
 */
export function formatMoney(minor: string | bigint, currency = "USD") {
  return money(currency, typeof minor === "bigint" ? minor.toString() : minor);
}

/**
 * Public counts appear only from 10 upward as "N+", read as "At least N"
 * (audit invariant 7). Anything else renders nothing.
 */
export function formatCount(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value))
    return null;
  const whole = Math.floor(value);
  if (whole < 10) return null;
  const text = new Intl.NumberFormat("en-US").format(whole);
  return { text: `${text}+`, label: `At least ${text}` };
}

/**
 * The one date formatter (register R-006): "15 Nov, 09:12", the year only
 * outside the current year, never seconds; a weekday only on session and
 * schedule times ("Sat 15 Nov, 19:00"); the time zone only when it differs
 * from the viewer's. Parts come from a fixed en-US formatter so server and
 * client render the same text, and month names stay "Sep", not "Sept".
 */
export type DateStyle =
  | "date"
  | "date-time"
  | "time"
  /** Session and schedule times: "Sat 15 Nov, 19:00". */
  | "session"
  /** Session and schedule days: "Sat 15 Nov". */
  | "day";

export interface DateOptions {
  style?: DateStyle;
  /** The zone the value is shown in; UTC until the viewer's zone is known. */
  timeZone?: string;
  /**
   * The viewer's own zone. When it differs from `timeZone`, the zone
   * abbreviation follows the time ("19:00 GMT+7").
   */
  viewerZone?: string;
  /** "auto" (default) prints the year only outside the current year. */
  year?: "auto" | "always";
  /** The clock used for "the current year"; a parameter for tests. */
  now?: Date;
}

const partFormats = new Map<string, Intl.DateTimeFormat>();
function parts(date: Date, timeZone: string, zoneName: boolean) {
  const key = `${timeZone}|${String(zoneName)}`;
  let format = partFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      ...(zoneName && { timeZoneName: "short" as const }),
    });
    partFormats.set(key, format);
  }
  const out: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of format.formatToParts(date)) out[part.type] = part.value;
  return out;
}

function toDate(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Formats an ISO timestamp; invalid input returns an empty string. */
export function formatDate(
  value: string | Date,
  {
    style = "date",
    timeZone = "UTC",
    viewerZone,
    year = "auto",
    now = new Date(),
  }: DateOptions = {},
) {
  const date = toDate(value);
  if (!date) return "";
  const showZone =
    style !== "date" &&
    style !== "day" &&
    viewerZone !== undefined &&
    viewerZone !== timeZone;
  const p = parts(date, timeZone, showZone);
  const thisYear = parts(now, timeZone, false).year;
  const withYear = year === "always" || p.year !== thisYear;
  const day = `${p.day ?? ""} ${p.month ?? ""}${withYear ? ` ${p.year ?? ""}` : ""}`;
  const clock = `${p.hour ?? ""}:${p.minute ?? ""}${showZone ? ` ${p.timeZoneName ?? ""}` : ""}`;
  switch (style) {
    case "date":
      return day;
    case "time":
      return clock;
    case "day":
      return `${p.weekday ?? ""} ${day}`;
    case "session":
      return `${p.weekday ?? ""} ${day}, ${clock}`;
    case "date-time":
      return `${day}, ${clock}`;
  }
}

/**
 * A date range: "15–17 Nov", "30 Nov – 2 Dec", "28 Dec 2026 – 3 Jan 2027".
 * Invalid input returns an empty string.
 */
export function formatDateRange(
  start: string | Date,
  end: string | Date,
  {
    timeZone = "UTC",
    now = new Date(),
  }: Pick<DateOptions, "timeZone" | "now"> = {},
) {
  const first = toDate(start),
    last = toDate(end);
  if (!first || !last) return "";
  const a = parts(first, timeZone, false),
    b = parts(last, timeZone, false);
  const thisYear = parts(now, timeZone, false).year;
  const sameYear = a.year === b.year;
  const yearB = b.year !== thisYear || !sameYear ? ` ${b.year ?? ""}` : "";
  const yearA = sameYear ? "" : ` ${a.year ?? ""}`;
  if (sameYear && a.month === b.month) {
    if (a.day === b.day) return `${a.day ?? ""} ${a.month ?? ""}${yearB}`;
    return `${a.day ?? ""}–${b.day ?? ""} ${b.month ?? ""}${yearB}`;
  }
  return `${a.day ?? ""} ${a.month ?? ""}${yearA} – ${b.day ?? ""} ${b.month ?? ""}${yearB}`;
}

/**
 * Relative time under 24 hours ("just now", "5 min ago", "2 h ago"), for
 * activity and notification feeds and the "Latest update" line only
 * (R-006). Older or future values return null; callers show the absolute
 * time instead.
 */
export function formatRelative(value: string | Date, now = Date.now()) {
  const date = toDate(value);
  if (!date) return null;
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 0 || minutes >= 24 * 60) return null;
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${String(minutes)} min ago`;
  return `${String(Math.floor(minutes / 60))} h ago`;
}

/** The runtime's own zone, for client-only values (never during SSR). */
export function localZone() {
  return Intl.DateTimeFormat("en-US").resolvedOptions().timeZone;
}

const noSubscription = () => () => undefined;
/**
 * The viewer's time zone. The server and the hydrating client both use UTC,
 * so their text matches; React then re-renders with the viewer's own zone.
 */
export function useTimeZone() {
  return useSyncExternalStore(
    noSubscription,
    () => Intl.DateTimeFormat("en-US").resolvedOptions().timeZone,
    () => "UTC",
  );
}

/**
 * The staff-queue staleness line (register R-013 with plan PR-4, the one
 * named exception to R-006): "Updated 2 min ago" while the data is under an
 * hour old, then R-006's absolute form, "Updated 09:12" today or "Updated
 * 14 Nov, 18:40" on another day. `label` is always absolute, for `title`
 * and `aria-label`.
 */
export function formatUpdated(
  at: number | Date,
  {
    now = Date.now(),
    timeZone = "UTC",
  }: { now?: number; timeZone?: string } = {},
) {
  const date = typeof at === "number" ? new Date(at) : at;
  const absolute = formatDate(date, {
    style: "date-time",
    timeZone,
    now: new Date(now),
  });
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  const sameDay =
    formatDate(date, { style: "date", timeZone, year: "always" }) ===
    formatDate(new Date(now), { style: "date", timeZone, year: "always" });
  const text =
    minutes >= 0 && minutes < 60
      ? `Updated ${minutes < 1 ? "just now" : `${String(minutes)} min ago`}`
      : `Updated ${sameDay ? formatDate(date, { style: "time", timeZone }) : absolute}`;
  return { text, label: `Updated ${absolute}` };
}

/**
 * A time range on session and schedule times (R-006): "Thu 19 Nov,
 * 08:29–15:09" on one day, "Wed 4 Nov, 09:23 – Thu 19 Nov, 09:13" across
 * days, with the zone once at the end and only when it is not the viewer's
 * ("… 15:09 GMT+7").
 */
export function formatTimeRange(
  start: string | Date,
  end: string | Date,
  { timeZone = "UTC", viewerZone, now = new Date() }: DateOptions = {},
) {
  const first = toDate(start),
    last = toDate(end);
  if (!first || !last) return "";
  const options = { timeZone, now };
  const sameDay =
    formatDate(first, { ...options, style: "day", year: "always" }) ===
    formatDate(last, { ...options, style: "day", year: "always" });
  const zone =
    viewerZone !== undefined && viewerZone !== timeZone
      ? ` ${parts(last, timeZone, true).timeZoneName ?? ""}`
      : "";
  const range = sameDay
    ? `${formatDate(first, { ...options, style: "session" })}–${formatDate(last, { ...options, style: "time" })}`
    : `${formatDate(first, { ...options, style: "session" })} – ${formatDate(last, { ...options, style: "session" })}`;
  return range + zone;
}
