import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { GameDiscovery } from "./game-discovery";
import { endLabel, nextLabelChange, relativeEnd } from "./featured-time";
import { emptyConfiguration, type Release } from "./model";

const state = vi.hoisted(
  (): {
    data: unknown;
    error: unknown;
    loading: boolean;
    reload: () => void;
  } => ({
    data: null,
    error: null,
    loading: false,
    reload: () => undefined,
  }),
);
vi.mock("../orders/resource", () => ({ useResource: () => state }));
afterEach(() => {
  state.data = null;
  vi.useRealTimers();
});

const NOW = Date.parse("2026-10-30T12:00:00Z");
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const at = (ms: number) => new Date(NOW + ms).toISOString();

it("floors the time left to its largest unit and never overstates it", () => {
  const label = (ms: number, news = false) => {
    const left = relativeEnd(at(ms), NOW);
    return left ? endLabel(left, news) : null;
  };
  expect(label(14 * DAY + 5 * HOUR)).toBe("Ends in 2 weeks");
  expect(label(7 * DAY)).toBe("Ends in 1 week");
  expect(label(7 * DAY - MIN)).toBe("Ends in 6 days");
  expect(label(DAY)).toBe("Ends in 1 day");
  expect(label(DAY - MIN)).toBe("Ends in 23 hours");
  expect(label(HOUR)).toBe("Ends in 1 hour");
  expect(label(59 * MIN)).toBe("Ends in 59 minutes");
  expect(label(61_000)).toBe("Ends in 1 minute");
  expect(label(30_000)).toBe("Ends in under a minute");
  expect(label(0)).toBeNull();
  expect(label(-1)).toBeNull();
  expect(label(3 * DAY, true)).toBe("Featured for 3 more days");
  expect(label(HOUR, true)).toBe("Featured for 1 more hour");
  expect(label(10_000, true)).toBe("Featured for under a minute more");
});

it("finds the next instant the label changes", () => {
  // 2 days 5 hours left: "2 days" until exactly 2 days remain.
  expect(nextLabelChange(at(2 * DAY + 5 * HOUR), NOW)).toBe(NOW + 5 * HOUR + 1);
  // Exactly on a boundary: it changes immediately after.
  expect(nextLabelChange(at(HOUR), NOW)).toBe(NOW + 1);
  // Under a minute: the next change is the expiry.
  expect(nextLabelChange(at(30_000), NOW)).toBe(NOW + 30_000);
  expect(nextLabelChange(at(-1), NOW)).toBeNull();
});

const release: Release = {
  id: "release",
  game_id: "game",
  slug: "example",
  version: 1,
  paused: false,
  created_at: "2026-10-01T00:00:00Z",
  configuration: emptyConfiguration("Example"),
};

function offer(fields: Record<string, unknown>) {
  return {
    key: "deal",
    title: "Weekend rank push",
    description: "Reviewed terms",
    service: "boost",
    target: "package",
    package: "pack",
    variant: "basic",
    release_id: release.id,
    currency: "USD",
    amount_minor: "1000",
    starts_at: at(-HOUR),
    ends_at: at(2 * DAY + 5 * HOUR),
    priority: 1,
    indicative: true,
    ...fields,
  };
}

function show(promotions: unknown[]) {
  state.data = {
    release_id: release.id,
    game_id: release.game_id,
    capabilities: [],
    metrics: [],
    promotions,
  };
  return render(
    <MemoryRouter>
      <GameDiscovery release={release} selected={null} />
    </MemoryRouter>,
  );
}

