import { expect, it } from "vitest";
import { formatCount, formatDate, formatMoney } from "./format";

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

it("formats dates with a fixed locale and zone", () => {
  const iso = "2026-11-12T20:45:00Z";
  const now = new Date("2026-11-01T00:00:00Z");
  expect(formatDate(iso, { now })).toBe("12 Nov");
  expect(formatDate(iso, { style: "date-time", now })).toBe("12 Nov, 20:45");
  expect(formatDate(iso, { style: "session", now })).toBe("Thu 12 Nov, 20:45");
  expect(formatDate(iso, { now, timeZone: "Asia/Tehran" })).toBe("13 Nov");
  expect(formatDate(iso, { now: new Date("2027-12-01") })).toBe("12 Nov 2026");
  expect(
    formatDate("2027-01-01T00:05:00Z", {
      now: new Date("2026-12-31T23:55:00Z"),
      timeZone: "America/New_York",
    }),
  ).toBe("31 Dec");
  expect(formatDate("not a date")).toBe("");
});
