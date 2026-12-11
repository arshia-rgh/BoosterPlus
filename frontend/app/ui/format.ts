import { useSyncExternalStore } from "react";
import { createFormatters } from "../i18n/format";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import {
  formatDate as formatLocaleDate,
  relativeTime,
  type DateStyle as I18nDateStyle,
} from "../i18n/date";

/**
 * One SSR-safe formatter per kind (DESIGN §2.4): the explicitly selected locale and an
 * explicit time zone, so server and client render the same text.
 */
export function formatMoney(
  minor: string | bigint,
  currency = "USD",
  locale: Locale = "en",
) {
  return createFormatters(locale).formatMoney(minor, currency);
}

/**
 * Public counts appear only from 10 upward as "N+", read as "At least N"
 * (audit invariant 7). Anything else renders nothing.
 */
export function formatCount(
  value: number | null | undefined,
  locale: Locale = "en",
  t: Translator = createTranslator(locale),
) {
  if (value === null || value === undefined || !Number.isFinite(value))
    return null;
  const whole = Math.floor(value);
  if (whole < 10) return null;
  const text = new Intl.NumberFormat(locale).format(whole);
  return {
    text: `${text}+`,
    label: t("ui:format.atLeast", {
      defaultValue: "At least {{value}}",
      value: text,
    }),
  };
}

/**
 * The one date formatter (register R-006): "15 Nov, 09:12", the year only
 * outside the current year, never seconds; a weekday only on session and
 * schedule times ("Sat 15 Nov, 19:00"); the time zone only when it differs
 * from the viewer's. English keeps day-first three-letter months; other
 * languages use their own Intl date order.
 */
export type DateStyle =
  | I18nDateStyle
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
  locale?: Locale;
  offset?: boolean;
}

const dayFormats = new Map<string, Intl.DateTimeFormat>();
function dayFormat(locale: Locale, timeZone: string, withYear: boolean) {
  const key = `${locale}|${timeZone}|${String(withYear)}`;
  let format = dayFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
      timeZone,
      weekday: "short",
      day: "numeric",
      month: "short",
      ...(withYear && { year: "numeric" }),
    });
    dayFormats.set(key, format);
  }
  return format;
}

function toDate(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
}

function yearIn(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en", { timeZone, year: "numeric" }).format(
    date,
  );
}

/** Formats an ISO timestamp; invalid input returns an empty string. */
export function formatDate(
  value: string | Date,
  { style = "date", ...options }: DateOptions = {},
) {
  if (style !== "day") return formatLocaleDate(value, { style, ...options });
  const date = toDate(value);
  if (!date) return "";
  const {
    timeZone = "UTC",
    locale = "en",
    year = "auto",
    now = new Date(),
  } = options;
  const withYear =
    year === "always" || yearIn(date, timeZone) !== yearIn(now, timeZone);
  const formatted = dayFormat(locale, timeZone, withYear)
    .format(date)
    .replace(",", "");
  return locale === "en" ? formatted.replace(/\bSept\b/, "Sep") : formatted;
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
    locale = "en",
  }: Pick<DateOptions, "timeZone" | "now" | "locale"> = {},
) {
  const first = toDate(start),
    last = toDate(end);
  if (!first || !last) return "";
  const sameYear = yearIn(first, timeZone) === yearIn(last, timeZone);
  const withYear =
    !sameYear || yearIn(last, timeZone) !== yearIn(now, timeZone);
  const options = { style: "date" as const, timeZone, now, locale };
  if (
    formatDate(first, { ...options, year: "always" }) ===
    formatDate(last, { ...options, year: "always" })
  )
    return formatDate(first, {
      ...options,
      year: withYear ? "always" : "auto",
    });
  if (locale !== "en")
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      day: "numeric",
      month: "short",
      ...(withYear && { year: "numeric" }),
    }).formatRange(first, last);
  // English keeps the house "15–17 Nov" form.
  const part = (date: Date, year: boolean) =>
    formatDate(date, { ...options, year: year ? "always" : "auto", now: date });
  const [firstDay, firstMonth] = part(first, false).split(" ");
  const [lastDay, lastMonth] = part(last, false).split(" ");
  const yearB = withYear ? ` ${yearIn(last, timeZone)}` : "";
  if (sameYear && firstMonth === lastMonth)
    return `${firstDay ?? ""}–${lastDay ?? ""} ${lastMonth ?? ""}${yearB}`;
  const yearA = sameYear ? "" : ` ${yearIn(first, timeZone)}`;
  return `${firstDay ?? ""} ${firstMonth ?? ""}${yearA} – ${lastDay ?? ""} ${lastMonth ?? ""}${yearB}`;
}

