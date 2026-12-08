import { expect, it } from "vitest";
import {
  headerServiceHref,
  navigationGames,
  serviceHref,
  type NavGame,
} from "./navigation";
import type { Listing } from "../catalog/model";

const base = {
  id: "1",
  description: "",
  asset: "/a.jpg",
  asset_alt: "",
  paused: false,
  published: true,
  archived: false,
  revision: 1,
};

it("orders open, paused, then not-open games; keeps only active services", () => {
  const listing = {
    next: "",
    games: [
      {
        ...base,
        slug: "dota-2",
        name: "Dota 2",
        capabilities: (["boost", "shop", "accounts", "news"] as const).map(
          (service) => ({
            service,
            state: "off" as const,
            description: "",
            reason: "",
          }),
        ),
      },
      {
        ...base,
        slug: "mobile-legends",
        name: "Mobile Legends",
        capabilities: [
          { service: "news", state: "active", description: "", reason: "" },
          { service: "shop", state: "paused", description: "", reason: "" },
          { service: "boost", state: "active", description: "", reason: "" },
          { service: "accounts", state: "off", description: "", reason: "" },
        ],
      },
      { ...base, slug: "old", name: "Old", archived: true },
      // Card #370: a game paused as a whole stays, in its own group.
      { ...base, slug: "apex", name: "Apex", paused: true, capabilities: [] },
    ],
  } as Listing;
  expect(navigationGames(listing)).toEqual([
    {
      slug: "mobile-legends",
      name: "Mobile Legends",
      live: true,
      paused: false,
      services: ["boost", "news"],
    },
    {
      slug: "apex",
      name: "Apex",
      live: false,
      paused: true,
      services: [],
    },
    {
      slug: "dota-2",
      name: "Dota 2",
      live: false,
      paused: false,
      services: [],
    },
  ]);
});

it("builds service URLs in one place", () => {
  expect(serviceHref("mlbb", "boost")).toBe("/games/mlbb/boosting");
  expect(serviceHref("mlbb", "shop")).toBe("/games/mlbb/shop");
});

it("points header links at the current, the only, or the directory", () => {
  const a: NavGame = {
    slug: "a",
    name: "A",
    live: true,
    paused: false,
    services: ["shop", "news"],
  };
  const b: NavGame = {
    slug: "b",
    name: "B",
    live: true,
    paused: false,
    services: ["shop"],
  };
  expect(headerServiceHref([a], "shop", null)).toBe("/games/a/shop");
  expect(headerServiceHref([a, b], "shop", null)).toBe("/games");
  expect(headerServiceHref([a, b], "shop", "b")).toBe("/games/b/shop");
  expect(headerServiceHref([a, b], "news", "b")).toBe("/games/a/news");
  expect(headerServiceHref([a, b], "accounts", null)).toBeNull();
});

it("gives a news-only game no header News link: it is not open (card #370)", () => {
  const listing = {
    next: "",
    games: [
      {
        ...base,
        slug: "wild-rift",
        name: "Wild Rift",
        capabilities: (["boost", "shop", "accounts", "news"] as const).map(
          (service) => ({
            service,
            state: service === "news" ? ("active" as const) : ("off" as const),
            description: "",
            reason: "",
          }),
        ),
      },
    ],
  } as Listing;
  const games = navigationGames(listing);
  expect(games).toEqual([
    {
      slug: "wild-rift",
      name: "Wild Rift",
      live: false,
      paused: false,
      services: [],
    },
  ]);
  expect(headerServiceHref(games, "news", null)).toBeNull();
});

it("carries a game's art approval to the header (#374)", () => {
  const game = (slug: string, art_approved?: boolean) => ({
    ...base,
    slug,
    name: slug,
    ...(art_approved === undefined ? {} : { art_approved }),
    capabilities: [
      {
        service: "boost" as const,
        state: "active" as const,
        description: "",
        reason: "",
      },
    ],
  });
  const nav = navigationGames({
    next: "",
    games: [game("a", true), game("b", false), game("c")],
  });
  expect(nav.map((g) => [g.slug, g.art ?? false])).toEqual([
    ["a", true],
    ["b", false],
    ["c", false],
  ]);
});
