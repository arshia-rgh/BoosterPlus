import { formatDate } from "../i18n/date";
import type { Locale } from "../i18n/locale";
import { localInput } from "./calendar-model";

/**
 * "Sat 4 Nov, 10:00–11:00" (R-006): a schedule time with its weekday, the
 * date once when both ends share it, and the zone only when it is not the
 * viewer's. When the same local hour occurs twice (a clock change), both
 * offsets stay so the two hours can be told apart.
 */
export function calendarRange(
  start: string,
  end: string,
  zone: string,
  locale: Locale = "en",
  viewerZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
) {
  const first = new Date(start);
  const last = new Date(end);
  if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime()))
    return "";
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
  const sameDate =
    localInput(start, zone).slice(0, 10) === localInput(end, zone).slice(0, 10);
  const label = `${formatDate(first, { ...options, style: "session" })}–${formatDate(last, { ...options, style: sameDate ? "time" : "session" })}`;
  // Y5: a no-break space before the separator, so no line starts with it.
  return zone === viewerZone ? label : `${label} · ${zone}`;
}