/**
 * Relative time under 24 hours ("just now", "5 min ago", "2 h ago"), for
 * activity and notification feeds and the "Latest update" line only
 * (R-006). Older or future values return null; callers show the absolute
 * time instead.
 */
export function formatRelative(
  value: string | Date,
  now = Date.now(),
  locale: Locale = "en",
) {
  const date = toDate(value);
  if (!date) return null;
  return relativeTime(date.toISOString(), now, locale);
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
    locale = "en",
    t = createTranslator(locale),
  }: { now?: number; timeZone?: string; locale?: Locale; t?: Translator } = {},
) {
  const date = typeof at === "number" ? new Date(at) : at;
  const absolute = formatDate(date, {
    style: "date-time",
    timeZone,
    now: new Date(now),
    locale,
  });
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  const sameDay =
    formatDate(date, { style: "date", timeZone, year: "always" }) ===
    formatDate(new Date(now), { style: "date", timeZone, year: "always" });
  const text =
    minutes >= 0 && minutes < 60
      ? t("ui:format.updated", {
          defaultValue: "Updated {{time}}",
          time: formatRelative(date, Math.max(now, date.getTime()), locale),
        })
      : t("ui:format.updated", {
          defaultValue: "Updated {{time}}",
          time: sameDay
            ? formatDate(date, { style: "time", timeZone, locale })
            : absolute,
        });
  return {
    text,
    label: t("ui:format.updated", {
      defaultValue: "Updated {{time}}",
      time: absolute,
    }),
  };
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
  {
    timeZone = "UTC",
    viewerZone,
    now = new Date(),
    locale = "en",
  }: DateOptions = {},
) {
  const first = toDate(start),
    last = toDate(end);
  if (!first || !last) return "";
  const options = { timeZone, now, locale };
  const sameDay =
    formatDate(first, { ...options, style: "day", year: "always" }) ===
    formatDate(last, { ...options, style: "day", year: "always" });
  const zone =
    viewerZone !== undefined && viewerZone !== timeZone
      ? ` ${
          new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, {
            timeZone,
            timeZoneName: "short",
          })
            .formatToParts(last)
            .find((part) => part.type === "timeZoneName")?.value ?? ""
        }`
      : "";
  const range = sameDay
    ? `${formatDate(first, { ...options, style: "session" })}–${formatDate(last, { ...options, style: "time" })}`
    : `${formatDate(first, { ...options, style: "session" })} – ${formatDate(last, { ...options, style: "session" })}`;
  return range + zone;
}

/**
 * Time in the current state on a staff queue (card #150): minutes under an
 * hour, hours under two days, then days, in the locale's own unit words
 * ("45 min", "5 hr", "3 days"). A slightly future time reads "0 min"; null
 * for an invalid time.
 */
export function formatWaiting(
  since: string,
  now = Date.now(),
  locale: Locale = "en",
) {
  // A browser clock a little behind the server reads as "0 min", not blank.
  const minutes = Math.max(0, Math.floor((now - Date.parse(since)) / 60_000));
  if (!Number.isFinite(minutes)) return null;
  const [value, unit] =
    minutes < 60
      ? [minutes, "minute"]
      : minutes < 2880
        ? [Math.floor(minutes / 60), "hour"]
        : [Math.floor(minutes / 1440), "day"];
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit,
    unitDisplay: "short",
  }).format(value);
}
