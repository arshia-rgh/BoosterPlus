import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import http from "node:http";
import https from "node:https";
import express from "express";
import Negotiator from "negotiator";
import { createRequestHandler } from "@react-router/express";
import {
  portalOrigins,
  portalForHost,
  legacyPortalTarget,
  mediaOrigin,
  mediaHostPath,
} from "./portal-hosts.mjs";

const environment = process.env.APP_ENV ?? "development";
if (!["development", "test", "staging", "production"].includes(environment))
  throw new Error("Invalid APP_ENV");
if (["staging", "production"].includes(environment)) {
  if (
    !process.env.ACCOUNT_TERMS_TEXT?.trim() ||
    !process.env.TERMS_VERSION ||
    process.env.TERMS_VERSION.startsWith("development-") ||
    (process.env.PROXY_SHARED_KEY?.length ?? 0) < 32 ||
    !process.env.API_ORIGIN
  )
    throw new Error(
      "Configure approved terms, API origin, and proxy secret before public deployment",
    );
}
const application = process.env.FRONTEND_APP ?? "both";
if (!["both", "storefront", "admin", "booster"].includes(application))
  throw new Error("Invalid FRONTEND_APP");
const origins = portalOrigins(process.env);
const media = mediaOrigin(process.env, origins);
const mediaHost = media ? new URL(media).host : "";
if (origins && application === "both" && environment === "production")
  throw new Error("Production portal hosts require an explicit application");
const app = express();
app.disable("x-powered-by");
// Trust only explicitly configured gateway addresses, never arbitrary forwarding headers.
if (process.env.TRUST_PROXY_CIDRS)
  app.set("trust proxy", process.env.TRUST_PROXY_CIDRS.split(","));
const api = new URL(process.env.API_ORIGIN ?? "http://127.0.0.1:8080");
if (
  !["http:", "https:"].includes(api.protocol) ||
  api.username ||
  api.password ||
  api.pathname !== "/" ||
  api.search ||
  api.hash
)
  throw new Error("API_ORIGIN must be a trusted HTTP origin");
