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
