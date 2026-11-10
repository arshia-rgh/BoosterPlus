import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CatalogSnapshot, HeroFigures } from "./catalog-snapshot";
import {
  gameFiguresSchema,
  siteFiguresSchema,
  type CatalogFigures,
} from "./catalog-figures";
import { useLiveFigures } from "./live-figures";

const asOf = "2026-11-02T12:00:00Z";
const activity = {
  window_days: 30,
  stale_at: "2026-11-02T12:00:30Z",
  orders_floor: 25,
};
const snapshot: CatalogFigures = {
  as_of: asOf,
  stale_at: "2026-11-02T12:05:00Z",
  services: ["boost", "shop"],
  offer_floor: 100,
  region_floor: 5,
  region_examples: ["Brazil", "Indonesia"],
  service_floors: { shop: 100 },
  support_24_7: true,
};
const products = "At least 100 products";
const support = "Support 24 hours a day, seven days a week";

/** The homepage's own composition: the band replaces the hero line. */
function Home({
  data,
  failed = false,
}: {
  data: CatalogFigures | null;
  failed?: boolean;
}) {
  const figures = useLiveFigures({ data, failed });
  const band = figures?.activity != null;
  return (
    <MemoryRouter>
      <HeroFigures figures={band ? null : figures} />
      {figures && band && <CatalogSnapshot figures={figures} />}
    </MemoryRouter>
  );
}
function line() {
  const element = document.querySelector(".hero-figures");
  if (!element) throw new Error("The hero line must always be present");
  return element;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(asOf));
});
afterEach(() => vi.useRealTimers());

it("shows products and support hours as one hero line and no numbers section", () => {
  const view = render(<Home data={snapshot} />);
  expect(screen.getByText(products)).toBeInTheDocument();
  expect(screen.getByText(support)).toBeInTheDocument();
  expect(line()).toHaveTextContent("100+ products");
  expect(line()).toHaveTextContent("24/7 support");
  expect(document.querySelector(".catalog-snapshot")).toBeNull();
  expect(view.container.textContent).not.toMatch(
    /offers to explore|in numbers|region|Brazil|service type|snapshot/i,
  );
});

it("shows each hero fact only when it qualifies and keeps the empty line", () => {
  for (const [floor, shown] of [
    [1, false],
    [5, false],
    [10, true],
  ] as const) {
    const view = render(<Home data={{ ...snapshot, offer_floor: floor }} />);
    expect(
      screen.queryByText(`At least ${String(floor)} products`) != null,
    ).toBe(shown);
    expect(screen.getByText(support)).toBeInTheDocument();
    view.unmount();
  }
  const unsupported = render(
    <Home data={{ ...snapshot, support_24_7: false }} />,
  );
  expect(screen.getByText(products)).toBeInTheDocument();
  expect(screen.queryByText(support)).not.toBeInTheDocument();
  expect(line()).not.toHaveTextContent("24/7");
  unsupported.unmount();
  render(<Home data={{ ...snapshot, offer_floor: 5, support_24_7: false }} />);
  expect(line()).toBeEmptyDOMElement();
});

it("shows nothing and no status message while loading, failed or stale", () => {
  const loading = render(<Home data={null} />);
  expect(line()).toBeEmptyDOMElement();
  loading.unmount();
  const failed = render(<Home data={snapshot} failed />);
  expect(line()).toBeEmptyDOMElement();
  failed.unmount();
  const view = render(<Home data={snapshot} />);
  expect(screen.getByText(products)).toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(301_000);
  });
  expect(line()).toBeEmptyDOMElement();
  expect(view.container.textContent).toBe("");
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("returns the numbers band with published activity and withdraws it at its own deadline", () => {
  render(<Home data={{ ...snapshot, activity }} />);
  expect(
    screen.getByRole("heading", { name: "PLAYORA in numbers." }),
  ).toBeVisible();
  expect(screen.getByText("At least 100")).toBeInTheDocument();
  expect(screen.getByText("24 hours a day, seven days a week")).toBeVisible();
  expect(screen.getByText("Orders completed")).toBeVisible();
  expect(screen.getByText("At least 25")).toBeInTheDocument();
  expect(screen.queryByText("Customers served")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Explore games/ })).toBeVisible();
  // The band carries the figures, so the hero line stays empty beside it.
  expect(line()).toBeEmptyDOMElement();
  act(() => {
    vi.advanceTimersByTime(31_000);
  });
  expect(document.querySelector(".catalog-snapshot")).toBeNull();
  expect(screen.queryByText("Orders completed")).not.toBeInTheDocument();
  expect(screen.getByText(products)).toBeInTheDocument();
});

it("never shows an expired replacement even when its activity window is fresh", () => {
  const view = render(<Home data={{ ...snapshot, activity }} />);
  // Advance the wall clock without firing the earlier evidence timer.
  vi.setSystemTime(new Date("2026-11-02T12:02:00Z"));
  view.rerender(
    <Home
      data={{
        ...snapshot,
        offer_floor: 250,
        stale_at: "2026-11-02T12:01:00Z",
        activity: { ...activity, stale_at: "2026-11-02T13:00:00Z" },
      }}
    />,
  );
  expect(view.container.textContent).not.toMatch(/250/);
  expect(document.querySelector(".catalog-snapshot")).toBeNull();
  expect(line()).toBeEmptyDOMElement();
});

it("separates platform and game projections and rejects invalid evidence", () => {
  const site = { ...snapshot, activity };
  const game = {
    ...snapshot,
    game_id: "game",
    release_id: "release",
    support_24_7: false,
  };
  expect(gameFiguresSchema.safeParse(game).success).toBe(true);
  expect(siteFiguresSchema.safeParse(game).success).toBe(false);
  expect(siteFiguresSchema.safeParse(site).success).toBe(true);
  expect(gameFiguresSchema.safeParse(site).success).toBe(false);
  expect(gameFiguresSchema.safeParse({ ...game, activity }).success).toBe(
    false,
  );
  expect(
    siteFiguresSchema.safeParse({ ...snapshot, offer_floor: 0 }).success,
  ).toBe(false);
  expect(
    siteFiguresSchema.safeParse({ ...snapshot, stale_at: "invalid" }).success,
  ).toBe(false);
  expect(
    siteFiguresSchema.safeParse({ ...snapshot, services: ["boost", "boost"] })
      .success,
  ).toBe(false);
  // A server that predates per-service counts is still readable.
  expect(
    siteFiguresSchema.safeParse({ ...snapshot, service_floors: undefined })
      .success,
  ).toBe(true);
  expect(
    gameFiguresSchema.safeParse({ ...game, service_floors: { shop: 0 } })
      .success,
  ).toBe(false);
});
