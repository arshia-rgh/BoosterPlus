import { rankFamily, rankFamilyGroups } from "../catalog/rank-emblem";
import { optionsFor, type Release } from "../catalog/model";
import type { RankFamily } from "../scenes/types";

/**
 * The rank families of a game's published boosting catalog, for the home
 * Climb demo (threejs-experience-spec §6.6): the first progression's rank
 * options, grouped with the configurator's own `rankFamilyGroups`, mapped to
 * Mobile Legends rank art through `rankFamily`; families without art are
 * omitted.
 */
export function catalogFamilies(release: Release): RankFamily[] {
  // A response that is not a release (or is still loading) has no climb.
  const config = (release as Partial<Release>).configuration;
  if (!config?.services) return [];
  for (const service of config.services) {
    const rule = service.rules.find((item) => item.kind === "progression");
    const field = service.fields.find(
      (item) => item.key === rule?.from && item.type === "rank",
    );
    if (!field) continue;
    const families: RankFamily[] = [];
    for (const group of rankFamilyGroups(optionsFor(field, config))) {
      const art = rankFamily(
        release.slug,
        group.entries[0]?.option.label ?? "",
      );
      if (art && !families.includes(art)) families.push(art);
    }
    if (families.length >= 2) return families;
  }
  return [];
}

const names: Record<RankFamily, string> = {
  warrior: "Warrior",
  elite: "Elite",
  master: "Master",
  grandmaster: "Grandmaster",
  epic: "Epic",
  legend: "Legend",
  mythic: "Mythic",
  honor: "Mythical Honor",
  glory: "Mythical Glory",
  immortal: "Mythical Immortal",
};

export function familyName(family: RankFamily) {
  // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
  return names[family];
}

/** "Epic to Legend: 2 rank levels." — whole families, no price or time. */
export function climbSentence(
  families: readonly RankFamily[],
  from: RankFamily,
  to: RankFamily,
) {
  const levels = families.indexOf(to) - families.indexOf(from);
  return `${familyName(from)} to ${familyName(to)}: ${String(levels)} rank ${levels === 1 ? "level" : "levels"}.`;
}

/** Default demo climb: Epic → Legend when both exist, else the first two. */
export function defaultClimb(families: readonly RankFamily[]) {
  if (families.includes("epic") && families.includes("legend"))
    return { from: "epic", to: "legend" } as const;
  const [from, to] = families;
  return from && to ? { from, to } : null;
}

/**
 * Moving the current family to or above the target moves the target to the
 * next family above (§6.6); the note says so.
 */
export function moveCurrent(
  families: readonly RankFamily[],
  next: RankFamily,
  target: RankFamily,
) {
  const at = families.indexOf(next);
  if (families.indexOf(target) > at)
    return { from: next, to: target, note: "" };
  const moved = families.at(at + 1);
  if (!moved) return null;
  return {
    from: next,
    to: moved,
    note: `Target moved to ${familyName(moved)}.`,
  };
}

/**
 * A family's tint step (1–6) along the game's families (§6.11). The package
 * tiles and the configurator's rank tiles share it (B7).
 */
export function familyTier(
  family: RankFamily | null | undefined,
  families: readonly RankFamily[],
) {
  const index = family ? families.indexOf(family) : -1;
  return index < 0
    ? 1
    : Math.min(6, Math.floor((index * 6) / families.length) + 1);
}
