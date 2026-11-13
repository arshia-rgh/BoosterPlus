import { afterEach, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { configuredPublicOrigin } from "./origin.server";
import { BrandIdentity } from "./identity";
import { loader as sitemap } from "../routes/sitemap";
import { loader as pages } from "../routes/sitemap-pages";
import { loader as robots } from "../routes/robots";
import { homeTitle, homeDescription } from "./share";
import { meta } from "../routes/home";
import { xmlText } from "./sitemap.server";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
function configure() {
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "");
  vi.stubEnv("PUBLIC_ORIGIN", "https://playora.example");
  vi.stubEnv("ADMIN_PUBLIC_ORIGIN", "");
  vi.stubEnv("BOOSTER_PUBLIC_ORIGIN", "");
  vi.stubEnv("API_ORIGIN", "http://fixture.example");
}
function game(slug: string, extra = {}) {
  return {
    id: slug,
    slug,
    name: "Synthetic game",
    description: "Synthetic",
    asset: "",
    asset_alt: "",
    paused: false,
    published: true,
    archived: false,
    revision: 1,
    capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
      service,
      state: "active",
      description: "",
      reason: "",
    })),
    ...extra,
  };
}
it("uses only unambiguous configured HTTPS authority", () => {
  configure();
  expect(configuredPublicOrigin()).toBe("https://playora.example");
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "https://playora.example/");
  expect(configuredPublicOrigin()).toBe("https://playora.example");
  for (const bad of [
    "https://other.example",
    "http://playora.example",
    "https://playora.example/private",
    "https://u:p@playora.example",
  ]) {
    vi.stubEnv("PUBLIC_SITE_ORIGIN", bad);
    expect(configuredPublicOrigin()).toBeNull();
  }
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "");
  vi.stubEnv("PUBLIC_ORIGIN", "");
  expect(configuredPublicOrigin()).toBeNull();
  vi.stubEnv("PUBLIC_SITE_ORIGIN", "https://playora.example");
  expect(configuredPublicOrigin()).toBe("https://playora.example");
  vi.stubEnv("PUBLIC_ORIGIN", "bad");
  expect(configuredPublicOrigin()).toBeNull();
});
it("publishes truthful metadata and escaped homepage brand identity with a nonce", () => {
  expect(meta()).toContainEqual({ title: homeTitle });
  expect(meta()).toContainEqual({
    name: "description",
    content: homeDescription,
  });
  const { container, rerender } = render(<BrandIdentity origin={null} />);
  expect(container.querySelector("script")).toBeNull();
  rerender(
    <BrandIdentity origin="https://playora.example" nonce="synthetic-nonce" />,
  );
  const script = container.querySelector("script");
  if (!script) throw new Error("Brand identity script is missing");
  expect(script.nonce).toBe("synthetic-nonce");
  const data: unknown = JSON.parse(script.textContent);
  expect(data).toMatchObject({
    "@graph": [
      { "@type": "WebSite", name: "PLAYORA Games" },
      {
        "@type": "Organization",
        logo: { url: "https://playora.example/brand/playora-logo-512.png" },
      },
    ],
  });
  expect(script.textContent).not.toMatch(
    /sameAs|aggregateRating|address|telephone/,
  );
  rerender(<BrandIdentity origin={"https://example.test/</script>"} />);
  expect(container.querySelector("script")?.textContent).not.toContain("<");
});
it("traverses more than one public catalog page and excludes private or inactive routes", async () => {
  configure();
  const first = Array.from({ length: 50 }, (_, i) => game(`game-${String(i)}`));
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ games: first, next: "game-next" }))
    .mockResolvedValueOnce(
      Response.json({
        games: [
          game("last-game"),
          game("private", { published: false }),
          game("archived", { archived: true }),
          game("paused", { paused: true }),
          game("off", { capabilities: [] }),
        ],
        next: "",
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  const result = await pages();
  const text = await result.text();
  expect(result.status).toBe(200);
  expect(result.headers.get("Cache-Control")).toBe("no-store");
  expect(text).toContain("https://playora.example/games/last-game/shop");
  // D8: boosting is listed by its path; the old query form never is.
  expect(text).toContain("https://playora.example/games/last-game/boosting<");
  expect(text).not.toContain("service=boost");
  expect(text).not.toMatch(/\/games\/(private|archived|paused|off)</);
  expect(text).not.toMatch(/\/login|\/orders|\/api|\/support|\/sell/);
  const [firstRead, secondRead] = fetcher.mock.calls;
  if (!firstRead || !secondRead) throw new Error("Expected two catalog reads");
  const secondURL = secondRead[0];
  if (!(secondURL instanceof URL)) throw new Error("Expected a URL request");
  expect(secondURL.searchParams.get("after")).toBe("game-next");
  expect(firstRead[1]).toMatchObject({
    cache: "no-store",
    redirect: "error",
    headers: {},
  });
  expect(firstRead[1]?.signal).toBe(secondRead[1]?.signal);
});
it("links only active news maps and advertises the index without blocking noindex pages", async () => {
  configure();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        games: [
          game("news-game"),
          game("shop-game", {
            capabilities: [
              {
                service: "shop",
                state: "active",
                description: "",
                reason: "",
              },
            ],
          }),
        ],
        next: "",
      }),
    ),
  );
  const response = await sitemap();
  const text = await response.text();
  expect(text).toContain("/sitemap-pages.xml");
  expect(text).toContain("/games/news-game/news/sitemap.xml");
  expect(text).not.toContain("/games/shop-game/news");
  const bot = robots();
  expect(await bot.text()).toBe(
    "User-agent: *\nAllow: /\n\nSitemap: https://playora.example/sitemap.xml\n",
  );
  expect(xmlText("&<>\"'")).toBe("&amp;&lt;&gt;&quot;&apos;");
});
it("fails closed on missing authority, upstream failures, unsafe slugs and non-progressing pagination", async () => {
  configure();
  vi.stubEnv("PUBLIC_ORIGIN", "");
  expect((await sitemap()).status).toBe(503);
  expect(robots().status).toBe(503);
  configure();
  for (const payload of [
    { games: [game("../private")], next: "" },
    { games: [game("duplicate"), game("duplicate")], next: "" },
    { games: [], next: "https://bad.example" },
    {
      games: Array.from({ length: 51 }, (_, i) => game(`game-${String(i)}`)),
      next: "",
    },
    { invalid: true },
  ]) {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(payload)));
    expect((await sitemap()).status).toBe(503);
  }
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(Response.json({ games: [], next: "same-cursor" })),
      ),
  );
  expect((await sitemap()).status).toBe(503);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("error", { status: 503 })),
  );
  expect((await pages()).status).toBe(503);
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timed out")));
  expect((await sitemap()).status).toBe(503);
});
it("bounds a never-ending catalog instead of returning a partial successful map", async () => {
  configure();
  let n = 0;
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(() =>
      Promise.resolve(
        Response.json({ games: [], next: `cursor-${String(++n)}` }),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  expect((await sitemap()).status).toBe(503);
  expect(fetcher).toHaveBeenCalledTimes(100);
});
