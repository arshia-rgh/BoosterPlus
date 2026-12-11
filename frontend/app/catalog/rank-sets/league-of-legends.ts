import type { RankSet } from ".";

// Riot's official ranked tier emblems (owner, 11 December 2026, card #462;
// licence O6): one square cell per tier, lowest first. Sources and hashes are
// in docs/brand/playora/game-art/league-of-legends/HANDOVER.md.
const tiers = [
  "iron",
  "bronze",
  "silver",
  "gold",
  "platinum",
  "emerald",
  "diamond",
  "master",
  "grandmaster",
  "challenger",
] as const;

export const rankSet: RankSet = {
  sheet: {
    src: (size, type) => `/artwork/lol-ranks/ranks-${String(size)}-v1.${type}`,
    cells: tiers,
    ceilings: { 128: 60_000, 256: 140_000 },
  },
  // Labels identify art: "Gold", "Gold II" or an apex tier; anything else
  // ("Gold Promo", "Gold V") has none.
  art: (label) => {
    const [tier = "", division, ...rest] = label
      .trim()
      .toLowerCase()
      .split(/\s+/);
    return tiers.some((name) => name === tier) &&
      !rest.length &&
      (division === undefined || ["i", "ii", "iii", "iv"].includes(division))
      ? tier
      : undefined;
  },
};
