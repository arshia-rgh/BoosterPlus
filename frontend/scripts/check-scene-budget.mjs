// Scene budgets (threejs-experience-spec §15.1, §15.5). Run after the
// storefront build; the admin and booster boundary runs after their builds
// when those outputs exist. Targets come from the specification and are not
// to be raised to make a build pass (§15.4).
import { readdir, readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { gzipSync } from "node:zlib";

const root = new URL("../build/", import.meta.url);
const assets = new URL("storefront/client/assets/", root);
const files = await readdir(assets);
const kib = 1024;
const failures = [];
const gz = async (name) =>
  gzipSync(await readFile(new URL(name, assets))).byteLength;
const check = (label, size, limit) => {
  console.log(`${label}: ${size}/${limit} bytes`);
  if (size > limit) failures.push(`${label}: ${size} bytes exceeds ${limit}`);
};
const one = (pattern, label) => {
  const matches = files.filter((name) => pattern.test(name));
  if (matches.length !== 1)
    throw new Error(`Expected one built chunk for ${label}`);
  return matches[0];
};

// Static imports of a chunk, transitively (the chunk graph Vite emits).
async function graph(entry, seen = new Set()) {
  if (seen.has(entry)) return seen;
  seen.add(entry);
  const source = await readFile(new URL(entry, assets), "utf8");
  for (const match of source.matchAll(/(?:from|import)\s*"\.\/([^"]+\.js)"/g))
    await graph(match[1], seen);
  return seen;
}

const three = one(/^three\.module-.*\.js$/, "three");
// three r18x ships as three.module + three.core; Rollup emits the core as
// its own chunk when a scene imports only core classes. Both are the
// runtime, never world-family bytes.
const threeCore = files.filter((name) => /^three\.core-.*\.js$/.test(name));
if (threeCore.length > 1) throw new Error("Expected at most one three.core");
const runtime = new Set([three, ...threeCore]);
const host = one(/^host-.*\.js$/, "scene host");
let runtimeSize = await gz(host);
for (const chunk of runtime) runtimeSize += await gz(chunk);
check("Shared runtime: three + host (gzip)", runtimeSize, 150 * 1000);

const scenes = files.filter((name) => /^scene-[a-z]+-.*\.js$/.test(name));
if (scenes.length !== 5)
  throw new Error(`Expected five scene chunks, found ${scenes.length}`);
// Chunks every page already loads (entry, root and their imports) are not
// scene bytes, even when a scene chunk also imports them.
const initial = new Set();
for (const entry of files.filter((name) =>
  /^(entry\.client|root)-.*\.js$/.test(name),
))
  for (const chunk of await graph(entry)) initial.add(chunk);
const world = new Set();
for (const scene of scenes) {
  check(
    `Scene ${scene.replace(/-[^-]+\.js$/, "")} (gzip)`,
    await gz(scene),
    20 * 1000,
  );
  for (const chunk of await graph(scene))
    if (
      chunk !== scene &&
      !runtime.has(chunk) &&
      chunk !== host &&
      !scenes.includes(chunk)
    )
      world.add(chunk);
}
// The world family: every chunk the scenes share besides three and the host.
let worldSize = 0;
for (const chunk of world) worldSize += await gz(chunk);
check(
  `World family [${[...world].map((name) => name.replace(/-[^-]+\.js$/, "")).join(", ")}] (gzip)`,
  worldSize,
  25 * 1000,
);
check("Scene gate (gzip)", await gz(one(/^gate-.*\.js$/, "gate")), 2 * kib);

// Textures and posters (bytes on disk, §15.1). Scene posters and the
// owner-selected preview pictures live outside public/ (preview-public/):
// they are copied only into VITE_3D_PREVIEW=1 builds.
const pub = new URL("../public/artwork/scenes/", import.meta.url);
const preview = new URL("../preview-public/artwork/scenes/", import.meta.url);
for (const [name, limit, base] of [
  ["plate-mlbb-960.avif", 60 * 1000, pub],
  ["plate-mlbb-480.avif", 30 * 1000, pub],
  ["ranks-128-tokens.webp", 45 * 1000, pub],
  // The hero aperture is 5 of 12 columns: its widest poster is 1200 w.
  ["posters/hero-mlbb-1200.avif", 110 * 1000, preview],
  ["posters/hero-mlbb-768.avif", 45 * 1000, preview],
  ["posters/hub-mlbb-1680.avif", 110 * 1000, preview],
  ["posters/hub-mlbb-768.avif", 45 * 1000, preview],
  ["preview/main-2048.avif", 60 * 1000, preview],
  ["preview/main-1280.avif", 60 * 1000, preview],
  ["preview/climb-640.avif", 40 * 1000, preview],
]) {
  const url = new URL(name, base);
  if (!existsSync(url)) failures.push(`Missing ${name}`);
  else check(name, (await stat(url)).size, limit);
}
for (const name of await readdir(new URL("posters/", preview))) {
  const match = /^(story|chapter|moment|item)-.*-(768|1200)\.avif$/.exec(name);
  if (match)
    check(
      `posters/${name}`,
      (await stat(new URL(`posters/${name}`, preview))).size,
      match[2] === "768" ? 35 * 1000 : 60 * 1000,
    );
}
for (const name of await readdir(new URL("preview/", preview)))
  if (name.endsWith(".avif"))
    check(
      `preview/${name}`,
      (await stat(new URL(`preview/${name}`, preview))).size,
      60 * 1000,
    );

// Diorama layers (far, mid, near), 1600 w and the Retina 2560 w cuts alike.
for (const name of await readdir(new URL("preview/layers/", preview)))
  if (name.endsWith(".avif"))
    check(
      `preview/layers/${name}`,
      (await stat(new URL(`preview/layers/${name}`, preview))).size,
      60 * 1000,
    );

// The 3D experience ships in the storefront only (owner decision of
// 14 November 2026); the staff builds never carry its pictures or posters.
for (const app of ["admin", "booster"]) {
  for (const dir of ["artwork/scenes/preview", "artwork/scenes/posters"]) {
    if (existsSync(new URL(`${app}/client/${dir}/`, root)))
      failures.push(`${app} build contains scene pictures ${dir}`);
  }
}
for (const dir of ["artwork/scenes/preview", "artwork/scenes/posters"])
  if (!existsSync(new URL(`storefront/client/${dir}/`, root)))
    failures.push(`storefront build is missing ${dir}`);

// §15.5: no Three.js and no app/scenes module in the booster or admin builds.
// `--boundary` (after all three builds) requires fresh admin and booster
// output; without it (the storefront build) the boundary is not checked.
const boundary = process.argv.includes("--boundary");
for (const app of boundary ? ["admin", "booster"] : []) {
  const dir = new URL(`${app}/client/assets/`, root);
  if (!existsSync(dir)) {
    failures.push(`${app} build is missing: run the full build first`);
    continue;
  }
  for (const name of await readdir(dir)) {
    if (!name.endsWith(".js")) continue;
    if (
      /^(three|host|scene-|gate-|climb-|rig-|objects-|motion-|stage-|poster-|ascent-stage-|moment-(wiring|region|state))/.test(
        name,
      )
    )
      failures.push(`${app} bundle contains scene chunk ${name}`);
    const source = await readFile(new URL(name, dir), "utf8");
    // String constants that survive minification, one per scene module
    // family: renderer, gate/models, moment flags, the scene asset paths.
    for (const marker of [
      "WebGLRenderer",
      "playora.scenes",
      "__playoraScenes",
      "playora.moment.",
      "/artwork/scenes/",
      "stage-canvas",
    ])
      if (source.includes(marker))
        failures.push(`${app} bundle ${name} contains ${marker}`);
  }
  console.log(`${app} bundle: no scene code`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
