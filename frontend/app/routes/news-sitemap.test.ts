import { localizedUrlSet } from "../brand/sitemap.server";
import { it, expect, vi, afterEach } from "vitest";
import { loader } from "./news-sitemap";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("does not guess a public hostname and emits only released canonical URLs without caching", async () => {
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "");
  vi.stubEnv("PUBLIC_ORIGIN", "");
  expect((await loader({ params: { slug: "fixture-game" } })).status).toBe(503);
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "https://playora.example");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        items: [{ slug: "fixture-guide", updated_at: "2026-09-28T00:00:00Z" }],
      }),
    ),
  );
  const response = await loader({
    params: { slug: "fixture-game" },
    request: new Request(
      "https://playora.example/ar/games/fixture-game/news/sitemap.xml",
    ),
  });
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const xml = await response.text();
  expect(xml).toContain(
    "<loc>https://playora.example/ar/games/fixture-game/news/fixture-guide</loc>",
  );
  expect(xml.match(/<url>/g)).toHaveLength(1);
  expect(xml.match(/hreflang=/g)).toHaveLength(8);
  expect(xml).toContain(
    'hreflang="zh-Hans" href="https://playora.example/zh-hans/games/fixture-game/news/fixture-guide"',
  );
});

it("retains every localized URL and timestamp when alternate annotations would exceed the sitemap size limit", async () => {
  const paths = [
    { path: "/games/example/news/one", updatedAt: "2026-11-13" },
    { path: "/games/example/news/two", updatedAt: "2026-11-14" },
  ];
  const response = localizedUrlSet("https://playora.example", "fr", paths, 700);
  expect(response.status).toBe(200);
  const body = await response.text();
  expect(Buffer.byteLength(body)).toBeLessThanOrEqual(700);
  expect(body.match(/<loc>/g)).toHaveLength(2);
  expect(body).toContain(
    "/fr/games/example/news/one</loc><lastmod>2026-11-13</lastmod>",
  );
  expect(body).toContain(
    "/fr/games/example/news/two</loc><lastmod>2026-11-14</lastmod>",
  );
  expect(body).not.toContain("hreflang=");
  expect(
    localizedUrlSet("https://playora.example", "fr", paths, 200).status,
  ).toBe(503);
});
