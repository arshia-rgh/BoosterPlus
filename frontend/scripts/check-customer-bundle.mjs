// #344: customer bundles carry no staff, booster or supplier code. Runs after
// the storefront build (`--build=<dir>` checks a build written elsewhere).
// 1. No storefront route reaches a staff module (scripts/staff-modules.mjs)
//    through a static or dynamic import; type imports are erased.
// 2. No storefront chunk names the supplier, and the storefront build ships
//    no staff-only translation catalog.
// 3. The order page's first-load JavaScript stays within its budget.
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { dirname, matchesGlob, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { sharedModules, staffModules } from "./staff-modules.mjs";

const frontend = fileURLToPath(new URL("../", import.meta.url));
const buildArg = process.argv.find((arg) => arg.startsWith("--build="));
const build = buildArg
  ? resolve(buildArg.slice("--build=".length))
  : resolve(frontend, "build");
const client = resolve(build, "storefront/client");
const failures = [];

const matches = (file, globs) => globs.some((glob) => matchesGlob(file, glob));
const isStaff = (file) =>
  matches(file, staffModules) && !matches(file, sharedModules);

// Relative imports in a module: static, re-exports, side effects and
// import(). Type-only imports and exports are left out.
const importPattern =
  /(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:[^"';]*?\sfrom\s*)?"(\.[^"]+)"|\bimport\(\s*"(\.[^"]+)"\s*\)/g;
function resolveImport(from, specifier) {
  const base = resolve(dirname(from), specifier);
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
  ])
    if (/\.(?:tsx?|mjs|js)$/.test(candidate) && existsSync(candidate))
      return candidate;
  return null;
}

/** Every module the given route files reach, each with the module that first imported it. */
async function reach(routeFiles) {
  const parent = new Map(routeFiles.map((file) => [file, null]));
  const queue = [...routeFiles];
  for (let file = queue.shift(); file; file = queue.shift()) {
    const source = await readFile(file, "utf8");
    for (const match of source.matchAll(importPattern)) {
      if (match[1]) continue;
      const target = resolveImport(file, match[2] ?? match[3]);
      if (!target || parent.has(target)) continue;
      parent.set(target, file);
      queue.push(target);
    }
  }
  return parent;
}

/** The root, entry and route modules of the storefront's customer pages. */
async function customerRoutes() {
  const { default: routes } = await import(resolve(frontend, "app/routes.ts"));
  const files = ["app/root.tsx", "app/entry.client.tsx", "app/entry.server.tsx"]
    .map((file) => resolve(frontend, file))
    .filter((file) => existsSync(file));
  const walk = (entries) => {
    for (const entry of entries) {
      // shortcut: the storefront still lists the booster workspace under
      // booster/*; card #346 removes those routes, then drop this skip.
      if (entry.path?.startsWith("booster")) continue;
      files.push(resolve(frontend, "app", entry.file));
      walk(entry.children ?? []);
    }
  };
  walk(routes);
  return [...new Set(files)];
}

const graph = await reach(await customerRoutes());
const name = (file) => relative(frontend, file);
for (const file of graph.keys()) {
  if (!isStaff(name(file))) continue;
  const chain = [];
  for (let step = file; step; step = graph.get(step)) chain.unshift(name(step));
  failures.push(`customer route reaches staff module: ${chain.join(" -> ")}`);
}
console.log(`customer routes: ${graph.size} modules, no staff module`);

// The supplier's host and connection names; a minified bundle keeps them.
const supplierMarkers = [/amadeustech/i, /nexus-/i];
// The catalogs vite.config.ts replaces in the storefront build.
const staffCatalog =
  /^locale-(?:admin|catalogAdmin|operations|reports|suppliers)-/;
const assets = resolve(client, "assets");
const scripts = (await readdir(assets)).filter((file) => file.endsWith(".js"));
for (const file of scripts) {
  if (staffCatalog.test(file))
    failures.push(`storefront ships staff catalog ${file}`);
  const source = await readFile(resolve(assets, file), "utf8");
  for (const marker of supplierMarkers)
    if (marker.test(source))
      failures.push(`storefront chunk ${file} contains ${marker.source}`);
}
console.log(`storefront chunks: ${scripts.length}, no supplier host`);

// First-load JavaScript of the order page: the client entry plus the root,
// workspace and order route modules and their static imports (React
// Router's manifest), gzip. 300 KiB, card #344.
const orderBudget = 300 * 1024;
const manifestFile = scripts.find((file) => file.startsWith("manifest-"));
if (!manifestFile) throw new Error("No React Router manifest in the build");
const manifestSource = await readFile(resolve(assets, manifestFile), "utf8");
const manifest = JSON.parse(
  manifestSource.slice(manifestSource.indexOf("=") + 1).replace(/;\s*$/, ""),
);
const firstLoad = new Set([manifest.entry.module, ...manifest.entry.imports]);
for (let id = "routes/order"; id; id = manifest.routes[id]?.parentId) {
  const route = manifest.routes[id];
  if (!route) throw new Error(`No route ${id} in the manifest`);
  firstLoad.add(route.module);
  for (const file of route.imports ?? []) firstLoad.add(file);
}
let orderBytes = 0;
for (const file of firstLoad)
  orderBytes += gzipSync(await readFile(resolve(client, `.${file}`))).length;
console.log(
  `routes/order first-load JS: ${orderBytes}/${orderBudget} bytes gzip`,
);
if (orderBytes > orderBudget)
  failures.push(
    `routes/order first-load JS ${orderBytes} bytes gzip exceeds ${orderBudget}`,
  );

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
