import { publicAPIHeaders } from "../portal/routing.server";
import { publicPageSchema } from "./model";
import { shopQuery } from "./query";
import type { ResourceSeed } from "../orders/resource";
import type { z } from "../validation";

export type ShopSeed = ResourceSeed<z.infer<typeof publicPageSchema>>;

/** Start before hydration, but stream independently of the game hero and facets. */
export async function loadShopPage(
  request: Request,
  slug: string | undefined,
): Promise<ShopSeed | null> {
  if (!slug || !/^[a-z][a-z0-9-]{0,79}$/.test(slug)) return null;
  const path = `/games/${slug}/shop?${shopQuery(new URL(request.url).searchParams).toString()}`;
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
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(4000)]),
      },
    );
    if (!response.ok) return null;
    return { path, data: publicPageSchema.parse(await response.json()) };
  } catch {
    // The existing client error/retry path remains usable when this early read
    // fails. Do not turn an unavailable catalog into an empty successful list.
    return null;
  }
}
