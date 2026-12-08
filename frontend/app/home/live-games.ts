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

/** What the home page does with a game today; the staff catalog shows it. */
export type HomeState = "open" | "notOpen" | "paused" | "notListed";
export function homeState(game: Game): HomeState {
  if (!game.published || game.archived) return "notListed";
  if (isLive(game)) return "open";
  if (!game.paused && activeServices(game).length === 0) return "notOpen";
  return "paused";
}

/** The live state (published release) and the state after the draft is
 * published, for the staff catalog list (#371). */
export function staffHomeStates(game: Game): {
  live: HomeState;
  next: HomeState;
} {
  const live = game.live_capabilities
    ? homeState({ ...game, capabilities: game.live_capabilities })
    : "notListed";
  const next = homeState({ ...game, published: true });
  return { live, next };
}

/** The owner's order (#371): lower display_order first, then slug. */
export function byDisplayOrder(a: Game, b: Game) {
  return (
    (a.display_order ?? 100) - (b.display_order ?? 100) ||
    (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0)
  );
}

/** The games the catalog lists, split into live ones and ones to come (D9).
 * Both keep the owner's order, so live[0] leads the home page. */
export function homeGames(catalog: Listing | null | undefined) {
  const published = (catalog?.games ?? [])
    .filter((game) => game.published && !game.archived)
    .sort(byDisplayOrder);
  const live = published.filter(isLive);
  return {
    live,
    // A paused live game is not "coming", so it is not listed there.
    later: published.filter(
      (game) => !game.paused && activeServices(game).length === 0,
    ),
  };
}
