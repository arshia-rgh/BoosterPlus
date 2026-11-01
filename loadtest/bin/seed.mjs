import { readFile, writeFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { pinConfig, assert } from "./safety.mjs";
import { createHash } from "node:crypto";
import { writePrivateJSON } from "../seed/private-files.mjs";
import { verifyPlan } from "../config/plan.mjs";
export async function seed(configFile, phase, planFile) {
  assert(["owner", "data", "refresh"].includes(phase), "Seed phase must be owner, data or refresh");
  assert(
    process.env.LT_ALLOW_ISOLATED_WRITES === "1" && process.env.LT_ALLOW_ISOLATED_PUBLICATION === "1",
    "Explicit synthetic writes/publication required",
  );
  const config = await pinConfig(JSON.parse(await readFile(configFile, "utf8")));
  assert(config.mode === "isolated", "Seed is isolated-only");
  assert(process.env.LT_STUB_CONTROL_TOKEN?.length >= 32, "Private stub token required");
  if (phase === "data") {
    const plan = await verifyPlan(JSON.parse(await readFile(planFile, "utf8")));
    assert(plan.marker === config.env_marker, "Seed plan marker mismatch");
  }
  const pinnedFile = resolve(config.data_dir, "pinned-config.json");
  writePrivateJSON(pinnedFile, config);
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    LANG: "C.UTF-8",
    LT_CONFIG_FILE: pinnedFile,
    LT_MODE: "isolated",
    LT_PREFLIGHT: config.env_marker + ":" + createHash("sha256").update(JSON.stringify(config)).digest("hex"),
    LT_ALLOW_ISOLATED_WRITES: "1",
    LT_ALLOW_ISOLATED_PUBLICATION: "1",
    LT_ENV_MARKER: config.env_marker,
    LT_RUN_ID: config.env_marker.slice(9, 25),
    LT_STUB_CONTROL_TOKEN: process.env.LT_STUB_CONTROL_TOKEN,
    LT_PINNED_HOSTS: JSON.stringify(config.pins),
    LT_CA_SHA256: config.ca_sha256,
    LT_SEED_PLAN: planFile ? resolve(planFile) : "",
    LT_SEED_OWNER_EMAIL: process.env.LT_SEED_OWNER_EMAIL ?? "",
    LT_BOOTSTRAP_TERMS_VERSION: "loadtest-bootstrap-v1",
    LT_ISOLATED_EXCLUSIVE_WORKERS: process.env.LT_ISOLATED_EXCLUSIVE_WORKERS === "1" ? "1" : "0",
    LT_ALLOW_ISOLATED_FAULTS: process.env.LT_ALLOW_ISOLATED_FAULTS === config.env_marker ? config.env_marker : "",
    LT_DOCKER_ENDPOINT: process.env.LT_DOCKER_ENDPOINT ?? "",
    LT_NAMESPACE_INVENTORY: process.env.LT_NAMESPACE_INVENTORY ?? "",
    LT_FAULT_JOURNAL: process.env.LT_FAULT_JOURNAL ?? "",
  };
  for (const [portal, value] of Object.entries(config.origins)) env["LT_ORIGIN_" + portal.toUpperCase()] = value;
  for (const key of [
    "state_file",
    "catalog_file",
    "data_dir",
    "ca_file",
    "mailpit_origin",
    "stub_nowpayments_control",
    "stub_nexus_control",
    "stub_fazercards_control",
    "stub_google_control",
  ])
    env["LT_" + key.toUpperCase()] = config[key];
  env.LT_ALLOW_STUB_PAYOUTS = process.env.LT_ALLOW_STUB_PAYOUTS === "1" ? "1" : "0";
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const result = spawnSync(process.execPath, [resolve(root, "seed/provision.mjs"), phase], {
    cwd: root,
    env,
    stdio: "inherit",
  });
  process.exitCode = result.status ?? 1;
}
