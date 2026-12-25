import { afterEach, expect, it, vi } from "vitest";
import { loadShopPage } from "./loaders.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("starts a validated anonymous read bound to the exact game and full query", async () => {
  vi.stubEnv("API_ORIGIN", "http://api.example.test:8080");
  const fetcher = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify({ items: [], next: "" })));
  vi.stubGlobal("fetch", fetcher);
  const request = new Request(
    "https://evil.test/games/mlbb/shop?region=Global&sort=price_desc&after=page&service=shop",
    { headers: { Cookie: "private", Authorization: "private" } },
  );
  const result = await loadShopPage(request, "mlbb");
  expect(result).toEqual({
    path: "/games/mlbb/shop?region=Global&sort=price_desc&after=page&service=shop",
    data: { items: [], next: "" },
  });
  const [url, options] = fetcher.mock.calls[0] as [URL, RequestInit];
  expect(url.origin).toBe("http://api.example.test:8080");
  expect(options.cache).toBe("no-store");
  expect(options.redirect).toBe("error");
  expect(JSON.stringify(options.headers)).not.toContain("private");
});
it("reads the shop without the code delivery filter of an old link (#1044)", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ items: [], next: "" }))),
  );
  const result = await loadShopPage(
    new Request("https://playora.test/games/mlbb/shop?method=code&q=pass"),
    "mlbb",
  );
  expect(result?.path).toBe("/games/mlbb/shop?q=pass");
});
it.each([
  new Response("unavailable", { status: 503 }),
  new Response("{}"),
  new Response("redirect", { status: 302 }),
])(
  "does not turn invalid or unavailable data into an empty successful shop",
  async (response) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    expect(
      await loadShopPage(
        new Request("https://playora.test/games/mlbb/shop"),
        "mlbb",
      ),
    ).toBeNull();
  },
);
it("keeps invalid slugs out of the API and handles aborts without an unhandled promise", async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error("aborted"));
  vi.stubGlobal("fetch", fetcher);
  const request = new Request("https://playora.test/games/mlbb/shop");
  expect(await loadShopPage(request, "../admin")).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
  expect(await loadShopPage(request, "mlbb")).toBeNull();
});
