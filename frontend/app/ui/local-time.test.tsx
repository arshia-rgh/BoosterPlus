import { act, render } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { FeedTime, LocalTime } from "./local-time";
import { formatDate } from "./format";

const iso = "2026-11-12T22:30:00Z";

it("renders UTC on the server so hydration text matches", () => {
  expect(renderToString(<LocalTime value={iso} />)).toContain(
    formatDate(iso, { style: "date-time", timeZone: "UTC" }),
  );
});

it("shows the viewer's own time zone in the browser", () => {
  const zone = Intl.DateTimeFormat("en-US").resolvedOptions().timeZone;
  const { container } = render(<LocalTime value={iso} />);
  const time = container.querySelector("time");
  expect(time).toHaveAttribute("datetime", iso);
  expect(time).toHaveTextContent(
    formatDate(iso, { style: "date-time", timeZone: zone }),
  );
});

it("switches a recent feed entry to its exact local time at 24 hours", async () => {
  const now = new Date("2026-09-16T09:11:00Z");
  const value = "2026-09-15T09:12:00Z";
  vi.useFakeTimers({ now });
  try {
    expect(renderToString(<FeedTime value={value} />)).toContain(
      "15 Sep, 09:12",
    );
    const { container, unmount } = render(<FeedTime value={value} />);
    const time = container.querySelector("time");
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const absolute = formatDate(value, { now, timeZone, style: "date-time" });
    expect(time).toHaveTextContent("23 h ago");
    expect(time).toHaveAttribute("title", absolute);
    expect(time).toHaveAttribute("aria-label", absolute);
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(time).toHaveTextContent(absolute);
    expect(time).not.toHaveAttribute("aria-label");
    unmount();
  } finally {
    vi.useRealTimers();
  }
});
