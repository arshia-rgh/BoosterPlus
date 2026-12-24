import { createContext, type RouterContextProvider } from "../portal-router";
import type { Release } from "./model";
import { publicAPIHeaders } from "../portal/routing.server";
import { retryTime } from "../ui/retry-time";
import { z } from "../validation";
import { listingSchema, releaseSchema } from "./model";

async function read<T>(
  request: Request | undefined,
  path: string,
  schema: z.ZodType<T>,
): Promise<T> {
  // Authority is server configuration, never a route/query-supplied hostname.
  const origin = process.env.API_ORIGIN ?? "http://127.0.0.1:8080";
  try {
    const response = await fetch(new URL("/api/v1/catalog/" + path, origin), {
      cache: "no-store",
      headers: publicAPIHeaders(request),
      signal: AbortSignal.timeout(8000),
      redirect: "error",
    });
    if ([400, 422].includes(response.status)) return failure(404);
    if ([401, 403, 404].includes(response.status))
      return failure(response.status);
    if (response.status === 429) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses as loader HTTP errors.
      throw Response.json(
        { retry_at: retryTime(response.headers.get("Retry-After")) },
        { status: 429 },
      );
    }
    if (!response.ok) throw new Error("Catalog unavailable");
    return schema.parse(await response.json());
  } catch (error) {
    if (error instanceof Response) throw error;
    return failure(503);
  }
}
/** One page of the public games; `after` is the address's own by default. */
export function loadCatalog(
  request: Request,
  after = new URL(request.url).searchParams.get("after") ?? "",
) {
  return read(
    request,
    "games?after=" + encodeURIComponent(after),
    listingSchema,
  );
}
/** Every public game: follows the slug cursor (50 a page) to the end. */
export async function loadAllGames(request: Request) {
  const deadline = Date.now() + 10_000;
  const listing = await loadCatalog(request, "");
  // shortcut: at most 20 pages (1,000 games), and the deadline is checked between
  // reads (worst case 10 s + one 8 s read); a partial read can change the hero
  // lead past 50 games. Revisit if the catalog grows past that.
  for (
    let page = 1;
    listing.next && page < 20 && Date.now() < deadline;
    page++
  ) {
    try {
      const next = await loadCatalog(request, listing.next);
      listing.games.push(...next.games);
      listing.next = next.next;
    } catch {
      break; // A later page failing keeps the games already read.
    }
  }
  return listing;
}
const games = createContext<Map<string, Promise<Release>> | null>(null);
/** `homeView` marks the home loader's read of a `?game=` stage, which the
 * API counts per game per day (card #466). It carries no visitor data. It
 * applies only without `context`: the per-request cache is keyed by slug. */
export function loadGame(
  slug: string | undefined,
  request: Request | undefined,
  context?: Readonly<RouterContextProvider>,
  homeView = false,
) {
  if (!slug || !/^[a-z][a-z0-9-]{0,79}$/.test(slug)) return failure(404);
  const path = "games/" + encodeURIComponent(slug);
  if (!context)
    return read(request, homeView ? path + "?from=home" : path, releaseSchema);
  let cache = context.get(games);
  if (!cache) {
    cache = new Map();
    context.set(games, cache);
  }
  let release = cache.get(slug);
  if (!release) {
    release = read(request, path, releaseSchema);
    cache.set(slug, release);
  }
  return release.catch((error: unknown) => {
    // Each loader's HTTP error body is consumed separately by the router.
    if (error instanceof Response) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown HTTP Responses.
      throw error.clone();
    }
    throw error;
  });
}

export async function loadOffering(
  slug: string | undefined,
  key: string | undefined,
  kind: "service" | "package",
  request: Request | undefined,
  context?: Readonly<RouterContextProvider>,
) {
  const release = await loadGame(slug, request, context);
  const entries =
    kind === "service"
      ? release.configuration.services
      : release.configuration.packages;
  if (!key || !entries.some((entry) => entry.key === key)) return failure(404);
  return release;
}

function failure(status: number): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses to set the document HTTP status; this is its loader contract.
  throw new Response(status === 404 ? "Not found" : "Catalog unavailable", {
    status,
  });
}
