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
/**
 * Each game's masters, in game-art-masters.json: read by the kit test and
 * the docs, never imported by the app, so visitors never download them.
 */
export type ArtMasters = {
  /** The landscape master the thumbnail and the banner are cut from. */
  master: ArtMaster;
  /** The homepage picture's own master, for a shape the landscape one cannot give. */
  portal?: ArtMaster;
  /** The hub banner's own master, where the landscape one is too small (an
   * owner exception to "never upscaled", recorded in its licence). */
  banner?: ArtMaster;
  /** Card #556: the canvas pictures (game-pictures.json), by file stem. A
   * crop is the part of the master every export is scaled from; a portrait
   * is the 2:3 phone band, in master pixels. */
  pictures?: Record<
    string,
    ArtMaster & {
      crop?: { x: number; y: number; width: number; height: number };
      portrait?: { x: number; y: number; width: number; height: number };
    }
  >;
};
export type GameArt = {
  /** File stem under public/artwork and catalog/banners. */
  name: string;
  /** "o7": each channel's excess above 72 halved, no hue rotation (owner,
   * 8 December 2026). "asset-3": approved as shipped, 19 November 2026. */
  grade: "o7" | "asset-3";
  thumbnail?: boolean;
  banner?: boolean;
  /** The homepage picture: its aspect ratio (width to height) and the two
   * widths its aperture serves (480 and 960 unless set; aperture.tsx). */
  portal?: { ratio: [number, number]; widths?: [number, number] };
};

export const gameArtKit: ReadonlyMap<string, GameArt> = new Map(
  // JSON reads `ratio` as number[]; the kit test checks each record's shape.
  Object.entries(kit as unknown as Record<string, GameArt>),
);

/** The game's kit record, only while its art is approved. */
export function approvedArt(slug: string, approved: boolean | undefined) {
  return approved ? gameArtKit.get(slug) : undefined;
}
