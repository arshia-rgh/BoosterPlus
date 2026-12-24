import { afterEach, expect, it, vi } from "vitest";
import { loadTerms } from "./loaders.server";
import { loadCatalog } from "../catalog/loaders.server";
import { loadReviews } from "../reviews/loaders.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("returns 404 for malformed and missing policy versions", async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetcher);
  await expect(loadTerms(undefined, "../missing")).rejects.toMatchObject({
    status: 404,
  });
  expect(fetcher).not.toHaveBeenCalled();
  fetcher.mockResolvedValue(new Response(null, { status: 404 }));
  await expect(loadTerms(undefined, "missing-version")).rejects.toMatchObject({
    status: 404,
  });
});

it.each([400, 422])(
  "keeps invalid catalog and review inputs out of the 5xx class (%i)",
  async (status) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status })),
    );
    await expect(
      loadCatalog(new Request("https://playora.example/games?after=invalid")),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      loadReviews(
        "game",
        new Request("https://playora.example/games/game/reviews?after=invalid"),
      ),
    ).rejects.toMatchObject({ status: 404 });
  },
);

it.each([500, 503])(
  "preserves real upstream outages as unavailable (%i)",
  async (status) => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status })),
    );
    await expect(loadTerms(undefined)).rejects.toMatchObject({ status: 503 });
    await expect(
      loadCatalog(new Request("https://playora.example/games")),
    ).rejects.toMatchObject({ status: 503 });
    await expect(
      loadReviews(
        "game",
        new Request("https://playora.example/games/game/reviews"),
      ),
    ).rejects.toMatchObject({ status: 503 });
  },
);
