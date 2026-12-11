import type { RankSet } from ".";

// Riot's own tier emblems (card #464, owner 11 December 2026), cut from the
// two strips on Riot's Wild Rift "Ranked Overview" support page; sources and
// hashes in docs/redesign/design/assets/game-art-manifest.json. Sovereign,
// above Challenger, is not sold and has no cell (at most ten, §6.11).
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
    src: (size, type) =>
      `/artwork/wildrift-ranks/ranks-${String(size)}-v1.${type}`,
    cells: tiers,
    ceilings: { 128: 60_000, 256: 140_000 },
  },
  // "Gold IV", "Gold" and "Grandmaster" have art; any other label has none.
  art: (label) => {
    const [first = "", division, ...rest] = label
      .trim()
      .toLowerCase()
      .split(/\s+/);
    const known = (tiers as readonly string[]).includes(first);
    return known &&
      !rest.length &&
      (division === undefined || ["i", "ii", "iii", "iv"].includes(division))
      ? first
      : undefined;
  },
};
