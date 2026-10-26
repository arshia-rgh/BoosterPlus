// Seeded synthetic catalog data (LT_CATALOG_FILE, written by seed/seed.mjs).
// Contains IDs/slugs only, never secrets. Format (version 1):
// {
//   "version": 1, "marker": "<LT_ENV_MARKER>",
//   "games": [{ "slug", "id", "published": true, "services": [{"key","path"}],
//               "packages": [{"key","path","id"}], "estimates": [{"service","answers":{...}}],
//               "shop": true, "accounts": true, "news": true }],
//   "shop_products": [{ "game", "id", "kind": "manual"|"supplier", "pool": "load"|"race" }],
//   "listings": [{ "game", "id", "pool": "load"|"race" }],
//   "news": [{ "game", "slug" }], "wanted": [{ "game", "id" }],
//   "artwork": [{ "id", "variant" }],
//   "account_images": [{ "listing", "slot" }],
//   "conversations": [{ "id", "customer" }],
//   "chat_forms": [{ "conversation", "form", "customer" }],
//   "pools": { "<pool name>": [{ "id", "customer", ...extra }] },
//   "payment_policy": { "id", "version" } | null,
//   "supplier_connection": "<id>" | null
// }
// config/pools.json links the authoritative plans, recipes and fixture factories.
import { SharedArray } from "k6/data";
import crypto from "k6/crypto";
import exec from "k6/execution";
import { CFG, envNumber } from "./config.js";
import { poolExhausted, skipped } from "./metrics.js";

const EMPTY = {
  version: 1,
  games: [],
  shop_products: [],
  listings: [],
  news: [],
  wanted: [],
  artwork: [],
  account_images: [],
  conversations: [],
  chat_forms: [],
  pools: {},
  payment_policy: null,
  supplier_connection: null,
};

// The manifest is deliberately small. Each fixture is an independent shared
// array element; no iteration copies the complete seeded population.
const catalogArray = new SharedArray("lt-catalog-metadata", () => {
  if (!CFG.poolManifestFile) throw new Error("Guarded split catalog manifest is required");
  const parsed = JSON.parse(open(CFG.poolManifestFile));
  if (parsed.version !== 1 || parsed.marker !== __ENV.LT_ENV_MARKER)
    throw new Error("Split catalog belongs to a different environment");
  if (!/^[a-f0-9]{64}$/.test(parsed.source_catalog_sha256 ?? "")) throw new Error("Split catalog lacks source binding");
  return [parsed];
});
const metadata = catalogArray[0];
const pools = {};
for (const [name, descriptor] of Object.entries(metadata.pools)) {
  if (!/^[a-z][a-z0-9_]{0,79}$/.test(name) || descriptor.path !== `${CFG.dataDir}/pools/${name}.json`)
    throw new Error("Split pool path is not canonical");
  pools[name] = new SharedArray(`lt-pool-${name}`, () => {
    const raw = open(descriptor.path);
    if (crypto.sha256(raw, "hex") !== descriptor.sha256) throw new Error("Split pool content changed");
    const parsed = JSON.parse(raw);
    if (
      parsed.version !== 1 ||
      parsed.marker !== __ENV.LT_ENV_MARKER ||
      !Array.isArray(parsed.items) ||
      parsed.items.length !== descriptor.count
    )
      throw new Error("Split pool binding mismatch");
    return parsed.items;
  });
}
/** Small catalog metadata, without full pool records. */
export function catalog() {
  return metadata;
}

/** @template T @param {T[]} items @returns {T|null} */
export function pick(items) {
  if (!items || items.length === 0) return null;
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Weighted choice: {"a": 70, "b": 30} -> "a" 70% of the time.
 * @param {Record<string, number>} weights
 */
export function weighted(weights) {
  const entries = Object.entries(weights).filter(([, weight]) => weight > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = Math.random() * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return key;
  }
  return entries[entries.length - 1][0];
}

/** Published synthetic games (never MLBB or other real catalog games). */
export function games() {
  return catalog().games.filter((game) => game.published);
}

let assignedOrdinal = null;
let assignedFlow = "";
export function setPoolOrdinal(value, flow = "") {
  assignedOrdinal = value;
  assignedFlow = flow;
}
export function allocation() {
  return { ordinal: assignedOrdinal, flow: assignedFlow };
}
const poolCursor = {};

/**
 * Next member of a seeded state pool, VU-partitioned so concurrent VUs do not
 * act on the same record. Missing or exhausted data fails the run.
 * @param {string} name
 * @param {string} flow
 */
export function poolMember(name, flow) {
  const pool = pools[name] ?? [];
  let vu = 0;
  let vus = 1;
  try {
    vu = exec.vu.idInTest - 1;
    vus = envNumber("LT_MAX_VUS", 0);
    if (vus < 1) throw new Error("Immutable LT_MAX_VUS is required");
  } catch (_error) {
    vu = 0;
  }
  const cursor = poolCursor[name] ?? 0;
  const index = assignedOrdinal === null ? vu + cursor * vus : assignedOrdinal;
  if (index >= pool.length) {
    poolExhausted.add(1, { pool: name, flow });
    throw new Error(`Required fixture pool ${name} exhausted`);
  }
  poolCursor[name] = cursor + 1;
  return pool[index];
}

/** Count a skipped step with a static reason. @param {string} flow @param {string} reason */
export function skip(flow, reason) {
  skipped.add(1, { flow, reason });
  throw new Error(`Required flow ${flow} was skipped: ${reason}`);
}
