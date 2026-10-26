// The Node/browser catalog remains complete. k6 opens each pool as a distinct
// SharedArray so reading one fixture never copies all the other pool records.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { privateDirectory, writePrivateText } from "./private-files.mjs";

const encode = (value) => JSON.stringify(value, null, 2) + "\n";
const hash = (text) => createHash("sha256").update(text).digest("hex");

export function exportK6Catalog(directory, catalogFile, catalog, plan) {
  privateDirectory(directory);
  const { pools, ...metadata } = catalog;
  if (
    catalog.version !== 1 ||
    catalog.marker !== plan.marker ||
    catalog.qualification?.workload_hash !== plan.workload_hash ||
    path.dirname(catalogFile) !== directory ||
    Object.keys(pools).length !== Object.keys(plan.pools).length
  )
    throw new Error("Split catalog binding mismatch");
  for (const [name, items] of Object.entries(pools))
    if (
      !/^[a-z][a-z0-9_]{0,79}$/.test(name) ||
      !Object.hasOwn(plan.pools, name) ||
      !Array.isArray(items) ||
      items.length !== plan.pools[name]
    )
      throw new Error("Split catalog pool differs from verified plan");

  // This exact serialization also writes catalog.json; hash binding cannot
  // accidentally refer to a different normalization of the complete catalog.
  const source = encode(catalog);
  writePrivateText(catalogFile, source);
  const poolDirectory = path.join(directory, "pools");
  fs.mkdirSync(poolDirectory, { mode: 0o700 }); // Refuse a partial/reused export.
  privateDirectory(poolDirectory);
  const manifest = {};
  for (const [name, items] of Object.entries(pools)) {
    const file = path.join(poolDirectory, `${name}.json`);
    const text = encode({ version: 1, marker: catalog.marker, items });
    writePrivateText(file, text);
    manifest[name] = { path: file, count: items.length, sha256: hash(text) };
  }
  const index = { ...metadata, source_catalog_sha256: hash(source), pools: manifest };
  const text = encode(index);
  if (Buffer.byteLength(text) > 1024 * 1024) throw new Error("k6 catalog metadata exceeds 1 MiB bound");
  writePrivateText(path.join(directory, "k6-catalog.json"), text);
}
