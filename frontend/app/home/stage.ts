import type { ServiceKind } from "../catalog/public-discovery";

/** Card #456 (FINAL-r2 §2.1): each game's aperture proportion. */
export type ApertureShape =
  | "square"
  | "portrait-4x5"
  | "wide-16x9"
  | "band-3x1"
  | "tall-9x16"
  | "cinema-21x9";

/**
 * One game's homepage stage (card #456): what its hero says and shows. Each
 * game card edits only its own `stages/<slug>.ts`.
 */
export type Stage = {
  /** The authored h1 and the services it names; shown only while every one
   * of them is active (O2), otherwise "{{game}} on PLAYORA.". */
  sentence: { key: string; defaults: string; claims: readonly ServiceKind[] };
  aperture: ApertureShape;
  /** "after-hero" renders the picture right after the hero (O12). */
  aperturePlacement: "in-hero" | "after-hero";
  /** The approved art's file name, or null for the typographic face. */
  art: string | null;
  /** Per-game copy: a home catalog key → this game's own key. Empty for
   * every game in card #456; a game card that needs one wires it. */
  copy: Readonly<Record<string, string>>;
};

const stages = import.meta.glob<Stage>("./stages/*.ts", {
  eager: true,
  import: "stage",
});

/** A game with no stage file: the neutral sentence (card #372) and the
 * typographic face. */
const neutral: Stage = {
  sentence: {
    key: "page.headlineGame",
    defaults: "Boosts, in-game items and accounts for <game>{{game}}</game>.",
    claims: ["boost", "shop", "accounts"],
  },
  aperture: "square",
  aperturePlacement: "in-hero",
  art: null,
  copy: {},
};

export function stageFor(slug: string | undefined): Stage {
  return (slug && stages[`./stages/${slug}.ts`]) || neutral;
}
