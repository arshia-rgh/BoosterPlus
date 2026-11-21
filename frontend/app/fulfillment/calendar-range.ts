import { formatDate } from "../i18n/date";
import type { Locale } from "../i18n/locale";
import { localInput } from "./calendar-model";

/** Compact only within one date in the calendar's zone; keep offsets for repeated hours. */
export function calendarRangeParts(
  start: string,
  end: string,
  zone: string,
  locale: Locale = "en",
  viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const first = new Date(start);
  const last = new Date(end);
  if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime()))
    return null;
  const offset = new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    timeZoneName: "shortOffset",
  });
  const offsetAt = (date: Date) =>
    offset.formatToParts(date).find((part) => part.type === "timeZoneName")
      ?.value;
  const options = {
    locale,
    timeZone: zone,
    offset: offsetAt(first) !== offsetAt(last),
  };
  const sameDay =
    localInput(start, zone).slice(0, 10) === localInput(end, zone).slice(0, 10);
  return {
    start: formatDate(first, { ...options, style: "session" }),
    end: formatDate(last, { ...options, style: sameDay ? "time" : "session" }),
    zone: zone === viewerZone ? "" : " · " + zone,
  };
}

export function calendarRange(...args: Parameters<typeof calendarRangeParts>) {
  const range = calendarRangeParts(...args);
  return range ? range.start + "–" + range.end + range.zone : "";
}
