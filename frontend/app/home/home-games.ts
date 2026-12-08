import type { Listing } from "../catalog/model";
import type { ServiceKind } from "../catalog/public-discovery";
import { gameGroups, type Game } from "../catalog/game-state";

// Card #456, home only: game-state's chunk is in every page's first load.

/** Every published game for the homepage key row, in the groups' order
 * (open, paused, not open). The first is the lead game. */
export function homeGames(catalog: Pick<Listing, "games"> | null | undefined) {
  const { open, paused, notOpen } = gameGroups(catalog);
  return [...open, ...paused, ...notOpen];
}

/** The `?game=` slug when it names a listed game, otherwise the lead game. */
export function selectedHomeGame(
  catalog: Pick<Listing, "games"> | null | undefined,
  slug: string | null | undefined,
): Game | undefined {
  const games = homeGames(catalog);
  return games.find((game) => game.slug === slug) ?? games[0];
}

/** One service's state for a game; a missing entry is off (fail closed). */
export function serviceState(game: Game, service: ServiceKind) {
  return (
    (game.capabilities ?? []).find((item) => item.service === service)?.state ??
    "off"
  );
}
