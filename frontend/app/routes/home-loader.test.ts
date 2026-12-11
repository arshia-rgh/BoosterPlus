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
// The built manifest is absent in tests: list the sources the loader asks for.
vi.mock("../home/tool-assets.server", () => ({
  toolAssets: (sources: readonly string[]) => [...sources],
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
});

it("cuts the lead game's climb on the server for the hero (BT-05)", async () => {
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(true)] });
  reads.loadGame.mockResolvedValue(release);
  const data = await loader(at());
  // No `?game=`: the lead game's read is not counted (card #466).
  expect(reads.loadGame).toHaveBeenCalledWith(
    "mobile-legends",
    undefined,
    false,
  );
  expect(data.heroClimb?.service.fields).toHaveLength(4);
  expect(data.heroClimb?.priced).toBe(false);
});

it("shows no hero climb when the game can't load, has no boost or no climb", async () => {
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(true)] });
  reads.loadGame.mockRejectedValue(new Error("down"));
  expect((await loader(at())).heroClimb).toBeNull();

  reads.loadGame.mockResolvedValue({
    ...release,
    configuration: { ...configuration, services: [] },
  });
  expect((await loader(at())).heroClimb).toBeNull();

  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(false)] });
  expect((await loader(at())).heroClimb).toBeNull();

  reads.loadAllGames.mockRejectedValue(new Error("down"));
  const empty = await loader(at());
  expect(empty.catalog).toBeNull();
  expect(empty.heroClimb).toBeNull();
});

it("stages the game named by ?game=, else the lead game, and reads its release in every state (card #456)", async () => {
  const other = {
    ...game(false),
    id: "pubg",
    slug: "pubg-mobile",
    name: "PUBG Mobile",
  };
  reads.loadAllGames.mockResolvedValue({
    next: "",
    games: [game(true), other],
  });
  reads.loadGame.mockResolvedValue({ ...release, slug: "pubg-mobile" });
  const picked = await loader(at("?game=pubg-mobile"));
  // One release read per switch (FINAL-r2 §2.1).
  expect(reads.loadGame).toHaveBeenCalledTimes(1);
  // A valid `?game=` marks the read for the server's count (card #466).
  expect(reads.loadGame).toHaveBeenCalledWith("pubg-mobile", undefined, true);
  expect(picked.homeGame).toEqual({
    slug: "pubg-mobile",
    services: ["shop", "accounts", "news"],
  });
  // Boosting is off: no priced climb, only the tool view, with no price in it.
  expect(picked.heroClimb).toBeNull();
  const view = JSON.stringify(picked.toolView);
  expect(picked.toolView?.services.length).toBeGreaterThan(0);
  for (const priced of ["pricing", "amount_minor", "prices", "service_sales"])
    expect(view).not.toContain(`"${priced}":`);
  expect(
    picked.toolView?.services.every((s) =>
      s.fields.every((f) => f.stage === "estimate"),
    ),
  ).toBe(true);

  reads.loadGame.mockClear();
  reads.loadGame.mockResolvedValue(release);
  expect((await loader(at("?game=unknown"))).homeGame?.slug).toBe(
    "mobile-legends",
  );
  // An unknown `?game=` stages the lead game uncounted (card #466).
  expect(reads.loadGame).toHaveBeenCalledWith(
    "mobile-legends",
    undefined,
    false,
  );
});

it("gives a tool that reads no climb the tool view while boosting is active, and Mobile Legends its climb (card #461)", async () => {
  const dota = { ...game(true), id: "dota", slug: "dota-2", name: "Dota 2" };
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(true), dota] });
  reads.loadGame.mockResolvedValue({
    id: "release-2",
    slug: "dota-2",
    configuration: medalConfiguration(),
  });
  const picked = await loader(at("?game=dota-2"));
  expect(picked.heroClimb).toBeNull();
  expect(picked.toolView?.services[0]?.fields.map((f) => f.key)).toContain(
    "from_medal",
  );

  reads.loadGame.mockResolvedValue(release);
  const lead = await loader(at("?game=mobile-legends"));
  expect(lead.heroClimb).not.toBeNull();
  expect(lead.toolView).toBeNull();
});

it("links the shared greyed frame only for a tool that may fall back to it (card #461)", async () => {
  const dota = { ...game(false), id: "dota", slug: "dota-2", name: "Dota 2" };
  reads.loadAllGames.mockResolvedValue({
    next: "",
    games: [game(false), dota],
  });
  reads.loadGame.mockResolvedValue({
    id: "release-2",
    slug: "dota-2",
    configuration: medalConfiguration(),
  });
  // Dota's Greyed is its own board, never the frame.
  expect((await loader(at("?game=dota-2"))).toolAssets).toEqual([
    "app/home/tools/tool-dota-2.tsx",
  ]);
  // Mobile Legends' Greyed falls back to the frame without published ranks.
  reads.loadGame.mockResolvedValue(release);
  expect((await loader(at("?game=mobile-legends"))).toolAssets).toEqual([
    "app/home/tools/tool-mobile-legends.tsx",
    "app/home/greyed-frame.tsx",
  ]);
});
