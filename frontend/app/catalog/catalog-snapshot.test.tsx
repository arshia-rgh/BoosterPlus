import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { CatalogSnapshot } from "./catalog-snapshot";
import {
  gameFiguresSchema,
  siteFiguresSchema,
  type CatalogFigures,
} from "./catalog-figures";

const asOf = "2026-11-02T12:00:00Z";
const snapshot: CatalogFigures = {
  as_of: asOf,
  stale_at: "2026-11-02T12:05:00Z",
  services: ["boost", "shop"],
  offer_floor: 100,
  region_floor: 5,
  region_examples: ["Brazil", "Indonesia"],
  support_24_7: true,
  activity: {
    window_days: 30,
    stale_at: "2026-11-02T12:00:30Z",
    orders_floor: 25,
  },
};
afterEach(() => vi.useRealTimers());
it("withdraws each expired lower bound at its own deadline", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(asOf));
  const retry = vi.fn();
  render(
    <MemoryRouter>
      <CatalogSnapshot snapshot={snapshot} retry={retry} />
    </MemoryRouter>,
  );
  expect(screen.getByText("At least 100")).toBeInTheDocument();
  expect(screen.getByText("At least 5")).toBeInTheDocument();
  expect(screen.getByText("At least 25")).toBeInTheDocument();
  expect(screen.queryByText("Customers served")).not.toBeInTheDocument();
  act(() => {
    vi.advanceTimersByTime(31_000);
  });
  expect(screen.queryByText("Orders completed")).not.toBeInTheDocument();
  expect(screen.getByText("Offers to explore")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Refresh snapshot" }));
  expect(retry).toHaveBeenCalledOnce();
  act(() => {
    vi.advanceTimersByTime(270_000);
  });
  expect(screen.queryByText("At least 100")).not.toBeInTheDocument();
  expect(screen.getByText("Catalog snapshot needs an update.")).toBeVisible();
});
it("separates platform and game projections and rejects invalid evidence", () => {
  const game = {
    ...snapshot,
    activity: undefined,
    game_id: "game",
    release_id: "release",
    support_24_7: false,
  };
  expect(gameFiguresSchema.safeParse(game).success).toBe(true);
  expect(siteFiguresSchema.safeParse(game).success).toBe(false);
  expect(gameFiguresSchema.safeParse(snapshot).success).toBe(false);
  expect(
    gameFiguresSchema.safeParse({ ...game, activity: snapshot.activity })
      .success,
  ).toBe(false);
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
});
it("does not display numeric claims on a failed response", () => {
  render(
    <MemoryRouter>
      <CatalogSnapshot snapshot={snapshot} failed />
    </MemoryRouter>,
  );
  expect(screen.queryByText("At least 100")).not.toBeInTheDocument();
  expect(screen.queryByText("Customer activity")).not.toBeInTheDocument();
  expect(screen.getByText("Catalog snapshot unavailable.")).toBeVisible();
});
