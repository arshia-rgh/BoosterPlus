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
import { firstShopPage, pricedItems } from "../home/priced.server";
import { capabilitiesFor, serviceAvailable } from "../catalog/public-discovery";
import { liveOffers, type HubPriced } from "../catalog/game-hub";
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
  // Read beside the game, not after it: the hub's priced fallback. It is
  // awaited only when the fallback can use it (A5); otherwise it still
  // reaches the shop API but ends within its 1.5 s bound, holding nothing.
  const shopPage =
    hub && request && params.slug
      ? firstShopPage(request, params.slug).catch(() => [])
      : null;
  const [release, initialDiscovery] = await Promise.all([
    loadGame(params.slug, request, context),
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
  // Canvas GameHub: the game's real priced items when no curated featured
  // offer can be shown (card #560, as home's card #384), one set per filter.
  // Always built on the hub, so the section stays when every curated offer
  // has ended by the time the page renders (A2).
  let priced: HubPriced | null = null;
  if (hub && request) {
    const open = {
      boost: serviceAvailable(release, "boost"),
      shop: serviceAvailable(release, "shop"),
    };
    const active = capabilitiesFor(release)
      .filter((item) => item.state === "active")
      .map((item) => item.service);
    // As HubOffers counts them: only offers of this release (N5).
    // shortcut: an offer that ends between this render and the client's
    // clock leaves the fallback without shop items until the next load.
    const seed =
      initialDiscovery && initialDiscovery.data.release_id === release.id
        ? initialDiscovery.data.promotions
        : [];
    // At the seed's own time, as the client's first render counts them.
    const curated = liveOffers(
      seed,
      active,
      initialDiscovery?.at ?? Date.now(),
    ).length;
    const products = open.shop && !curated && shopPage ? await shopPage : [];
    const items = (only: typeof open) =>
      pricedItems(release.slug, release, products, only);
    priced = {
      all: items(open),
      boost: items({ boost: open.boost, shop: false }),
      shop: items({ boost: false, shop: open.shop }),
    };
  }
  return {
    ...release,
    public_origin: configuredPublicOrigin(),
    initialDiscovery,
    priced,
  };
}
export default GamePage;

export { GameContentError as ErrorBoundary } from "../catalog/game-shell";
