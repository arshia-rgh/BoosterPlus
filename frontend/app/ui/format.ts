import { useSyncExternalStore } from "react";
import { money } from "./money";

/**
 * One SSR-safe formatter per kind (DESIGN §2.4): fixed locale en-US and an
 * explicit time zone, so server and client render the same text.
 */
export function formatMoney(minor: string | bigint, currency = "USD") {
  return money(currency, typeof minor === "bigint" ? minor.toString() : minor);
}

/**
 * Public counts appear only from 10 upward as "N+", read as "At least N"
 * (audit invariant 7). Anything else renders nothing.
 */
export function formatCount(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value))
    return null;
  const whole = Math.floor(value);
  if (whole < 10) return null;
  const text = new Intl.NumberFormat("en-US").format(whole);
  return { text: `${text}+`, label: `At least ${text}` };
}

export type DateStyle = "date" | "date-time" | "time";

const formats = new Map<string, Intl.DateTimeFormat>();
function formatter(style: DateStyle, timeZone: string) {
  const key = `${style}|${timeZone}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      ...(style !== "time" && {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      ...(style !== "date" && {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }),
    });
    formats.set(key, format);
  }
  return format;
}

/** Formats an ISO timestamp; invalid input returns an empty string. */
export function formatDate(
  value: string | Date,
  {
    style = "date",
    timeZone = "UTC",
  }: { style?: DateStyle; timeZone?: string } = {},
) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return formatter(style, timeZone).format(date);
}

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
