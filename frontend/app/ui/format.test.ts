import { expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import {
  formatCount,
  formatDate,
  formatDateRange,
  formatMoney,
  formatRelative,
  formatTimeRange,
  formatUpdated,
  formatWaiting,
} from "./format";

it("formats money as code, space and two decimals from minor units", () => {
  expect(formatMoney("2490")).toBe("USD 24.90");
  expect(formatMoney(5n)).toBe("USD 0.05");
  expect(formatMoney("-1125")).toBe("−USD 11.25");
});

it("shows counts only from 10 upward, with a spoken equivalent", () => {
  expect(formatCount(9)).toBeNull();
  expect(formatCount(null)).toBeNull();
  expect(formatCount(Number.NaN)).toBeNull();
  expect(formatCount(120)).toEqual({ text: "120+", label: "At least 120" });
  expect(formatCount(1200.7)).toEqual({
    text: "1,200+",
    label: "At least 1,200",
  });
});

const now = new Date("2026-11-15T12:00:00Z");

it("formats dates as '15 Nov, 09:12', the year only outside this year (R-006)", () => {
  const iso = "2026-11-12T20:45:07Z";
  expect(formatDate(iso, { now })).toBe("12 Nov");
  expect(formatDate(iso, { style: "date-time", now })).toBe("12 Nov, 20:45");
  expect(formatDate(iso, { style: "time", now })).toBe("20:45");
  expect(formatDate(iso, { style: "date", timeZone: "Asia/Tehran", now })).toBe(
    "13 Nov",
  );
  expect(formatDate("2025-09-03T08:05:00Z", { style: "date-time", now })).toBe(
    "3 Sep 2025, 08:05",
  );
  expect(formatDate(iso, { year: "always", now })).toBe("12 Nov 2026");
  expect(formatDate("not a date")).toBe("");
});

it("puts the weekday on session times only, and the zone only when it differs", () => {
  const iso = "2026-11-15T12:00:00Z";
  expect(
    formatDate(iso, { style: "session", timeZone: "Asia/Jakarta", now }),
  ).toBe("Sun 15 Nov, 19:00");
  expect(formatDate(iso, { style: "day", now })).toBe("Sun 15 Nov");
  expect(
    formatDate(iso, {
      style: "session",
      timeZone: "Asia/Jakarta",
      viewerZone: "Asia/Jakarta",
      now,
    }),
  ).toBe("Sun 15 Nov, 19:00");
  expect(
    formatDate(iso, {
      style: "session",
      timeZone: "Asia/Jakarta",
      viewerZone: "Europe/Berlin",
      now,
    }),
  ).toBe("Sun 15 Nov, 19:00 GMT+7");
});

it("formats ranges as '15–17 Nov'", () => {
  expect(
    formatDateRange("2026-11-15T09:00:00Z", "2026-11-17T09:00:00Z", { now }),
  ).toBe("15–17 Nov");
  expect(
    formatDateRange("2026-11-30T09:00:00Z", "2026-12-02T09:00:00Z", { now }),
  ).toBe("30 Nov – 2 Dec");
  expect(
    formatDateRange("2026-12-28T09:00:00Z", "2027-01-03T09:00:00Z", { now }),
  ).toBe("28 Dec 2026 – 3 Jan 2027");
  expect(
    formatDateRange("2026-11-15T09:00:00Z", "2026-11-15T19:00:00Z", { now }),
  ).toBe("15 Nov");
  expect(formatDateRange("x", "2026-11-15T19:00:00Z")).toBe("");
});

it("words relative time under 24 hours and returns null otherwise", () => {
  const at = now.getTime();
  expect(formatRelative("2026-11-15T11:59:30Z", at)).toBe("just now");
  expect(formatRelative("2026-11-15T11:58:00Z", at)).toBe("2 min ago");
  expect(formatRelative("2026-11-15T10:00:00Z", at)).toBe("2 h ago");
  expect(formatRelative("2026-11-14T11:00:00Z", at)).toBeNull();
  expect(formatRelative("bad", at)).toBeNull();
});

it("words the staff Updated line relative under an hour, absolute after (PR-4)", () => {
  const at = Date.parse("2026-11-15T09:12:00Z");
  const label = "Updated 15 Nov, 09:12";
  expect(formatUpdated(at, { now: at + 20_000 })).toEqual({
    text: "Updated just now",
    label,
  });
  expect(formatUpdated(at, { now: at + 2 * 60_000 })).toEqual({
    text: "Updated 2 min ago",
    label,
  });
  expect(formatUpdated(at, { now: at + 61 * 60_000 })).toEqual({
    text: "Updated 09:12",
    label,
  });
  expect(
    formatUpdated(at, { now: Date.parse("2026-11-16T10:00:00Z") }).text,
  ).toBe("Updated 15 Nov, 09:12");
});

it("formats a session time range with the zone once, only when it differs (R-006)", () => {
  const zone = { timeZone: "Asia/Jakarta", viewerZone: "Asia/Tehran", now };
  expect(
    formatTimeRange("2026-11-04T02:23:00Z", "2026-11-19T02:13:00Z", zone),
  ).toBe("Wed 4 Nov, 09:23 – Thu 19 Nov, 09:13 GMT+7");
  expect(
    formatTimeRange("2026-11-19T01:29:00Z", "2026-11-19T08:09:00Z", zone),
  ).toBe("Thu 19 Nov, 08:29–15:09 GMT+7");
  expect(
    formatTimeRange("2026-11-19T01:29:00Z", "2026-11-19T08:09:00Z", {
      ...zone,
      viewerZone: "Asia/Jakarta",
    }),
  ).toBe("Thu 19 Nov, 08:29–15:09");
  expect(formatTimeRange("x", "2026-11-19T08:09:00Z")).toBe("");
});

it("compares years in the displayed zone across local midnight", () => {
  expect(
    formatDate("2027-01-01T00:05:00Z", {
      now: new Date("2026-12-31T23:55:00Z"),
      timeZone: "America/New_York",
    }),
  ).toBe("31 Dec");
});

it("uses the selected locale for dates, ranges and relative time", async () => {
  const iso = "2026-11-15T12:00:00Z";
  expect(formatDate(iso, { style: "day", now, locale: "fr" })).not.toBe(
    formatDate(iso, { style: "day", now }),
  );
  expect(
    formatDateRange("2026-11-15T09:00:00Z", "2026-11-17T09:00:00Z", {
      now,
      locale: "fr",
    }),
  ).toContain("17");
  expect(formatRelative("2026-11-15T11:58:00Z", now.getTime(), "fr")).not.toBe(
    "2 min ago",
  );
  expect(
    formatUpdated(Date.parse(iso), {
      now: Date.parse(iso),
      locale: "fr",
      t: createTranslator("fr", await loadResources("fr", ["ui"]), "ui"),
    }).label,
  ).toBe("Mis à jour 15 nov., 12:00");
});

it("formats time in the current state in the largest whole unit", () => {
  const now = Date.parse("2026-12-11T12:00:00Z");
  expect(formatWaiting("2026-12-11T11:15:00Z", now)).toBe("45 min");
  expect(formatWaiting("2026-12-10T07:00:00Z", now)).toBe("29 hr");
  expect(formatWaiting("2026-12-08T11:00:00Z", now)).toBe("3 days");
  // A slightly fast server clock reads as no wait yet.
  expect(formatWaiting("2026-12-11T13:00:00Z", now)).toBe("0 min");
  expect(formatWaiting("not a time", now)).toBeNull();
  expect(formatWaiting("2026-12-08T11:00:00Z", now, "ar")).not.toContain(
    "days",
  );
});
