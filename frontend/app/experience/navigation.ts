import type { Listing } from "../catalog/model";
import type { ServiceKind } from "../catalog/public-discovery";
import { boostingPath } from "../catalog/boost-urls";

/** One game as the storefront header and footer need it (DESIGN §7.2). */
export type NavGame = {
  slug: string;
  name: string;
  asset: string;
  live: boolean;
  services: ServiceKind[];
};

const order: ServiceKind[] = ["boost", "shop", "accounts", "news"];

export function navigationGames(listing: Listing): NavGame[] {
  return listing.games
    .filter((game) => game.published && !game.archived)
    .map((game) => {
      const capabilities = game.capabilities ?? [
        { service: "boost" as const, state: "active" as const },
      ];
      const services = order.filter((service) =>
        capabilities.some(
          (item) => item.service === service && item.state === "active",
        ),
      );
      return {
        slug: game.slug,
        name: game.name,
        asset: game.asset,
        live: !game.paused && services.length > 0,
        services,
      };
    })
    .sort((a, b) => Number(b.live) - Number(a.live));
}

/** The single place that builds a service URL (D8: boosting is a path). */
export function serviceHref(slug: string, service: ServiceKind) {
  return service === "boost" ? boostingPath(slug) : `/games/${slug}/${service}`;
}

/**
 * Where a header service link points (03 §2.2): inside a game, that game;
 * with one live game offering the service, straight to it; with several,
 * the games directory until the "for which game?" popover ships.
 */
export function headerServiceHref(
  games: readonly NavGame[],
  service: ServiceKind,
  currentSlug: string | null,
) {
  const current = currentSlug
    ? games.find((game) => game.slug === currentSlug)
    : undefined;
  if (current?.live && current.services.includes(service))
    return serviceHref(current.slug, service);
  const offering = games.filter(
    (game) => game.live && game.services.includes(service),
  );
  if (offering.length === 0) return null;
  const [first] = offering;
  return offering.length === 1 && first
    ? serviceHref(first.slug, service)
    : "/games";
}

/**
 * The live games a header service link asks about (03 §2.2): two or more
 * live games offer the service and the visitor is not inside one of them.
 * Otherwise null, and the link goes straight to `headerServiceHref`.
 */
export function serviceChoices(
  games: readonly NavGame[],
  service: ServiceKind,
  currentSlug: string | null,
): NavGame[] | null {
  const current = currentSlug
    ? games.find((game) => game.slug === currentSlug)
    : undefined;
  if (current?.live && current.services.includes(service)) return null;
  const offering = games.filter(
    (game) => game.live && game.services.includes(service),
  );
  return offering.length >= 2 ? offering : null;
}

/** The game last chosen from a "for which game?" popover this session. */
const lastGameKey = "playora:service-game";
export function rememberServiceGame(slug: string) {
  try {
    sessionStorage.setItem(lastGameKey, slug);
  } catch {
    // Storage unavailable: nothing to remember.
  }
}
export function lastServiceGame() {
  try {
    return sessionStorage.getItem(lastGameKey);
  } catch {
    return null;
  }
}
