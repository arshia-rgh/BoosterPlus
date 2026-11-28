import { afterEach, expect, it, vi } from "vitest";
import { loadDiscoverySeed } from "./discovery-loader.server";

afterEach(() => vi.restoreAllMocks());

const view = {
  game_id: "g",
  release_id: "r",
  capabilities: (["boost", "accounts", "shop", "news"] as const).map(
    (service) => ({ service, state: "active", description: "", reason: "" }),
  ),
  promotions: [],
};

it("seeds the hub's featured offers on the server with the client's own path", async () => {
  const read = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(Response.json(view));
  const seed = await loadDiscoverySeed(
    new Request("https://playora.example/games/mobile-legends"),
    "mobile-legends",
  );
  expect(seed?.path).toBe(
    "/catalog/games/mobile-legends/discovery?metrics=off",
  );
  expect(seed?.data.release_id).toBe("r");
  const target = read.mock.calls[0]?.[0];
  expect(target instanceof URL ? target.href : "").toMatch(
    /\/api\/v1\/catalog\/games\/mobile-legends\/discovery\?metrics=off$/,
  );
});

it("returns nothing for a bad slug, no request, an error or bad data", async () => {
  const read = vi.spyOn(globalThis, "fetch");
  const request = new Request("https://playora.example/games/x");
  expect(await loadDiscoverySeed(request, "../admin")).toBeNull();
  expect(await loadDiscoverySeed(undefined, "mobile-legends")).toBeNull();
  expect(read).not.toHaveBeenCalled();
  read.mockResolvedValueOnce(new Response(null, { status: 503 }));
  expect(await loadDiscoverySeed(request, "mobile-legends")).toBeNull();
  read.mockResolvedValueOnce(Response.json({ promotions: "bad" }));
  expect(await loadDiscoverySeed(request, "mobile-legends")).toBeNull();
  read.mockRejectedValueOnce(new Error("offline"));
  expect(await loadDiscoverySeed(request, "mobile-legends")).toBeNull();
});
