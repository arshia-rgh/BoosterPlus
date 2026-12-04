import { expect, it, vi } from "vitest";
import { calendarRange } from "./calendar-range";

it("prints a same-day calendar date once and keeps both dates across midnight", () => {
  vi.useFakeTimers({ now: new Date("2026-11-01T00:00:00Z") });
  const same = calendarRange(
    "2026-11-04T10:00:00Z",
    "2026-11-04T11:00:00Z",
    "UTC",
    "en",
    "UTC",
  );
  expect(same).toBe("Wed 4 Nov, 10:00–11:00");
  const overnight = calendarRange(
    "2026-11-04T23:00:00Z",
    "2026-11-05T01:00:00Z",
    "UTC",
    "en",
    "UTC",
  );
  expect(overnight).toBe("Wed 4 Nov, 23:00–Thu 5 Nov, 01:00");
  vi.useRealTimers();
});

it("names the calendar's zone only when it is not the viewer's", () => {
  const range = calendarRange(
    "2026-11-04T10:00:00Z",
    "2026-11-04T11:00:00Z",
    "Asia/Jakarta",
    "en",
    "Europe/Berlin",
  );
  expect(range).toContain("17:00–18:00");
  // Y5: a no-break space before the separator, so no line starts with it.
  expect(range).toMatch(/\u00a0· Asia\/Jakarta$/);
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
});
