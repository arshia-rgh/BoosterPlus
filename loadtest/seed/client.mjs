// Normal portal authentication for isolated fixture preparation. No session or
// MFA bypass, database access, remote shell, redirects, or production credentials.
import fs from "node:fs";
import path from "node:path";
import net from "node:net";
import { createHash, createHmac } from "node:crypto";
import { stepAt, totpForStep } from "../k6/lib/core/totp-core.js";
import { validateConfig, within, pinnedRequest } from "../bin/safety.mjs";
import { writePrivateJSON } from "./private-files.mjs";

export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export function settings() {
  const e = process.env;
  if (
    e.LT_MODE !== "isolated" ||
    e.LT_ALLOW_ISOLATED_WRITES !== "1" ||
    !/^loadtest-[a-f0-9]{16,64}-v1$/.test(e.LT_ENV_MARKER ?? "") ||
    !/^(?:[a-f0-9]{16}|lt\d{8}[a-f0-9]{6})$/.test(e.LT_RUN_ID ?? "") ||
    !e.LT_PREFLIGHT
  )
    throw new Error("use the guarded isolated launcher with explicit synthetic writes");
  const pins = JSON.parse(e.LT_PINNED_HOSTS ?? "{}"),
    ca = fs.readFileSync(e.LT_CA_FILE);
  const manifest = validateConfig(JSON.parse(fs.readFileSync(e.LT_CONFIG_FILE, "utf8")));
  if (manifest.env_marker !== e.LT_ENV_MARKER) throw new Error("launcher configuration marker mismatch");
  const evidence = fs.readFileSync(manifest.egress_attestation.evidence_file, "utf8");
  if (!evidence.includes(manifest.env_marker) || evidence.length < 40)
    throw new Error("missing isolated egress evidence");
  if (createHash("sha256").update(ca).digest("hex") !== e.LT_CA_SHA256)
    throw new Error("fixture CA fingerprint mismatch");
  const origins = Object.fromEntries(
    ["customer", "admin", "booster"].map((p) => [p, e[`LT_ORIGIN_${p.toUpperCase()}`]]),
  );
  const auxiliary = [
    e.LT_MAILPIT_ORIGIN,
    e.LT_STUB_NOWPAYMENTS_CONTROL,
    e.LT_STUB_NEXUS_CONTROL,
    e.LT_STUB_FAZERCARDS_CONTROL,
    e.LT_STUB_GOOGLE_CONTROL,
  ].filter(Boolean);
  const allowed = [...Object.values(origins), ...auxiliary].map((value) => {
    const u = new URL(value);
    if (
      u.username ||
      u.password ||
      u.pathname !== "/" ||
      u.search ||
      u.hash ||
      !["http:", "https:"].includes(u.protocol) ||
      !/(\.test|\.internal|\.localhost)$/.test(u.hostname) ||
      !pins[u.hostname]
    )
      throw new Error("fixture origin is not an exact pinned isolated host");
    if (Object.values(origins).includes(value) && u.protocol !== "https:")
      throw new Error("production-shaped HTTPS portals required");
    return u.origin;
  });
  for (const entry of Object.values(pins)) {
    const ips = typeof entry === "string" ? [entry] : Array.isArray(entry) ? entry : [entry.ip];
    for (const ip of ips)
      if (
        !net.isIP(ip) ||
        !within(ip, manifest.isolated_cidrs) ||
        !(
          ip === "127.0.0.1" ||
          ip === "::1" ||
          /^10\./.test(ip) ||
          /^192\.168\./.test(ip) ||
          /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
        )
      )
        throw new Error("fixture pins must be approved private addresses");
  }
  if (!e.LT_STUB_CONTROL_TOKEN || e.LT_STUB_CONTROL_TOKEN.length < 32) throw new Error("private run token required");
  return {
    transportConfig: { ...manifest, pins },
    marker: e.LT_ENV_MARKER,
    bootstrap: e.LT_BOOTSTRAP_TERMS_VERSION ?? "loadtest-bootstrap-v1",
    allowBootstrap: true,
    runId: e.LT_RUN_ID,
    origins,
    allowed,
    pins,
    ca,
    localIPs: manifest.local_ips,
    token: e.LT_STUB_CONTROL_TOKEN,
    mailpit: e.LT_MAILPIT_ORIGIN,
    nowpayments: e.LT_STUB_NOWPAYMENTS_CONTROL,
    nexus: e.LT_STUB_NEXUS_CONTROL,
    fazercards: e.LT_STUB_FAZERCARDS_CONTROL,
    google: e.LT_STUB_GOOGLE_CONTROL,
  };
}
export async function request(cfg, href, options = {}) {
  const u = new URL(href);
  if (!cfg.allowed.includes(u.origin) || u.username || u.password || u.hash)
    throw new Error("fixture request destination refused");
  const data =
    options.body === undefined
      ? undefined
      : typeof options.body === "string" || Buffer.isBuffer(options.body)
        ? options.body
        : JSON.stringify(options.body);
  const out = await pinnedRequest(cfg.transportConfig, href, {
    ...options,
    headers: {
      accept: "application/json",
      ...(data === undefined ? {} : { "content-type": "application/json" }),
      ...options.headers,
    },
    body: data,
  });
  if (!(options.expect ?? [200, 201, 202, 204]).includes(out.status))
    throw new Error(`fixture request failed: ${options.label ?? "operation"} status ${out.status}`);
  let value = null;
  try {
    value = JSON.parse(out.body);
  } catch {
    /* Empty responses and redirects intentionally have no JSON. */
  }
  return { status: out.status, headers: out.headers, value };
}
export class Portal {
  constructor(cfg, identity) {
    this.cfg = cfg;
    this.identity = identity;
    this.cookies = new Map(Object.entries(identity.cookies ?? {}));
    this.csrf = "";
    this.session = null;
  }
  get origin() {
    return this.cfg.origins[this.identity.portal];
  }
  get base() {
    return `/api/v1/auth/portals/${this.identity.portal}`;
  }
  async call(method, route, body, expect = [200, 201, 202, 204]) {
    if (!route.startsWith("/") || route.startsWith("//") || /[\\\r\n#]/.test(route))
      throw new Error("invalid fixture route");
    const out = await request(this.cfg, this.origin + route, {
      method,
      body,
      expect,
      localAddress: this.identity.client_ip,
      label: `${method} fixture route`,
      headers: {
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        origin: this.origin,
        "x-csrf-token": this.csrf,
        "x-playora-portal": this.identity.portal,
      },
    });
    for (const header of out.headers["set-cookie"] ?? []) {
      const [pair] = header.split(";");
      const at = pair.indexOf("=");
      const name = pair.slice(0, at),
        value = pair.slice(at + 1);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    this.lastLocation = out.headers.location;
    if (this.session?.user) this.identity.last_seen_at = Date.now();
    return out.value;
  }
  async refresh() {
    this.session = await this.call("GET", `${this.base}/session`);
    if (
      !(
        this.session.terms_version === this.cfg.marker ||
        (this.cfg.allowBootstrap && this.session.terms_version === this.cfg.bootstrap)
      ) ||
      this.session.portal !== this.identity.portal
    )
      throw new Error("SUT marker/portal mismatch");
    if (this.session.user) {
      const user = this.session.user;
      if (
        typeof user.email !== "string" ||
        user.email.trim().toLowerCase() !== this.identity.email.trim().toLowerCase() ||
        typeof user.id !== "string" ||
        !user.id ||
        (this.identity.user_id && user.id !== this.identity.user_id)
      )
        throw new Error("Synthetic session identity binding mismatch");
      this.identity.user_id ??= user.id;
    }
    this.csrf = this.session.csrf_token;
    return this.session;
  }
  async email(purpose = "login") {
    if (!/^loadtest-[a-z0-9._+-]+@[a-z0-9.-]+\.invalid$/.test(this.identity.email))
      throw new Error("synthetic .invalid address required");
    await this.refresh();
    const since = Date.now();
    const challenge = await this.call("POST", `${this.base}/email/request`, {
      email: this.identity.email,
      purpose,
      accept_terms: true,
      terms_version: this.session.terms_version,
    });
    let code;
    for (let n = 0; n < 120 && !code; n++) {
      const query = encodeURIComponent(`to:"${this.identity.email}"`);
      const { value: search } = await request(this.cfg, `${this.cfg.mailpit}/api/v1/search?query=${query}&limit=10`);
      const fresh = search?.messages?.find((message) => Date.parse(message.Created) >= since - 1000);
      if (fresh) {
        const { value: message } = await request(
          this.cfg,
          `${this.cfg.mailpit}/api/v1/message/${encodeURIComponent(fresh.ID)}`,
        );
        code = /\b([0-9]{6})\b/.exec(message?.Text ?? "")?.[1];
      }
      if (!code) await pause(500);
    }
    if (!code) throw new Error("synthetic sign-in code not delivered to the isolated sink");
    await this.call("POST", `${this.base}/email/verify`, { challenge_id: challenge.challenge_id, code });
    await this.refresh();
    if (!this.session.user) throw new Error("fixture sign-in did not establish identity");
    this.identity.first_factor_at = Date.now();
    if (purpose === "login" && this.identity.portal === "customer") await this.captureExpiry();
  }
  async mfa(enroll = false) {
    if (enroll) {
      const enrollment = await this.call("POST", `${this.base}/mfa/enroll`);
      this.identity.totp_secret = enrollment.secret;
    }
    if (!this.identity.totp_secret) throw new Error("missing fixture MFA secret");
    while (stepAt(Date.now()) <= (this.identity.last_step ?? -1)) await pause(500);
    const step = stepAt(Date.now());
    const code = totpForStep(
      (key, message) => createHmac("sha1", key).update(message).digest(),
      this.identity.totp_secret,
      step,
    );
    await this.call("POST", `${this.base}/mfa/verify`, { code });
    this.identity.last_step = step;
    this.identity.mfa_at = Date.now();
    await this.refresh();
    await this.captureExpiry();
  }
  async google(purpose) {
    await this.refresh();
    const start = await this.call("POST", `${this.base}/google/start`, {
      purpose,
      accept_terms: true,
      terms_version: this.session.terms_version,
    });
    const grant = await stub(this.cfg, "google", "/__control/grants", { email: this.identity.email });
    const result = await stub(this.cfg, "google", "/__control/authorize", { url: start.url, grant: grant.grant });
    const callback = new URL(result.callback);
    if (callback.origin !== this.origin || callback.pathname !== `${this.base}/google/callback`)
      throw new Error("OIDC callback origin mismatch");
    await this.call("GET", callback.pathname + callback.search, undefined, [303]);
    if (!this.lastLocation || new URL(this.lastLocation, this.origin).searchParams.has("error"))
      throw new Error("OIDC callback rejected fixture flow");
    await this.refresh();
    if (!this.session.user || !this.session.google_linked) throw new Error("OIDC fixture linking failed");
    this.identity.google_linked = true;
    if (purpose !== "link") this.identity.first_factor_at = Date.now();
    if (purpose === "login" && this.identity.portal === "customer") await this.captureExpiry();
  }
  async captureExpiry() {
    const rows = await this.call("GET", "/api/v1/me/sessions");
    const current = rows.sessions?.find((row) => row.current && row.portal === this.identity.portal);
    const expires = Date.parse(current?.expires_at);
    if (!Number.isFinite(expires) || expires <= Date.now())
      throw new Error("SUT did not report actual current session expiry");
    this.identity.session_expires_at = expires;
  }
  async ensureSession() {
    // Bootstrap detects idle expiry, revocation and pending staff MFA.
    await this.refresh();
    if (!this.session.user || (this.identity.session_expires_at ?? 0) <= Date.now()) {
      if (!this.identity.google_linked) throw new Error("Synthetic OIDC renewal was not prepared");
      await this.google("login");
    }
    if (this.session.mfa_required) await this.mfa();
    if (!this.session.user || this.session.mfa_required) throw new Error("Synthetic session renewal did not complete");
    await this.captureExpiry();
    return this.session;
  }
  async recent(strong = false) {
    const now = Date.now();
    if (
      this.identity.portal !== "customer" &&
      ((this.identity.last_seen_at ?? 0) < now - 25 * 60000 || (this.identity.session_expires_at ?? 0) < now + 60000)
    ) {
      await this.google("login");
      await this.mfa();
      return;
    }
    if (strong && (this.identity.first_factor_at ?? 0) < now - 8 * 60000) await this.google("reauth");
    if (this.identity.portal !== "customer") {
      if (
        strong
          ? (this.identity.mfa_at ?? 0) < now - 8 * 60000
          : Math.max(this.identity.first_factor_at ?? 0, this.identity.mfa_at ?? 0) < now - 8 * 60000
      )
        await this.mfa();
    } else if ((this.identity.first_factor_at ?? 0) < now - 8 * 60000) {
      if (this.identity.google_linked) await this.google("reauth");
      else await this.email("reauth");
    }
  }
  snapshot() {
    const prefix = `__Host-bp-${this.identity.portal}-`;
    return {
      ...this.identity,
      cookies: Object.fromEntries(this.cookies),
      browser: this.cookies.get(`${prefix}browser`),
      session: this.cookies.get(`${prefix}session`),
    };
  }
}
export async function verifyStubs(cfg) {
  for (const service of ["nowpayments", "nexus", "fazercards", "google"]) {
    const origin = cfg[service];
    const { value } = await request(cfg, `${origin}/__control/health`, {
      headers: { authorization: `Bearer ${cfg.token}`, "x-loadtest-marker": cfg.marker },
    });
    if (value?.marker !== cfg.marker || value.service !== service || value.isolated !== true)
      throw new Error("isolated stub proof missing");
  }
}
export async function stub(cfg, service, route, body) {
  return (
    await request(cfg, cfg[service] + route, {
      method: body === undefined ? "GET" : "POST",
      body,
      headers: { authorization: `Bearer ${cfg.token}`, "x-loadtest-marker": cfg.marker },
    })
  ).value;
}
export const writePrivate = writePrivateJSON;
