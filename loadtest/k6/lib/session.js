// Session handling for provisioned synthetic identities.
//
// Facts (backend/internal/identity at HEAD): cookies are
// __Host-bp-<portal>-browser and __Host-bp-<portal>-session (secure origins);
// every non-GET request needs Origin == portal origin and X-Csrf-Token, which
// is HMAC(browser, session) and is read from GET /auth/portals/{p}/session.
// The token changes whenever the session token rotates (email verify, MFA
// verify, reauth), so it is cached per identity and refreshed after rotation.
//
// This module uses raw k6/http (not lib/http.js) to avoid an import cycle.
import { sleep } from "k6";
import http from "k6/http";
import { CFG } from "./config.js";
import { assertIsolated } from "./guard.js";
import { authLost, reauth } from "./metrics.js";
import { currentPhase } from "./phases.js";
import { currentStep, totpAtStep } from "./totp.js";
import { control } from "./stubs.js";

/** @typedef {{role: string, kind?: string, email: string, user_id: string, portal: "customer"|"admin"|"booster", browser: string, session: string, totp_secret?: string|null, client_ip?: string, last_step?: number, first_factor_at?: number, mfa_at?: number, google_linked?: boolean, fixture_only?: boolean}} Identity */

const RECENT_WINDOW_MS = 9 * 60 * 1000; // backend RecentTTL is 10 minutes

/** VU-local state per identity email. */
const local = {};
/** @type {Identity|null} */
let current = null;
/** @type {Record<string, string>} portal -> csrf for anonymous browsing */
const anonymousCsrf = {};

function cookieName(portal, kind) {
  const secure = CFG.origins[portal].startsWith("https://");
  return `${secure ? "__Host-" : ""}bp-${portal}-${kind}`;
}

function originOf(portal) {
  const origin = CFG.origins[portal];
  if (!origin) throw new Error(`no origin for portal ${portal}`);
  return origin;
}

function stateFor(identity) {
  if (!local[`${identity.portal}:${identity.email}`]) {
    local[`${identity.portal}:${identity.email}`] = {
      browser: identity.browser,
      session: identity.session,
      csrf: "",
      lastFactorAt: Math.max(identity.first_factor_at ?? 0, identity.mfa_at ?? 0),
      lastStep: identity.last_step ?? 0,
      checkedAt: 0,
    };
  }
  return local[`${identity.portal}:${identity.email}`];
}

// Success and failure both redirect with303; only the portal home is success.
function successfulGoogleCallback(response, portal) {
  if (response.status !== 303) return false;
  const location = response.headers.Location ?? response.headers.location;
  const origin = originOf(portal);
  const expectedPath = portal === "customer" ? "/account" : "/";
  return location === origin + expectedPath || location === expectedPath;
}

/** Persist cookies the server may have rotated back into VU-local state. */
function saveCurrent() {
  if (current === null) return;
  const origin = originOf(current.portal);
  const cookies = http.cookieJar().cookiesForURL(`${origin}/`);
  const state = stateFor(current);
  const session = cookies[cookieName(current.portal, "session")];
  const browser = cookies[cookieName(current.portal, "browser")];
  if (session && session.length > 0) state.session = session[0];
  if (browser && browser.length > 0) state.browser = browser[0];
}

function setJar(portal, browser, session) {
  const origin = originOf(portal);
  const jar = http.cookieJar();
  jar.clear(`${origin}/`);
  const options = { path: "/", secure: origin.startsWith("https://"), http_only: true };
  if (browser) jar.set(`${origin}/`, cookieName(portal, "browser"), browser, options);
  if (session) jar.set(`${origin}/`, cookieName(portal, "session"), session, options);
}

/**
 * Bootstrap GET for a portal; returns the parsed AuthSession or null.
 * @param {"customer"|"admin"|"booster"} portal
 */
export function bootstrap(portal) {
  const res = http.get(`${originOf(portal)}/api/v1/auth/portals/${portal}/session`, {
    responseType: "text",
    timeout: CFG.requestTimeout,
    tags: {
      name: "/api/v1/auth/portals/{portal}/session",
      flow: "session",
      step: "bootstrap",
      portal,
      kind: "api",
      rw: "read",
      phase: currentPhase(),
    },
  });
  if (res.status !== 200) return null;
  try {
    return JSON.parse(String(res.body));
  } catch (_error) {
    return null;
  }
}

/**
 * Switch the VU to an identity: load its cookies and make sure a CSRF token is
 * cached. Returns false (and counts lt_auth_lost) when the session is no
 * longer valid; callers must then skip the iteration.
 * @param {Identity} identity
 */
