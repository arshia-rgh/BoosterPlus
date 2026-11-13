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

it("orders live games first and keeps only active services", () => {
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
    ],
  } as Listing;
  expect(navigationGames(listing)).toEqual([
    {
      slug: "mobile-legends",
      name: "Mobile Legends",
      asset: "/a.jpg",
      live: true,
      services: ["boost", "news"],
    },
    {
      slug: "dota-2",
      name: "Dota 2",
      asset: "/a.jpg",
      live: false,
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
    asset: "",
    live: true,
    services: ["shop", "news"],
  };
  const b: NavGame = {
    slug: "b",
    name: "B",
    asset: "",
    live: true,
    services: ["shop"],
  };
  expect(headerServiceHref([a], "shop", null)).toBe("/games/a/shop");
  expect(headerServiceHref([a, b], "shop", null)).toBe("/games");
  expect(headerServiceHref([a, b], "shop", "b")).toBe("/games/b/shop");
  expect(headerServiceHref([a, b], "news", "b")).toBe("/games/a/news");
  expect(headerServiceHref([a, b], "accounts", null)).toBeNull();
});