it("shows relative end and remaining chips instead of absolute dates", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([
    offer({ remaining: 3, remaining_basis: "limit" }),
    offer({
      key: "calm",
      title: "Calm offer",
      remaining: 4,
      remaining_basis: "limit",
    }),
    offer({
      key: "gone",
      title: "Sold out offer",
      remaining: 0,
      remaining_basis: "limit",
    }),
  ]);
  const chip = screen.getAllByText("Ends in 2 days")[0];
  const time = chip?.closest("time");
  expect(time).toHaveAttribute("datetime", at(2 * DAY + 5 * HOUR));
  expect(time).toHaveAttribute("title", "1 Nov 2026, 17:00 UTC");
  expect(time).toHaveTextContent("Ends in 2 days, until 1 Nov 2026, 17:00 UTC");
  expect(time).not.toHaveClass("featured-chip-urgent");
  expect(screen.getByText("3 remaining")).toHaveClass("featured-chip-urgent");
  expect(screen.getByText("4 remaining")).not.toHaveClass(
    "featured-chip-urgent",
  );
  expect(screen.queryByText("Sold out offer")).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Featured until|at last check/),
  ).not.toBeInTheDocument();
  expect(
    screen.getAllByText(
      "Not reserved. Price and availability are confirmed when you continue.",
    ),
  ).toHaveLength(2);
});

it("keeps a count-only card visible and refreshes its price when a sale expires", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  const reload = vi.fn();
  state.reload = reload;
  const card = offer({
    ends_at: undefined,
    remaining: 2,
    original_minor: "2000",
    discount: {
      percent_off: 50,
      amount_off_minor: "1000",
      ends_at: at(MIN),
      token: "sale",
    },
  });
  const page = show([card]);
  expect(screen.getByText("2 remaining")).toBeVisible();
  expect(screen.queryByText(/^Ends in/)).not.toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(MIN + 20);
  });
  expect(screen.getByText("Updating price…")).toBeVisible();
  expect(screen.queryByText("50% off")).not.toBeInTheDocument();
  expect(reload).toHaveBeenCalledTimes(1);
  page.unmount();
  show([offer({ ends_at: undefined, remaining: 2, amount_minor: "2000" })]);
  expect(screen.getByText("USD 20.00")).toBeVisible();
  expect(screen.getByText("2 remaining")).toBeVisible();
});

it("advances the label at the exact boundary with one timer and marks the last day urgent", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([offer({ ends_at: at(DAY + 2 * MIN) })]);
  expect(screen.getByText("Ends in 1 day")).toBeVisible();
  expect(vi.getTimerCount()).toBe(1);
  act(() => {
    vi.advanceTimersByTime(2 * MIN + 20);
  });
  const chip = screen.getByText("Ends in 23 hours").closest("time");
  expect(chip).toHaveClass("featured-chip-urgent");
  expect(vi.getTimerCount()).toBe(1);
  act(() => {
    vi.advanceTimersByTime(DAY);
  });
  expect(screen.queryByText("Weekend rank push")).not.toBeInTheDocument();
});

it("keeps news calm without a footnote and never repeats a discount end", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([
    offer({
      key: "read",
      title: "Patch notes",
      service: "news",
      target: "news",
      article_slug: "patch",
      ends_at: at(3 * DAY),
    }),
    offer({
      key: "sale",
      title: "Discounted package",
      original_minor: "2000",
      discount: {
        percent_off: 50,
        amount_off_minor: "1000",
        ends_at: at(3 * HOUR),
        token: "token",
      },
    }),
  ]);
  const news = screen.getByText("Featured for 3 more days").closest("time");
  expect(news).not.toHaveClass("featured-chip-urgent");
  expect(screen.getAllByText(/^Not reserved/)).toHaveLength(1);
  // The server already shortens ends_at to an earlier discount end, so the
  // card states one end time only.
  expect(screen.queryByText(/Discount ends/)).not.toBeInTheDocument();
});

it("shows a coupon price new-first with a labelled struck original", () => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  show([
    offer({
      original_minor: "2500",
      amount_minor: "2000",
      coupon_code: "SPRINGWEEKEND2026",
      coupon_version: 1,
    }),
  ]);
  const price = screen.getByText(/USD 20\.00/).closest("p");
  expect(price?.textContent).toBe("USD 20.00 Original price USD 25.00");
  expect(price?.querySelector("del")).toHaveTextContent(
    "Original price USD 25.00",
  );
});
