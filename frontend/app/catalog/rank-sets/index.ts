import { rankSet as dota2 } from "./dota-2";
import { rankSet as leagueOfLegends } from "./league-of-legends";
import { rankSet as mobileLegends } from "./mobile-legends";
import { rankSet as valorant } from "./valorant";
import { rankSet as wildRift } from "./wild-rift";
import { rankSet as worldOfWarcraft } from "./world-of-warcraft";

/**
 * Per-game rank art (card #457, DESIGN.md §6.11, O6). One file per game,
 * which only that game's card fills. Divisions and families come from the
 * catalog labels (`rankFamilyGroups`), never from here.
 */
export type RankSheet = {
  /** One row of square cells: 128 px cells at 1×, 256 px from 1.5×. */
  src: (size: 128 | 256, type: "avif" | "webp") => string;
  /** Art names in cell order, left to right; at most ten (§6.11). */
  cells: readonly string[];
  /** Byte ceiling of each file (AVIF and WebP) per cell size. */
  ceilings: Readonly<Record<128 | 256, number>>;
};

export type RankSet = {
  sheet?: RankSheet;
  /** The art name of a catalog rank label, or undefined for none. */
  art?: (label: string) => string | undefined;
};

export const rankSets: Readonly<Record<string, RankSet>> = {
  "dota-2": dota2,
  "league-of-legends": leagueOfLegends,
  "mobile-legends": mobileLegends,
  valorant,
  "wild-rift": wildRift,
  "world-of-warcraft": worldOfWarcraft,
};
