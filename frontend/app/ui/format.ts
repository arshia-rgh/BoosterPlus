import { useSyncExternalStore } from "react";
import { createFormatters } from "../i18n/format";
import { createTranslator, type Translator } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";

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

export { formatDate, type DateStyle } from "../i18n/date";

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