const proxyKey = process.env.PROXY_SHARED_KEY ?? "";
if (["staging", "production"].includes(environment)) {
  const startupPortal =
    application === "admin"
      ? "admin"
      : application === "booster"
        ? "booster"
        : "customer";
  const startupHeaders = origins
    ? {
        "X-Booster-Proxy-Key": proxyKey,
        "X-Playora-Request-Origin": origins[startupPortal],
        "X-Playora-Portal": startupPortal,
      }
    : {};
  const response = await fetch(
    new URL(
      origins
        ? `/api/v1/auth/portals/${startupPortal}/session`
        : "/api/v1/auth/session",
      api,
    ),
    {
      headers: startupHeaders,
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!response.ok)
    throw new Error("Identity backend is unavailable at startup");
  const session = await response.json();
  if (session.terms_version !== process.env.TERMS_VERSION) {
    const policyResponse = await fetch(new URL("/api/v1/site/legal", api), {
      // Public reads have no staff portal selector. They carry only the
      // authenticated proxy authority and this server's validated origin.
      headers: origins
        ? {
            "X-Booster-Proxy-Key": proxyKey,
            "X-Playora-Request-Origin": origins[startupPortal],
          }
        : {},
      signal: AbortSignal.timeout(10000),
      redirect: "error",
    });
    if (!policyResponse.ok)
      throw new Error("Published legal terms are unavailable");
    const policy = await policyResponse.json();
    if (
      !policy.release_id ||
      policy.kind !== "legal" ||
      policy.label !== session.terms_version ||
      typeof policy.data?.text !== "string" ||
      !policy.data.text.trim()
    )
      throw new Error("Frontend and backend account terms versions must match");
  }
}

app.use((req, res, next) => {
  const nonce = randomBytes(24).toString("base64");
  req.headers["x-csp-nonce"] = nonce;
  res.set({
    "Content-Security-Policy": `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self'; img-src 'self' data:; media-src 'self' blob:${media ? " " + media : ""}; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`,
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  // Discovery pages may be indexed. Every workspace, identity/API endpoint and
  // unknown path is excluded; this is crawl guidance, never authorization.
  const publicBrandAsset = new Set([
    "/favicon.ico",
    "/brand/playora-icon-96.png",
    "/brand/playora-logo-512.png",
    "/brand/playora-symbol.svg",
    "/brand/playora-share.jpg",
    "/brand/playora-share-v2.jpg",
    "/brand/apple-touch-icon-180.png",
    "/brand/icon-192.png",
    "/brand/icon-maskable-192.png",
    "/brand/icon-maskable-512.png",
    "/site.webmanifest",
  ]).has(req.path);
  const publicPath =
    publicBrandAsset ||
    /^\/(?:(?:ar|fr|id|ja|zh-hans|ru)(?:\/|$))?(?:$|games(?:\/|$)|accounts(?:\/|$)|terms\/?$|policies\/|how-it-works\/?$|contact\/?$|sitemap\.xml$|sitemap-pages\.xml$|robots\.txt$)/.test(
      req.path,
    );
  if (!publicPath || req.path.startsWith("/availability/unsubscribe"))
    res.set("X-Robots-Tag", "noindex, nofollow");
  if (req.secure)
    res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
app.use((req, res, next) => {
  // The SSR routing context is internal. A client cannot choose a portal through
  // this header, and forwarded host headers never select the application.
  delete req.headers["x-playora-frontend-portal"];
  if (req.path === "/healthz" && ["GET", "HEAD"].includes(req.method))
    return res.status(200).type("text/plain").send("OK");
  if (!origins) return next();
  // MEDIA211: the DNS-only media host forwards only video byte reads to the
  // API as anonymous customer requests; cookies never travel either way.
  if (media && (req.headers.host ?? "").toLowerCase() === mediaHost) {
    res.set("X-Robots-Tag", "noindex, nofollow");
    if (
      application !== "storefront" ||
      !["GET", "HEAD"].includes(req.method) ||
      !mediaHostPath.test(req.path)
    )
      return res.status(404).type("text/plain").send("Not found");
    delete req.headers.cookie;
    req.headers["x-playora-frontend-portal"] = "customer";
    res.locals.mediaHost = true;
    return next();
  }
  const portal = portalForHost(req.headers.host, origins, application);
  if (!portal)
    return res.status(421).type("text/plain").send("Unknown portal host");
  req.headers["x-playora-frontend-portal"] = portal;
  // With a media host, video bytes never travel through the proxied portal
  // host (M211-E-11); the frontend always addresses the media host.
  if (media && portal === "customer" && mediaHostPath.test(req.path))
    return res.status(404).type("text/plain").send("Not found");
  if (portal !== "customer") res.set("X-Robots-Tag", "noindex, nofollow");
  const target = legacyPortalTarget(req.originalUrl, portal, origins);
  if (target) {
    if (!["GET", "HEAD"].includes(req.method))
      return res
        .status(405)
        .set("Allow", "GET, HEAD")
        .type("text/plain")
        .send("Open the new portal address");
    if (target.location) return res.redirect(target.status, target.location);
    return res
      .status(target.status)
      .type("text/plain")
      .send("Reload the portal at its new address");
  }
  next();
});
app.use("/api", (req, res) => {
  if (proxyKey.length < 32)
    return res.status(503).json({ code: "unavailable" });
  const nexusCallback =
    /^\/v1\/webhooks\/suppliers\/nexus-(sandbox|production)$/.test(req.path);
  const fazerCallback =
    req.path === "/v1/webhooks/suppliers/fazercards-production";
  const supplierCallback = nexusCallback || fazerCallback;
  const supplierSignatureHeader = fazerCallback
    ? "x-webhook-signature"
    : "sign";
  if (supplierCallback) {
    if (
      ["admin", "booster"].includes(application) ||
      (origins && req.headers["x-playora-frontend-portal"] !== "customer")
    )
      return res.status(403).json({ code: "forbidden" });
    if (req.method !== "POST")
      return res.status(405).set("Allow", "POST").end();
    // Do not merge duplicate signatures into one apparently valid credential.
    const signatures = req.rawHeaders.filter(
      (value, index) =>
        index % 2 === 0 && value.toLowerCase() === supplierSignatureHeader,
    );
    if (signatures.length !== 1)
      return res.status(403).json({ code: "forbidden" });
    if (Number(req.headers["content-length"]) > 262144)
      return res.status(413).end();
  }
  const headers = {};
  const forwardedHeaders = supplierCallback
    ? ["accept", "content-type", "content-encoding", supplierSignatureHeader]
    : [
        "accept",
        "accept-language",
        "content-type",
        "cookie",
        "origin",
        "sec-fetch-site",
        "x-csrf-token",
        "x-playora-portal",
        "last-event-id",
        "if-none-match",
        "x-nowpayments-sig",
      ];
  for (const name of forwardedHeaders) {
    if (req.headers[name]) headers[name] = req.headers[name];
  }
  // Video seeking and Safari playback need byte ranges; the backend validates
  // them (multi-range requests are answered in full). Reads only.
  if (!supplierCallback && ["GET", "HEAD"].includes(req.method)) {
    for (const name of ["range", "if-range"]) {
      if (req.headers[name]) headers[name] = req.headers[name];
    }
  }
  headers["x-booster-proxy-key"] = proxyKey;
  if (origins) {
    const portal = req.headers["x-playora-frontend-portal"];
    headers["x-playora-request-origin"] = origins[portal];
  }
  headers["x-booster-client-ip"] = req.ip;
  // One video chunk (4 MiB, the same body limit as other /bytes uploads) may
  // take up to the client's 90 s budget. Streams get a longer idle allowance
  // so a paused player is not cut before the backend's own write deadline.
  const videoChunk =
    req.method === "PUT" &&
    /^\/v1\/(?:admin\/)?media\/videos\/[a-f0-9-]{36}\/chunks\/\d{1,2}\/bytes$/.test(
      req.path,
    );
  const videoStream =
    ["GET", "HEAD"].includes(req.method) &&
    (/^\/v1\/videos\/[a-f0-9-]{36}$/.test(req.path) ||
      /^\/v1\/media\/videos\/[a-f0-9-]{36}\/stream$/.test(req.path) ||
      /^\/v1\/(?:admin\/)?media\/videos\/[a-f0-9-]{36}\/content$/.test(
        req.path,
      ));
  // Authority and headers are selected by the server. The request path cannot replace API_ORIGIN.
  const upstream = (api.protocol === "https:" ? https : http).request(
    {
      hostname: api.hostname,
      port: api.port,
      protocol: api.protocol,
      method: req.method,
      path: "/api" + req.url,
      headers,
      timeout:
        req.method === "PUT" &&
        /^\/v1\/admin\/artwork\/[a-f0-9-]{36}\/bytes$/.test(req.path)
          ? 65000
          : videoChunk
            ? 90000
            : videoStream
              ? 60000
              : 12000,
    },
    (response) => {
      res.status(response.statusCode ?? 502);
      for (const name of [
        "content-type",
        "content-disposition",
        "etag",
        "set-cookie",
        "location",
        "retry-after",
        "cache-control",
        "vary",
        "x-request-id",
        // The body is piped unchanged, so its length and ranges stay exact.
        "content-length",
        "content-range",
        "accept-ranges",
      ]) {
        if (
          response.headers[name] &&
          !(name === "set-cookie" && res.locals.mediaHost)
        )
          res.setHeader(name, response.headers[name]);
      }
      response.on("error", () => res.destroy());
      response.pipe(res);
    },
  );
  upstream.on("timeout", () => upstream.destroy());
  upstream.on("error", () => {
    if (!res.headersSent) res.status(502).json({ code: "unavailable" });
    else res.destroy();
  });
  let bytes = 0;
  req.on("data", (chunk) => {
    bytes += chunk.length;
    if (
      bytes >
      (req.method === "PUT" &&
      (req.path.startsWith("/v1/media/") ||
        req.path.startsWith("/v1/admin/media/") ||
        req.path.startsWith("/v1/admin/artwork/")) &&
      req.path.endsWith("/bytes")
        ? 4194304
        : req.path.startsWith("/v1/media") ||
            req.path.startsWith("/v1/admin/media")
          ? 16384
          : req.path === "/v1/admin/finance/policy" ||
              supplierCallback ||
              req.path === "/v1/webhooks/payments/nowpayments" ||
              req.path.startsWith("/v1/conversations") ||
              req.path.startsWith("/v1/admin/conversations") ||
              req.path.startsWith("/v1/orders") ||
              req.path.startsWith("/v1/admin/orders") ||
              req.path.startsWith("/v1/admin/site/") ||
              req.path.startsWith("/v1/admin/news") ||
              req.path.startsWith("/v1/admin/shop") ||
              req.path.startsWith("/v1/shop/") ||
              req.path.startsWith("/v1/admin/catalog/") ||
              req.path.startsWith("/v1/catalog/")
            ? 262144
            : 16384)
    ) {
      upstream.destroy();
      if (!res.headersSent) res.status(413).end();
      req.destroy();
    }
  });
  req.on("aborted", () => upstream.destroy());
  // A player cancelling a range read must release the backend stream at once.
  // Only video reads: other requests (checkout, payouts, suppliers) must finish
  // on the backend even when the client disconnects.
  if (videoStream)
    res.on("close", () => {
      if (!res.writableFinished) upstream.destroy();
    });
  req.pipe(upstream);
});
const staticOptions = {
  setHeaders(res) {
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  },
  immutable: true,
  maxAge: "1y",
  index: false,
  dotfiles: "deny",
};
// Build-time compression applies only to immutable public scripts and styles.
// Keep private SSR/API responses and binary media on their normal handlers.
function staticAssets(directory) {
  const serveIdentity = express.static(directory, staticOptions);
  const root = resolve(directory);
  let files;
  try {
    files = new Set(readdirSync(root));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    files = new Set();
  }
  return (req, res, next) => {
    const match = /^\/([A-Za-z0-9_$.-]+\.(js|css))$/.exec(req.path);
    if (!["GET", "HEAD"].includes(req.method) || !match || !files.has(match[1]))
      return serveIdentity(req, res, next);
    const [, name, type] = match;
    const available = [];
    res.vary("Accept-Encoding");
    if (!req.headers.range) {
      if (files.has(name + ".br")) available.push("br");
      if (files.has(name + ".gz")) available.push("gzip");
    }
    available.push("identity");
    // negotiator 1.x (the version package.json declares) takes the server's
    // preference order as { preferred }; br wins when the client accepts it.
    const encoding = new Negotiator(req).encoding(available, {
      preferred: available,
    });
    if (!encoding) return res.sendStatus(406);
    if (encoding === "identity") return serveIdentity(req, res, next);
    res.type(type).set({
      "Content-Encoding": encoding,
      ETag: `W/"${name}-${encoding}"`,
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    return res.sendFile(name + (encoding === "br" ? ".br" : ".gz"), {
      root,
      dotfiles: "deny",
      acceptRanges: false,
    });
  };
}
const handlers = {};
/** Storefront language prefixes (lowercase); English is unprefixed. */
const pathLocales = ["ar", "fr", "id", "ja", "zh-hans", "ru"];
function prefixFor(value) {
  const tag = String(value ?? "").toLowerCase();
  const base = tag.split(/[-_]/)[0];
  if (base === "zh")
    return /(?:^|[-_])(?:hant|tw|hk|mo)(?:[-_]|$)/.test(tag) ? null : "zh-hans";
  return pathLocales.includes(base) ? base : null;
}
function savedPrefix(cookie = "") {
  const match = /(?:^|;\s*)playora_locale="?([^";]+)/.exec(cookie);
  if (!match) return null;
  try {
    return prefixFor(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}
/**
 * Storefront language routing: `/ru/…` is Russian, unprefixed is English.
 * Old `?lang=` links, `/en/…` and other casings move permanently; a saved
 * choice sends an unprefixed page to its language (never a guessed one).
 */
function serveCustomer(req, res, next) {
  if (!handlers.customer) return next();
  // `/ru.data` is the language home page's route data: React Router appends
  // `.data` to the basename itself.
  const segment = /^\/([^/]+?)(?=\/|\.data$|$)/.exec(req.path)?.[1] ?? "";
  const lower = segment.toLowerCase();
  const read = ["GET", "HEAD"].includes(req.method);
  const prefixed =
    pathLocales.includes(lower) ||
    (lower === "en" && req.path[segment.length + 1] !== ".");
  const rest = prefixed ? req.path.slice(segment.length + 1) : req.path;
  const query = req.originalUrl.slice(
    req.originalUrl.indexOf("?") + 1 || req.originalUrl.length,
  );
  const fields = query ? query.split("&") : [];
  const lang = fields.find((field) => /^lang=/.test(field));
  if (
    read &&
    (lang !== undefined ||
      lower === "en" ||
      (prefixed && (segment !== lower || rest === "/")))
  ) {
    let target = lower === "en" ? "" : prefixed ? lower : null;
    if (target === null && lang !== undefined) {
      let value = "";
      try {
        value = decodeURIComponent(lang.slice(5));
      } catch {
        /* An unreadable language is English. */
      }
      target = prefixFor(value) ?? "";
    }
    const kept = fields.filter((field) => !/^lang=/.test(field));
    const path = target ? `/${target}${rest === "/" ? "" : rest}` : rest || "/";
    const location = path + (kept.length ? `?${kept.join("&")}` : "");
    // `/en/…` is how links choose English: it saves the choice (so a saved
    // language stops redirecting) and is never cached.
    if (lower === "en" && lang === undefined) {
      res.cookie("playora_locale", "en", {
        path: "/",
        maxAge: 31536000000,
        sameSite: "lax",
        secure: req.secure,
      });
      res.set("Cache-Control", "private, no-store");
      return res.redirect(302, location);
    }
    return res.redirect(301, location);
  }
  if (prefixed) return handlers[`customer/${lower}`](req, res, next);
  const saved = savedPrefix(req.headers.cookie);
  // Only arrivals from outside follow the saved language; within the site
  // (Back included) an English URL stays English.
  if (
    saved &&
    read &&
    req.headers["sec-fetch-site"] !== "same-origin" &&
    !/\.(?:data|xml|txt)$/.test(req.path) &&
    (req.headers.accept ?? "").includes("text/html")
  ) {
    res.set("Cache-Control", "private, no-store");
    return res.redirect(
      302,
      `/${saved}${req.path === "/" ? "" : req.path}${query ? `?${query}` : ""}`,
    );
  }
  return handlers.customer(req, res, next);
}
if (application !== "storefront" && application !== "booster") {
  app.use("/admin/assets", staticAssets("build/admin/client/assets"));
  handlers.admin = createRequestHandler({
    build: await import("./build/admin/server/index.js"),
  });
}
if (application !== "admin") {
  app.use("/assets", staticAssets("build/storefront/client/assets"));
  app.use("/booster/assets", staticAssets("build/booster/client/assets"));
  const storefront = await import("./build/storefront/server/index.js");
  handlers.customer = createRequestHandler({ build: storefront });
  // One handler per language: React Router's basename makes every in-app
  // link, redirect and route match carry the prefix (`/ru/games`).
  for (const prefix of pathLocales)
    handlers[`customer/${prefix}`] = createRequestHandler({
      build: { ...storefront, basename: `/${prefix}` },
    });
  if (origins || application === "booster") {
    handlers.booster = createRequestHandler({
      build: await import("./build/booster/server/index.js"),
    });
  }
}
// Public media is served locally on each portal; no credentialed cross-origin
// asset requests are necessary. Hashed application code uses isolated namespaces.
app.use(
  express.static(
    application === "admin" ? "build/admin/client" : "build/storefront/client",
    {
      index: false,
      dotfiles: "deny",
      setHeaders(res, path) {
        // Bundled public media has no user data. Revalidate its existing ETag
        // instead of downloading it again; filenames may be reused by a release,
        // so only the fingerprinted /assets namespace gets immutable caching.
        if (/\.(?:avif|gif|ico|jpe?g|png|svg|webp|woff2)$/i.test(path))
          res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      },
    },
  ),
);
app.use((req, res, next) => {
  // The same document or route-data URL can select a different language.
  res.vary("Cookie");
  res.vary("Accept-Language");
  if (origins) {
    const portal = req.headers["x-playora-frontend-portal"];
    if (portal === "customer") return serveCustomer(req, res, next);
    const handler = handlers[portal];
    return handler ? handler(req, res, next) : next();
  }
  // Legacy path-mode development remains available without public staff origins.
  if (
    req.path === "/admin" ||
    req.path === "/admin.data" ||
    req.path.startsWith("/admin/")
  )
    return handlers.admin ? handlers.admin(req, res, next) : next();
  if (application === "booster") return handlers.booster(req, res, next);
  return serveCustomer(req, res, next);
});
app.use((_req, res) =>
  res.status(404).type("text/plain").send("Page not found"),
);
const server = app.listen(
  Number(process.env.PORT ?? 3000),
  process.env.HOST ?? "127.0.0.1",
);
// Video chunks (4 MiB) may take up to 90 s on slow uplinks; header and body
// size limits are unchanged, and the backend keeps its own read deadlines.
server.requestTimeout = 95000;
server.headersTimeout = 15000;
server.keepAliveTimeout = 5000;
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => server.close());
