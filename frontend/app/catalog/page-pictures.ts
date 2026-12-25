import { approvedArt } from "./game-art";
import type { ServiceKind } from "./public-discovery";

/**
 * The game pages' pictures (card #560), exactly the canvas boards': the
 * game band behind the hub and section headers, the hub's four service
 * cards, the custom-boost card and the Games collage (card #556 exports).
 * Only the widths the pages draw are imported. Every picture shows only
 * while its game's kit art is approved (card #374).
 */
const files = import.meta.glob<string>(
  [
    "./banners/*-banner-{640,960,1920,hub}.{avif,webp}",
    "./pictures/mlbb-granger-legend-{960,1920}.{avif,webp}",
    // The custom-boost card is 1248 px wide at 1440 (impeccable P2-4).
    "./pictures/mlbb-lunox-divine-goddess-{1440,1920}.{avif,webp}",
    "./pictures/{mlbb-lunox-divine-goddess,mlbb-pharsa-empress-phoenix,mlbb-gusion-night-owl,mlbb-ling-serene-plume,dota-muerta,lol-classic-champions-key-art,valorant-hush,wildrift-kayn-skin,wow-kaelthas-kiljaeden-sunwell}-{480,960}.{avif,webp}",
  ],
  { eager: true, query: "?url", import: "default" },
);

export type Sources = { avif: string; webp: string; src: string };

// shortcut: a copy of home/pictures.ts pictureSources over this glob; share
// it when home's JS budget has room for the extra module.
function sources(
  dir: string,
  stem: string,
  without?: number,
): Sources | undefined {
  const found = Object.entries(files)
    .flatMap(([path, url]) => {
      const match = /\/([a-z0-9-]+)-(\d+)\.(avif|webp)$/.exec(path);
      return path.startsWith(`./${dir}/`) &&
        match?.[1] === stem &&
        Number(match[2]) !== without
        ? [{ url, width: Number(match[2]), avif: match[3] === "avif" }]
        : [];
    })
    .sort((a, b) => a.width - b.width);
  const set = (avif: boolean) =>
    found
      .filter((item) => item.avif === avif)
      .map((item) => `${item.url} ${String(item.width)}w`)
      .join(", ");
  const src = found.filter((item) => !item.avif).at(-1)?.url;
  return src ? { avif: set(true), webp: set(false), src } : undefined;
}

/** The band's picture: Mobile Legends' canvas picture, else the game's banner.
 * 640 px is too soft for a band, and a row keeps its own two widths. `hub` is
 * the slice a phone sees in the hub's tall band, cut at the band's own x
 * position in game-band.css (#1118). */
export function bandPicture(
  slug: string,
  approved: boolean | undefined,
): (Sources & { hub: Omit<Sources, "src"> }) | undefined {
  const art = approvedArt(slug, approved);
  if (!art) return;
  const picture =
    slug === "mobile-legends"
      ? sources("pictures", "mlbb-granger-legend")
      : art.banner
        ? sources("banners", `${art.name}-banner`, 640)
        : undefined;
  const hub = (type: string) =>
    files[`./banners/${art.name}-banner-hub.${type}`] ?? "";
  return (
    picture && { ...picture, hub: { avif: hub("avif"), webp: hub("webp") } }
  );
}

/** A game row's 16:9 picture on /games: the game's banner (canvas "art"). */
export function rowPicture(slug: string, approved: boolean | undefined) {
  const art = approvedArt(slug, approved);
  return art?.banner
    ? sources("banners", `${art.name}-banner`, 960)
    : undefined;
}

/** The Games collage: each game's picture and the canvas's short label. */
const collage: Readonly<Record<string, { stem: string; short: string }>> = {
  "mobile-legends": { stem: "mlbb-lunox-divine-goddess", short: "MLBB" },
  "dota-2": { stem: "dota-muerta", short: "Dota 2" },
  "league-of-legends": { stem: "lol-classic-champions-key-art", short: "LoL" },
  valorant: { stem: "valorant-hush", short: "VALORANT" },
  "wild-rift": { stem: "wildrift-kayn-skin", short: "Wild Rift" },
  "world-of-warcraft": {
    stem: "wow-kaelthas-kiljaeden-sunwell",
    short: "WoW",
  },
};

/** The Games page collage tile of a game: its label always, its picture
 * only while the art is approved (home's rule, card #559). */
export function collageTile(slug: string, approved: boolean | undefined) {
  // eslint-disable-next-line security/detect-object-injection -- checked with hasOwn.
  const tile = Object.hasOwn(collage, slug) ? collage[slug] : undefined;
  if (!tile) return;
  return {
    short: tile.short,
    sources: approvedArt(slug, approved)
      ? sources("pictures", tile.stem)
      : undefined,
  };
}

const services: Partial<Record<ServiceKind, string>> = {
  boost: "mlbb-lunox-divine-goddess",
  shop: "mlbb-pharsa-empress-phoenix",
  accounts: "mlbb-gusion-night-owl",
  news: "mlbb-ling-serene-plume",
};

/** A hub service card's picture; the canvas draws Mobile Legends' only. */
export function servicePicture(
  slug: string,
  approved: boolean | undefined,
  service: ServiceKind,
) {
  // eslint-disable-next-line security/detect-object-injection -- closed key.
  const stem = slug === "mobile-legends" ? services[service] : undefined;
  return stem && approvedArt(slug, approved)
    ? sources("pictures", stem)
    : undefined;
}
