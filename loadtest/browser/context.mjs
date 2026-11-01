import { assert, pinnedRequest, privateJSON, validateConfig, productionHost, within } from "../bin/safety.mjs";
import { Portal, settings } from "../seed/client.mjs";

const identityClients = new WeakMap();
const videoID = "[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}";
const publicVideoPath = new RegExp("^/api/v1/videos/" + videoID + "$");
const videoStreamPath = new RegExp("^/api/v1/media/videos/" + videoID + "/stream$");

export async function configuration() {
  assert(process.env.LT_CONFIG_FILE, "Use the guarded launcher");
  const config = validateConfig(await privateJSON(process.env.LT_CONFIG_FILE));
  const proof = process.env.LT_PREFLIGHT ?? "";
  assert(
    config.pins &&
      /^lt\d{8}[0-9a-f]{6}:[0-9a-f]{64}$/.test(proof) &&
      proof.startsWith(`${config.run_id}:`) &&
      config.run_id === process.env.LT_RUN_ID,
    "Guarded launcher proof missing",
  );
  const origins = Object.values(config.origins);
  if (config.mode === "isolated") origins.push(config.media_origin);
  for (const value of origins) {
    const host = new URL(value).hostname;
    assert(config.pins[host], "Browser destination pin missing");
    if (productionHost(host))
      assert(
        config.mode === "smoke-readonly" &&
          process.env.LT_PRODUCTION_SMOKE === `get-head-only:${new Date().toISOString().slice(0, 10)}`,
        "Production smoke override required at browser entrypoint",
      );
  }
  for (const [host, ip] of Object.entries(config.pins)) {
    if (config.mode === "isolated")
      assert(!productionHost(host) && !productionHost(ip) && within(ip, config.isolated_cidrs), "Unsafe isolated pin");
    assert(!within(ip, config.extra_deny_cidrs ?? []), "Denied browser pin");
    assert(
      !(config.extra_deny_hosts ?? []).some((value) => host === value || host.endsWith(`.${value}`)),
      "Denied browser hostname",
    );
    if (productionHost(host) || productionHost(ip))
      assert(
        config.mode === "smoke-readonly" &&
          process.env.LT_PRODUCTION_SMOKE === `get-head-only:${new Date().toISOString().slice(0, 10)}`,
        "Production smoke override required at browser entrypoint",
      );
  }
  return config;
}

