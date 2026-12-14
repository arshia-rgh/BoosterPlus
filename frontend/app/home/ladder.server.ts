import { climbState } from "../catalog/climb-state";
import { starRange } from "../catalog/rank-ladder";
import { rankArtwork, rankFamilyGroups } from "../catalog/rank-emblem";
import { customBoostPath } from "../catalog/boost-urls";
import type { Configuration, Release } from "../catalog/model";
import { heroClimbFor } from "./hero-climb";
import { ladderView, toolViewFor, type ToolView } from "./tool-view";
import type { HomeLadder } from "./climb";

/**
 * The climb band's data (card #559, DESIGN §6.11), cut on the server: one
 * tile per rank family of the selected game, named and drawn as the catalog
 * publishes them. Each tile carries its family's first option, the one the
 * configurator receives. `order` is there only while boosting is active: the
 * service, its configurator path (#498, #500: the climb service's own page
 * when there are several) and, when every other required input has a
 * catalog default (R-044), what the live estimate needs. Never a price.
 */
export function homeLadder(
  slug: string,
  release: Release | null,
  boostActive: boolean,
): HomeLadder | null {
  // Boosting is on but its release did not load, or it sells no rank climb
  // (key runs or packages only): no band, rather than one that says boosting
  // is unavailable under the hero's working "Build a climb".
  const climb = boostActive && release ? heroClimbFor(release) : undefined;
  if (boostActive && !climb) return null;
  const view: ToolView | null = climb
    ? { slug, services: [climb.service], config: climb.config }
    : (release && withLadder(toolViewFor(release))) || ladderView(slug);
  for (const service of view?.services ?? []) {
    const rule = service.rules.find((item) => item.kind === "progression");
    const state =
      rule && climbState(service, view?.config as Configuration, {}, rule);
    if (!rule || !state || state.rank.stage !== "estimate") continue;
    const ranks = rankFamilyGroups(state.options).flatMap((group) => {
      const option = group.entries[0]?.option;
      return option
        ? [
            {
              key: option.key,
              name: group.name,
              art: rankArtwork(slug, option.label),
              low: starRange(option)?.low,
            },
          ]
        : [];
    });
    // home.css lays out 2 to 12 families; no catalog game has more.
    if (ranks.length < 2 || ranks.length > 12) return null;
    return {
      ranks,
      order:
        climb && release
          ? {
              service: climb.service.key,
              path: customBoostPath(
                slug,
                climb.service.key,
                release.configuration.services,
              ),
              releaseID: climb.releaseID,
              from: rule.from,
              to: rule.to,
              fromUnits: rule.from_units,
              toUnits: rule.to_units,
              priced: climb.priced,
              defaults: climb.defaults,
            }
          : undefined,
    };
  }
  return null;
}

/** A published view with a progression, else null (then the rank art). */
function withLadder(view: ToolView) {
  return view.services.some((service) =>
    service.rules.some((rule) => rule.kind === "progression"),
  )
    ? view
    : null;
}
