import { useSyncExternalStore } from "react";
import { relativeTime } from "../i18n/date";
import { useI18n } from "../i18n/provider";
import { formatDate, useTimeZone, type DateStyle } from "./format";

/**
 * A timestamp in the viewer's own time zone (DESIGN §2.4), SSR-safe: the
 * first render matches the server's UTC text, then it switches to local time.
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
