import { beforeEach, expect, it, vi } from "vitest";
import prepared from "../../tests/fixtures/mlbb-catalog/configuration.json";
import { configurationSchema, type Listing } from "../catalog/model";
import { defaultHome } from "../site/content";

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

beforeEach(() => {
  vi.clearAllMocks();
  reads.loadHome.mockResolvedValue(defaultHome);
});

it("cuts the lead game's climb on the server for the hero (BT-05)", async () => {
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(true)] });
  reads.loadGame.mockResolvedValue(release);
  const data = await loader();
  expect(reads.loadGame).toHaveBeenCalledWith("mobile-legends");
  expect(data.heroClimb?.service.fields).toHaveLength(4);
  expect(data.heroClimb?.priced).toBe(false);
});

it("shows no hero climb when the game can't load, has no boost or no climb", async () => {
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(true)] });
  reads.loadGame.mockRejectedValue(new Error("down"));
  expect((await loader()).heroClimb).toBeNull();

  reads.loadGame.mockResolvedValue({
    ...release,
    configuration: { ...configuration, services: [] },
  });
  expect((await loader()).heroClimb).toBeNull();

  reads.loadGame.mockClear();
  reads.loadAllGames.mockResolvedValue({ next: "", games: [game(false)] });
  expect((await loader()).heroClimb).toBeNull();
  expect(reads.loadGame).not.toHaveBeenCalled();

  reads.loadAllGames.mockRejectedValue(new Error("down"));
  const empty = await loader();
  expect(empty.catalog).toBeNull();
  expect(empty.heroClimb).toBeNull();
});
