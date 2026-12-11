import type { RankSet } from ".";

// Riot's official rank badges (card #463, 11 December 2026), cut from the
// rank chart on Riot Support: one badge per tier, its division-3 badge, so
// every division of a tier shows the same art (as Mobile Legends does).
// Source and hashes: docs/brand/playora/game-art/valorant/ranks/HANDOVER.md.
const tiers = [
  "iron",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "diamond",
  "ascendant",
  "immortal",
  "radiant",
] as const;

export const rankSet: RankSet = {
  sheet: {
    src: (size, type) =>
      `/artwork/valorant-ranks/ranks-${String(size)}-v1.${type}`,
    cells: tiers,
    ceilings: { 128: 45_000, 256: 90_000 },
  },
  // "Gold", "Gold 2" and "Gold2" are Gold; Radiant has no divisions.
  art: (label) => {
    const match = /^([a-z]+) ?([1-3])?$/.exec(
      label.trim().toLowerCase().replace(/\s+/g, " "),
    );
    const tier = tiers.find((name) => name === match?.[1]);
    return tier === "radiant" && match?.[2] ? undefined : tier;
  },
};
