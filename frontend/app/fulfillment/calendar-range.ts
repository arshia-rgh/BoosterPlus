import { formatDate, localZone } from "../ui/format";
import { localInput } from "./calendar-model";

function offset(instant: string, zone: string) {
  return (
    new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      timeZoneName: "shortOffset",
    })
      .formatToParts(new Date(instant))
      .find((part) => part.type === "timeZoneName")?.value ?? ""
  );
}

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
  viewerZone = localZone(),
) {
  const sameDate =
    localInput(start, zone).slice(0, 10) === localInput(end, zone).slice(0, 10);
  const first = offset(start, zone),
    last = offset(end, zone);
  const offsets = first !== last;
  const clock = (value: string, mark: string) =>
    `${formatDate(value, { style: "time", timeZone: zone })}${offsets ? ` ${mark}` : ""}`;
  const head = formatDate(start, { style: "day", timeZone: zone });
  const tail = sameDate
    ? clock(end, last)
    : `${formatDate(end, { style: "day", timeZone: zone })}, ${clock(end, last)}`;
  const label = `${head}, ${clock(start, first)}–${tail}`;
  return zone === viewerZone ? label : `${label}\u00a0· ${zone}`;
}