// Every actual readonly dispatch is counted, paced and deadline-bound. This
// client never follows redirects, retries, authenticates or reads a state file.
export function readonlyClient(config) {
  let count = 0,
    last = 0;
  const began = Date.now();
  return async (path, portal = "customer", method = "GET") => {
    assert(
      ["GET", "HEAD"].includes(method) && /^\/(?!\/)/.test(path) && !/[\\\r\n#]/.test(path),
      "Readonly request refused",
    );
    assert(Object.hasOwn(config.origins, portal), "Unknown portal");
    assert(++count <= 40 && Date.now() - began < 120000, "Readonly request budget exhausted");
    const pause = Math.max(0, last + 1000 - Date.now());
    if (pause) await new Promise((resolve) => setTimeout(resolve, pause));
    last = Date.now();
    assert(Date.now() - began < 120000, "Readonly deadline expired");
    return pinnedRequest(config, config.origins[portal] + path, {
      method,
      headers: { Accept: "text/html,application/json", "User-Agent": "PLAYORA-readonly-smoke" },
      timeout: Math.min(15000, 120000 - (Date.now() - began)),
    });
  };
}

export function identityCookie(identity) {
  assert(identity && ["customer", "admin", "booster"].includes(identity.portal), "Synthetic portal identity missing");
  for (const kind of ["browser", "session"])
    assert(
      typeof identity[kind] === "string" && identity[kind] && !/[;\r\n]/.test(identity[kind]),
      "Invalid synthetic cookie",
    );
  return ["browser", "session"].map((kind) => `__Host-bp-${identity.portal}-${kind}=${identity[kind]}`).join("; ");
}

export async function renewIdentity(config, identity) {
  assert(
    config.mode === "isolated" && process.env.LT_ALLOW_ISOLATED_WRITES === "1",
    "Synthetic renewal is isolated-only",
  );
  identityCookie(identity); // Validate the existing saved credential shape first.
  let client = identityClients.get(identity);
  if (!client) {
    const prepared = settings();
    assert(
      prepared.marker === config.env_marker && prepared.transportConfig.run_id === config.run_id,
      "Renewal configuration binding failed",
    );
    const prefix = `__Host-bp-${identity.portal}-`;
    client = new Portal(
      { ...prepared, allowBootstrap: false },
      {
        ...identity,
        cookies: {
          ...identity.cookies,
          [`${prefix}browser`]: identity.browser,
          [`${prefix}session`]: identity.session,
        },
      },
    );
    identityClients.set(identity, client);
  }
  // The ordinary session endpoint detects expiry/revocation. Renewal uses the
  // prepared local OIDC provider and real saved TOTP, never a session/MFA bypass.
  const body = await client.ensureSession();
  assert(
    body.portal === identity.portal &&
      body.user?.id === identity.user_id &&
      body.user?.email === identity.email &&
      body.terms_version === config.env_marker &&
      body.mfa_required === false,
    "Synthetic browser identity binding failed",
  );
  Object.assign(identity, client.snapshot()); // Private rotation stays in memory.
  return body;
}

// Only inherent conversation read markers may mutate isolated browser state.
// All business writes stay in the guarded k6 suite.
function permittedReadMarker(request, config, identity, headers) {
  if (!identity || process.env.LT_ALLOW_ISOLATED_WRITES !== "1") return false;
  const url = new URL(request.url());
  if (request.method() !== "POST" || url.origin !== config.origins[identity.portal] || url.search || url.hash)
    return false;
  const expected =
    identity.portal === "admin"
      ? /^\/api\/v1\/admin\/conversations\/[0-9a-f-]{36}\/read$/
      : /^\/api\/v1\/conversations\/[0-9a-f-]{36}\/read$/;
  if (
    !expected.test(url.pathname) ||
    headers.origin !== url.origin ||
    !/^application\/json(?:;|$)/i.test(headers["content-type"] ?? "") ||
    (headers["x-csrf-token"] ?? "").length < 40
  )
    return false;
  if (identity.portal === "booster" && headers["x-playora-portal"] !== "booster") return false;
  const text = request.postData() ?? "";
  if (Buffer.byteLength(text) > 128) return false;
  try {
    const body = JSON.parse(text);
    return (
      Object.keys(body).join(",") === "sequence" &&
      Number.isInteger(body.sequence) &&
      body.sequence >= 0 &&
      body.sequence <= 2147483646
    );
  } catch {
    return false;
  }
}

export async function isolatedContext(browserType, config, identity) {
  assert(
    config.mode === "isolated" && process.env.LT_ALLOW_ISOLATED_WRITES === "1",
    "Browser route sweep is isolated-only",
  );
  if (identity) await renewIdentity(config, identity);
  // The namespace firewall remains authoritative for browser background traffic.
  const maps = Object.entries(config.pins)
    .map(([host, ip]) => `MAP ${host} ${ip}`)
    .join(", ");
  const browser = await browserType.launch({
    args: [
      "--no-proxy-server",
      `--host-resolver-rules=${maps}, MAP * ~NOTFOUND`,
      "--disable-background-networking",
      "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    ],
  });
  const context = await browser.newContext({ serviceWorkers: "block", ignoreHTTPSErrors: false });
  const origins = new Set(Object.values(config.origins));
  const traffic = { requests: 0, readMarkers: 0, refusedMutations: 0, refusedDestinations: 0, refusedSockets: 0 };
  await context.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    const media = config.media_origin === url.origin;
    if (
      ++traffic.requests > 1200 ||
      (!media && !origins.has(url.origin)) ||
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password
    ) {
      traffic.refusedDestinations++;
      return route.abort("blockedbyclient");
    }
    if (media) {
      const headers = await request.allHeaders();
      const publicVideo = publicVideoPath.test(url.pathname) && !url.search;
      const stream =
        videoStreamPath.test(url.pathname) &&
        url.searchParams.size === 4 &&
        ["expires", "signature", "disposition", "sid"].every((key) => url.searchParams.get(key)) &&
        url.searchParams.get("disposition") === "inline";
      if (
        !["GET", "HEAD"].includes(request.method()) ||
        !(publicVideo || stream) ||
        ["authorization", "proxy-authorization", "cookie", "x-csrf-token", "x-playora-portal"].some(
          (key) => key in headers,
        )
      ) {
        traffic.refusedDestinations++;
        return route.abort("blockedbyclient");
      }
      return route.continue();
    }
    if (["GET", "HEAD"].includes(request.method())) return route.continue();
    if (permittedReadMarker(request, config, identity, await request.allHeaders())) {
      traffic.readMarkers++;
      return route.continue();
    }
    traffic.refusedMutations++;
    return route.abort("blockedbyclient");
  });
  await context.routeWebSocket("**/*", (socket) => {
    traffic.refusedSockets++;
    socket.close();
  });
  if (identity) {
    const url = new URL(config.origins[identity.portal]);
    await context.addCookies(
      ["browser", "session"].map((kind) => ({
        name: `__Host-bp-${identity.portal}-${kind}`,
        value: identity[kind],
        domain: url.hostname,
        path: "/",
        secure: true,
        httpOnly: true,
        sameSite: "Lax",
      })),
    );
  }
  return { browser, context, traffic };
}