export function useIdentity(identity) {
  if (current !== null && current.email !== identity.email) saveCurrent();
  const state = stateFor(identity);
  setJar(identity.portal, state.browser, state.session);
  current = identity;
  if (state.csrf === "" || Date.now() - state.checkedAt > 5 * 60 * 1000) {
    const body = bootstrap(identity.portal);
    if (!body?.user) return relogin();
    return refreshCsrf();
  }
  return true;
}

/** Re-read the CSRF token for the current identity (after rotation). */
export function refreshCsrf() {
  if (current === null) throw new Error("refreshCsrf without identity");
  const body = bootstrap(current.portal);
  const state = stateFor(current);
  if (
    body === null ||
    body.user === null ||
    body.user === undefined ||
    body.portal !== current.portal ||
    body.user.id !== current.user_id ||
    body.user.email !== current.email
  ) {
    authLost.add(1, { portal: current.portal });
    state.csrf = "";
    return false;
  }
  state.csrf = body.csrf_token;
  state.checkedAt = Date.now();
  saveCurrent();
  return true;
}

/** @returns {Identity|null} */
export function currentIdentity() {
  return current;
}

/**
 * CSRF token for a mutation on `portal`. Uses the current identity when it
 * belongs to that portal, otherwise an anonymous bootstrap token.
 * @param {"customer"|"admin"|"booster"} portal
 */
export function csrfFor(portal) {
  if (current !== null && current.portal === portal) return stateFor(current).csrf;
  if (!anonymousCsrf[portal]) {
    const body = bootstrap(portal);
    anonymousCsrf[portal] = body === null ? "" : body.csrf_token;
  }
  return anonymousCsrf[portal];
}

/** Drop identity cookies for anonymous browsing on `portal`. */
export function anonymous(portal) {
  if (current !== null) saveCurrent();
  current = null;
  http.cookieJar().clear(`${originOf(portal)}/`);
  delete anonymousCsrf[portal];
}

/** Record that a first factor or MFA verification just happened. */
export function markFactor() {
  if (current !== null) stateFor(current).lastFactorAt = Date.now();
}

/**
 * Ensure a factor within the backend's 10-minute recent window before a
 * protected action. Staff (and MFA-enrolled customers) re-verify with a fresh
 * TOTP code; one code per 30 s step per account (replay counter).
 * Returns false if the identity cannot re-verify here.
 */
export function ensureRecentVerification() {
  assertIsolated("MFA verification");
  if (current === null) return false;
  const state = stateFor(current);
  if (Date.now() - state.lastFactorAt < RECENT_WINDOW_MS) return true;
  // A completed sign-in can renew recent verification with either factor.
  // Enrolled staff use TOTP; email-only synthetic customers use linked OIDC.
  const portal = current.portal;
  if (!current.totp_secret) {
    const started = http.post(
      `${originOf(portal)}/api/v1/auth/portals/${portal}/google/start`,
      JSON.stringify({ purpose: "reauth", accept_terms: true, terms_version: __ENV.LT_ENV_MARKER }),
      {
        headers: { "Content-Type": "application/json", Origin: originOf(portal), "X-Csrf-Token": state.csrf },
        responseType: "text",
        timeout: CFG.requestTimeout,
        tags: {
          flow: "session",
          step: "first_factor",
          kind: "api",
          name: "/api/v1/auth/portals/{portal}/google/start",
        },
      },
    );
    if (started.status !== 200) return false;
    let url;
    try {
      url = JSON.parse(String(started.body)).url;
    } catch (_error) {
      return false;
    }
    const grant = control(
      __ENV.LT_STUB_GOOGLE_CONTROL,
      "POST",
      "/__control/grants",
      { email: current.email },
      "google.reauth.grant",
    );
    if (grant.status !== 200) return false;
    const authorized = control(
      __ENV.LT_STUB_GOOGLE_CONTROL,
      "POST",
      "/__control/authorize",
      { url, grant: grant.json.grant },
      "google.reauth.authorize",
    );
    const callback = authorized.json?.callback;
    if (
      authorized.status !== 200 ||
      typeof callback !== "string" ||
      !callback.startsWith(`${originOf(portal)}/api/v1/auth/portals/${portal}/google/callback?`)
    )
      return false;
    const finished = http.get(callback, {
      redirects: 0,
      timeout: CFG.requestTimeout,
      tags: {
        flow: "session",
        step: "first_factor_callback",
        kind: "api",
        name: "/api/v1/auth/portals/{portal}/google/callback",
      },
    });
    if (!successfulGoogleCallback(finished, portal) || !refreshCsrf()) return false;
    state.lastFactorAt = Date.now();
    return current.role === "customer";
  }
  let step = currentStep();
  if (step <= state.lastStep) {
    // Never reuse a step: wait for the next boundary (<= 30 s).
    const waitMs = (state.lastStep + 1) * 30000 - Date.now() + 250;
    if (waitMs > 0) sleep(waitMs / 1000);
    step = currentStep();
  }
  const res = http.post(
    `${originOf(portal)}/api/v1/auth/portals/${portal}/mfa/verify`,
    JSON.stringify({ code: totpAtStep(current.totp_secret, step) }),
    {
      headers: { "Content-Type": "application/json", Origin: originOf(portal), "X-Csrf-Token": state.csrf },
      timeout: CFG.requestTimeout,
      tags: {
        name: "/api/v1/auth/portals/{portal}/mfa/verify",
        flow: "session",
        step: "mfa.verify",
        portal,
        kind: "api",
        rw: "write",
        phase: currentPhase(),
      },
    },
  );
  state.lastStep = step;
  if (res.status !== 200) {
    authLost.add(1, { portal, reason: "mfa" });
    return false;
  }
  reauth.add(1, { portal, reason: "recent_verification" });
  state.lastFactorAt = Date.now();
  saveCurrent();
  return refreshCsrf();
}

