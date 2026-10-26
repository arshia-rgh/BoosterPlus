// Provisioned synthetic identities (written by seed/provision.mjs into the
// private LT_STATE_FILE, mode 0600, outside the repository).
//
// Each VU owns a disjoint slice of customers and rotates through it per
// iteration, so no two VUs share a session (avoids artificial hot rows on
// auth_sessions and keeps per-user rate buckets below their limits). Staff
// accounts are owned by exactly one VU because of the TOTP replay counter.
import { SharedArray } from "k6/data";
import exec from "k6/execution";
import { allocation } from "./data.js";
import { CFG, envNumber } from "./config.js";

/** @typedef {import("./session.js").Identity} Identity */

/** @type {{version: number, marker: string, identities: Identity[], signin_pool: string[]}} */
const EMPTY = { version: 1, marker: "", identities: [], signin_pool: [] };

/** @returns {{version: number, marker: string, identities: Identity[], signin_pool: string[]}} */
function readState() {
  if (CFG.stateFile === "") return EMPTY;
  const parsed = JSON.parse(open(CFG.stateFile));
  if (parsed.version !== 1 || !Array.isArray(parsed.identities)) {
    throw new Error("LT_STATE_FILE has an unsupported format; re-run seed/provision.mjs");
  }
  if (parsed.marker !== __ENV.LT_ENV_MARKER) {
    throw new Error("LT_STATE_FILE was provisioned for a different environment marker");
  }
  return parsed;
}

// Only the normal VU population is partitioned. Disposable lifecycle/fixture
// identities are indexed separately and never shift another VU's allocation.
const customers = new SharedArray("lt-customers", () =>
  readState().identities.filter((identity) => identity.role === "customer" && !identity.fixture_only),
);
const staffByRole = {};
for (const role of ["admin", "owner", "booster"]) {
  staffByRole[role] = new SharedArray(`lt-staff-${role}`, () =>
    readState().identities.filter((identity) => identity.role === role && !identity.fixture_only),
  );
}
const allIdentities = new SharedArray("lt-identities-email-index", () => {
  const identities = readState().identities.sort((a, b) => (a.email < b.email ? -1 : a.email > b.email ? 1 : 0));
  for (let i = 1; i < identities.length; i++)
    if (identities[i - 1].email === identities[i].email) throw new Error("Duplicate synthetic identity");
  return identities;
});
const signinPool = new SharedArray("lt-signin-pool", () => readState().signin_pool ?? []);

const SLICE = envNumber("LT_CUSTOMERS_PER_VU", 4);
const rotation = {};

function vuIndex() {
  try {
    return exec.vu.idInTest - 1;
  } catch (_error) {
    return 0;
  }
}

/**
 * Customers owned by this VU.
 * @param {"buyer"|"seller"|"any"} kind
 * @returns {Identity[]}
 */
export function customersForVU(kind = "any") {
  const start = vuIndex() * SLICE;
  if (start + SLICE > customers.length) throw new Error("Insufficient disjoint customer identities");
  const slice = [];
  for (let offset = 0; offset < SLICE; offset += 1) {
    const identity = customers[start + offset];
    if (kind === "any" || identity.kind === kind) slice.push(identity);
  }
  return slice;
}

/**
 * Next customer in this VU's slice (rotates per call).
 * @param {"buyer"|"seller"|"any"} kind
 * @returns {Identity|null}
 */
export function nextCustomer(kind = "any") {
  const slice = customersForVU(kind);
  if (slice.length === 0) return null;
  rotation[kind] = ((rotation[kind] ?? -1) + 1) % slice.length;
  return slice[rotation[kind]];
}

const staffClaims = {};

/** One normal staff identity per global VU ID and role. @param {"admin"|"booster"|"owner"} role */
export function staffForVU(role) {
  const key = `${role}:${vuIndex()}`;
  if (!staffClaims[key]) {
    const matching = staffByRole[role];
    const identity = matching[vuIndex()];
    if (!identity) throw new Error(`Insufficient disjoint ${role} identities`);
    staffClaims[key] = identity;
  }
  return staffClaims[key];
}

/** @param {string} email @returns {Identity|null} */
export function byEmail(email) {
  let lo = 0,
    hi = allIdentities.length - 1;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const identity = allIdentities[mid];
    if (identity.email === email) return identity;
    if (identity.email < email) lo = mid + 1;
    else hi = mid - 1;
  }
  return null;
}

/** Fresh address reserved for the measured sign-in flow (F07). */
export function freshSigninAddress() {
  const { ordinal, flow } = allocation();
  if (ordinal === null || !["signin", "google"].includes(flow)) throw new Error("Sign-in allocation context missing");
  const index = ordinal * 2 + (flow === "google" ? 1 : 0);
  if (index >= signinPool.length) throw new Error("Required sign-in addresses exhausted");
  return signinPool[index];
}

/** Counts for validation/reporting (no secrets). */
export function identityCounts() {
  return {
    customers: customers.length,
    staff: Object.values(staffByRole).reduce((n, items) => n + items.length, 0),
    signin: signinPool.length,
  };
}
