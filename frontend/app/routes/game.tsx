import type { RouterContextProvider } from "../portal-router";
import { configuredPublicOrigin } from "../brand/origin.server";
export { gameMetadata as meta } from "../catalog/metadata";
import { loadGame } from "../catalog/loaders.server";
import { loadDiscoverySeed } from "../catalog/discovery-loader.server";
import {
  boostingPath,
  carriedQuery,
  customBoostPath,
  movedPermanently,
} from "../catalog/boost-urls";
import { GamePage } from "../catalog/game-pages";
import { routePath } from "../i18n/locale";
export async function loader({
  params,
  context,
  request,
}: {
  context?: Readonly<RouterContextProvider> | undefined;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  // The featured offers start with the game, so they are in the first HTML
  // and the hub's FAQ never moves when they arrive (BT-06, CLS). The shop
  // and accounts lists reuse this loader; their offers come from the game
  // layout's loader (round 7), so they are read only once.
  const hub =
    !request || /^\/games\/[^/]+\/?$/.test(routePath(new URL(request.url)));
  const [release, initialDiscovery] = await Promise.all([
    loadGame(params.slug, context),
    hub ? loadDiscoverySeed(request, params.slug) : null,
  ]);
  // D8: the boosting views moved from query strings to paths (301).
  const query = request ? new URL(request.url).searchParams : null;
  const path = query?.get("path");
  if (
    query &&
    (query.get("service") === "boost" ||
      path === "custom" ||
      path === "packages")
  ) {
    const services = release.configuration.services;
    const only = services.length === 1 ? services[0] : undefined;
    const destination =
      path === "custom" && only
        ? customBoostPath(release.slug, only.key, services)
        : boostingPath(release.slug);
    movedPermanently(destination + carriedQuery(query, []));
  }
  return {
    ...release,
    public_origin: configuredPublicOrigin(),
    initialDiscovery,
  };
}
export default GamePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
