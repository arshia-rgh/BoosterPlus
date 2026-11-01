import { BlockList, isIP } from "node:net";
import { lookup } from "node:dns/promises";
import { readFile, lstat } from "node:fs/promises";
import { createHash } from "node:crypto";
import http from "node:http";
import https from "node:https";

export const PRODUCTION = ["playoragames.com"];
export const MARKER = /^loadtest-[0-9a-f]{16}-v1$/;
export function assert(value, message) {
  if (!value) throw new Error(message);
}
export function canonicalIP(address) {
  let ip = address.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(ip) === 6) ip = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  if (ip.startsWith("::ffff:")) {
    const tail = ip.slice(7);
    if (isIP(tail) === 4) return tail;
    const pair = tail.split(":");
    if (pair.length === 2 && pair.every((x) => /^[0-9a-f]{1,4}$/.test(x))) {
      const n = parseInt(pair[0], 16) * 65536 + parseInt(pair[1], 16);
      return [24, 16, 8, 0].map((s) => (n >>> s) & 255).join(".");
    }
  }
  assert(isIP(ip), "Invalid resolved address");
  return ip;
}
export function within(address, cidrs) {
  const ip = canonicalIP(address);
  const rules = new BlockList();
  for (const cidr of cidrs) {
    const [base, bits] = cidr.split("/");
    const version = isIP(base);
    assert(version && /^\d+$/.test(bits ?? ""), "Invalid CIDR");
    rules.addSubnet(base, Number(bits), version === 4 ? "ipv4" : "ipv6");
  }
  return rules.check(ip, isIP(ip) === 4 ? "ipv4" : "ipv6");
}
const localRanges = ["127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "::1/128", "fc00::/7"];
export function productionHost(host) {
  const value = host
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^\[|\]$/g, "");
  if (isIP(value)) return canonicalIP(value) === "195.248.241.192";
  return PRODUCTION.some((x) => value === x || value.endsWith("." + x));
}
export function origin(value) {
  const u = new URL(value);
  assert(
    ["http:", "https:"].includes(u.protocol) &&
      !u.username &&
      !u.password &&
      !u.search &&
      !u.hash &&
      u.pathname === "/" &&
      value === u.origin,
    "Use a canonical origin without a trailing slash, path, credentials or query",
  );
  assert(/^[\x21-\x7e]+$/.test(value) && !u.hostname.endsWith("."), "Ambiguous hostname");
  return u;
}
export function validateConfig(config) {
  assert(["isolated", "smoke-readonly"].includes(config.mode), "Unsupported mode");
  assert(Object.keys(config.origins).sort().join(",") === "admin,booster,customer", "Three portal origins required");
  const urls = Object.values(config.origins).map(origin);
  assert(new Set(urls.map((u) => u.hostname)).size === 3, "Portal hosts must be distinct");
  assert(
    urls.every((u) => u.protocol === "https:"),
    "TLS is required",
  );
  if (config.mode === "isolated") {
    const media = origin(config.media_origin);
    assert(
      media.protocol === "https:" && urls.every((portal) => portal.hostname !== media.hostname),
      "Distinct HTTPS media host required",
    );
    urls.push(media);
    assert(config.kind === "isolated" && MARKER.test(config.env_marker), "Dedicated isolated marker required");
    assert(config.isolated_cidrs?.length, "Explicit isolated CIDRs required");
    assert(
      config.ca_file && /^[0-9a-f]{64}$/.test(config.ca_sha256) && !/^0+$/.test(config.ca_sha256),
      "Private CA and its actual SHA256 fingerprint required",
    );
    for (const u of urls)
      assert(
        !productionHost(u.hostname) &&
          (u.hostname.endsWith(".test") ||
            u.hostname.endsWith(".localhost") ||
            config.isolated_hosts?.includes(u.hostname)),
        "Isolated portal host is not allowed",
      );
    for (const host of [
      "api.nowpayments.io",
      "nowpayments.io",
      "nexus.amadeustech.dev",
      "nexus-sandbox.amadeustech.dev",
      "api.fzr.cards",
      "accounts.google.com",
      "oauth2.googleapis.com",
      "www.googleapis.com",
    ])
      assert(isIP(config.provider_aliases?.[host] ?? ""), "Required private provider alias missing");
    assert(config.payments === "stub" && config.supplier === "stub", "Both providers must be stubs");
    assert(
      config.egress_attestation?.marker === config.env_marker &&
        config.egress_attestation?.policy === "deny-all-except-isolated",
      "Environment owner must record the installed egress policy and marker",
    );
    assert(
      typeof config.egress_attestation?.evidence_file === "string",
      "Offline egress policy evidence file required",
    );
  }
  return config;
}
export function configuredOrigins(config) {
  const all = { ...config.origins };
  if (config.mode === "isolated")
    for (const key of [
      "media_origin",
      "api_origin",
      "mailpit_origin",
      "stub_nowpayments_control",
      "stub_nexus_control",
      "stub_fazercards_control",
      "stub_google_control",
    ]) {
      if (config[key]) all[key] = origin(config[key]).origin;
    }
  if (config.mode === "isolated")
    for (const [host, value] of Object.entries(config.provider_aliases ?? {})) {
      assert(
        [
          "api.nowpayments.io",
          "nowpayments.io",
          "accounts.google.com",
          "oauth2.googleapis.com",
          "www.googleapis.com",
          "nexus-sandbox.amadeustech.dev",
          "nexus.amadeustech.dev",
          "api.fzr.cards",
        ].includes(host),
        "Unknown provider alias",
      );
      assert(isIP(value), "Provider aliases must be literal isolated addresses");
    }
  return all;
}
export async function pinConfig(input) {
  const config = validateConfig(structuredClone(input));
  const pins = {};
  for (const value of Object.values(configuredOrigins(config))) {
    const u = origin(value);
    const host = u.hostname.replace(/^\[|\]$/g, "");
    const answers = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
    assert(answers.length, "DNS returned no addresses");
    for (const answer of answers) {
      const ip = canonicalIP(answer.address);
      if (config.mode === "isolated")
        assert(
          !productionHost(ip) && within(ip, localRanges) && within(ip, config.isolated_cidrs),
          "Resolved address is outside isolated CIDRs",
        );
      assert(!within(ip, config.extra_deny_cidrs ?? []), "Denied resolved address");
      assert(!(config.extra_deny_hosts ?? []).some((h) => host === h || host.endsWith("." + h)), "Denied host");
    }
    pins[host] = canonicalIP(answers[0].address);
  }
  for (const [host, ip] of Object.entries(config.provider_aliases ?? {})) {
    assert(
      config.mode === "isolated" &&
        !productionHost(host) &&
        !productionHost(ip) &&
        within(ip, localRanges) &&
        within(ip, config.isolated_cidrs) &&
        !within(ip, config.extra_deny_cidrs ?? []) &&
        !(config.extra_deny_hosts ?? []).some((h) => host === h || host.endsWith("." + h)),
      "Unsafe provider alias",
    );
    pins[host] = canonicalIP(ip);
  }
  if (config.mode === "isolated") {
    const ca = await readFile(config.ca_file);
    assert(createHash("sha256").update(ca).digest("hex") === config.ca_sha256, "Private CA fingerprint mismatch");
    const evidence = await readFile(config.egress_attestation.evidence_file, "utf8");
    assert(
      evidence.includes(config.env_marker) && evidence.length > 40,
      "Egress evidence does not identify this environment",
    );
  }
  return { ...config, pins };
}
export async function privateJSON(path) {
  const info = await lstat(path);
  assert(
    !info.isSymbolicLink() &&
      info.isFile() &&
      (info.mode & 0o077) === 0 &&
      (process.getuid === undefined || info.uid === process.getuid()),
    "Private state must be a regular owner-only file",
  );
  assert(info.size <= 67108864, "Fixture file too large");
  return JSON.parse(await readFile(path, "utf8"));
}
// Transport is deliberately independent of fetch/proxy environment variables.
// Every socket uses the preflight pin. Redirects are returned, never followed.
export async function pinnedRequest(config, value, options = {}) {
  const u = new URL(value);
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const allowed = Object.values(configuredOrigins(config));
  const provider = config.mode === "isolated" && Object.hasOwn(config.provider_aliases ?? {}, host);
  assert(
    allowed.includes(u.origin) || (provider && u.protocol === "https:" && (!u.port || u.port === "443")),
    "Request target not allowed",
  );
  assert(!u.username && !u.password && !u.hash && config.pins[host], "Unpinned request");
  const method = options.method ?? "GET";
  if (config.mode === "smoke-readonly") {
    assert(options.body === undefined, "Readonly requests have no body");
    for (const h of Object.keys(options.headers ?? {}))
      assert(
        ["accept", "user-agent", "if-none-match"].includes(h.toLowerCase()),
        "Readonly credentials and header overrides forbidden",
      );
  }
  assert(config.mode === "isolated" || ["GET", "HEAD"].includes(method), "Readonly mode refuses mutation");
  const body =
    options.body === undefined
      ? undefined
      : typeof options.body === "string" || Buffer.isBuffer(options.body)
        ? options.body
        : JSON.stringify(options.body);
  assert(!body || Buffer.byteLength(body) <= 8388608, "Request body exceeds safety bound");
  const ca = config.ca_file ? await readFile(config.ca_file) : undefined;
  return await new Promise((resolve, reject) => {
    const transport = u.protocol === "https:" ? https : http;
    const req = transport.request(
      u,
      {
        method,
        localAddress: options.localAddress,
        headers: options.headers ?? {},
        ca,
        rejectUnauthorized: true,
        agent: false,
        lookup: (_name, opts, done) => {
          const address = config.pins[host];
          if (opts.all) done(null, [{ address, family: isIP(address) }]);
          else done(null, address, isIP(address));
        },
      },
      (res) => {
        const chunks = [];
        let bytes = 0;
        res.on("data", (chunk) => {
          bytes += chunk.length;
          if (bytes > 8388608) {
            res.destroy(new Error("Response body exceeds safety bound"));
            return;
          }
          chunks.push(chunk);
        });
        res.on("error", reject);
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
            ...(options.binary ? { bodyBytes: Buffer.concat(chunks) } : {}),
          }),
        );
      },
    );
    const deadline = setTimeout(() => req.destroy(new Error("Absolute request deadline")), options.timeout ?? 30000);
    req.on("socket", (socket) =>
      socket.once("connect", () => {
        if (canonicalIP(socket.remoteAddress) !== canonicalIP(config.pins[host]))
          req.destroy(new Error("Connected address differs from pin"));
      }),
    );
    req.on("close", () => clearTimeout(deadline));
    req.on("error", reject);
    req.end(body);
  });
}
