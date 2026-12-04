import { useSyncExternalStore } from "react";
import { relativeTime } from "../i18n/date";
import { useI18n } from "../i18n/provider";
import {
  formatDate,
  formatRelative,
  useTimeZone,
  type DateStyle,
} from "./format";

/**
 * A timestamp in the viewer's own time zone (R-006), SSR-safe: the first
 * render matches the server's UTC text, then it switches to local time.
 */
export function LocalTime({
  value,
  style = "date-time",
}: {
  value: string;
  style?: DateStyle;
}) {
  const { locale } = useI18n();
  const timeZone = useTimeZone();
  return (
    <time dateTime={value}>
      {formatDate(value, { style, timeZone, locale })}
    </time>
  );
}

// One clock for every visible feed entry. Hydration starts with the absolute time.
let now: number | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
function refresh() {
  now = Date.now();
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    refresh();
    timer = setInterval(refresh, 60_000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearInterval(timer);
      now = null;
    }
  };
}
export function FeedTime({ value }: { value: string }) {
  const { locale } = useI18n();
  const timeZone = useTimeZone();
  const current = useSyncExternalStore(
    subscribe,
    () => now,
    () => null,
  );
  const absolute = formatDate(value, { style: "date-time", locale, timeZone });
  const relative =
    current === null ? null : relativeTime(value, current, locale);
  return (
    <time
      dateTime={value}
      title={relative ? absolute : undefined}
      aria-label={relative ? absolute : undefined}
    >
      {relative ?? absolute}
    </time>
  );
}

const minute = 60_000;
function subscribeMinute(update: () => void) {
  const timer = window.setInterval(update, minute);
  document.addEventListener("visibilitychange", update);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", update);
  };
}
// Rounded to the minute so repeated reads return the same snapshot.
const currentMinute = () => Math.floor(Date.now() / minute) * minute;
const noClock = () => null;

/**
 * The current minute after hydration, null during SSR and hydration, so
 * relative wording never causes a hydration mismatch.
 */
export function useMinuteClock() {
  return useSyncExternalStore(subscribeMinute, currentMinute, noClock);
}

/**
 * Relative time for activity and notification feeds and the "Latest
 * update" line only (R-006): "2 h ago" under 24 hours, with the absolute
 * time in `title` and the accessible name; absolute otherwise.
 */
export function RelativeTime({
  value,
  prefix = "",
}: {
  value: string;
  prefix?: string;
}) {
  const { locale } = useI18n();
  const timeZone = useTimeZone();
  const now = useMinuteClock();
  const absolute = formatDate(value, { style: "date-time", timeZone, locale });
  const relative = now === null ? null : formatRelative(value, now, locale);
  if (!absolute) return null;
  return (
    <time
      dateTime={value}
      title={relative ? absolute : undefined}
      aria-label={relative ? `${prefix}${absolute}` : undefined}
    >
      {prefix}
      {relative ?? absolute}
    </time>
  );
}
