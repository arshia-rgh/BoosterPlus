import { readdir, readFile, stat } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const assets = new URL("../build/storefront/client/assets/", import.meta.url);
const files = await readdir(assets);
for (const [pattern, limit, label] of [
  [/^home-.*\.js$/, 12 * 1024, "Homepage JavaScript (gzip)"],
  [/^home-.*\.css$/, 8 * 1024, "Homepage CSS (gzip)"],
  // Owner decision 31 October 2026: 6 KiB (was 4 KiB; 4,085 bytes used).
  // Owner decision D7 (12 November 2026): may rise to 9 KiB only when
  // measurement shows the Direction C token layer needs it. Measured at
  // redesign M1: tokens ~1.8 KB + base ~1.3 KB gzip are new, mandatory
  // foundation; the sheet was 6,908 bytes with them. Any increase above
  // 9 KiB needs another owner decision.
  [/^root-.*\.css$/, 9 * 1024, "Shared CSS (gzip)"],
]) {
  const matches = files.filter((name) => pattern.test(name));
  if (matches.length !== 1)
    throw new Error(`Expected one built asset for ${label}`);
  const size = gzipSync(await readFile(new URL(matches[0], assets))).byteLength;
  if (size > limit) throw new Error(`${label}: ${size} bytes exceeds ${limit}`);
  console.log(`${label}: ${size}/${limit} bytes`);
}
// Card #456 (O1(f)): each game's homepage tool is its own chunk, never
// home-*. Generic ceilings, with per-file overrides measured per game card.
// tool-mobile-legends measured 3,027 bytes at card #456: no override.
// Keys name the file kind too, so a JS override never loosens the CSS ceiling.
const toolOverrides = new Map(
  /** @type {[string, number][]} */ ([
    // Owner approval, 12 December 2026 (card #150): imported chunk hash names alone pushed it past 4,096.
    ["tool-league-of-legends.js", 4352],
  ]),
);
for (const name of files.filter((file) => /^tool-.*\.(js|css)$/.test(file))) {
  const stem = name.replace(/-[\w-]{8}\.(js|css)$/, "");
  const css = name.endsWith(".css");
  const limit =
    toolOverrides.get(stem + (css ? ".css" : ".js")) ?? (css ? 2 : 4) * 1024;
  const size = gzipSync(await readFile(new URL(name, assets))).byteLength;
  if (size > limit)
    throw new Error(`Homepage tool ${name}: ${size} bytes exceeds ${limit}`);
  console.log(`Homepage tool ${name} (gzip): ${size}/${limit} bytes`);
}
// The World depth island (D4) is superseded by the shared scene stage
// (threejs-experience-spec §17.1): its hook is removed, so no island chunk is
// built. Scene chunks, posters and textures are checked by
// check-scene-budget.mjs.
// D-3D-1: the MLBB depth map is approved for local work and preview only,
// and the released scenes do not use it, so no build may publish it.
if (files.some((name) => /^mlbb-depth-768-.*\.jpg$/.test(name)))
  throw new Error("Build contains the preview-only MLBB depth map");
console.log("MLBB depth map: not published");
// §11.3: the delivered hero (AVIF, then WebP) stays under 180 KB; the JPEG
// fallback keeps its own ceiling. The hero shows the live game's bundled art
// (04 §2.2), served by GameArtSources.
for (const [name, limit] of [
  ["game-mlbb-1536.avif", 180000],
  ["game-mlbb-640.avif", 90000],
  ["game-mlbb-1536.webp", 180000],
  ["game-mlbb-640.webp", 90000],
  ["game-mlbb-1536.jpg", 400000],
  ["game-mlbb-640.jpg", 120000],
  // P-4: the homepage portal's picture, under the same ceilings.
  ["../artwork/portal/mlbb-climb-960.avif", 180000],
  ["../artwork/portal/mlbb-climb-960.webp", 180000],
  ["../artwork/portal/mlbb-climb-480.avif", 90000],
  ["../artwork/portal/mlbb-climb-480.webp", 90000],
  // The four service-row pictures, cut for their 96 × 72 plate.
  ...["accounts", "boosting", "shop", "news"].flatMap((name) =>
    ["avif", "webp"].flatMap((type) => [
      [`../artwork/service-cards/${name}-card-240.${type}`, 15000],
      [`../artwork/service-cards/${name}-card-480.${type}`, 40000],
    ]),
  ),
]) {
  const path = fileURLToPath(
    new URL(`../public/catalog-assets/${name}`, import.meta.url),
  );
  const { size } = await stat(path);
  if (size > limit)
    throw new Error(`Hero artwork ${name} exceeds ${limit} bytes`);
  console.log(`Hero artwork ${name}: ${size}/${limit} bytes`);
}

