import { useEffect, useState } from "react";
import type { TFunction } from "i18next";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const UNITS = [
  ["week", WEEK],
  ["day", DAY],
  ["hour", HOUR],
  ["minute", MINUTE],
] as const;

export type RelativeEnd = {
  unit: "week" | "day" | "hour" | "minute" | "under_minute";
  count: number;
};

/** Time left until `endsAt`, floored to its largest unit so it never overstates. */
export function relativeEnd(endsAt: string, now: number): RelativeEnd | null {
  const left = Date.parse(endsAt) - now;
  if (!Number.isFinite(left) || left <= 0) return null;
  for (const [unit, size] of UNITS)
    if (left >= size) return { unit, count: Math.floor(left / size) };
  return { unit: "under_minute", count: 0 };
}

/** The next instant the floored label of `endsAt` changes (or it expires). */
export function nextLabelChange(endsAt: string, now: number): number | null {
  const end = Date.parse(endsAt);
  const left = end - now;
  if (!Number.isFinite(left) || left <= 0) return null;
  const size = UNITS.find(([, s]) => left >= s)?.[1];
  if (size == null) return end;
  // The label keeps its count while the time left is at least count × size.
  return Math.max(end - Math.floor(left / size) * size + 1, now + 1);
}

function plural(count: number, unit: string) {
  return `${String(count)} ${unit}${count === 1 ? "" : "s"}`;
}

/** "Ends in 2 days" for offers, "Featured for 2 more days" for articles. */
export function endLabel(left: RelativeEnd, news: boolean, t?: TFunction) {
  if (t) {
    if (left.unit === "under_minute")
      return news
        ? t("featuredTime.newsUnderMinute", {
            defaultValue: "Featured for under a minute more",
          })
        : t("featuredTime.offerUnderMinute", {
            defaultValue: "Ends in under a minute",
          });
    return t(`featuredTime.${news ? "news" : "offer"}.${left.unit}`, {
      count: left.count,
      defaultValue: news
        ? `Featured for {{count}} more ${left.unit}${left.count === 1 ? "" : "s"}`
        : `Ends in {{count}} ${left.unit}${left.count === 1 ? "" : "s"}`,
    });
  }
  if (left.unit === "under_minute")
    return news ? "Featured for under a minute more" : "Ends in under a minute";
  return news
    ? `Featured for ${String(left.count)} more ${left.unit}${left.count === 1 ? "" : "s"}`
    : `Ends in ${plural(left.count, left.unit)}`;
}

/** Shorter than a day reads as urgent on priced offers. */
export function endsWithinDay(endsAt: string, now: number) {
  return Date.parse(endsAt) - now < DAY;
}

/**
 * A clock that re-renders exactly when any displayed relative label changes
 * or an offer expires: one timer, no per-second ticking. Returning to the tab
 * refreshes it (sleep and clock jumps).
 */
export function useFeaturedClock(
  ends: readonly string[],
  snapshot: object | null,
  /** A server read time, so offers render before hydration (BT-06). */
  initial = 0,
) {
  const [now, setNow] = useState(initial);
  const signature = ends.join("|");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      const instant = Date.now();
      setNow(instant);
      clearTimeout(timer);
      const next = signature
        .split("|")
        .filter(Boolean)
        .map((end) => nextLabelChange(end, instant))
        .filter((at): at is number => at != null)
        .sort((a, b) => a - b)[0];
      if (next != null)
        timer = setTimeout(update, Math.min(next - instant + 10, 2147483647));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [signature, snapshot]);
  return now;
}
