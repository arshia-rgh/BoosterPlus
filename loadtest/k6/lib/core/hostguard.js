// Host safety rules shared by k6 init (L2), Node tools (seed, stubs control,
// Playwright globalSetup) and mirrored by bin/lt_guard.py (L1). Pure JS.

export const PRODUCTION_HOSTS = ["playoragames.com"];
export const PRODUCTION_IPV4_CIDRS = ["195.248.241.192/32"];
// Real third-party providers the suite must never contact directly.
export const PROVIDER_HOSTS = [
  "nowpayments.io",
  "*.nowpayments.io",
  "*.amadeustech.dev",
  "fzr.cards",
  "*.fzr.cards",
  "accounts.google.com",
  "*.googleapis.com",
  "*.gamecore.dev",
];
export const MARKER_PATTERN = /^loadtest-[0-9a-f]{16,}-/u;

/**
 * @param {string} host
 * @returns {string}
 */
export function normaliseHost(host) {
  return String(host).trim().toLowerCase().replace(/\.+$/u, "");
}

/**
 * @param {string} host
 * @param {string[]} extraDeny
 * @returns {boolean}
 */
export function isProductionHost(host, extraDeny = []) {
  const value = normaliseHost(host);
  if (value === "" || /[^\x21-\x7e]/u.test(value)) {
    return true; // non-ASCII hosts must be IDNA-normalised by the wrapper first
  }
  for (const denied of [...PRODUCTION_HOSTS, ...extraDeny.map(normaliseHost)]) {
    if (denied === "") continue;
    if (value === denied || value.endsWith(`.${denied}`)) {
      return true;
    }
  }
  return ipv4InCidrs(value, PRODUCTION_IPV4_CIDRS);
}

/**
 * Isolated targets must be reserved, never-public names (.test/.localhost) or an
 * explicitly listed isolated host.
 * @param {string} host
 * @param {string[]} allowed
 * @returns {boolean}
 */
export function isIsolatedHost(host, allowed = []) {
  const value = normaliseHost(host);
  if (allowed.map(normaliseHost).includes(value)) return true;
  return value.endsWith(".test") || value.endsWith(".localhost") || value === "localhost";
}

/**
 * @param {string} ip
 * @returns {number|null}
 */
function ipv4ToInt(ip) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/u.exec(ip);
  if (!match) return null;
  const parts = match.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return null;
  return ((parts[0] * 256 + parts[1]) * 256 + parts[2]) * 256 + parts[3];
}

/**
 * @param {string} ip
 * @param {string[]} cidrs
 * @returns {boolean}
 */
export function ipv4InCidrs(ip, cidrs) {
  const value = ipv4ToInt(ip);
  if (value === null) return false;
  return cidrs.some((cidr) => {
    const [base, bitsText] = cidr.split("/");
    const baseValue = ipv4ToInt(base);
    const bits = Number(bitsText ?? "32");
    if (baseValue === null || !(bits >= 0 && bits <= 32)) return false;
    const size = 2 ** (32 - bits);
    return Math.floor(value / size) === Math.floor(baseValue / size);
  });
}

/**
 * Validate an origin string: https (or http only for *.localhost/loopback in
 * isolated mode), no credentials/path/query/fragment.
 * @param {string} origin
 * @returns {{scheme: string, host: string, port: string}}
 */
export function parseOrigin(origin) {
  const match = /^(https?):\/\/([a-z0-9.-]+|\[[0-9a-f:]+\])(?::(\d{1,5}))?$/u.exec(String(origin));
  if (!match) {
    throw new Error(`origin must be scheme://host[:port] in lowercase without path: ${origin}`);
  }
  return { scheme: match[1], host: match[2], port: match[3] ?? "" };
}
