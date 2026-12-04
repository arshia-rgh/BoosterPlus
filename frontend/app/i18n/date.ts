import type { Locale } from "./locale";

export type DateStyle = "date" | "date-time" | "session" | "time";
type DateOptions = {
  style?: DateStyle;
  timeZone?: string;
  viewerZone?: string;
  locale?: Locale;
  now?: Date;
  year?: "auto" | "always";
  offset?: boolean;
};

const formats = new Map<string, Intl.DateTimeFormat>();
function cached(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(options);
  let formatter = formats.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, options);
    formats.set(key, formatter);
  }
  return formatter;
}

/** Compare years in the displayed zone, including both sides of local midnight. */
export function formatDate(
  value: string | Date,
  {
    style = "date",
    timeZone = "UTC",
    viewerZone,
    locale = "en",
    now = new Date(),
    year = "auto",
    offset = false,
  }: DateOptions = {},
) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const yearInZone = cached("en", { timeZone, year: "numeric" });
  const withYear =
    year === "always" || yearInZone.format(date) !== yearInZone.format(now);
  const formatted = cached(locale === "en" ? "en-GB" : locale, {
    timeZone,
    ...(style !== "time" && {
      day: "numeric",
      month: "short",
      ...(withYear && { year: "numeric" }),
    }),
    ...(style === "session" && { weekday: "short" }),
    ...(style !== "date" && {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      ...(offset
        ? { timeZoneName: "shortOffset" }
        : viewerZone && viewerZone !== timeZone
          ? { timeZoneName: "short" }
          : {}),
    }),
  }).format(date);
  // PLAYORA uses three-letter English month names with day-first dates.
  // English session times read "Tue 10 Nov, 22:30", without en-GB's weekday comma.
  return locale === "en"
    ? formatted.replace(/\bSept\b/, "Sep").replace(/^([A-Z][a-z]{2}),/, "$1")
    : formatted;
}

/** Activity feeds abbreviate past times for the first 24 hours. */
export function relativeTime(at: string, now: number, locale: Locale = "en") {
  const elapsed = now - Date.parse(at);
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= 86_400_000)
    return null;
  const minutes = Math.floor(elapsed / 60_000);
  if (locale === "en") {
    if (minutes === 0) return "just now";
    return minutes < 60
      ? String(minutes) + " min ago"
      : String(Math.floor(minutes / 60)) + " h ago";
  }
  const formatter = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: "short",
  });
  if (minutes === 0) return formatter.format(0, "second");
  return minutes < 60
    ? formatter.format(-minutes, "minute")
    : formatter.format(-Math.floor(minutes / 60), "hour");
}
