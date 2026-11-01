// Parsed configuration for every k6 script. Init-context only (uses open()).
// Values come from environment variables exported by bin/lt; config files are
// part of the repository and never contain secrets.
import { durationMs } from "./core/phase-core.js";

/** @param {string} name @param {string} [fallback] */
export function env(name, fallback = "") {
  const value = __ENV[name];
  return value === undefined || value === "" ? fallback : value;
}

/** @param {string} name @param {number} fallback */
export function envNumber(name, fallback) {
  const raw = env(name);
  if (raw === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`${name} must be a number`);
  return value;
}

/** @param {string} name */
export function envFlag(name) {
  return env(name) === "1";
}

/** @param {string} path relative to this file */
export function loadJson(path) {
  return JSON.parse(open(path));
}

const profileName = env("LT_PROFILE", "smoke");
if (!/^[a-z][a-z0-9-]{1,40}$/u.test(profileName)) {
  throw new Error("LT_PROFILE has an invalid name");
}

const root = env("LT_ROOT");
if (!root.startsWith("/")) throw new Error("Guarded launcher must provide absolute LT_ROOT");
export const MIX = env("LT_MIX_JSON") ? JSON.parse(env("LT_MIX_JSON")) : loadJson(`${root}/config/mix.json`);
export const SLO = loadJson(`${root}/config/slo.json`);
export const LIMITS = loadJson(`${root}/config/limits.json`);
export const PROFILE = env("LT_PROFILE_JSON")
  ? JSON.parse(env("LT_PROFILE_JSON"))
  : loadJson(`${root}/config/profiles/${profileName}.json`);

export const CFG = Object.freeze({
  mode: env("LT_MODE", "isolated"),
  profile: profileName,
  runId: env("LT_RUN_ID", "lt-unset"),
  origins: Object.freeze({
    customer: env("LT_ORIGIN_CUSTOMER"),
    admin: env("LT_ORIGIN_ADMIN"),
    booster: env("LT_ORIGIN_BOOSTER"),
  }),
  mediaOrigin: env("LT_MEDIA_ORIGIN"),
  apiOrigin: env("LT_API_ORIGIN"),
  apiLane: envFlag("LT_ALLOW_API_LANE"),
  rate: envNumber("LT_RATE", 1),
  think: envNumber("LT_THINK", 1),
  mediaSize: env("LT_MEDIA_SIZE", "small"),
  staffScale: envNumber("LT_STAFF_SCALE", 1),
  payments: env("LT_PAYMENTS", "off"),
  supplier: env("LT_SUPPLIER", "off"),
  mailpit: env("LT_MAILPIT_ORIGIN"),
  stubs: Object.freeze({
    nowpayments: env("LT_STUB_NOWPAYMENTS_CONTROL"),
    nexus: env("LT_STUB_NEXUS_CONTROL"),
    fazercards: env("LT_STUB_FAZERCARDS_CONTROL"),
  }),
  stateFile: env("LT_STATE_FILE"),
  catalogFile: env("LT_CATALOG_FILE"),
  poolManifestFile: env("LT_POOL_MANIFEST_FILE"),
  dataDir: env("LT_DATA_DIR"),
  writes: envFlag("LT_ALLOW_ISOLATED_WRITES"),
  publication: envFlag("LT_ALLOW_ISOLATED_PUBLICATION"),
  staffRelogin: envFlag("LT_STAFF_RELOGIN"),
  requestTimeout: env("LT_REQUEST_TIMEOUT", "20s"),
  pageTimeout: env("LT_PAGE_TIMEOUT", "30s"),
  uploadTimeout: env("LT_UPLOAD_TIMEOUT", "75s"),
});

/**
 * Profile knob with an environment override, e.g. knob("hold", "LT_HOLD").
 * @param {string} key
 * @param {string} envName
 */
export function knob(key, envName) {
  const override = env(envName);
  if (override !== "") return override;
  const value = PROFILE.knobs?.[key];
  if (value === undefined) throw new Error(`profile ${CFG.profile} lacks knob ${key}`);
  return value;
}

/** @param {string} key @param {string} envName */
export function knobMs(key, envName) {
  return durationMs(knob(key, envName));
}

/** @param {string} key @param {string} envName */
export function knobNumber(key, envName) {
  const value = Number(knob(key, envName));
  if (!Number.isFinite(value)) throw new Error(`${key} must be numeric`);
  return value;
}
