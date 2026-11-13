import { configuredPublicOrigin } from "./origin.server";
import { publicAPIHeaders } from "../portal/routing.server";
import { listingSchema, type Listing } from "../catalog/model";

export function xmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
export function unavailable() {
  return new Response("Public sitemap unavailable", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "300" },
  });
}
export function xmlResponse(body: string) {
  return new Response('<?xml version="1.0" encoding="UTF-8"?>' + body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

// Only the anonymous published catalog is used. No cookies, staff reads, product
// inventories or customer records enter a sitemap. One shared deadline bounds
// the whole traversal; incomplete/looped catalogs fail instead of truncating.
export async function publicSitemap(
  kind: "index" | "pages",
): Promise<Response> {
  const origin = configuredPublicOrigin();
  if (!origin) return unavailable();
  const pages = new Set([
    "/",
    "/games",
    "/accounts",
    "/terms",
    "/how-it-works",
    "/contact",
  ]);
  const maps = new Set(["/sitemap-pages.xml"]);
  const cursors = new Set<string>();
  const slugs = new Set<string>();
  const signal = AbortSignal.timeout(8000);
  let after = "";
  try {
    for (let count = 0; count < 100; count++) {
      const endpoint = new URL(
        "/api/v1/catalog/games",
        process.env.API_ORIGIN ?? "http://127.0.0.1:8080",
      );
      if (after) endpoint.searchParams.set("after", after);
      const response = await fetch(endpoint, {
        headers: publicAPIHeaders(),
        cache: "no-store",
        redirect: "error",
        signal,
      });
      if (!response.ok) return unavailable();
      const catalog: Listing = listingSchema.parse(await response.json());
      if (catalog.games.length > 50) return unavailable();
      for (const game of catalog.games) {
        if (!/^[a-z][a-z0-9-]{0,79}$/.test(game.slug) || slugs.has(game.slug))
          return unavailable();
        slugs.add(game.slug);
        if (!game.published || game.archived || game.paused) continue;
        const active = new Set(
          (game.capabilities ?? [])
            .filter((c) => c.state === "active")
            .map((c) => c.service),
        );
        if (!active.size) continue;
        const base = "/games/" + game.slug;
        pages.add(base);
        if (active.has("boost")) pages.add(base + "/boosting");
        for (const service of ["accounts", "shop", "news"] as const) {
          if (active.has(service)) pages.add(base + "/" + service);
        }
        if (active.has("news")) maps.add(base + "/news/sitemap.xml");
      }
      if (!catalog.next) {
        const index = kind === "index";
        const tag = index ? "sitemapindex" : "urlset";
        const item = index ? "sitemap" : "url";
        return xmlResponse(
          `<${tag} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
            [...(index ? maps : pages)]
              .map(
                (path) =>
                  `<${item}><loc>${xmlText(origin + path)}</loc></${item}>`,
              )
              .join("") +
            `</${tag}>`,
        );
      }
      if (
        !/^[a-z][a-z0-9-]{0,79}$/.test(catalog.next) ||
        cursors.has(catalog.next)
      )
        return unavailable();
      cursors.add(catalog.next);
      after = catalog.next;
    }
  } catch {
    return unavailable();
  }
  return unavailable();
}
