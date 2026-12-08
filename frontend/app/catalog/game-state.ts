import type { Listing, Release } from "./model";
import { capabilitiesFor, type ServiceKind } from "./public-discovery";

export type Game = Listing["games"][number];
type Capability = { service: ServiceKind; state: "off" | "active" | "paused" };

/**
 * Card #370: the one availability classifier for home, `/games` and the
 * header Games menu.
 * - several / one: that many purchasable services (boost, shop, accounts) are
 *   active. News never counts.
 * - paused: the whole game is paused, or nothing purchasable is active and at
 *   least one purchasable service is paused.
 * - notOpen: everything else, news-only games included.
 * A game with no capability list is not open (fail closed, like the API's
 * `catalog.Capabilities`; the API always sends four). The old rule that read
 * a missing list as "boosting active" is retired on purpose.
 */
export type GameState = "several" | "one" | "paused" | "notOpen";

const purchasable: ServiceKind[] = ["boost", "shop", "accounts"];
const order: ServiceKind[] = ["boost", "shop", "accounts", "news"];

export function gameState(game: {
  paused: boolean;
  capabilities?: readonly Capability[] | undefined;
}): GameState {
  if (game.paused) return "paused";
  const states = (game.capabilities ?? [])
    .filter((item) => purchasable.includes(item.service))
    .map((item) => item.state);
  const active = states.filter((state) => state === "active").length;
  if (active > 1) return "several";
  if (active === 1) return "one";
  return states.includes("paused") ? "paused" : "notOpen";
}

export const isOpen = (game: Game) => {
  const state = gameState(game);
  return state === "several" || state === "one";
};

/** A game's active services in header order, news included as a link.
 * Callers check that the game is open where that matters. */
export function activeServices(
  game: Pick<Game, "capabilities">,
): ServiceKind[] {
  return order.filter((service) =>
    (game.capabilities ?? []).some(
      (item) => item.service === service && item.state === "active",
    ),
  );
}

/** The owner's order (#371): lower `display_order` first, then slug. The one
 * place game order is decided for home, `/games`, the menu and staff. */
export function byDisplayOrder(a: Game, b: Game) {
  return (
    (a.display_order ?? 100) - (b.display_order ?? 100) ||
    (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0)
  );
}

/** Published games in the three display groups, each in display order. */
export function gameGroups(catalog: Pick<Listing, "games"> | null | undefined) {
  const games = (catalog?.games ?? [])
    .filter((game) => game.published && !game.archived)
    .toSorted(byDisplayOrder);
  return {
    open: games.filter(isOpen),
    paused: games.filter((game) => gameState(game) === "paused"),
    notOpen: games.filter((game) => gameState(game) === "notOpen"),
  };
}

/**
 * A game's catalog description, or "" for a game that never opened (nothing
 * purchasable is on, paused or not): closed games' descriptions promise
 * ("…not available for {game} yet."), so no page or meta tag shows them.
 */
export function publicDescription(release: Release) {
  const opened = capabilitiesFor(release).some(
    (item) => purchasable.includes(item.service) && item.state !== "off",
  );
  return opened ? release.configuration.description : "";
}

/** What the home page does with a game, for the staff catalog (#371). */
export type HomeState = "open" | "notOpen" | "paused" | "notListed";
export function homeState(game: Game): HomeState {
  if (!game.published || game.archived) return "notListed";
  const state = gameState(game);
  return state === "several" || state === "one" ? "open" : state;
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

/** Card #456: every published game for the homepage key row, in the groups'
 * order (open, paused, not open). The first is the lead game. */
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