/** Refresh after a measured login without replacing its cookies. */
export function refreshAnonymousCsrf(portal) {
  const body = bootstrap(portal);
  if (!body?.csrf_token) throw new Error("Missing current-session CSRF");
  anonymousCsrf[portal] = body.csrf_token;
  return body;
}

/** An independent cookie jar for one member of a concurrent batch. */
export function batchSession() {
  if (!current) throw new Error("Batch session requires an identity");
  saveCurrent();
  const state = stateFor(current);
  const jar = new http.CookieJar();
  const options = { path: "/", secure: true, http_only: true };
  jar.set(originOf(current.portal) + "/", cookieName(current.portal, "browser"), state.browser, options);
  jar.set(originOf(current.portal) + "/", cookieName(current.portal, "session"), state.session, options);
  return { portal: current.portal, csrf: state.csrf, jar };
}

// Normal re-login for idle/absolute session expiry; no protected request is
// retried. First factor + staff MFA finish before the journey starts.
export function relogin() {
  assertIsolated("Synthetic session renewal");
  if (!current?.google_linked) throw new Error("Expired identity lacks isolated Google binding");
  const state = stateFor(current),
    portal = current.portal;
  const session = bootstrap(portal);
  if (!session?.csrf_token) return false;
  state.csrf = session.csrf_token;
  const start = http.post(
    `${originOf(portal)}/api/v1/auth/portals/${portal}/google/start`,
    JSON.stringify({ purpose: "login", accept_terms: true, terms_version: __ENV.LT_ENV_MARKER }),
    {
      headers: { "Content-Type": "application/json", Origin: originOf(portal), "X-Csrf-Token": state.csrf },
      responseType: "text",
      timeout: CFG.requestTimeout,
      tags: { flow: "session", step: "renew", kind: "api", name: "/api/v1/auth/portals/{portal}/google/start" },
    },
  );
  if (start.status !== 200) return false;
  const grant = control(
    __ENV.LT_STUB_GOOGLE_CONTROL,
    "POST",
    "/__control/grants",
    { email: current.email },
    "google.renew.grant",
  );
  if (grant.status !== 200) return false;
  let url;
  try {
    url = JSON.parse(String(start.body)).url;
  } catch (_error) {
    return false;
  }
  const authorization = control(
    __ENV.LT_STUB_GOOGLE_CONTROL,
    "POST",
    "/__control/authorize",
    { url, grant: grant.json.grant },
    "google.renew.authorize",
  );
  const callback = authorization.json?.callback;
  if (
    authorization.status !== 200 ||
    typeof callback !== "string" ||
    !callback.startsWith(`${originOf(portal)}/api/v1/auth/portals/${portal}/google/callback?`)
  )
    return false;
  const result = http.get(callback, {
    redirects: 0,
    timeout: CFG.requestTimeout,
    tags: {
      flow: "session",
      step: "renew_callback",
      kind: "api",
      name: "/api/v1/auth/portals/{portal}/google/callback",
    },
  });
  if (!successfulGoogleCallback(result, portal) || !refreshCsrf()) return false;
  state.lastFactorAt = current.totp_secret ? 0 : Date.now();
  if (current.totp_secret && !ensureRecentVerification()) return false;
  reauth.add(1, { portal, reason: "session_expiry" });
  return refreshCsrf();
}
