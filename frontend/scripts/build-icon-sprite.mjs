// Builds app/ui/icons.svg from app/ui/icon-sources.json: 24 px stroke icons,
// 1.8 px, round caps and joins, in currentColor (DESIGN.md). A name ending in
// -fill (review stars, DESIGN §6.7) is filled, with the board's 1.6 outline.
// Usage: node scripts/build-icon-sprite.mjs
// The icon list is app/ui/icon-names.json; add a name there and its markup to
// icon-sources.json, then rerun.
import { readFile, writeFile } from "node:fs/promises";

const read = async (file) =>
  JSON.parse(await readFile(new URL(file, import.meta.url), "utf8"));
const names = await read("../app/ui/icon-names.json");
const { icons } = await read("../app/ui/icon-sources.json");
const extra = Object.keys(icons).filter((name) => !names.includes(name));
if (extra.length) throw new Error(`Not in icon-names.json: ${extra}`);
const symbols = names.map((name) => {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Bad icon name ${name}`);
  if (!icons[name]) throw new Error(`No source for icon ${name}`);
  // On each symbol, not the outer <svg>: a <use> instance only inherits from
  // the symbol it clones.
  const paint = name.endsWith("-fill")
    ? 'fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"'
    : 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  return `<symbol id="${name}" viewBox="0 0 24 24" ${paint}>${icons[name]}</symbol>`;
});
const sprite = `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("")}</svg>\n`;
console.log(`icons.svg: ${names.length} icons, ${sprite.length} bytes`);
if (sprite.length >= 25 * 1024)
  throw new Error("icons.svg is over its 25 KB budget (DESIGN §6.10)");
await writeFile(new URL("../app/ui/icons.svg", import.meta.url), sprite);
