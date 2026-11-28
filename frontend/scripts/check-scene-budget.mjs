// Scene budgets (threejs-experience-spec §15.1, §15.5). Run after the
// storefront build; the admin and booster boundary runs after their builds
// when those outputs exist. Targets come from the specification and are not
// to be raised to make a build pass (§15.4).
import { readdir, readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

// The build to check: frontend/build by default, or `--build=<dir>` for a
// build written elsewhere (the medallion review build has its own output
// folder, BT-10b, so the review servers' build is never touched).
const buildArg = process.argv.find((arg) => arg.startsWith("--build="));
const root = buildArg
  ? pathToFileURL(`${resolve(buildArg.slice("--build=".length))}/`)
  : new URL("../build/", import.meta.url);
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

// BT-10a (OA-1 (c), owner-approved; implementation-plan BT-10a): the story,
// portal, item and moment scenes and every poster are retired. BT-10b step 2
// (owner OA-2, 20 November 2026: "Ship 3D coins."): the endpoint medallions
// ship in every storefront build, so Three.js may appear only in the
// medallion chunks' graph, never in the initial page graph, within the
// existing shared-runtime limit and R-018's Three.js cap; and, D10, the
// medallions ship no file of their own (procedural coins whose face is the
// 2D emblem sheet the page already shows). Every earlier limit below is
// unchanged; a size limit applies whenever its file is still shipped.
// (`VITE_REVIEW_MEDALLIONS`, the side-by-side's review flag, no longer
// changes this check.)
// Three.js by name (its module and core chunks) or by content: strings that
// survive minification in every Three.js build.
const threeMarkers = ["WebGLRenderer", "__THREE__"];
const scripts = files.filter((name) => name.endsWith(".js"));
const threeChunks = [];
for (const name of scripts) {
  const source = await readFile(new URL(name, assets), "utf8");
  if (
    /^three\.(?:module|core)-/.test(name) ||
    threeMarkers.some((marker) => source.includes(marker))
  )
    threeChunks.push(name);
}
// Chunks every page already loads (entry, root and their imports).
const initial = new Set();
for (const entry of files.filter((name) =>
  /^(entry\.client|root)-.*\.js$/.test(name),
))
  for (const chunk of await graph(entry)) initial.add(chunk);

{
  // Retired scene module families still emitted, for the record only (the
  // lifecycle check fails any route that requests one). The gate is not
  // retired: the medallion loader reads the tier from it.
  const leftover = scripts.filter((name) =>
    /^(host|scene-[a-z]+|rig|objects|motion|stage|ascent-stage|moment-wiring)-[A-Za-z0-9_-]{8}\.js$/.test(
      name,
    ),
  );
  if (leftover.length)
    console.log(`Retired scene chunks still emitted: ${leftover.join(", ")}`);
}
{
  const medallion = scripts.filter((name) => /^medallion-/.test(name));
  if (!medallion.length)
    failures.push("storefront build has no medallion chunk");
  const reachable = new Set();
  for (const chunk of medallion)
    for (const name of await graph(chunk)) reachable.add(name);
  if (!threeChunks.length)
    failures.push("storefront build has no Three.js chunk for the medallions");
  for (const name of threeChunks) {
    if (!reachable.has(name))
      failures.push(`Three.js outside the medallion chunks: ${name}`);
    if (initial.has(name))
      failures.push(`Three.js in the initial page graph: ${name}`);
  }
  let threeSize = 0;
  for (const name of threeChunks) threeSize += await gz(name);
  // The existing shared-runtime limit, now Three.js plus the medallion
  // chunks that carry it; and R-018's Three.js cap.
  let runtimeSize = threeSize;
  for (const name of medallion)
    if (!threeChunks.includes(name)) runtimeSize += await gz(name);
  check("Shared runtime: three + medallion (gzip)", runtimeSize, 150 * 1000);
  check("Three.js (gzip, R-018)", threeSize, 130 * 1000);
  // D10 (60 KB per medallion, 600 KB in total, first view ≤ 130 KB) caps
  // medallion files. A coin's face is the 2D emblem sheet the page already
  // loaded (the endpoint <img> currentSrc), except a box drawn larger than
  // the sheet's cell (the 160 px home pair and rank-up coins, build 27): it
  // loads its family's own 320 px face, `face-320-v2-<family>.webp`. The
  // scene's chunks (those carrying Three.js, and any other medallion chunk
  // but the 2D slot and the loader) may name that face file and no other
  // image or model file.
  const faceTemplate = "`/artwork/mlbb-ranks/face-320-v2-${";
  let faceNamed = false;
  const sceneChunks = new Set([
    ...threeChunks,
    ...medallion.filter((name) => !/^medallion-(?:slot|loader)-/.test(name)),
  ]);
  for (const name of sceneChunks) {
    const source = await readFile(new URL(name, assets), "utf8");
    for (const match of source.matchAll(
      /["'`][^"'`]*\.(?:avif|webp|png|jpe?g|ktx2|glb|gltf|hdr|exr)["'`]/g,
    )) {
      if (
        /^`\/artwork\/mlbb-ranks\/face-320-v2-\$\{\w+\}\.webp`$/.test(match[0])
      )
        faceNamed = true;
      else failures.push(`medallion chunk ${name} names a file: ${match[0]}`);
    }
  }
  if (faceNamed) {
    // The faces as served (WebP is sent as is, not compressed again). A view
    // downloads at most two faces (a pair, or a rank-up's start and goal), so
    // the first view's worst case is the two largest.
    const faceDir = new URL("storefront/client/artwork/mlbb-ranks/", root);
    const faces = (await readdir(faceDir)).filter((name) =>
      /^face-320-v2-[a-z]+\.webp$/.test(name),
    );
    if (faces.length !== 10)
      failures.push(
        `D10: expected 10 face files, found ${String(faces.length)}`,
      );
    const sizes = [];
    for (const name of faces) {
      const size = (await stat(new URL(name, faceDir))).size;
      sizes.push(size);
      check(`D10 face ${name}`, size, 60 * 1000);
    }
    sizes.sort((a, b) => b - a);
    check(
      "D10 faces, all ten",
      sizes.reduce((sum, size) => sum + size, 0),
      600 * 1000,
    );
    check(
      "D10 first view (two largest faces)",
      (sizes[0] ?? 0) + (sizes[1] ?? 0),
      130 * 1000,
    );
  } else console.log(`D10: no face file named (expected ${faceTemplate}…)`);
}

// The earlier per-chunk limits, applied to any retired scene chunk a build
// still emits: each scene module, the world family the scenes share and the
// gate. A normal build emits none of them once nothing imports a Stage.
const scenes = scripts.filter((name) => /^scene-[a-z]+-.*\.js$/.test(name));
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
      !threeChunks.includes(chunk) &&
      !/^host-/.test(chunk) &&
      !scenes.includes(chunk) &&
      !initial.has(chunk)
    )
      world.add(chunk);
}
if (scenes.length) {
  let worldSize = 0;
  for (const chunk of world) worldSize += await gz(chunk);
  check(
    `World family [${[...world].map((name) => name.replace(/-[^-]+\.js$/, "")).join(", ")}] (gzip)`,
    worldSize,
    25 * 1000,
  );
}
if (scripts.some((name) => /^gate-.*\.js$/.test(name)))
  check("Scene gate (gzip)", await gz(one(/^gate-.*\.js$/, "gate")), 2 * kib);

// Textures and posters (bytes on disk, §15.1). The rank token atlas and the
// plates stay in public/; the posters and preview pictures (preview-public/)
// are checked only while a build still ships them.
const pub = new URL("../public/artwork/scenes/", import.meta.url);
const preview = new URL("../preview-public/artwork/scenes/", import.meta.url);
const shipped = ["artwork/scenes/preview", "artwork/scenes/posters"].some(
  (dir) => existsSync(new URL(`storefront/client/${dir}/`, root)),
);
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
  if (base === preview && !shipped) continue;
  const url = new URL(name, base);
  if (!existsSync(url)) failures.push(`Missing ${name}`);
  else check(name, (await stat(url)).size, limit);
}
if (shipped) {
  console.log("Storefront build still ships the retired posters and pictures");
  for (const name of await readdir(new URL("posters/", preview))) {
    const match = /^(story|chapter|moment|item)-.*-(768|1200)\.avif$/.exec(
      name,
    );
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
} else console.log("Storefront build ships no posters or preview pictures");

// The staff builds never carry the scene pictures or posters (unchanged).
for (const app of ["admin", "booster"]) {
  for (const dir of ["artwork/scenes/preview", "artwork/scenes/posters"]) {
    if (existsSync(new URL(`${app}/client/${dir}/`, root)))
      failures.push(`${app} build contains scene pictures ${dir}`);
  }
}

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
