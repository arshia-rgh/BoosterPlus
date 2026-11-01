import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { test } from "@playwright/test";
import { configuration, identityCookie, renewIdentity } from "./context.mjs";
import { assertSchema } from "./schema.mjs";
import { assert, privateJSON, pinnedRequest } from "../bin/safety.mjs";

const contract = JSON.parse(await readFile(new URL("../config/api-observations.json", import.meta.url), "utf8"));
let config, state, catalog;
test.beforeAll(async () => {
  config = await configuration();
  assert(
    config.mode === "isolated" && process.env.LT_ALLOW_ISOLATED_WRITES === "1",
    "Authenticated API observations are isolated-only",
  );
  state = await privateJSON(config.state_file);
  catalog = await privateJSON(config.catalog_file);
  assert(
    state.marker === config.env_marker && catalog.marker === config.env_marker,
    "Observation fixture marker mismatch",
  );
});
function property(value, path) {
  return path.split(".").reduce((current, key) => current?.[key], value);
}
function binding(name, values) {
  const constants = {
    $marker: config.env_marker,
    $portal: values.portal,
    $legal: "legal",
    $incoming: "incoming",
    $one: 1,
    $shop_product: "shop_product",
    $identity_id: values.identity?.user_id,
    $job: values.job,
  };
  const value = name.startsWith("$")
    ? constants[name]
    : property({ catalog, browser: catalog.browser_data, obs: catalog.observation_data }, name);
  assert(value !== undefined && value !== null && value !== "", `Observation binding missing: ${name}`);
  return value;
}
function identityFor(entry, portal) {
  if (entry.portal_cases)
    return state.identities.find(
      (identity) => identity.role === (portal === "admin" ? "owner" : portal) && !identity.fixture_only,
    );
  if (entry.audience === "public") return null;
  if (entry.email) {
    const email = binding(entry.email, { portal });
    return state.identities.find((identity) => identity.email === email);
  }
  return state.identities.find((identity) => identity.role === entry.audience && !identity.fixture_only);
}
function parsed(response) {
  try {
    return JSON.parse(response.body);
  } catch {
    throw new Error("Observation response was not JSON");
  }
}
async function read(path, values, options = {}) {
  const url = values.origin + path;
  return pinnedRequest(config, url, {
    ...options,
    timeout: 20000,
    localAddress: values.identity?.client_ip,
    headers: {
      Accept: options.binary ? "image/*,application/octet-stream" : "application/json",
      ...(values.identity ? { Cookie: identityCookie(values.identity), "X-Playora-Portal": values.portal } : {}),
      ...(options.headers ?? {}),
    },
  });
}
async function verifiedSession(values) {
  if (!values.identity) return null;
  const session = await renewIdentity(config, values.identity);
  assert(
    session.portal === values.portal &&
      session.terms_version === config.env_marker &&
      session.user?.id === values.identity.user_id &&
      session.user?.email === values.identity.email &&
      session.mfa_required === false,
    "Observation identity binding failed",
  );
  return session;
}

for (const entry of contract.cases)
  for (const portalCase of entry.portal_cases ?? [null])
    test(`API GET ${entry.operationId}${portalCase ? ` (${portalCase})` : ""}`, async () => {
      const portal =
        portalCase ?? (entry.audience === "owner" ? "admin" : entry.audience === "booster" ? "booster" : "customer");
      const identity = identityFor(entry, portal);
      assert(entry.audience === "public" || identity, "Observation identity is absent");
      const values = {
        portal,
        identity,
        origin: entry.path.startsWith("/health/") ? config.api_origin : config.origins[portal],
      };
      const session = await verifiedSession(values);
      if (entry.discover) {
        const discovery = await read(entry.discover.path, values);
        assert(discovery.status === 200, "Synthetic observation discovery failed");
        values.job = property(parsed(discovery), entry.discover.property);
        assert(values.job, "Dedicated environment has no job to observe");
      }
      let path = entry.path.replace(/\{([^}]+)\}/g, (_match, key) =>
        encodeURIComponent(String(binding(entry.parameters[key], values))),
      );
      const query = new URLSearchParams(
        Object.entries(entry.query).map(([key, value]) => [key, String(binding(value, values))]),
      );
      if (query.size) path += `?${query}`;
      if (entry.prepare === "media-grant") {
        const grantPath = path.replace(/\/content(?:\?.*)?$/, "/grant");
        const grant = await read(grantPath, values, {
          method: "POST",
          headers: { Origin: values.origin, "X-CSRF-Token": session.csrf_token },
        });
        assert(grant.status === 200, "Isolated media grant preparation failed");
        const url = new URL(parsed(grant).url, values.origin);
        assert(
          url.origin === values.origin &&
            url.pathname === path.split("?")[0] &&
            !url.username &&
            !url.password &&
            !url.hash &&
            url.searchParams.has("expires") &&
            url.searchParams.has("signature"),
          "Media grant target binding failed",
        );
        path = url.pathname + url.search;
      }
      const response = await read(path, values, { binary: Boolean(entry.binary) });
      assert(response.status === entry.status, `GET observation failed: ${entry.operationId}`);
      if (entry.binary) {
        assert(
          Buffer.isBuffer(response.bodyBytes) &&
            response.bodyBytes.length > 0 &&
            /^(image\/|application\/octet-stream)/.test(response.headers["content-type"] ?? ""),
          "Binary observation body/type mismatch",
        );
        const checksum = createHash("sha256").update(response.bodyBytes).digest("hex");
        const repeated = await read(path, values, { binary: true });
        assert(
          repeated.status === 200 &&
            Buffer.isBuffer(repeated.bodyBytes) &&
            createHash("sha256").update(repeated.bodyBytes).digest("hex") === checksum,
          "Repeated image bytes changed",
        );
        if (entry.audience === "public") {
          const validCache = (headers) => {
            const directives = (headers["cache-control"] ?? "")
              .toLowerCase()
              .split(",")
              .map((v) => v.trim());
            return (
              !headers["set-cookie"] &&
              ["public", "max-age=0", "must-revalidate"].every((v) => directives.includes(v)) &&
              !directives.includes("private") &&
              !directives.includes("no-store")
            );
          };
          assert(
            validCache(response.headers) && response.headers.etag === `"${checksum}"`,
            "Published image must support cookieless revalidation with a checksum validator",
          );
          const unchanged = await read(path, values, {
            headers: { "If-None-Match": response.headers.etag },
            binary: true,
          });
          assert(
            unchanged.status === 304 &&
              unchanged.bodyBytes?.length === 0 &&
              validCache(unchanged.headers) &&
              unchanged.headers.etag === response.headers.etag,
            "Unchanged published image did not revalidate without bytes",
          );
        }
      } else if (entry.stream) {
        assert(
          (response.headers["content-type"] ?? "").startsWith("text/event-stream") &&
            /^(?:id:|event:|: heartbeat)/m.test(response.body),
          "Bounded SSE protocol response missing",
        );
      } else {
        const value = parsed(response);
        assertSchema(value, entry.response_schema, contract.schemas);
        for (const check of entry.assertions)
          assert(
            JSON.stringify(property(value, check.field)) === JSON.stringify(binding(check.equals, values)),
            "Observation resource identity mismatch",
          );
        if (entry.portal_cases)
          assert(
            value.portal === portal && value.user?.id === identity.user_id,
            "Portal session response bound incorrectly",
          );
      }
      test.info().annotations.push({
        type: "coverage",
        description: "authenticated functional GET observation; business mutations are not implied",
      });
    });
