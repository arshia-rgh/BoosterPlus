import type { ServiceKind } from "../catalog/public-discovery";
import { approvedArt } from "../catalog/game-art";

/**
 * The home page's pictures (card #559), exactly the Main board's: each
 * game's banner in the hero portal, Mobile Legends' four service pictures,
 * one picture per game in the "Every game, one wallet" collage and one per
 * game behind the sell banner (card #556 exports). Only the widths the page
 * draws are imported, so the route carries no other file names. Each
 * picture's frame (its canvas `object-position`) is in home.css, keyed by
 * `data-picture`.
 */
const files = import.meta.glob<string>(
  [
    "../catalog/banners/*-banner-{1920,phone}.{avif,webp}",
    "../catalog/pictures/{mlbb-lunox-divine-goddess,mlbb-pharsa-empress-phoenix,mlbb-gusion-night-owl,mlbb-ling-serene-plume,mlbb-kagura-official-wallpaper,dota-kez,lol-genesis-nightbringer-yasuo,valorant-veto,wildrift-syndra-skin,wow-echoes-of-the-worldcore-key-art}-{480,960}.{avif,webp}",
    "../catalog/pictures/{mlbb-alucard-dark-armour,dota-muerta,lol-classic-champions-key-art,valorant-hush,wildrift-kayn-skin,wow-kaelthas-kiljaeden-sunwell}-{960,1440,1920}.{avif,webp}",
  ],
  { eager: true, query: "?url", import: "default" },
);

export type Sources = { avif: string; webp: string; src: string };

/** A picture's AVIF and WebP width sets, from the widths imported above. */
export function pictureSources(stem: string): Sources | undefined {
  const sets = { avif: [] as string[], webp: [] as string[] };
  // Narrowest first, so the fallback `src` is the widest file ("960" sorts
  // after "1920" as text).
  const found = Object.entries(files).flatMap(([path, url]) => {
    const match = /\/([a-z0-9-]+)-(\d+)\.(avif|webp)$/.exec(path);
    return match?.[1] === stem
      ? [{ url, width: match[2] ?? "", avif: match[3] === "avif" }]
      : [];
  });
  for (const { url, width, avif } of found.sort(
    (a, b) => Number(a.width) - Number(b.width),
  ))
    (avif ? sets.avif : sets.webp).push(`${url} ${width}w`);
  const src = sets.webp.at(-1)?.split(" ")[0];
  return src
    ? { avif: sets.avif.join(", "), webp: sets.webp.join(", "), src }
    : undefined;
}

/** The hero portal's picture: the game's 1920 banner, only while its kit
 * art is approved (card #374: unlicensed art never reaches customers).
 * Not the 640 or 960 file: the portal covers the picture at 1349 CSS px wide
 * at 390 and 1525 at 768 and 1440. A phone sees only a slice of that, so it
 * gets the slice alone, cut from the 1920 file at the banner's own x position
 * (#1118): the same pixels and frame for less than half the bytes. */
export function bannerSources(
  slug: string,
  approved: boolean | undefined,
): (Sources & { phone: Omit<Sources, "src"> }) | undefined {
  const art = approvedArt(slug, approved);
  if (!art?.banner) return;
  const file = (cut: string, type: string) =>
    files[`../catalog/banners/${art.name}-banner-${cut}.${type}`] ?? "";
  const webp = file("1920", "webp");
  return {
    avif: file("1920", "avif"),
    webp,
    src: webp,
    phone: { avif: file("phone", "avif"), webp: file("phone", "webp") },
  };
}

type GamePictures = {
  /** The canvas's short name, used in the h1 and the collage labels. */
  short: string;
  collage: string;
  sell: string;
  services?: Partial<Record<ServiceKind, string>>;
};

/** The board's pictures per game (the canvas Main board, version 1797153248-209e). */
export const gamePictures: Readonly<Record<string, GamePictures>> = {
  "mobile-legends": {
    short: "MLBB",
    collage: "mlbb-kagura-official-wallpaper",
    sell: "mlbb-alucard-dark-armour",
    services: {
      boost: "mlbb-lunox-divine-goddess",
      shop: "mlbb-pharsa-empress-phoenix",
      accounts: "mlbb-gusion-night-owl",
      news: "mlbb-ling-serene-plume",
    },
  },
  "dota-2": { short: "Dota 2", collage: "dota-kez", sell: "dota-muerta" },
  "league-of-legends": {
    short: "LoL",
    collage: "lol-genesis-nightbringer-yasuo",
    sell: "lol-classic-champions-key-art",
  },
  valorant: {
    short: "VALORANT",
    collage: "valorant-veto",
    sell: "valorant-hush",
  },
  "wild-rift": {
    short: "Wild Rift",
    collage: "wildrift-syndra-skin",
    sell: "wildrift-kayn-skin",
  },
  "world-of-warcraft": {
    short: "WoW",
    collage: "wow-echoes-of-the-worldcore-key-art",
    sell: "wow-kaelthas-kiljaeden-sunwell",
  },
};

export function picturesFor(slug: string): GamePictures | undefined {
  // eslint-disable-next-line security/detect-object-injection -- Own-property lookup in a fixed registry.
  return Object.hasOwn(gamePictures, slug) ? gamePictures[slug] : undefined;
}
