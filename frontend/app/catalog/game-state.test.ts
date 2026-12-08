import { expect, it } from "vitest";
import { activeServices, gameGroups, gameState, type Game } from "./game-state";
import { homeGames, selectedHomeGame, serviceState } from "../home/home-games";

type State = "off" | "active" | "paused";
/** A literal catalog summary with the given boost, shop, accounts, news states. */
function summary(
  slug: string,
  [boost, shop, accounts, news]: [State, State, State, State],
  extra: Partial<Game> = {},
): Game {
  return {
    id: slug,
    slug,
    name: slug,
    description: "",
    asset: "",
    asset_alt: "",
    paused: false,
    published: true,
    archived: false,
    revision: 1,
    capabilities: (
      [
        ["boost", boost],
        ["shop", shop],
        ["accounts", accounts],
        ["news", news],
      ] as const
    ).map(([service, state]) => ({
      service,
      state,
      description: "",
      reason: "",
    })),
    ...extra,
  };
}

// Card #370: one row per case the card names, plus the boundaries.
it.each([
  [
    "several active",
    summary("a", ["active", "active", "off", "off"]),
    "several",
  ],
  [
    "all three active",
    summary("a", ["active", "active", "active", "active"]),
    "several",
  ],
  ["one active", summary("a", ["off", "active", "off", "off"]), "one"],
  [
    "one active, news active too",
    summary("a", ["active", "off", "off", "active"]),
    "one",
  ],
  [
    "one active, one paused",
    summary("a", ["active", "paused", "off", "off"]),
    "one",
  ],
  [
    "news only: news never counts",
    summary("a", ["off", "off", "off", "active"]),
    "notOpen",
  ],
  [
    "news only, paused",
    summary("a", ["off", "off", "off", "paused"]),
    "notOpen",
  ],
  [
    "every service paused, game not paused",
    summary("a", ["paused", "paused", "paused", "paused"]),
    "paused",
  ],
  [
    "one service paused and one off",
    summary("a", ["paused", "off", "off", "off"]),
    "paused",
  ],
  [
    "game paused (the API marks its services paused)",
    summary("a", ["paused", "paused", "off", "paused"], { paused: true }),
    "paused",
  ],
  [
    "game paused with every service off",
    summary("a", ["off", "off", "off", "off"], { paused: true }),
    "paused",
  ],
  [
    "game paused although a service reads active",
    summary("a", ["active", "off", "off", "off"], { paused: true }),
    "paused",
  ],
  ["every service off", summary("a", ["off", "off", "off", "off"]), "notOpen"],
  // Retired on purpose: a missing list no longer means "boosting active".
  [
    "no capability list",
    { ...summary("a", ["off", "off", "off", "off"]), capabilities: undefined },
    "notOpen",
  ],
  [
    "empty capability list",
    summary("a", ["off", "off", "off", "off"], { capabilities: [] }),
    "notOpen",
  ],
] as const)("%s", (_, game, state) => {
  expect(gameState(game)).toBe(state);
});

it("keeps news as an open game's link but never as its reason to open", () => {
  expect(
    activeServices(summary("a", ["active", "paused", "off", "active"])),
  ).toEqual(["boost", "news"]);
  expect(
    activeServices({
      ...summary("a", ["off", "off", "off", "off"]),
      capabilities: undefined,
    }),
  ).toEqual([]);
});

it("groups published games, keeps paused ones, drops unpublished and archived, in slug order", () => {
  const groups = gameGroups({
    games: [
      summary("wow", ["off", "off", "off", "active"]),
      summary("valorant", ["paused", "off", "off", "off"]),
      summary("mobile-legends", ["active", "active", "active", "active"]),
      summary("dota-2", ["off", "off", "off", "off"], { paused: true }),
      summary("apex", ["active", "off", "off", "off"]),
      summary("hidden", ["active", "off", "off", "off"], { published: false }),
      summary("old", ["active", "off", "off", "off"], { archived: true }),
      summary("lol", ["off", "off", "off", "off"]),
    ],
  });
  const slugs = (games: Game[]) => games.map((game) => game.slug);
  expect(slugs(groups.open)).toEqual(["apex", "mobile-legends"]);
  expect(slugs(groups.paused)).toEqual(["dota-2", "valorant"]);
  expect(slugs(groups.notOpen)).toEqual(["lol", "wow"]);
  expect(gameGroups(null)).toEqual({ open: [], paused: [], notOpen: [] });
});

it("orders the homepage keys open, paused, not open, and stages ?game= only when it is listed (card #456)", () => {
  const catalog = {
    games: [
      summary("c-later", ["off", "off", "off", "active"]),
      summary("b-paused", ["paused", "off", "off", "off"]),
      summary("a-hidden", ["active", "off", "off", "off"], {
        published: false,
      }),
      summary("d-open", ["active", "off", "off", "off"]),
    ],
  };
  expect(homeGames(catalog).map((game) => game.slug)).toEqual([
    "d-open",
    "b-paused",
    "c-later",
  ]);
  expect(selectedHomeGame(catalog, "c-later")?.slug).toBe("c-later");
  expect(selectedHomeGame(catalog, "a-hidden")?.slug).toBe("d-open");
  expect(selectedHomeGame(catalog, null)?.slug).toBe("d-open");
  expect(selectedHomeGame(null, "d-open")).toBeUndefined();
  const open = homeGames(catalog)[0] as Game;
  expect(serviceState(open, "boost")).toBe("active");
  expect(serviceState({ ...open, capabilities: undefined }, "boost")).toBe(
    "off",
  );
});
