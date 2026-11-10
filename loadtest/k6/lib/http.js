// HTTP client wrapper for every SUT request (edge lane by default).
//
// - Adds Origin/X-Csrf-Token/Content-Type to mutations (backend CSRF rules).
// - Adds X-Playora-Portal on shared routes (/me, /media, /conversations) when
//   the caller is a staff portal; customer is the backend default.
// - Tags every request with flow/step/name/portal/rw/kind/lane/phase. `name`
//   is the URL template, so IDs never become metric tags.
// - Classifies 429, 5xx and transport timeouts into lt_* counters. No retries:
//   retries would hide failures.
// - API lane (isolated only, LT_ALLOW_API_LANE=1) talks to the API service on
//   the private load network with that environment's own proxy key and a
//   synthetic client IP; used by health probes and scalability lane=api.
import http from "k6/http";
import { CFG, env } from "./config.js";
import { RUN, assertIsolated } from "./guard.js";
import { throttled, timeouts, unexpectedStatus, upstreamErrors } from "./metrics.js";
import { currentPhase } from "./phases.js";
import { csrfFor, currentIdentity } from "./session.js";

const SHARED_PREFIXES = ["/api/v1/me", "/api/v1/media", "/api/v1/conversations"];
const callbacks = {};

/** @param {number[]} statuses */
function callbackFor(statuses) {
  const key = statuses.join(",");
  if (!callbacks[key]) callbacks[key] = http.expectedStatuses(...statuses);
  return callbacks[key];
}

const DEFAULT_EXPECT = [200];

/**
 * @typedef {object} RequestOptions
 * @property {string} flow  flow id, e.g. F01
 * @property {string} step  dotted step name, e.g. shop.list.sort
 * @property {string} [name] URL template; required when the path has IDs
 * @property {"customer"|"admin"|"booster"} [portal]
 * @property {"read"|"write"} [rw]
 * @property {"api"|"page"|"asset"|"stream"|"callback"|"data"} [kind]
 * @property {number[]} [expect] expected statuses (non-listed count as failures)
 * @property {boolean} [parse] parse a JSON body into result.json
 * @property {boolean} [keepBody] keep the raw text body (pages whose assets are fetched)
 * @property {Record<string,string>} [headers]
 * @property {string} [timeout]
 * @property {"edge"|"api"} [lane]
 * @property {Record<string,string>} [tags] extra static tags (e.g. bucket)
 */

function baseFor(portal, lane) {
  if (lane === "api") {
    if (!CFG.apiLane || RUN.mode !== "isolated") throw new Error("API lane is disabled");
    return CFG.apiOrigin;
  }
  return CFG.origins[portal];
}

