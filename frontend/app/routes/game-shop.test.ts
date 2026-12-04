import { expect, it, vi } from "vitest";
import { loader } from "./game-shop";

const reads = vi.hoisted(() => ({ game: vi.fn(), products: vi.fn() }));
vi.mock("./game", () => ({ loader: reads.game }));
vi.mock("../shop/loaders.server", () => ({ loadShopPage: reads.products }));
vi.mock("../shop/public", () => ({ GameShop: () => null }));

it("starts products before the game resolves and streams a slow result (over 1.5 s)", async () => {
  vi.useFakeTimers();
  let finishGame!: (value: { game: string }) => void;
  let finishProducts!: (value: null) => void;
  const game = new Promise<{ game: string }>((resolve) => {
    finishGame = resolve;
  });
  const products = new Promise<null>((resolve) => {
    finishProducts = resolve;
  });
  reads.game.mockReturnValue(game);
  reads.products.mockReturnValue(products);
  const request = new Request(
    "https://playora.test/games/mobile-legends/shop?region=Global",
  );
  const params = { slug: "mobile-legends" };
  const pending = loader({ request, params });
  expect(reads.products).toHaveBeenCalledWith(request, params.slug);
  expect(reads.game).toHaveBeenCalledWith({
    params,
    context: undefined,
    request,
  });
  expect(reads.products.mock.invocationCallOrder[0]).toBeLessThan(
    reads.game.mock.invocationCallOrder[0] ?? 0,
  );
  finishGame({ game: "published-game" });
  await vi.advanceTimersByTimeAsync(1500);
  vi.useRealTimers();
  const result = await pending;
  expect(result).toMatchObject({ game: "published-game" });
  expect(result.initialShop).toBe(products);
  finishProducts(null);
  await expect(result.initialShop).resolves.toBeNull();
});

it("puts products read within 1.5 s in the first HTML (round 7, CLS)", async () => {
  const seed = { path: "/games/mobile-legends/shop?", data: { items: [] } };
  reads.game.mockResolvedValue({ game: "published-game" });
  reads.products.mockResolvedValue(seed);
  const result = await loader({
    request: new Request("https://playora.test/games/mobile-legends/shop"),
    params: { slug: "mobile-legends" },
  });
  // A value, not a promise: the grid renders with the page, no skeleton swap.
  expect(result.initialShop).toBe(seed);
});
