import { expect, it } from "vitest";
import { calendarRange } from "./calendar-range";
it("prints a same-day calendar date once and keeps both dates across midnight", () => {
  const same = calendarRange(
    "2026-11-04T10:00:00Z",
    "2026-11-04T11:00:00Z",
    "UTC",
    "en",
    "UTC",
  );
  expect(same.match(/4 Nov/g)).toHaveLength(1);
  expect(same).not.toContain("UTC");
  expect(same).toMatch(/Wed 4 Nov/);
  const overnight = calendarRange(
    "2026-11-04T23:00:00Z",
    "2026-11-05T01:00:00Z",
    "UTC",
    "en",
    "UTC",
  );
  expect(overnight.match(/Nov/g)).toHaveLength(2);
});
it("retains differing offsets when the same local hour occurs twice", () => {
  const range = calendarRange(
    "2026-11-01T05:30:00Z",
    "2026-11-01T06:30:00Z",
    "America/New_York",
    "en",
    "UTC",
  );
  expect(range).toContain("GMT-4");
  expect(range).toContain("GMT-5");
  expect(range).toContain("America/New_York");
});
