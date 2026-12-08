import type { Listing } from "../catalog/model";
import type { ServiceKind } from "../catalog/public-discovery";
import { activeServices, gameGroups, type Game } from "../catalog/game-state";
import { boostingPath } from "../catalog/boost-urls";

/** One game as the storefront header and footer need it (DESIGN §7.2). */
export type NavGame = {
  slug: string;
  name: string;
  /** Card #370: the shared classifier's "several" or "one". */
  live: boolean;
  /** Paused as a whole, or every purchasable service paused. */
  paused: boolean;
  services: ServiceKind[];
  /** Card #374: its kit art is approved. */
  art?: boolean;
};

export function navigationGames(listing: Listing): NavGame[] {
  const { open, paused, notOpen } = gameGroups(listing);
  const nav = (game: Game, live: boolean, isPaused: boolean) => ({
    slug: game.slug,
    name: game.name,
    live,
    paused: isPaused,
    services: live ? activeServices(game) : [],
    ...(game.art_approved ? { art: true } : {}),
  });
  return [
    ...open.map((game) => nav(game, true, false)),
    ...paused.map((game) => nav(game, false, true)),
    ...notOpen.map((game) => nav(game, false, false)),
  ];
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
