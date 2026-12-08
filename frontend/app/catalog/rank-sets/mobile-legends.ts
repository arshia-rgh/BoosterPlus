import type { RankSet } from ".";

// The licensed Moonton set (asset 1, 19 November 2026): the 128 px sheet at
// 1×, the 256 px sheet from 1.5× (threejs round 5 §3.5); AVIF first, WebP
// otherwise. The older `ranks-176-v1.webp` stays on disk.
export const rankFamilies = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
  "honor",
  "glory",
  "immortal",
] as const;
export type RankFamily = (typeof rankFamilies)[number];

const lower = ["warrior", "elite", "master", "grandmaster", "epic", "legend"];
const mythical = new Map([
  ["mythic", "mythic"],
  ["mythical honor", "honor"],
  ["mythical glory", "glory"],
  ["mythical immortal", "immortal"],
]);

export const rankSet: RankSet = {
  sheet: {
    src: (size, type) => `/artwork/mlbb-ranks/ranks-${String(size)}-v2.${type}`,
    cells: rankFamilies,
    ceilings: { 128: 60_000, 256: 140_000 },
  },
  // Labels, not opaque catalog keys, identify art: "Epic", "Epic V" and the
  // Mythic tiers; anything else ("Epic Dragon", "Mythic V") has none.
  art: (label) => {
    const normalized = label.trim().toLowerCase().replace(/\s+/g, " ");
    const [first = "", division, ...rest] = normalized.split(" ");
    if (
      lower.includes(first) &&
      !rest.length &&
      (division === undefined ||
        ["i", "ii", "iii", "iv", "v"].includes(division))
    )
      return first;
    return mythical.get(normalized);
  },
};
