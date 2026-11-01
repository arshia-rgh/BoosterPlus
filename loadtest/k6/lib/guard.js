// L2/L3 safety guard. Every k6 entry script must import this module first and
// wrap its options with withGuard(). See SAFETY.md for the full layer model.
//
// L2 (init): refuses to start unless the run came through bin/lt (LT_PREFLIGHT),
// re-checks origins against the production denylist / isolated allowlist and
// merges mandatory k6 options that k6 enforces at dial time after DNS
// resolution (blockHostnames, blacklistIPs, pinned hosts).
// L3 (setup): fingerprints the target through k6 itself before any VU starts.
import http from "k6/http";
import exec from "k6/execution";
import { CFG, env } from "./config.js";
import {
  MARKER_PATTERN,
  PRODUCTION_HOSTS,
  PRODUCTION_IPV4_CIDRS,
  PROVIDER_HOSTS,
  isIsolatedHost,
  isProductionHost,
  normaliseHost,
  parseOrigin,
} from "./core/hostguard.js";

const MODES = ["isolated", "smoke-readonly"];

function fail(message) {
  throw new Error(`PLAYORA load-test guard refused to run: ${message}`);
}

function list(name) {
  return env(name)
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

const mode = CFG.mode;
if (!MODES.includes(mode)) fail(`LT_MODE must be one of ${MODES.join(", ")}`);

const preflight = env("LT_PREFLIGHT");
if (!/^lt\d{8}[0-9a-f]{6}:[0-9a-f]{64}$/u.test(preflight)) {
  fail("LT_PREFLIGHT is missing or malformed; start runs only through loadtest/bin/lt");
}
if (preflight.split(":")[0] !== CFG.runId) fail("LT_PREFLIGHT does not belong to LT_RUN_ID");

const extraDenyHosts = list("LT_EXTRA_DENY_HOSTS");
const extraDenyCidrs = list("LT_EXTRA_DENY_CIDRS");
const isolatedHosts = list("LT_ISOLATED_HOSTS");
const productionOverride = env("LT_PRODUCTION_SMOKE");

const portalHosts = {};
for (const portal of ["customer", "admin", "booster"]) {
  const origin = CFG.origins[portal];
  if (origin === "") fail(`LT_ORIGIN_${portal.toUpperCase()} is required`);
  const parsed = parseOrigin(origin);
  portalHosts[portal] = normaliseHost(parsed.host);
  if (mode === "isolated" && parsed.scheme !== "https") {
    fail("isolated mode requires https origins (secure __Host- cookies, production-like gateway)");
  }
}
if (new Set(Object.values(portalHosts)).size !== 3) fail("the three portal hosts must be distinct");

const targetsProduction = Object.values(portalHosts).some((host) => isProductionHost(host, extraDenyHosts));
if (targetsProduction) {
  if (mode !== "smoke-readonly") fail("production hosts are refused for every mode except smoke-readonly");
  if (productionOverride !== `get-head-only:${todayUtc()}`) {
    fail("production smoke needs LT_PRODUCTION_SMOKE=get-head-only:<today's UTC date>");
  }
}
if (mode === "isolated") {
  for (const host of Object.values(portalHosts)) {
    if (!isIsolatedHost(host, isolatedHosts)) {
      fail(`isolated mode only targets .test/.localhost or LT_ISOLATED_HOSTS names (got ${host})`);
    }
  }
}

let pinned = {};
try {
  pinned = JSON.parse(env("LT_PINNED_HOSTS", "{}"));
} catch (_error) {
  fail("LT_PINNED_HOSTS is not valid JSON");
}
if (mode === "isolated") {
  const media = parseOrigin(CFG.mediaOrigin);
  const mediaHost = normaliseHost(media.host);
  if (
    media.scheme !== "https" ||
    !isIsolatedHost(mediaHost, isolatedHosts) ||
    isProductionHost(mediaHost, extraDenyHosts) ||
    Object.values(portalHosts).includes(mediaHost)
  )
    fail("Media must have its own private HTTPS host");
  for (const host of [...Object.values(portalHosts), mediaHost]) {
    if (typeof pinned[host] !== "string") fail(`no pinned address for ${host}; bin/lt must resolve and pin it`);
  }
}
for (const [host, address] of Object.entries(pinned)) {
  if (
    mode === "isolated" &&
    !/^(?:10\.|127\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.|::1$|f[cd][0-9a-f]{2}:)/iu.test(String(address))
  )
    fail("isolated pins must be private addresses");
  if (isProductionHost(host, extraDenyHosts) && !targetsProduction) fail("pinned host list contains a production host");
  if (isProductionHost(String(address).replace(/:\d+$/u, ""), [])) {
    if (!targetsProduction) fail("a pinned address is a production address");
  }
}

if (CFG.apiLane) {
  if (mode !== "isolated") fail("the API lane exists only in isolated mode");
  const apiHost = normaliseHost(parseOrigin(CFG.apiOrigin).host);
  if (!isIsolatedHost(apiHost, isolatedHosts) && !apiHost.endsWith(".internal")) {
    fail("LT_API_ORIGIN must be a private isolated name (.test, .localhost, .internal)");
  }
}

if (env("K6_HTTP_DEBUG") !== "" || env("LT_HTTP_DEBUG") !== "")
  fail("HTTP debug output is forbidden (it prints cookies)");

/** Run metadata exposed to all modules. */
export const RUN = Object.freeze({
  id: CFG.runId,
  mode,
  profile: CFG.profile,
  targetsProduction,
  portalHosts: Object.freeze({ ...portalHosts }),
});

/** Options that every script must carry and must not override. */
export function mandatoryOptions() {
  const blockHostnames = [...PROVIDER_HOSTS, ...extraDenyHosts];
  const blacklistIPs = [...extraDenyCidrs];
  if (!targetsProduction) {
    blockHostnames.push(...PRODUCTION_HOSTS, ...PRODUCTION_HOSTS.map((host) => `*.${host}`));
    blacklistIPs.push(...PRODUCTION_IPV4_CIDRS);
  }
  return {
    hosts: pinned,
    blockHostnames,
    blacklistIPs,
    insecureSkipTLSVerify: false,
    maxRedirects: 0,
    discardResponseBodies: true,
    systemTags: [
      "status",
      "method",
      "name",
      "group",
      "check",
      "scenario",
      "expected_response",
      "error_code",
      "tls_version",
    ],
    userAgent: `${mode === "isolated" ? "PLAYORA-loadtest" : "PLAYORA-smoke"}/${CFG.runId}`,
    tags: { run_id: CFG.runId, profile: CFG.profile, mode },
  };
}

const MANDATORY_KEYS = [
  "hosts",
  "blockHostnames",
  "blacklistIPs",
  "insecureSkipTLSVerify",
  "maxRedirects",
  "discardResponseBodies",
  "systemTags",
  "userAgent",
];

/**
 * Merge script options with the mandatory set; refuse silent overrides.
 * @param {Record<string, any>} options
 */
export function withGuard(options) {
  for (const key of MANDATORY_KEYS) {
    if (Object.prototype.hasOwnProperty.call(options, key))
      fail(`script attempted to override mandatory option ${key}`);
  }
  const mandatory = mandatoryOptions();
  /** @type {Record<string, any>} */
  const merged = { ...options, ...mandatory, tags: { ...(options.tags ?? {}), ...mandatory.tags } };
  if (mode === "smoke-readonly") {
    const scenarios = Object.values(merged.scenarios ?? {});
    const vus = scenarios.reduce((total, scenario) => total + (scenario.vus ?? scenario.maxVUs ?? 1), 0);
    if (scenarios.length === 0 || vus > 1) fail("smoke-readonly allows exactly one VU");
    for (const scenario of scenarios) {
      if (!["shared-iterations", "per-vu-iterations"].includes(scenario.executor)) {
        fail("smoke-readonly allows only bounded iteration executors");
      }
    }
  }
  return merged;
}

/** Throw unless this is an isolated run that explicitly allows writes. */
export function assertIsolated(what) {
  if (mode !== "isolated" || !CFG.writes) {
    fail(`${what} is a write; it needs LT_MODE=isolated and LT_ALLOW_ISOLATED_WRITES=1`);
  }
}

/**
 * L3 fingerprint. Call first in setup(). Aborts the whole test on mismatch.
 * Anonymous GETs only, so it is safe in smoke-readonly mode too.
 */
export function setupFingerprint() {
  const marker = env("LT_ENV_MARKER");
  const portals = mode === "isolated" ? ["customer", "admin", "booster"] : ["customer"];
  const observed = {};
  for (const portal of portals) {
    const origin = CFG.origins[portal];
    const res = http.get(`${origin}/api/v1/auth/portals/${portal}/session`, {
      responseType: "text",
      tags: { name: "/api/v1/auth/portals/{portal}/session", flow: "guard", kind: "api" },
      timeout: "15s",
    });
    if (res.status !== 200) {
      exec.test.abort(`fingerprint: ${portal} session bootstrap returned ${res.status}`);
    }
    let body = {};
    try {
      body = JSON.parse(String(res.body));
    } catch (_error) {
      exec.test.abort(`fingerprint: ${portal} session bootstrap is not JSON`);
    }
    observed[portal] = body.terms_version;
    if (mode === "isolated") {
      if (!MARKER_PATTERN.test(marker) || body.terms_version !== marker) {
        exec.test.abort(`fingerprint: ${portal} terms_version does not equal LT_ENV_MARKER`);
      }
      if (body.google_enabled !== true) exec.test.abort("fingerprint: isolated Google simulation must be enabled");
    } else if (!targetsProduction && marker !== "" && body.terms_version !== marker) {
      exec.test.abort("fingerprint: smoke target marker mismatch");
    } else if (targetsProduction && MARKER_PATTERN.test(String(body.terms_version))) {
      exec.test.abort("fingerprint: production host answered with a load-test marker; environment wiring is wrong");
    }
  }
  const status = http.get(`${CFG.origins.customer}/api/v1/status`, {
    responseType: "text",
    tags: { name: "/api/v1/status", flow: "guard", kind: "api" },
    timeout: "15s",
  });
  let service = "";
  try {
    service = JSON.parse(String(status.body)).service;
  } catch (_error) {
    service = "";
  }
  if (status.status !== 200 || service !== "booster-plus")
    exec.test.abort("fingerprint: /api/v1/status is not PLAYORA");
  return { marker: mode === "isolated" ? marker : "", portals: Object.keys(observed), t0: Date.now() };
}