function isShared(path) {
  return SHARED_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`),
  );
}

/**
 * @param {string} method
 * @param {string} path
 * @param {string|ArrayBuffer|null} body
 * @param {RequestOptions} opts
 */
function send(method, path, body, opts) {
  if (!/^\/(?!\/)/u.test(path) || /[\\\r\n#]/u.test(path)) throw new Error("unsafe request path");
  if (!["GET", "HEAD"].includes(method)) {
    assertIsolated("API mutation");
    if (/\/(publish|resume|purchasing|stock)(?:\?|$)/u.test(path) && !CFG.publication)
      throw new Error("Synthetic publication opt-in required");
    if (/\/(refunds|payouts)\//u.test(path) && __ENV.LT_ALLOW_STUB_PAYOUTS !== "1")
      throw new Error("Stub payout opt-in required");
  }
  const portal = opts.portal ?? "customer";
  const lane = opts.lane ?? "edge";
  const kind = opts.kind ?? "api";
  const rw = opts.rw ?? (method === "GET" || method === "HEAD" ? "read" : "write");
  const name = opts.name ?? path.split("?")[0];
  /** @type {Record<string,string>} */
  const headers = { Accept: kind === "page" ? "text/html" : "application/json", ...(opts.headers ?? {}) };
  if (
    kind === "callback" &&
    (method !== "POST" || portal !== "customer" || lane !== "edge" || !path.startsWith("/api/v1/webhooks/"))
  )
    throw new Error("Callbacks require the customer webhook surface");
  if (method !== "GET" && method !== "HEAD" && kind !== "callback") {
    headers.Origin = CFG.origins[portal];
    headers["X-Csrf-Token"] = csrfFor(portal);
    if (body !== null && headers["Content-Type"] === undefined) headers["Content-Type"] = "application/json";
  }
  if (portal !== "customer" && isShared(path)) headers["X-Playora-Portal"] = portal;
  if (lane === "api") {
    const identity = currentIdentity();
    headers["X-Booster-Proxy-Key"] = env("LT_API_PROXY_KEY");
    headers["X-Playora-Request-Origin"] = CFG.origins[portal];
    headers["X-Booster-Client-IP"] = identity?.client_ip ?? "198.18.255.1";
  }
  const expect = opts.expect ?? DEFAULT_EXPECT;
  const tags = {
    flow: opts.flow,
    step: opts.step,
    name,
    portal,
    rw,
    kind,
    lane,
    phase: currentPhase(),
    ...(opts.tags ?? {}),
  };
  const timeout =
    opts.timeout ?? (kind === "page" ? CFG.pageTimeout : method === "PUT" ? CFG.uploadTimeout : CFG.requestTimeout);
  const params = {
    ...(kind === "callback" ? { jar: new http.CookieJar() } : {}),
    headers,
    tags,
    timeout,
    responseCallback: callbackFor(expect),
    responseType: /** @type {import("k6/http").ResponseType} */ (opts.parse || opts.keepBody ? "text" : "none"),
  };
  const url = `${baseFor(portal, lane)}${path}`;
  const res = http.request(method, url, body, params);
  classify(res, expect, tags);
  let json = null;
  if (opts.parse && expect.includes(res.status) && res.body) {
    try {
      json = JSON.parse(String(res.body));
    } catch (_error) {
      json = null;
    }
  }
  return { res, ok: expect.includes(res.status), json };
}

/**
 * @param {import("k6/http").RefinedResponse<any>} res
 * @param {number[]} expect
 * @param {Record<string,string>} tags
 */
function classify(res, expect, tags) {
  const small = { flow: tags.flow, step: tags.step, portal: tags.portal, phase: tags.phase };
  if (res.status === 0) {
    timeouts.add(1, { ...small, error_code: String(res.error_code) });
    return;
  }
  if (res.status === 429 && !expect.includes(429)) throttled.add(1, { ...small, bucket: tags.bucket ?? tags.name });
  if ((res.status === 502 || res.status === 503 || res.status === 504) && !expect.includes(res.status)) {
    upstreamErrors.add(1, small);
  }
  if (!expect.includes(res.status)) unexpectedStatus.add(1, { ...small, status: String(res.status) });
}

export const api = {
  send,
  // One authenticated identity owns this batch. Different request keys test
  // contention; identical keys test at-most-once effects. Cross-user races use
  // separate fixture identities in the browser concurrency suite.
  batch(path, bodies, opts) {
    assertIsolated("Concurrent API mutations");
    if (!/^\/(?!\/)/u.test(path) || /[\\\r\n#]/u.test(path)) throw new Error("Unsafe batch path");
    if (bodies.length < 2 || bodies.length > 32) throw new Error("Race width must be 2..32");
    const portal = opts.portal ?? "customer";
    const callback = opts.kind === "callback";
    if (callback && (portal !== "customer" || !path.startsWith("/api/v1/webhooks/") || opts.sessions || opts.paths))
      throw new Error("Callback races require one anonymous customer webhook target");
    const headers = {
      "Content-Type": "application/json",
      ...(callback ? {} : { Origin: CFG.origins[portal], "X-Csrf-Token": csrfFor(portal) }),
      ...(opts.headers ?? {}),
    };
    if (portal !== "customer" && isShared(path)) headers["X-Playora-Portal"] = portal;
    const tags = {
      flow: opts.flow,
      step: "race",
      name: opts.name,
      portal,
      kind: callback ? "callback" : "api",
      rw: "write",
      phase: currentPhase(),
    };
    return Object.values(
      http.batch(
        bodies.map((body, index) => {
          const session = opts.sessions?.[index];
          if (session && session.portal !== portal) throw new Error("Race session portal mismatch");
          const target = opts.paths?.[index] ?? path;
          if (!/^\/(?!\/)/u.test(target) || /[\\\r\n#]/u.test(target)) throw new Error("Unsafe race target");
          if (/\/(publish|resume|purchasing|stock)(?:\?|$)/u.test(target) && !CFG.publication)
            throw new Error("Publication opt-in required");
          if (/\/(refunds|payouts)\//u.test(target) && __ENV.LT_ALLOW_STUB_PAYOUTS !== "1")
            throw new Error("Payout opt-in required");
          return {
            method: "POST",
            url: `${CFG.origins[portal]}${target}`,
            body: JSON.stringify(body),
            params: {
              headers: { ...headers, ...(session ? { "X-Csrf-Token": session.csrf } : {}) },
              ...(callback ? { jar: new http.CookieJar() } : session ? { jar: session.jar } : {}),
              tags,
              timeout: CFG.requestTimeout,
              responseType: "text",
              responseCallback: callbackFor(opts.expect),
            },
          };
        }),
      ),
    );
  },
  /** @param {string} path @param {RequestOptions} opts */
  get(path, opts) {
    return send("GET", path, null, opts);
  },
  /** @param {string} path @param {RequestOptions} opts */
  head(path, opts) {
    return send("HEAD", path, null, opts);
  },
  /** @param {string} path @param {unknown} body @param {RequestOptions} opts */
  post(path, body, opts) {
    return send("POST", path, body === undefined || body === null ? null : JSON.stringify(body), opts);
  },
  /**
   * Raw POST (exact bytes), e.g. stub-signed IPN bodies that must not be
   * re-serialised.
   * @param {string} path @param {string} raw @param {RequestOptions} opts
   */
  postRaw(path, raw, opts) {
    return send("POST", path, raw, opts);
  },
  /** @param {string} path @param {ArrayBuffer} bytes @param {RequestOptions} opts */
  put(path, bytes, opts) {
    return send("PUT", path, bytes, opts);
  },
};

/**
 * SSR page document GET (HTML). Assets are optional: see assetsFrom().
 * @param {string} path
 * @param {RequestOptions} opts
 */
export function page(path, opts) {
  return send("GET", path, null, {
    kind: "page",
    rw: "read",
    ...opts,
    parse: false,
    headers: { ...(opts.headers ?? {}), "Accept-Encoding": "zstd, br, gzip" },
  });
}

/** Per-VU static asset cache emulating a browser cache. */
const assetCache = {};

/**
 * Fetch hashed static assets referenced by an SSR document once per VU (60%
 * of journeys start with a cold cache via resetAssetCache()). Needs the page
 * body, so call page(..., {keepBody: true}) first when asset load matters.
 * @param {import("k6/http").RefinedResponse<any>} res
 * @param {{flow: string, portal?: "customer"|"admin"|"booster"}} opts
 */
export function assetsFrom(res, opts) {
  if (!res.body) return 0;
  const html = String(res.body);
  const urls = new Set();
  for (const match of html.matchAll(/<(?:script|link)[^>]+(?:src|href)="(\/assets\/[^"#?]+)"/gu)) urls.add(match[1]);
  let fetched = 0;
  for (const url of urls) {
    if (assetCache[url]) continue;
    assetCache[url] = true;
    send("GET", url, null, {
      flow: opts.flow,
      step: "asset",
      name: "/assets/{file}",
      portal: opts.portal ?? "customer",
      kind: "asset",
      rw: "read",
      headers: { Accept: "*/*", "Accept-Encoding": "zstd, br, gzip" },
    });
    fetched += 1;
  }
  return fetched;
}

/** Start the next journey with a cold browser cache. */
export function resetAssetCache() {
  for (const key of Object.keys(assetCache)) delete assetCache[key];
}
