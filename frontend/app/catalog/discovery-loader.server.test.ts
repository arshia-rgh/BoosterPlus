import { afterEach, expect, it, vi } from "vitest";
import { loadFigureSeeds } from "./discovery-loader.server";

afterEach(() => vi.restoreAllMocks());
const figures = (stale_at: string) => ({
  game_id: "game",
  release_id: "release",
  as_of: "2026-11-10T00:00:00Z",
  stale_at,
  services: ["shop"],
  region_examples: [],
  service_floors: { shop: 140 },
  support_24_7: true,
});

it("seeds only fresh figures, with the read time (round 8, F7)", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) =>
    Promise.resolve(
      Response.json(
        (input instanceof Request ? input.url : input.toString()).includes(
          "/fresh/",
        )
          ? figures("2999-01-01T00:00:00Z")
          : figures("2020-01-01T00:00:00Z"),
      ),
    ),
  );
  const seeds = await loadFigureSeeds(new Request("http://localhost/games"), [
    "fresh",
    "stale",
  ]);
  expect(Object.keys(seeds)).toEqual(["fresh"]);
  expect(seeds.fresh?.path).toBe("/catalog/games/fresh/figures");
  expect(seeds.fresh?.at).toEqual(expect.any(Number));
});
