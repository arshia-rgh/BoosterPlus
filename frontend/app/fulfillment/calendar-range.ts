import type { Locale } from "../i18n/locale";
import { localInput } from "./calendar-model";

/** Compact only within one date in the calendar's zone; keep offsets for repeated hours. */
export function calendarRange(
  start: string,
  end: string,
  zone: string,
  locale: Locale = "en",
) {
  const date = new Intl.DateTimeFormat(locale === "en" ? "en-US" : locale, {
    timeZone: zone,
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const clock = new Intl.DateTimeFormat(locale === "en" ? "en-US" : locale, {
    timeZone: zone,
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "shortOffset",
  });
  const first = new Date(start),
    last = new Date(end);
  const sameDate =
    localInput(start, zone).slice(0, 10) === localInput(end, zone).slice(0, 10);
  return `${date.format(first)} · ${clock.format(first)}–${sameDate ? "" : date.format(last) + " · "}${clock.format(last)} · ${zone}`;
}
