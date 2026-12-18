import { afterEach, expect, it, vi } from "vitest";
import { emptyConfiguration, type Release } from "../catalog/model";

const mocks = vi.hoisted(() => ({
  loadGame: vi.fn(),
  loadDiscoverySeed: vi.fn(),
  firstShopPage: vi.fn(),
  pricedItems: vi.fn(),
}));
vi.mock("../catalog/loaders.server", () => ({ loadGame: mocks.loadGame }));
vi.mock("../catalog/discovery-loader.server", () => ({
  loadDiscoverySeed: mocks.loadDiscoverySeed,
}));
vi.mock("../home/priced.server", () => ({
  firstShopPage: mocks.firstShopPage,
  pricedItems: mocks.pricedItems,
}));
const { loader } = await import("./game");

afterEach(() => {
  vi.clearAllMocks();
});

const NOW = Date.now();
const iso = (offset: number) => new Date(NOW + offset).toISOString();
function release(shop: "active" | "off"): Release {
  return {
    id: "r",
    game_id: "g",
    slug: "game",
    version: 1,
    paused: false,
    created_at: iso(-1e9),
    configuration: {
      ...emptyConfiguration("Game"),
      discovery: {
        capabilities: [
          { service: "boost", state: "active", description: "", reason: "" },
          { service: "shop", state: shop, description: "", reason: "" },
        ],
      },
    },
  };
}
const offer = (fields: Record<string, unknown>) => ({
  target: "package",
  starts_at: iso(-60_000),
  ...fields,
});
function hub(promotions: object[], shop: "active" | "off" = "active") {
  mocks.loadGame.mockResolvedValue(release(shop));
  mocks.loadDiscoverySeed.mockResolvedValue({
    path: "",
    at: NOW,
    data: { release_id: "r", promotions },
  });
  mocks.pricedItems.mockImplementation(
    (_slug: string, _release: Release, products: readonly unknown[]) => ({
      products,
    }),
  );
  return loader({
    params: { slug: "game" },
    request: new Request("https://example.test/games/game"),
  });
}

it("keeps the priced fallback when every curated offer is filtered out (A2)", async () => {
  const items = [{ slug: "item" }];
  mocks.firstShopPage.mockResolvedValue(items);
  const page = await hub([
    offer({ target: "news" }),
    offer({ ends_at: iso(-1000) }),
    offer({ remaining: 0 }),
  ]);
  expect(page.priced?.all).toEqual({ products: items });
});

it("does not wait for the shop when a curated offer is live or the shop is closed (A5)", async () => {
  // A shop read that never answers must not hold the hub's first HTML.
  mocks.firstShopPage.mockReturnValue(new Promise(() => {}));
  const live = await hub([offer({ ends_at: iso(3_600_000) })]);
  expect(live.priced?.all).toEqual({ products: [] });
  const closed = await hub([], "off");
  expect(closed.priced?.all).toEqual({ products: [] });
});

it("waits for the shop when the curated offers belong to another release (N5)", async () => {
  const items = [{ slug: "item" }];
  mocks.firstShopPage.mockResolvedValue(items);
  mocks.loadGame.mockResolvedValue(release("active"));
  mocks.loadDiscoverySeed.mockResolvedValue({
    path: "",
    at: NOW,
    data: {
      release_id: "older",
      promotions: [offer({ ends_at: iso(3_600_000) })],
    },
  });
  const page = await loader({
    params: { slug: "game" },
    request: new Request("https://example.test/games/game"),
  });
  expect(page.priced?.all).toEqual({ products: items });
});

it("builds the fallback without shop items when the shop read fails", async () => {
  mocks.firstShopPage.mockRejectedValue(new Error("shop unavailable"));
  const page = await hub([]);
  expect(page.priced?.all).toEqual({ products: [] });
});
