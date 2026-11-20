import type { RouterContextProvider } from "../portal-router";
import { configuredPublicOrigin } from "../brand/origin.server";
export { gameMetadata as meta } from "../catalog/metadata";
import { loadGame } from "../catalog/loaders.server";
import {
  boostingPath,
  carriedQuery,
  customBoostPath,
  movedPermanently,
} from "../catalog/boost-urls";
import { GamePage } from "../catalog/public";
export async function loader({
  params,
  context,
  request,
}: {
  context?: Readonly<RouterContextProvider> | undefined;
  params: Record<string, string | undefined>;
  request?: Request;
}) {
  const release = await loadGame(params.slug, context);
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
  return { ...release, public_origin: configuredPublicOrigin() };
}
export default GamePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
