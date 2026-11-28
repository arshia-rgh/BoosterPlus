import { useSyncExternalStore } from "react";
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
  const timeZone = useTimeZone();
  return <time dateTime={value}>{formatDate(value, { style, timeZone })}</time>;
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
  const timeZone = useTimeZone();
  const now = useMinuteClock();
  const absolute = formatDate(value, { style: "date-time", timeZone });
  const relative = now === null ? null : formatRelative(value, now);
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