// Card #374: every file of the game art kit (app/catalog/game-art.json),
// approved or not, under its export's ceiling. A game card adds its files
// and its kit record; it needs no line here.
const kit = JSON.parse(
  await readFile(new URL("../app/catalog/game-art.json", import.meta.url)),
);
for (const art of Object.values(kit)) {
  const files = [];
  const both = (path, limit) =>
    files.push([`${path}.avif`, limit], [`${path}.webp`, limit]);
  if (art.thumbnail) {
    both(`public/artwork/game-thumbs/${art.name}-thumb-160x90`, 10000);
    both(`public/artwork/game-thumbs/${art.name}-thumb-320x180`, 25000);
  }
  if (art.banner)
    for (const [width, limit] of [
      [640, 60000],
      [960, 90000],
      [1920, 180000],
    ])
      both(`app/catalog/banners/${art.name}-banner-${width}`, limit);
  // Card #525: each portal's smaller file under 90,000 and its larger under
  // 180,000, whatever its widths (LoL and VALORANT 960/1920, WoW 800/1600).
  if (art.portal?.ratio) {
    const [small, large] = art.portal.widths ?? [480, 960];
    both(`public/artwork/portal/${art.name}-${small}`, 90000);
    both(`public/artwork/portal/${art.name}-${large}`, 180000);
  }
  for (const [name, limit] of files) {
    const { size } = await stat(new URL(`../${name}`, import.meta.url));
    if (size > limit)
      throw new Error(`Game art ${name} exceeds ${limit} bytes`);
    console.log(`Game art ${name}: ${size}/${limit} bytes`);
  }
}

// Card #556: the canvas pictures (app/catalog/game-pictures.json), each width
// under the kit's ceiling for its size (960 at 90,000 and 1920 at 180,000).
const pictures = JSON.parse(
  await readFile(new URL("../app/catalog/game-pictures.json", import.meta.url)),
);
// The 2:3 phone bands (`portrait`) use the same ceilings by width.
const pictureFiles = Object.entries(pictures).flatMap(([stem, picture]) => [
  ...picture.widths.map((width) => [`${stem}-${width}`, width]),
  ...(picture.portrait?.widths ?? []).map((width) => [
    `${stem}-portrait-${width}`,
    width,
  ]),
]);
for (const [file, width] of pictureFiles) {
  const limit =
    width <= 480
      ? 40000
      : width <= 960
        ? 90000
        : width <= 1440
          ? 140000
          : 180000;
  for (const type of ["avif", "webp"]) {
    const name = `app/catalog/pictures/${file}.${type}`;
    const { size } = await stat(new URL(`../${name}`, import.meta.url));
    if (size > limit) throw new Error(`Picture ${name} exceeds ${limit}`);
    console.log(`Picture ${name}: ${size}/${limit} bytes`);
  }
}

const share = await stat(
  new URL("../public/brand/playora-share-v2.jpg", import.meta.url),
);
if (share.size > 500 * 1024)
  throw new Error("Social share image exceeds 500 KiB");
console.log(`Share image (metadata only): ${share.size}/${500 * 1024} bytes`);

// Direction C cascade (DESIGN §14): the minifier may drop the explicit
// `@layer` order statement, so the order of first appearance in the shared
// sheet must already be the intended one. Legacy CSS sits above base and
// below every new layer.
{
  const root = files.find((name) => /^root-.*\.css$/.test(name));
  const css = await readFile(new URL(root, assets), "utf8");
  const seen = [];
  for (const match of css.matchAll(/@layer ([a-z-]+)/g))
    if (!seen.includes(match[1])) seen.push(match[1]);
  const expected = [
    "reset",
    "tokens",
    "base",
    "legacy",
    "primitives",
    "patterns",
    "features",
    "overrides",
  ];
  const order = seen.filter((name) => expected.includes(name));
  if (order.join() !== expected.join())
    throw new Error(`Shared CSS layer order is ${order.join(", ")}`);
  console.log(`Shared CSS layer order: ${order.join(" < ")}`);
}
