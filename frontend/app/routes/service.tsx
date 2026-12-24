import { metadataTranslator } from "../brand/public-metadata";
import {
  publicPageMetadata,
  type PublicMetaArgs,
} from "../brand/public-metadata";
import type { RouterContextProvider } from "../portal-router";
import { loadGame } from "../catalog/loaders.server";
import {
  boostingOff,
  carriedQuery,
  customBoostKey,
  customBoostPath,
  movedPermanently,
} from "../catalog/boost-urls";
import { ServicePage } from "../catalog/public";
import { routePath } from "../i18n/locale";
import { capabilitiesFor } from "../catalog/public-discovery";
export function meta(args: PublicMetaArgs = {}) {
  return [
    ...publicPageMetadata(args),
    {
      title: metadataTranslator(args)("pages.service", {
        defaultValue: "Custom boost — PLAYORA",
      }),
    },
  ];
}
/** `/games/:slug/boosting/custom` or `/boosting/:service` (D8; 04 §5.2). */
export async function loader({
  params,
  context,
  request,
}: {
  context?: Readonly<RouterContextProvider>;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  const release = await loadGame(params.slug, request, context);
  const services = release.configuration.services;
  const key = customBoostKey(params.service, services);
  if (!key || boostingOff(capabilitiesFor(release)))
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- React Router consumes thrown Responses to set the document HTTP status; this is its loader contract.
    throw new Response("Not found", { status: 404 });
  // One canonical address per configurator: a lone service lives at /custom.
  const canonical = customBoostPath(release.slug, key, services);
  const url = request ? new URL(request.url) : null;
  // A client navigation's ".data" request is the same page; `/ar` is the basename.
  const path = url && routePath(url).replace(/\/+$/, "");
  if (url && path !== canonical)
    movedPermanently(canonical + carriedQuery(url.searchParams));
  return release;
}
export default ServicePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
