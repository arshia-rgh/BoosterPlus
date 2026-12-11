import type { RankSet } from ".";

// Valve's medals (card #461), from the Dota 2 wiki's copies of Valve's art
// (owner, 11 December 2026); sources and hashes in game-art-manifest.json.
// The star-free medal of each family; the board draws stars as pips.
const medals = [
  "herald",
  "guardian",
  "crusader",
  "archon",
  "legend",
  "ancient",
  "divine",
  "immortal",
] as const;

export const rankSet: RankSet = {
  sheet: {
    src: (size, type) => `/artwork/dota-ranks/ranks-${String(size)}-v1.${type}`,
    cells: medals,
    ceilings: { 128: 50_000, 256: 100_000 },
  },
  // A medal's name, alone or with a star count ("Legend 3"); nothing else.
  art: (label) => {
    const [first = "", stars, ...rest] = label
      .trim()
      .toLowerCase()
      .split(/\s+/);
    return medals.find(
      (medal) =>
        medal === first &&
        !rest.length &&
        (stars === undefined || /^[1-5]$/.test(stars)),
    );
  },
};
