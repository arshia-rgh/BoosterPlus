import { publicAPIHeaders } from "../portal/routing.server";
import type { ResourceSeed } from "../orders/resource";
import type { z } from "../validation";
import { discoveryViewSchema, type DiscoveryView } from "./public-discovery";
import { gameFiguresSchema, type GameFigures } from "./catalog-figures";

/** `at` is the server's read time: the hub's first render (server and
 * client alike) labels offers at that instant, so hydration matches. */
export type DiscoverySeed = ResourceSeed<DiscoveryView> & { at: number };

/**
 * One public catalog read on the server, as a `useResource` seed. A slow
 * (over 1.5 s) or failed read returns null and the page keeps its existing
 * client read.
 */
export async function loadPublicSeed<T>(
  request: Request | undefined,
  path: string,
  schema: z.ZodType<T>,
): Promise<ResourceSeed<T> | null> {
  if (!request) return null;
  try {
    const response = await fetch(
      new URL(
        "/api/v1" + path,
        process.env.API_ORIGIN ?? "http://127.0.0.1:8080",
      ),
      {
        headers: publicAPIHeaders(request),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(1500)]),
      },
    );
    if (!response.ok) return null;
    return { path, data: schema.parse(await response.json()) };
  } catch {
    return null;
  }
}

/**
 * A game's featured offers, read on the server (BT-06; round 7 for every
 * game page): offers arriving after hydration would push the page's FAQ or
 * list down (CLS).
 */
export async function loadDiscoverySeed(
  request: Request | undefined,
  slug: string | undefined,
): Promise<DiscoverySeed | null> {
  if (!slug || !/^[a-z][a-z0-9-]{0,79}$/.test(slug)) return null;
  const seed = await loadPublicSeed(
    request,
    `/catalog/games/${slug}/discovery?metrics=off`,
    discoveryViewSchema,
  );
  return seed && { ...seed, at: Date.now() };
}

/** A game's figures read on the server, with that read's time. */
export type FigureSeed = ResourceSeed<GameFigures> & { at: number };

/**
 * Each listed game's figures for `/games` (round 7): the service counts are
 * in the first HTML, so a late "10+ items" never pushes the services line.
 * Round 8 (F7): a figure set already past its `stale_at` is dropped, so the
 * first HTML never shows a stale count (STATS234).
 */
export async function loadFigureSeeds(
  request: Request | undefined,
  slugs: readonly string[],
): Promise<Record<string, FigureSeed>> {
  const seeds = await Promise.all(
    slugs
      .filter((slug) => /^[a-z][a-z0-9-]{0,79}$/.test(slug))
      .map((slug) =>
        loadPublicSeed(
          request,
          `/catalog/games/${encodeURIComponent(slug)}/figures`,
          gameFiguresSchema,
        ).then((seed) => [slug, seed] as const),
      ),
  );
  const at = Date.now();
  return Object.fromEntries(
    seeds.flatMap(([slug, seed]) =>
      seed && Date.parse(seed.data.stale_at) > at
        ? [[slug, { ...seed, at }]]
        : [],
    ),
  );
}
