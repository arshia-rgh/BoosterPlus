import type { Listing } from "../catalog/model";
import type { ServiceKind } from "../catalog/public-discovery";

export type Game = Listing["games"][number];

const order: ServiceKind[] = ["boost", "shop", "accounts", "news"];

/** A game's active services, in the order the home page lists them. */
export function activeServices(game: Game): ServiceKind[] {
  const capabilities = game.capabilities ?? [
    { service: "boost" as const, state: "active" as const },
  ];
  return order.filter((service) =>
    capabilities.some(
      (item) => item.service === service && item.state === "active",
    ),
  );
}

export function isLive(game: Game) {
  return (
    game.published &&
    !game.archived &&
    !game.paused &&
    activeServices(game).length > 0
  );
}

/** The games the catalog lists, split into live ones and ones to come (D9). */
export function homeGames(catalog: Listing | null | undefined) {
  const published = (catalog?.games ?? []).filter(
    (game) => game.published && !game.archived,
  );
  const live = published.filter(isLive);
  return {
    live,
    // A paused live game is not "coming", so it is not listed there.
    later: published.filter(
      (game) => !game.paused && activeServices(game).length === 0,
    ),
  };
}
