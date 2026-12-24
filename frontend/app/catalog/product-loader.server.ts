import { redirect, type RouterContextProvider } from "../portal-router";
import { configuredPublicOrigin } from "../brand/origin.server";
import { publicAPIHeaders } from "../portal/routing.server";
import { publicListingSchema } from "../resale/model";
import { publicProductSchema } from "../shop/model";
import type { z } from "../validation";
import { loadGame } from "./loaders.server";
import { serviceAvailable } from "./public-discovery";

type ProductArgs = {
  context?: Readonly<RouterContextProvider>;
  request: Request;
  params: Record<string, string | undefined>;
};
const publicID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function readProduct<T>(
  request: Request,
  path: string,
  schema: z.ZodType<T>,
) {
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
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]),
      },
    );
    if ([400, 404, 422].includes(response.status)) return productFailure(404);
    if (!response.ok) return productFailure(503);
    return { path, data: schema.parse(await response.json()) };
  } catch {
    return productFailure(503);
  }
}

export async function loadAccountProduct({
  request,
  params,
  context,
}: ProductArgs) {
  const id = params.id ?? "";
  if (!publicID.test(id)) return unavailable(404);
  // Both anonymous reads share the same eight-second window, below the
  // gateway's fifteen-second header deadline (including the render budget).
  const [release, initialAccount] = await Promise.all([
    loadGame(params.slug, request, context),
    readProduct(request, `/accounts/${id}`, publicListingSchema),
  ]);
  if (release.slug !== params.slug) return unavailable(503);
  if (!serviceAvailable(release, "accounts")) return unavailable(404);
  if (initialAccount instanceof Response)
    return unavailable(initialAccount.status);
  if (initialAccount.data.id !== id) return unavailable(503);
  if (initialAccount.data.slug !== release.slug) return unavailable(404);
  return {
    ...release,
    public_origin: configuredPublicOrigin(),
    initialAccount,
  };
}

export async function loadShopProduct({
  request,
  params,
  context,
}: ProductArgs) {
  const id = params.id ?? "";
  if (!publicID.test(id)) return unavailable(404);
  const [release, initialProduct] = await Promise.all([
    loadGame(params.slug, request, context),
    readProduct(
      request,
      `/games/${params.slug ?? ""}/shop/${id}`,
      publicProductSchema,
    ),
  ]);
  if (release.slug !== params.slug) return unavailable(503);
  if (!serviceAvailable(release, "shop")) return unavailable(404);
  if (initialProduct instanceof Response)
    return unavailable(initialProduct.status);
  const product = initialProduct.data;
  if (
    !publicID.test(product.id) ||
    product.game_slug !== release.slug ||
    product.game_id !== release.game_id
  )
    return unavailable(503);
  if (product.id !== id) {
    // A published merge alias has one permanent survivor. Preserve purchase
    // selection/recovery in the same-origin redirect, outside canonical metadata.
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router handles redirects thrown from loaders.
    throw redirect(
      `/games/${release.slug}/shop/${product.id}${new URL(request.url).search}`,
      {
        status: 301,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
  return {
    ...release,
    public_origin: configuredPublicOrigin(),
    initialProduct,
  };
}

function unavailable(status: number): never {
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes loader Responses as HTTP errors.
  throw productFailure(status);
}

function productFailure(status: number) {
  // Defer product failures until the authoritative game/service check completes.
  return new Response("Product unavailable", {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
