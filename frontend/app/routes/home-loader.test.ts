import { beforeEach, expect, it, vi } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Listing } from "../catalog/model";
import { defaultHome } from "../site/content";
import { medalConfiguration } from "../../tests/fixtures/home-dota/medals";

const reads = vi.hoisted(() => ({
  loadHome: vi.fn(),
  loadAllGames: vi.fn(),
  loadGame: vi.fn(),
}));
vi.mock("../site/loaders.server", () => ({ loadHome: reads.loadHome }));
vi.mock("../catalog/loaders.server", () => ({
  loadAllGames: reads.loadAllGames,
  loadGame: reads.loadGame,
}));
const seed = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("../catalog/discovery-loader.server", () => ({
  loadDiscoverySeed: seed.load,
}));
const { loader } = await import("./home");

const configuration = configurationSchema.parse(prepared.configuration);
const game = (boost: boolean) =>
  ({
    id: "mlbb",
    slug: "mobile-legends",
    name: "Mobile Legends",
    description: "",
    asset: "",
    asset_alt: "",
    paused: false,
    published: true,
    archived: false,
    revision: 1,
    capabilities: (["boost", "accounts", "shop", "news"] as const).map(
      (service) => ({
        service,
        state:
          service !== "boost" || boost ? ("active" as const) : ("off" as const),
        description: "",
        reason: "",
      }),
    ),
  }) satisfies Listing["games"][number];
const release = { id: "release-1", slug: "mobile-legends", configuration };
const at = (search = "") => ({
  request: new Request(`https://playoragames.com/${search}`),
});

beforeEach(() => {
  vi.clearAllMocks();
  reads.loadHome.mockResolvedValue(defaultHome);
  seed.load.mockResolvedValue({ path: "/discovery", data: {}, at: 1 });
});

it("cuts the lead game's rank families and its order on the server (card #559)", async () => {
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(true)] });
  reads.loadGame.mockResolvedValue(release);
  const data = await loader(at());
  // No `?game=`: the lead game's read is not counted (card #466).
  expect(reads.loadGame).toHaveBeenCalledWith(
    "mobile-legends",
    expect.any(Request),
    undefined,
    false,
  );
  expect(data.ladder?.ranks.map((rank) => rank.name)).toEqual([
    "Warrior",
    "Elite",
    "Master",
    "Grandmaster",
    "Epic",
    "Legend",
    "Mythic",
    "Mythical Honor",
    "Mythical Glory",
    "Mythical Immortal",
  ]);
  expect(data.ladder?.order).toMatchObject({
    service: "rank_boost",
    path: "/games/mobile-legends/boosting/custom",
    from: "from_rank",
    to: "to_rank",
    priced: false,
  });
  // Card #493: the offers arrive in the first HTML.
  expect(seed.load).toHaveBeenCalledWith(expect.any(Request), "mobile-legends");
  expect(data.offers).toEqual({ path: "/discovery", data: {}, at: 1 });
  // Never a price in the ladder.
  for (const priced of ["pricing", "amount_minor", "prices", "service_sales"])
    expect(JSON.stringify(data.ladder)).not.toContain(`"${priced}":`);
});

it("keeps the ranks without an order when boosting is off, and drops the band when the release fails", async () => {
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(false)] });
  reads.loadGame.mockResolvedValue(release);
  const off = await loader(at());
  expect(off.ladder?.ranks.length).toBe(10);
  expect(off.ladder?.order).toBeUndefined();

  // Boosting is on but its release is down: no band, rather than one that
  // says boosting is unavailable under the hero's working "Build a climb".
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(true)] });
  reads.loadGame.mockRejectedValue(new Error("down"));
  const down = await loader(at());
  expect(down.ladder).toBeNull();

  // Boosting is on but sells no rank climb (key runs or packages only).
  reads.loadGame.mockResolvedValue({
    ...release,
    configuration: { ...configuration, services: [] },
  });
  const noClimb = await loader(at());
  expect(noClimb.ladder).toBeNull();

  reads.loadAllGames.mockRejectedValue(new Error("down"));
  const empty = await loader(at());
  expect(empty.catalog).toBeNull();
  expect(empty.ladder).toBeNull();
  expect(empty.offers).toBeNull();
});

it("selects the game named by ?game=, else the lead game, and reads its release in every state (card #456)", async () => {
  const other = {
    ...game(false),
    capabilities: [],
    id: "dota",
    slug: "dota-2",
    name: "Dota 2",
  };
  reads.loadAllGames.mockResolvedValue({
    next: "",
    games: [game(true), other],
  });
  reads.loadGame.mockResolvedValue({
    id: "release-2",
    slug: "dota-2",
    configuration: medalConfiguration(),
  });
  const picked = await loader(at("?game=dota-2"));
  // One release read per switch (FINAL-r2 §2.1).
  expect(reads.loadGame).toHaveBeenCalledTimes(1);
  // A valid `?game=` marks the read for the server's count (card #466).
  expect(reads.loadGame).toHaveBeenCalledWith(
    "dota-2",
    expect.any(Request),
    undefined,
    true,
  );
  expect(picked.homeGame).toEqual({ slug: "dota-2", services: [] });
  // Boosting is off: ranks to look at, nothing to order.
  expect(picked.ladder?.order).toBeUndefined();

  reads.loadGame.mockClear();
  reads.loadGame.mockResolvedValue(release);
  expect((await loader(at("?game=unknown"))).homeGame?.slug).toBe(
    "mobile-legends",
  );
  // An unknown `?game=` selects the lead game uncounted (card #466).
  expect(reads.loadGame).toHaveBeenCalledWith(
    "mobile-legends",
    expect.any(Request),
    undefined,
    false,
  );
});

it("reads no offers for a game with no active service", async () => {
  const closed = {
    ...game(false),
    capabilities: game(false).capabilities.map((item) => ({
      ...item,
      state: "off" as const,
    })),
  };
  reads.loadAllGames.mockResolvedValue({ next: "", games: [closed] });
  reads.loadGame.mockResolvedValue(release);
  const data = await loader(at());
  expect(seed.load).not.toHaveBeenCalled();
  expect(data.offers).toBeNull();
});
