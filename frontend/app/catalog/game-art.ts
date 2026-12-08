import kit from "./game-art.json";

/**
 * Card #374: the game art kit, one record per game whose art ships in this
 * build (docs/game-art-kit.md). The files are code; whether a game may show
 * them is data: the staff-set `art_approved` on the game. A game shows its
 * art only when both hold, so unlicensed art never reaches customers.
 */
export type ArtMaster = {
  /** Repository path of the master picture. */
  file: string;
  width: number;
  height: number;
  source: string;
  licence: string;
  /** The subject's centre, in percent from the top-left. */
  focal: { x: number; y: number };
};
export type GameArt = {
  /** File stem under public/artwork and catalog/banners. */
  name: string;
  /** The landscape master the thumbnail and the banner are cut from. */
  master: ArtMaster;
  /** "o7": each channel's excess above 72 halved, no hue rotation (owner,
   * 8 December 2026). "asset-3": approved as shipped, 19 November 2026. */
  grade: "o7" | "asset-3";
  thumbnail?: boolean;
  banner?: boolean;
  /** The homepage picture: its aspect ratio (width to height) and, for a
   * shape the landscape master cannot give, a master of its own. */
  portal?: { ratio: [number, number]; master?: ArtMaster };
};

export const gameArtKit: ReadonlyMap<string, GameArt> = new Map(
  Object.entries(kit as Record<string, GameArt>),
);

/** The game's kit record, only while its art is approved. */
export function approvedArt(slug: string, approved: boolean | undefined) {
  return approved ? gameArtKit.get(slug) : undefined;
}
