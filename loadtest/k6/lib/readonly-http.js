// The ONLY HTTP surface allowed in smoke-readonly scripts: GET and HEAD.
// bin/lt statically scans smoke-readonly bundles and refuses any other
// k6/http use outside this file and lib/guard.js (whose setup fingerprint is
// GET-only). Production smoke must never send a mutation.
import http from "k6/http";
import { CFG } from "./config.js";
import { currentPhase } from "./phases.js";

/**
 * @param {"GET"|"HEAD"} method
 * @param {"customer"|"admin"|"booster"} portal
 * @param {string} path
 * @param {{name: string, step: string, expect?: number[], parse?: boolean, headers?: Record<string,string>}} opts
 */
function readonly(method, portal, path, opts) {
  if (!path.startsWith("/")) throw new Error("absolute paths only");
  const expect = opts.expect ?? [200];
  const res = http.request(method, `${CFG.origins[portal]}${path}`, null, {
    headers: { Accept: "application/json, text/html;q=0.9", ...(opts.headers ?? {}) },
    tags: {
      flow: "smoke",
      step: opts.step,
      name: opts.name,
      portal,
      kind: path.startsWith("/api/") ? "api" : "page",
      rw: "read",
      lane: "edge",
      phase: currentPhase(),
    },
    timeout: "15s",
    responseType: opts.parse ? "text" : "none",
    responseCallback: http.expectedStatuses(...expect),
  });
  let json = null;
  if (opts.parse && res.status === 200) {
    try {
      json = JSON.parse(String(res.body));
    } catch (_error) {
      json = null;
    }
  }
  return { res, ok: expect.includes(res.status), json };
}

export const ro = {
  /** @param {"customer"|"admin"|"booster"} portal @param {string} path @param {{name: string, step: string, expect?: number[], parse?: boolean, headers?: Record<string,string>}} opts */
  get(portal, path, opts) {
    return readonly("GET", portal, path, opts);
  },
  /** @param {"customer"|"admin"|"booster"} portal @param {string} path @param {{name: string, step: string, expect?: number[], headers?: Record<string,string>}} opts */
  head(portal, path, opts) {
    return readonly("HEAD", portal, path, opts);
  },
};
