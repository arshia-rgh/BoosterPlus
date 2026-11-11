import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RouterContextProvider } from "react-router";
import { loader as shellLoader } from "../routes/game-shell";
import { emptyConfiguration } from "./model";
import { emptyDefinition } from "../shop/model";
import { loadAccountProduct, loadShopProduct } from "./product-loader.server";

const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const alias = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const release = {
  id: "release",
  game_id: "game",
  slug: "game",
  version: 1,
  paused: false,
  created_at: "2026-11-11T00:00:00Z",
  configuration: {
    ...emptyConfiguration("Game"),
    discovery: {
      capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
        service,
        state: "active",
        description: "",
        reason: "",
      })),
    },
  },
};
const shop = {
  id,
  game_id: "game",
  game_slug: "game",
  release_id: "release",
  version: 1,
  available: {},
  definition: emptyDefinition(),
};
const account = {
  id,
  release_id: "release",
  game: "Game",
  slug: "game",
  state: "published",
  images: [],
  product: {
    title: "Reviewed account",
    description: "Published attributes",
    region: "Europe",
    rank: "Advanced",
    attributes: [],
    media_ids: [],
    currency: "USD",
    amount_minor: "5000",
    sale_terms: "Exact sale terms",
    transfer_requirements: "Secure transfer",
    dispute_terms: "Dispute terms",
    acknowledgement_terms: "Confirm receipt",
    dispute_hours: 48,
    delivery_min_hours: 1,
    delivery_max_hours: 24,
  },
};
const fetcher = vi.fn<typeof fetch>();
function args(kind = "shop", productID = id, query = "") {
  return {
    request: new Request(
      `https://untrusted.example/games/game/${kind}/${productID}${query}`,
      { headers: { Cookie: "private=never-forward" } },
    ),
    params: { slug: "game", id: productID },
  };
}
beforeEach(() => {
  fetcher.mockReset();
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("API_ORIGIN", "http://api.example");
  vi.stubEnv("PUBLIC_ORIGIN", "https://playora.example");
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "");
  vi.stubEnv("ADMIN_PUBLIC_ORIGIN", "");
  vi.stubEnv("BOOSTER_PUBLIC_ORIGIN", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("loads anonymous published details into the document using the configured API", async () => {
  fetcher
    .mockResolvedValueOnce(Response.json(release))
    .mockResolvedValueOnce(Response.json(shop));
  expect((await loadShopProduct(args())).initialProduct).toMatchObject({
    path: `/games/game/shop/${id}`,
    data: { id },
  });
  fetcher
    .mockResolvedValueOnce(Response.json(release))
    .mockResolvedValueOnce(Response.json(account));
  expect(
    (await loadAccountProduct(args("accounts"))).initialAccount,
  ).toMatchObject({ path: `/accounts/${id}`, data: { id } });
  for (const [url, options] of fetcher.mock.calls) {
    if (!(url instanceof URL)) throw new Error("Expected a configured API URL");
    expect(url.origin).toBe("http://api.example");
    expect(url.pathname).toMatch(/^\/api\/v1\//);
    expect(options).toMatchObject({
      headers: {},
      cache: "no-store",
      redirect: "error",
    });
  }
});

it.each([loadAccountProduct, loadShopProduct])(
  "shares the parent release with a product loader only within one request",
  async (load) => {
    let releases = 0;
    fetcher.mockImplementation((input) => {
      const url = input as URL;
      if (url.pathname === "/api/v1/catalog/games/game") {
        releases++;
        return Promise.resolve(
          Response.json({ ...release, version: releases }),
        );
      }
      return Promise.resolve(
        Response.json(load === loadAccountProduct ? account : shop),
      );
    });
    for (const version of [1, 2]) {
      const context = new RouterContextProvider();
      const input = { ...args(), context };
      const [parent, product] = await Promise.all([
        shellLoader(input),
        load(input),
      ]);
      expect(parent.version).toBe(version);
      expect(product.version).toBe(parent.version);
      expect(releases).toBe(version);
      expect(fetcher).toHaveBeenCalledTimes(version * 2);
    }
  },
);

it("permanently redirects merged shop IDs to the public survivor while retaining purchase state", async () => {
  fetcher
    .mockResolvedValueOnce(Response.json(release))
    .mockResolvedValueOnce(Response.json(shop));
  try {
    await loadShopProduct(
      args("shop", alias, "?variant=weekly&quantity=2&step=review"),
    );
    throw new Error("Expected alias redirect");
  } catch (error) {
    if (!(error instanceof Response)) throw error;
    expect(error.status).toBe(301);
    expect(error.headers.get("Location")).toBe(
      `/games/game/shop/${id}?variant=weekly&quantity=2&step=review`,
    );
    expect(error.headers.get("Cache-Control")).toBe("no-store");
  }
});

it.each([loadAccountProduct, loadShopProduct])(
  "rejects malformed, missing and unavailable products with appropriate HTTP status",
  async (load) => {
    await expect(load(args("shop", "invalid"))).rejects.toMatchObject({
      status: 404,
    });
    expect(fetcher).not.toHaveBeenCalled();
    for (const [status, expected] of [
      [404, 404],
      [422, 404],
      [500, 503],
      [503, 503],
    ] as const) {
      fetcher
        .mockResolvedValueOnce(Response.json(release))
        .mockResolvedValueOnce(new Response(null, { status }));
      await expect(load(args())).rejects.toMatchObject({ status: expected });
    }
  },
);

it("refuses cross-game accounts and unsafe or malformed product responses", async () => {
  fetcher
    .mockResolvedValueOnce(Response.json(release))
    .mockResolvedValueOnce(Response.json({ ...account, slug: "another-game" }));
  await expect(loadAccountProduct(args("accounts"))).rejects.toMatchObject({
    status: 404,
  });
  for (const product of [
    { ...shop, id: "../private" },
    { ...shop, game_slug: "another-game" },
    { ...shop, game_id: "another-game" },
    {},
  ]) {
    fetcher
      .mockResolvedValueOnce(Response.json(release))
      .mockResolvedValueOnce(Response.json(product));
    await expect(loadShopProduct(args())).rejects.toMatchObject({
      status: 503,
    });
  }
});

it("keeps paused services unavailable", async () => {
  fetcher
    .mockResolvedValueOnce(Response.json({ ...release, paused: true }))
    .mockResolvedValueOnce(Response.json(shop));
  await expect(loadShopProduct(args())).rejects.toMatchObject({ status: 404 });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("prioritizes game and service availability over a concurrent product failure", async () => {
  for (const load of [loadAccountProduct, loadShopProduct]) {
    fetcher
      .mockResolvedValueOnce(Response.json({ ...release, paused: true }))
      .mockResolvedValueOnce(new Response(null, { status: 409 }));
    await expect(load(args())).rejects.toMatchObject({ status: 404 });
    fetcher
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(load(args())).rejects.toMatchObject({ status: 404 });
  }
});

it("starts both reads concurrently and cancels the product read with the request", async () => {
  let resolveGame!: (response: Response) => void;
  fetcher
    .mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveGame = resolve;
        }),
    )
    .mockImplementationOnce(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener(
            "abort",
            () => {
              reject(new Error("aborted"));
            },
            { once: true },
          );
        }),
    );
  const controller = new AbortController();
  const input = args();
  const result = loadShopProduct({
    ...input,
    request: new Request(input.request, { signal: controller.signal }),
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
  controller.abort();
  resolveGame(Response.json(release));
  await expect(result).rejects.toMatchObject({ status: 503 });
  expect(fetcher.mock.calls[1]?.[1]?.signal?.aborted).toBe(true);
});

it("bounds the product read to eight seconds", async () => {
  const controller = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(controller.signal);
  try {
    fetcher
      .mockResolvedValueOnce(Response.json(release))
      .mockImplementationOnce(
        (_url, options) =>
          new Promise<Response>((_resolve, reject) => {
            options?.signal?.addEventListener(
              "abort",
              () => {
                reject(new Error("timeout"));
              },
              { once: true },
            );
          }),
      );
    const result = loadShopProduct(args());
    expect(timeout.mock.calls).toEqual([[8000], [8000]]);
    controller.abort();
    await expect(result).rejects.toMatchObject({ status: 503 });
  } finally {
    timeout.mockRestore();
  }
});
