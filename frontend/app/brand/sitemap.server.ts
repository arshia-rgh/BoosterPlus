import { configuredPublicOrigin } from "./origin.server";
import { publicAPIHeaders } from "../portal/routing.server";
import { listingSchema, type Listing } from "../catalog/model";
import { languageAlternates, localePath } from "./public-metadata";
import {
  SUPPORTED_LOCALES,
  normalizeLocale,
  type Locale,
} from "../i18n/locale";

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
const declaration = '<?xml version="1.0" encoding="UTF-8"?>';
export function xmlResponse(body: string) {
  return new Response(declaration + body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

/** Keep every canonical URL under the sitemap protocol's uncompressed byte limit.
 * Each locale also has its own indexed sitemap and reciprocal HTML alternates. */
export function localizedUrlSet(
  origin: string,
  locale: Locale,
  entries: Iterable<{ path: string; updatedAt?: string }>,
  maxBytes = 50 * 1024 * 1024,
) {
  const open =
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">';
  const close = "</urlset>";
  const canonicalRows: string[] = [];
  let alternateRows: string[] | null = [];
  let compactBytes = Buffer.byteLength(declaration + open + close);
  let completeBytes = compactBytes;
  for (const { path, updatedAt } of entries) {
    const base =
      `<url><loc>${xmlText(origin + localePath(path, locale))}</loc>` +
      (updatedAt ? `<lastmod>${xmlText(updatedAt)}</lastmod>` : "");
    const row = base + "</url>";
    compactBytes += Buffer.byteLength(row);
    if (compactBytes > maxBytes) return unavailable();
    canonicalRows.push(row);
    if (alternateRows) {
      const links = languageAlternates(origin, path)
        .map(
          (link) =>
            `<xhtml:link rel="alternate" hreflang="${link.hrefLang}" href="${xmlText(link.href)}"/>`,
        )
        .join("");
      const completeRow = base + links + "</url>";
      completeBytes += Buffer.byteLength(completeRow);
      if (completeBytes <= maxBytes) alternateRows.push(completeRow);
      else alternateRows = null;
    }
  }
  return xmlResponse(open + (alternateRows ?? canonicalRows).join("") + close);
}

// Only the anonymous published catalog is used. No cookies, staff reads, product
// inventories or customer records enter a sitemap. One shared deadline bounds
// the whole traversal; incomplete/looped catalogs fail instead of truncating.
export async function publicSitemap(
  kind: "index" | "pages",
  request?: Request,
): Promise<Response> {
  const origin = configuredPublicOrigin();
  if (!origin) return unavailable();
  const locale =
    normalizeLocale(
      request ? new URL(request.url).searchParams.get("lang") : null,
    ) ?? "en";
  const pages = new Set([
    "/",
    "/games",
    "/accounts",
    "/terms",
    "/how-it-works",
    "/contact",
  ]);
  const maps = new Set(
    SUPPORTED_LOCALES.map((locale) => localePath("/sitemap-pages.xml", locale)),
  );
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
        if (active.has("news"))
          for (const locale of SUPPORTED_LOCALES)
            maps.add(localePath(base + "/news/sitemap.xml", locale));
      }
      if (!catalog.next) {
        if (kind === "pages")
          return localizedUrlSet(
            origin,
            locale,
            [...pages].map((path) => ({ path })),
          );
        return xmlResponse(
          '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            [...maps]
              .map(
                (path) =>
                  `<sitemap><loc>${xmlText(origin + path)}</loc></sitemap>`,
              )
              .join("") +
            "</sitemapindex>",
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
