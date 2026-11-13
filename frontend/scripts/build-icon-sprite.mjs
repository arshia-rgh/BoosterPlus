// Builds app/ui/icons.svg from Phosphor Icons (MIT), Regular weight; a name
// ending in -fill (review stars, DESIGN §6.7) comes from the Fill weight.
// Usage: node scripts/build-icon-sprite.mjs <phosphor-core>/assets/regular
// The icon list is app/ui/icon-names.json; add a name there, then rerun.
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Pass the Phosphor assets/regular directory");
const names = JSON.parse(
  await readFile(new URL("../app/ui/icon-names.json", import.meta.url), "utf8"),
);
const symbols = [];
for (const name of names) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Bad icon name ${name}`);
  const file = name.endsWith("-fill")
    ? join(source, "..", "fill", `${name}.svg`)
    : join(source, `${name}.svg`);
  const svg = await readFile(file, "utf8");
  const body = svg
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .trim()
    // Whole units on the 256 grid: at the largest icon size (24 px) a unit is
    // 0.094 px, so rounding moves a point by under 0.05 px. Keeps the sprite
    // within its 25 KB budget (DESIGN §6.10).
    // Numbers may run together ("1.5.5" is 1.5 then .5): when one ends right
    // where the next begins, a comma keeps them apart after rounding.
    .replace(/\d*\.\d+|\d+/g, (n, at, all) => {
      const value = String(Math.round(Number(n)));
      return at > 0 && /[\d.]/.test(all.charAt(at - 1)) ? `,${value}` : value;
    });
  symbols.push(`<symbol id="${name}" viewBox="0 0 256 256">${body}</symbol>`);
}
const sprite = `<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor"><!-- Phosphor Icons, MIT licence, (c) 2023 Phosphor Icons -->${symbols.join("")}</svg>\n`;
await writeFile(new URL("../app/ui/icons.svg", import.meta.url), sprite);
console.log(`icons.svg: ${names.length} icons, ${sprite.length} bytes`);
if (sprite.length >= 25 * 1024)
  throw new Error("icons.svg is over its 25 KB budget (DESIGN §6.10)");
