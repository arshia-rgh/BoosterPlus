import type { RankSet } from ".";

// Blizzard's official icons (card #465): the six rated PvP tier badges and
// the Mythic+ keystone, published only at 56 px and upscaled to 256 px with
// Krea (Topaz Standard) by the owner's one-time exception, 11 December 2026
// ("Approve all three as recommended"). The keystone (cell 6) is shown
// nowhere yet: card #514 places it in the configurator. Raids and character
// levels have no official art and stay typographic stops. Provenance:
// docs/brand/playora/game-art/world-of-warcraft/ranks/README.md.
const tiers = [
  "combatant",
  "challenger",
  "rival",
  "duelist",
  "elite",
  "gladiator",
] as const;

export const rankSet: RankSet = {
  sheet: {
    src: (size, type) => `/artwork/wow-ranks/ranks-${String(size)}.${type}`,
    cells: [...tiers, "keystone"],
    ceilings: { 128: 30_000, 256: 70_000 },
  },
  // Labels, not opaque catalog keys: "Duelist", "Combatant II"; anything
  // else ("Rival 1800", "Raids", "Mythic+ dungeons") has none.
  art: (label) => {
    const normalized = label.trim().toLowerCase().replace(/\s+/g, " ");
    const [first = "", division, ...rest] = normalized.split(" ");
    return (tiers as readonly string[]).includes(first) &&
      !rest.length &&
      (division === undefined || ["i", "ii"].includes(division))
      ? first
      : undefined;
  },
};
