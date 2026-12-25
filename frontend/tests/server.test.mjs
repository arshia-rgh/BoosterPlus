import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createServer,
  get as httpGet,
  request as httpRequest,
} from "node:http";
import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFile, readdir } from "node:fs/promises";
import { isbot } from "isbot";
import { connect } from "node:net";

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}
async function port() {
  const server = createServer();
  const chosen = await listen(server);
  await new Promise((resolve) => server.close(resolve));
  return chosen;
}
async function started(child, url) {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null) throw new Error("Frontend failed to start");
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(300) });
      if (response.ok) return;
    } catch {
      /* Startup is bounded below. */
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("Frontend startup timed out");
}
async function stop(child) {
  if (child.exitCode !== null) return;
  const closed = once(child, "exit");
  child.kill("SIGTERM");
  await closed;
}

function wireGet(url, headers) {
  return new Promise((resolve, reject) => {
    const request = httpGet(url, { headers }, (response) => {
      let size = 0;
      response.on("data", (chunk) => {
        size += chunk.length;
      });
      response.on("error", reject);
      response.on("end", () =>
        resolve({
          status: response.statusCode,
          headers: response.headers,
          size,
        }),
      );
    });
    request.on("error", reject);
    request.setTimeout(5000, () =>
      request.destroy(new Error("Asset request timed out")),
    );
  });
}
test(
  "shop streams its hero before slow products and emits the exact published card",
  { timeout: 20000 },
  async (t) => {
    const fixture = JSON.parse(
      await readFile(
        new URL(
          "./fixtures/mlbb-catalog/configuration167.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    fixture.configuration.discovery.capabilities.find(
      (value) => value.service === "shop",
    ).state = "active";
    const release = {
      id: "fixture-release",
      game_id: "fixture-game",
      slug: "example",
      version: 1,
      paused: false,
      created_at: "2026-10-25T00:00:00Z",
      configuration: fixture.configuration,
    };
    let finishProducts;
    const productsReady = new Promise((resolve) => {
      finishProducts = resolve;
    });
    let markProductsRequested;
    const productsRequested = new Promise((resolve) => {
      markProductsRequested = resolve;
    });
    let productReads = 0;
    const product = {
      id: "synthetic-product",
      game_id: "fixture-game",
      game_slug: "example",
      release_id: "synthetic-release",
      version: 1,
      available: {},
      definition: {
        title: "Synthetic streamed product",
        description: "Isolated fixture",
        category: "Diamonds",
        asset: "/catalog-assets/game-mlbb-640.jpg",
        asset_alt: "Unchanged test artwork",
        asset_source: "",
        reviewed: true,
        variants: [],
        recipient: [],
        policy: {
          delivery_min_hours: 0,
          delivery_max_hours: 0,
          reservation_minutes: 30,
          delivery_terms: "Fixture",
          cancellation_terms: "Fixture",
          refund_terms: "Fixture",
          fees: "Fixture",
          evidence_required: true,
          review_enabled: false,
          review_terms: "",
        },
      },
    };
    const backend = createServer(async (req, res) => {
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/api/v1/auth/session")
        return res.end(JSON.stringify({ terms_version: "approved-test-v1" }));
      if (req.url === "/api/v1/catalog/games/example")
        return res.end(JSON.stringify(release));
      if (req.url === "/api/v1/games/example/shop?region=Global") {
        productReads++;
        markProductsRequested();
        await productsReady;
        return res.end(JSON.stringify({ items: [product], next: "" }));
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ code: "not_found" }));
    });
    const backendPort = await listen(backend);
    t.after(() => new Promise((resolve) => backend.close(resolve)));
    const frontendPort = await port();
    const origin = "http://127.0.0.1:" + frontendPort;
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: String(frontendPort),
        FRONTEND_APP: "storefront",
        APP_ENV: "production",
        API_ORIGIN: "http://127.0.0.1:" + backendPort,
        PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
        TERMS_VERSION: "approved-test-v1",
        ACCOUNT_TERMS_TEXT: "Approved test terms",
        ADMIN_PUBLIC_ORIGIN: "",
        BOOSTER_PUBLIC_ORIGIN: "",
        TRUST_PROXY_CIDRS: "",
      },
      stdio: "ignore",
    });
    t.after(() => stop(child));
    t.after(() => finishProducts());
    await started(child, origin + "/healthz");
    const browserAgent =
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
    assert.equal(isbot(browserAgent), false);
    const response = await fetch(origin + "/games/example/shop?region=Global", {
      headers: { "User-Agent": browserAgent },
      signal: AbortSignal.timeout(8000),
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const reader = response.body.getReader(),
      decoder = new TextDecoder();
    let html = "";
    while (!html.includes("Loading available products")) {
      const chunk = await reader.read();
      assert.equal(
        chunk.done,
        false,
        "hero must stream before products resolve",
      );
      html += decoder.decode(chunk.value, { stream: true });
      assert.ok(html.length < 500000);
    }
    // Sub-pages stream the game band, its tabs and their h1 before
    // products (canvas GameShop, card #560).
    assert.match(html, /class="game-band-hero"/);
    assert.match(html, /id="game-band-title"/);
    assert.doesNotMatch(html, /Synthetic streamed product/);
    await productsRequested;
    assert.equal(productReads, 1);
    finishProducts();
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      html += decoder.decode(chunk.value, { stream: true });
    }
    assert.match(html, /Synthetic streamed product/);
    assert.match(html, /\/catalog-assets\/game-mlbb-640\.jpg/);
    assert.equal(productReads, 1);
  },
);

test(
  "language prefixes reach the same loader redirects as English (card 13)",
  { timeout: 30000 },
  async (t) => {
    const fixture = JSON.parse(
      await readFile(
        new URL(
          "./fixtures/mlbb-catalog/configuration167.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    fixture.configuration.discovery.capabilities.find(
      (value) => value.service === "shop",
    ).state = "active";
    const release = {
      id: "fixture-release",
      game_id: "fixture-game",
      slug: "example",
      version: 1,
      paused: false,
      created_at: "2026-10-25T00:00:00Z",
      configuration: fixture.configuration,
    };
    const alias = "00000000-0000-4000-8000-00000000000a";
    const survivor = "00000000-0000-4000-8000-00000000000b";
    const seeds = [];
    const backend = createServer((req, res) => {
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/api/v1/auth/session")
        return res.end(JSON.stringify({ terms_version: "approved-test-v1" }));
      if (req.url === "/api/v1/catalog/games/example")
        return res.end(JSON.stringify(release));
      if (req.url?.startsWith("/api/v1/catalog/games/example/discovery"))
        seeds.push(req.url);
      if (req.url === `/api/v1/games/example/shop/${alias}`)
        return res.end(
          JSON.stringify({
            id: survivor,
            game_id: "fixture-game",
            game_slug: "example",
            release_id: "fixture-release",
            version: 1,
            available: {},
            definition: {
              title: "",
              description: "",
              category: "",
              asset: "",
              asset_alt: "",
              asset_source: "",
              reviewed: false,
              variants: [],
              recipient: [],
              policy: {
                delivery_min_hours: 0,
                delivery_max_hours: 0,
                reservation_minutes: 0,
                delivery_terms: "",
                cancellation_terms: "",
                refund_terms: "",
                fees: "",
                evidence_required: true,
                review_enabled: false,
                review_terms: "",
              },
            },
          }),
        );
      res.statusCode = 404;
      res.end(JSON.stringify({ code: "not_found" }));
    });
    const backendPort = await listen(backend);
    t.after(() => new Promise((resolve) => backend.close(resolve)));
    const frontendPort = await port();
    const origin = "http://127.0.0.1:" + frontendPort;
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: String(frontendPort),
        FRONTEND_APP: "storefront",
        APP_ENV: "production",
        API_ORIGIN: "http://127.0.0.1:" + backendPort,
        PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
        TERMS_VERSION: "approved-test-v1",
        ACCOUNT_TERMS_TEXT: "Approved test terms",
        ADMIN_PUBLIC_ORIGIN: "",
        BOOSTER_PUBLIC_ORIGIN: "",
        TRUST_PROXY_CIDRS: "",
      },
      stdio: "ignore",
    });
    t.after(() => stop(child));
    await started(child, origin + "/healthz");
    const reach = async (path) => {
      const response = await fetch(origin + path, { redirect: "manual" });
      await response.arrayBuffer();
      return [response.status, response.headers.get("location")];
    };
    const game = "/games/example";
    for (const prefix of ["", "/ar", "/fr", "/id", "/ja", "/zh-hans", "/ru"]) {
      const custom = `${prefix}${game}/boosting/custom`;
      // The canonical page renders; its key form, the old service address
      // and a merged shop ID each move once, inside the same language.
      assert.deepEqual(await reach(custom), [200, null], custom);
      assert.deepEqual(
        await reach(`${prefix}${game}/boosting/rank_boost?step=review`),
        [301, `${custom}?step=review`],
      );
      assert.deepEqual(await reach(`${prefix}${game}/services/rank_boost`), [
        301,
        custom,
      ]);
      assert.deepEqual(
        await reach(`${prefix}${game}/shop/${alias}?quantity=2`),
        [301, `${prefix}${game}/shop/${survivor}?quantity=2`],
      );
      // A client navigation's route data is the page itself, not a move.
      const data = await fetch(
        `${origin}${custom}.data?_routes=routes%2Fservice`,
        { redirect: "manual" },
      );
      await data.arrayBuffer();
      assert.equal(data.status, 200, `${custom}.data`);
      assert.deepEqual(
        await reach(`${prefix}/orders/x?section=messages&from=active`),
        [302, `${prefix}/orders/x/messages?from=active`],
      );
      assert.deepEqual(await reach(`${prefix}/orders/x/foo`), [
        302,
        `${prefix}/orders/x`,
      ]);
      // The hub reads its discovery seed in every language.
      seeds.length = 0;
      assert.equal((await reach(`${prefix}${game}`))[0], 200);
      assert.equal(seeds.length, 1, `${prefix}${game} discovery seed`);
    }
  },
);
test(
  "public server validates terms and proxies only trusted headers",
  { timeout: 20000 },
  async (t) => {
    const secret = randomBytes(32).toString("hex");
    const supplierSecret = randomBytes(32);
    const probe = { cut: false, finished: false };
    const backend = createServer((req, res) => {
      res.setHeader("Content-Type", "application/json");
      if (
        /^\/api\/v1\/webhooks\/suppliers\/(nexus-(sandbox|production)|fazercards-production)$/.test(
          req.url,
        )
      ) {
        const chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("end", () => {
          const body = Buffer.concat(chunks);
          const fazer = req.url.endsWith("fazercards-production");
          const valid =
            req.headers[fazer ? "x-webhook-signature" : "sign"] ===
            (fazer ? "sha256=" : "") +
              createHmac("sha256", supplierSecret).update(body).digest("hex");
          res.statusCode = valid ? 200 : 403;
          res.end(
            JSON.stringify({
              valid,
              size: body.length,
              encoding: req.headers["content-encoding"] ?? null,
              cookie: req.headers.cookie ?? null,
              authorization: req.headers.authorization ?? null,
              selector: req.headers["x-playora-portal"] ?? null,
            }),
          );
        });
        return;
      }
      if (req.url === "/api/v1/orders/disconnect-probe") {
        // A non-video operation must finish on the backend after the client leaves.
        let cut = false;
        res.on("close", () => {
          if (!res.writableFinished) cut = true;
        });
        req.resume();
        req.on("end", () =>
          setTimeout(() => {
            probe.cut = cut;
            probe.finished = !cut;
            res.end("{}");
          }, 400),
        );
        return;
      }
      if (req.url?.startsWith("/api/v1/videos/")) {
        const body = Buffer.from("0123456789");
        res.setHeader("Content-Type", "video/mp4");
        res.setHeader("Accept-Ranges", "bytes");
        if (req.headers.range === "bytes=2-5") {
          res.statusCode = 206;
          res.setHeader("Content-Range", "bytes 2-5/10");
          res.setHeader("Content-Length", "4");
          res.end(body.subarray(2, 6));
          return;
        }
        res.setHeader("Content-Length", "10");
        res.end(body);
        return;
      }
      if (
        /^\/api\/v1\/media\/videos\/[^/]+\/chunks\/\d+\/bytes$/.test(req.url)
      ) {
        let size = 0;
        req.on("data", (chunk) => {
          size += chunk.length;
        });
        req.on("end", () => {
          res.end(JSON.stringify({ size, range: req.headers.range ?? null }));
        });
        return;
      }
      if (req.url?.startsWith("/api/v1/admin/artwork/")) {
        let size = 0;
        req.on("data", (chunk) => {
          size += chunk.length;
        });
        req.on("end", () => {
          res.setHeader("ETag", '"synthetic-artwork"');
          res.end(
            JSON.stringify({ size, conditional: req.headers["if-none-match"] }),
          );
        });
        return;
      }

      if (req.url === "/api/v1/auth/session") {
        res.end(JSON.stringify({ terms_version: "approved-test-v1" }));
        return;
      }
      if (req.url === "/api/v1/site/legal") {
        res.end(
          JSON.stringify({
            kind: "legal",
            version: 0,
            release_id: "",
            label: "",
            data: {},
            updated_at: new Date().toISOString(),
          }),
        );
        return;
      }
      res.setHeader(
        "Set-Cookie",
        "__Host-test=opaque; Secure; HttpOnly; SameSite=Lax; Path=/",
      );
      res.end(
        JSON.stringify({
          path: req.url,
          proxyCorrect: req.headers["x-booster-proxy-key"] === secret,
          ip: req.headers["x-booster-client-ip"],
          forwarded: req.headers["x-forwarded-for"] ?? null,
          cookie: req.headers.cookie ?? null,
          portal: req.headers["x-playora-portal"] ?? null,
          signature: req.headers["x-nowpayments-sig"] ?? null,
          supplierSignature: req.headers.sign ?? null,
          fazerSignature: req.headers["x-webhook-signature"] ?? null,
        }),
      );
    });
    const backendPort = await listen(backend);
    t.after(() => new Promise((resolve) => backend.close(resolve)));
    const frontendPort = await port();
    const url = "http://127.0.0.1:" + frontendPort;
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: String(frontendPort),
        APP_ENV: "production",
        API_ORIGIN: "http://127.0.0.1:" + backendPort,
        PROXY_SHARED_KEY: secret,
        TERMS_VERSION: "approved-test-v1",
        ACCOUNT_TERMS_TEXT: "Approved test terms",
        TRUST_PROXY_CIDRS: "",
      },
      stdio: "ignore",
    });
    t.after(() => stop(child));
    await started(child, url);
    // Storefront languages live in the path (English bare); old forms move.
    const moved = async (path, headers = {}) => {
      const response = await fetch(url + path, { redirect: "manual", headers });
      return [response.status, response.headers.get("location")];
    };
    const html = { accept: "text/html" };
    assert.deepEqual(await moved("/games?after=x&lang=ru&q=1"), [
      301,
      "/ru/games?after=x&q=1",
    ]);
    assert.deepEqual(await moved("/?lang=zh-Hans"), [301, "/zh-hans"]);
    assert.deepEqual(await moved("/games?lang=en"), [301, "/games"]);
    assert.deepEqual(await moved("/games?lang=zh-TW"), [301, "/games"]);
    assert.deepEqual(await moved("/fr/games?lang=ar"), [301, "/fr/games"]);
    assert.deepEqual(await moved("/RU/games"), [301, "/ru/games"]);
    assert.deepEqual(await moved("/zh-Hans"), [301, "/zh-hans"]);
    assert.deepEqual(await moved("/ar/"), [301, "/ar"]);
    // A language home page's route data (client navigation to `/ru`).
    const homeData = await fetch(url + "/ru.data");
    assert.equal(homeData.status, 200);
    assert.match(await homeData.text(), /"locale","ru"/);
    assert.deepEqual(await moved("/RU.data"), [301, "/ru.data"]);
    // `/en/…` chooses English: saved, uncached, then the bare URL.
    assert.deepEqual(await moved("/en"), [302, "/"]);
    const english = await fetch(url + "/en/games/x?a=1", {
      redirect: "manual",
    });
    assert.equal(english.status, 302);
    assert.equal(english.headers.get("location"), "/games/x?a=1");
    assert.equal(english.headers.get("cache-control"), "private, no-store");
    assert.match(
      english.headers.get("set-cookie") ?? "",
      /^playora_locale=en;/,
    );
    const saved = await fetch(url + "/games/x?a=1", {
      redirect: "manual",
      headers: { ...html, cookie: "playora_locale=ja" },
    });
    assert.equal(saved.status, 302);
    assert.equal(saved.headers.get("location"), "/ja/games/x?a=1");
    assert.equal(saved.headers.get("cache-control"), "private, no-store");
    assert.match(saved.headers.get("vary") ?? "", /Cookie/);
    // A chosen language page, English choices, data and resources never bounce.
    for (const [path, cookie, site] of [
      ["/ja/robots.txt", "playora_locale=ru"],
      ["/robots.txt", "playora_locale=ru"],
      ["/games.data", "playora_locale=ru"],
      ["/games", "playora_locale=en"],
      // Within the site (Back to an English page included).
      ["/games", "playora_locale=ru", "same-origin"],
    ])
      assert.notEqual(
        (
          await fetch(url + path, {
            redirect: "manual",
            headers: {
              ...html,
              cookie,
              ...(site ? { "sec-fetch-site": site } : {}),
            },
          })
        ).status,
        302,
        path,
      );
    // The API keeps its own `lang` query.
    assert.equal(
      (await fetch(url + "/api/v1/ping?lang=ru", { redirect: "manual" }))
        .status,
      200,
    );
    const artwork = await fetch(url + "/artwork/ascension-1536.jpg");
    assert.equal(artwork.status, 200);
    assert.equal(
      artwork.headers.get("cache-control"),
      "public, max-age=0, must-revalidate",
    );
    const imageTag = artwork.headers.get("etag");
    assert.ok(imageTag);
    // Node fetch adds Cache-Control: no-cache to conditional requests. Use
    // the wire request a normal browser revalidation sends instead.
    const reused = await wireGet(url + "/artwork/ascension-1536.jpg", {
      "If-None-Match": imageTag,
    });
    assert.equal(reused.status, 304);
    assert.equal(reused.size, 0);
    assert.equal(
      reused.headers["cache-control"],
      "public, max-age=0, must-revalidate",
    );
    // The content-hashed build copies of the same artwork are immutable, so
    // reloads make no request; the public original above keeps revalidating.
    const built = await readdir(
      new URL("../build/storefront/client/assets/", import.meta.url),
    );
    // The game hub's service scenes left with its painting (BT-06, R-039),
    // as the home's "Sell your account" scene did in BT-05 (R-001): no
    // hashed copy of them is built any more.
    assert.equal(
      built.some((file) => /^boost-v1-960-.+\.jpg$/.test(file)),
      false,
    );
    for (const pattern of [
      // A content-hashed binary the build still carries: the text face.
      /^playora-sans-latin-.+\.woff2$/,
    ]) {
      const name = built.find((file) => pattern.test(file));
      assert.ok(name, "missing content-hashed build copy " + pattern);
      const copy = await fetch(url + "/assets/" + name);
      assert.equal(copy.status, 200);
      assert.equal(
        copy.headers.get("cache-control"),
        "public, max-age=31536000, immutable",
      );
    }
    const css = built.filter((file) => /^root-.+\.css$/.test(file));
    assert.equal(css.length, 1);
    const assetURL = url + "/assets/" + css[0];
    for (const [accept, expected] of [
      ["gzip, deflate, br, zstd", "br"],
      ["*", "br"],
      ["br;q=0.5, gzip;q=0.9", "gzip"],
      ["br;q=0,gzip;q=0", "identity"],
    ]) {
      const response = await fetch(assetURL, {
        headers: { "Accept-Encoding": accept },
      });
      assert.equal(response.status, 200);
      assert.equal(
        response.headers.get("content-encoding") ?? "identity",
        expected,
      );
      assert.match(response.headers.get("vary") ?? "", /Accept-Encoding/i);
      assert.match(response.headers.get("content-type") ?? "", /text\/css/);
      const validator = response.headers.get("etag");
      assert.ok(validator);
      const head = await fetch(assetURL, {
        method: "HEAD",
        headers: { "Accept-Encoding": accept },
      });
      assert.equal(head.headers.get("etag"), validator);
      const reused = await wireGet(assetURL, {
        "Accept-Encoding": accept,
        "If-None-Match": validator,
      });
      assert.equal(reused.status, 304);
      await response.arrayBuffer();
    }
    const refused = await fetch(assetURL, {
      headers: { "Accept-Encoding": "*;q=0" },
    });
    assert.equal(refused.status, 406);
    const range = await fetch(assetURL, {
      headers: { Range: "bytes=0-3", "Accept-Encoding": "br, gzip" },
    });
    assert.equal(range.status, 206);
    assert.equal(range.headers.get("content-encoding"), null);
    assert.equal((await range.arrayBuffer()).byteLength, 4);
    const shared = await readFile(
      new URL("../build/storefront/client/assets/" + css[0], import.meta.url),
      "utf8",
    );
    // The shared sheet no longer carries a hero background (art lives in
    // apertures, DESIGN §5.5); it must never point at an uncached original.
    assert.doesNotMatch(shared, /\/artwork\/ascension-/);
    assert.match(shared, /\/assets\/playora-sans-latin-[^)"]+\.woff2/);
    const first = await fetch(url + "/login");
    const second = await fetch(url + "/login");
    assert.notEqual(
      first.headers.get("content-security-policy"),
      second.headers.get("content-security-policy"),
    );
    assert.match(
      first.headers.get("content-security-policy"),
      /frame-ancestors 'none'/,
    );
    assert.equal(first.headers.get("x-powered-by"), null);
    const terms = await fetch(url + "/terms");
    assert.match(await terms.text(), /Approved test terms/);
    const response = await fetch(
      url + "/api/v1/test?target=https://evil.example",
      {
        headers: {
          "X-Booster-Proxy-Key": "forged",
          "X-Booster-Client-IP": "203.0.113.5",
          "X-Forwarded-For": "203.0.113.6",
          Cookie: "bp-admin-session=client-cookie",
          "X-Playora-Portal": "admin",
        },
      },
    );
    const result = await response.json();
    assert.equal(result.proxyCorrect, true);
    assert.equal(result.forwarded, null);
    assert.equal(result.ip, "127.0.0.1");
    assert.equal(result.cookie, "bp-admin-session=client-cookie");
    assert.equal(result.portal, "admin");
    assert.equal(result.path, "/api/v1/test?target=https://evil.example");
    assert.match(response.headers.get("set-cookie"), /HttpOnly/);
    const callback = await fetch(
      url + "/api/v1/webhooks/payments/nowpayments",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Nowpayments-Sig": "synthetic-signature",
        },
        body: JSON.stringify({ padding: "x".repeat(20000) }),
      },
    );
    assert.equal(callback.status, 200);
    assert.equal((await callback.json()).signature, "synthetic-signature");
    // The frontend must forward the exact signed bytes, including bodies above
    // the ordinary form limit. Verification stays in the supplier backend.
    const supplierBody = Buffer.from(
      '{ "type": "futureEvent", "padding": "' + "x".repeat(20000) + '" }\n',
    );
    const supplierSignature = createHmac("sha256", supplierSecret)
      .update(supplierBody)
      .digest("hex");
    for (const connection of [
      "nexus-sandbox",
      "nexus-production",
      "fazercards-production",
    ]) {
      const fazer = connection === "fazercards-production";
      const header = fazer ? "X-Webhook-Signature" : "Sign";
      const prefix = fazer ? "sha256=" : "";
      const callbackPath = "/api/v1/webhooks/suppliers/" + connection;
      const headers = {
        "Content-Type": "application/json",
        [header]: prefix + supplierSignature,
        Cookie: "session=must-not-leak",
        Authorization: "Bearer must-not-leak",
        "X-Playora-Portal": "admin",
      };
      const accepted = await fetch(url + callbackPath, {
        method: "POST",
        headers,
        body: supplierBody,
      });
      assert.equal(accepted.status, 200);
      assert.deepEqual(await accepted.json(), {
        valid: true,
        size: supplierBody.length,
        encoding: null,
        cookie: null,
        authorization: null,
        selector: null,
      });
      const tampered = await fetch(url + callbackPath, {
        method: "POST",
        headers,
        body: Buffer.concat([supplierBody, Buffer.from(" ")]),
      });
      assert.equal(tampered.status, 403);
      const encoded = await fetch(url + callbackPath, {
        method: "POST",
        headers: { ...headers, "Content-Encoding": "gzip" },
        body: supplierBody,
      });
      assert.equal((await encoded.json()).encoding, "gzip");
      // Forward the declaration so the real backend can reject encoding;
      // never silently strip it and treat the content as an ordinary webhook.
      assert.equal((await fetch(url + callbackPath)).status, 405);
      assert.equal(
        (await fetch(url + callbackPath, { method: "POST" })).status,
        403,
      );
      const duplicated = await new Promise((resolve, reject) => {
        const req = httpRequest(
          url + callbackPath,
          {
            method: "POST",
            headers: [
              "Host",
              new URL(url).host,
              "Content-Type",
              "application/json",
              header,
              prefix + supplierSignature,
              header,
              prefix + supplierSignature,
            ],
          },
          (response) => {
            response.resume();
            response.on("end", () => resolve(response.statusCode));
          },
        );
        req.on("error", reject);
        req.end(supplierBody);
      });
      assert.equal(duplicated, 403);
      for (const size of [262144, 262145]) {
        const body = Buffer.alloc(size, "x");
        const bounded = await fetch(url + callbackPath, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            [header]:
              prefix +
              createHmac("sha256", supplierSecret).update(body).digest("hex"),
          },
          body,
        });
        assert.equal(bounded.status, size === 262144 ? 200 : 413);
        if (size === 262144) assert.equal((await bounded.json()).size, size);
      }
    }
    for (const path of [
      "/api/v1/test",
      "/api/v1/webhooks/suppliers/vendoria-test",
      "/api/v1/webhooks/suppliers/nexus-sandbox/child",
      "/api/v1/webhooks/suppliers/fazercards-production/child",
      "/api/v1/webhooks/suppliers/fazercards-test",
    ]) {
      const other = await fetch(url + path, {
        method: "POST",
        headers: {
          Sign: supplierSignature,
          "X-Webhook-Signature": "sha256=" + supplierSignature,
        },
        body: "{}",
      });
      const evidence = await other.json();
      assert.equal(evidence.supplierSignature, null);
      assert.equal(evidence.fazerSignature, null);
    }
    for (const path of [
      "/api/v1/admin/news/article/save",
      "/api/v1/admin/shop/product/save",
      "/api/v1/admin/site/legal",
    ]) {
      const result = await fetch(url + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ padding: "x".repeat(20000) }),
      });
      assert.equal(
        result.status,
        200,
        `Supported editor payload rejected: ${path}`,
      );
      assert.equal(result.headers.get("x-robots-tag"), "noindex, nofollow");
    }

    const image = await fetch(
      url +
        "/api/v1/admin/artwork/11111111-1111-4111-8111-111111111111/bytes?purpose=game&focus_x=50&focus_y=50",
      {
        method: "PUT",
        headers: {
          "Content-Type": "image/png",
          "If-None-Match": '"previous-artwork"',
        },
        body: Buffer.alloc(3 << 20),
      },
    );
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("etag"), '"synthetic-artwork"');
    assert.deepEqual(await image.json(), {
      size: 3 << 20,
      conditional: '"previous-artwork"',
    });
    // MEDIA202: byte ranges reach the backend and its range headers return.
    const video = url + "/api/v1/videos/11111111-1111-4111-8111-111111111111";
    const ranged = await fetch(video, { headers: { Range: "bytes=2-5" } });
    assert.equal(ranged.status, 206);
    assert.equal(ranged.headers.get("content-range"), "bytes 2-5/10");
    assert.equal(ranged.headers.get("accept-ranges"), "bytes");
    assert.equal(ranged.headers.get("content-length"), "4");
    assert.equal(await ranged.text(), "2345");
    assert.match(
      ranged.headers.get("content-security-policy"),
      /media-src 'self' blob:/,
    );
    const whole = await fetch(video);
    assert.equal(whole.status, 200);
    assert.equal(await whole.text(), "0123456789");
    // A full 4 MiB video chunk fits the existing /bytes body limit; a write
    // never forwards a Range header.
    const chunk = await fetch(
      url +
        "/api/v1/media/videos/11111111-1111-4111-8111-111111111111/chunks/0/bytes",
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/octet-stream",
          Range: "bytes=0-1",
        },
        body: Buffer.alloc(4 << 20),
      },
    );
    assert.equal(chunk.status, 200);
    assert.deepEqual(await chunk.json(), { size: 4 << 20, range: null });
    // Disconnect cancellation is limited to video reads: a client that leaves
    // during another API operation does not cancel it on the backend.
    const leaving = new AbortController();
    const pending = fetch(url + "/api/v1/orders/disconnect-probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      signal: leaving.signal,
    }).catch(() => undefined);
    await new Promise((resolve) => setTimeout(resolve, 150));
    leaving.abort();
    await pending;
    await new Promise((resolve) => setTimeout(resolve, 600));
    assert.deepEqual(probe, { cut: false, finished: true });
    for (const path of [
      "/login",
      "/account",
      "/booster/login",
      "/missing-private-route",
    ]) {
      const result = await fetch(url + path);
      assert.equal(result.headers.get("x-robots-tag"), "noindex, nofollow");
    }
  },
);
test(
  "public startup refuses missing approved terms",
  { timeout: 10000 },
  async () => {
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        APP_ENV: "production",
        ACCOUNT_TERMS_TEXT: "",
        TERMS_VERSION: "development-preview-v1",
      },
      stdio: "ignore",
    });
    const [code] = await once(child, "exit");
    assert.notEqual(code, 0);
  },
);

for (const application of ["storefront", "admin", "both"]) {
  test(
    `${application} build serves only its routes and assets`,
    { timeout: 20000 },
    async (t) => {
      // The storefront /games loader reads the catalog through the configured
      // API origin. A local stub keeps this routing test independent of a
      // running development backend; it publishes nothing.
      const stub = createServer((req, res) => {
        if (req.url?.startsWith("/api/v1/catalog/games?")) {
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ games: [], next: "" }));
          return;
        }
        res.statusCode = 404;
        res.end();
      });
      const stubPort = await listen(stub);
      t.after(() => new Promise((resolve) => stub.close(resolve)));
      const chosen = await port();
      const origin = "http://127.0.0.1:" + chosen;
      const child = spawn(process.execPath, ["server.mjs"], {
        env: {
          ...process.env,
          APP_ENV: "test",
          FRONTEND_APP: application,
          HOST: "127.0.0.1",
          PORT: String(chosen),
          API_ORIGIN: "http://127.0.0.1:" + stubPort,
          PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
        },
        stdio: "ignore",
      });
      t.after(() => stop(child));
      await started(child, origin + (application === "admin" ? "/admin" : "/"));
      if (application === "admin") {
        for (const connection of [
          "nexus-production",
          "fazercards-production",
        ]) {
          assert.equal(
            (
              await fetch(origin + "/api/v1/webhooks/suppliers/" + connection, {
                method: "POST",
                headers: {
                  Sign: "synthetic",
                  "X-Webhook-Signature": "sha256=synthetic",
                },
                body: "{}",
              })
            ).status,
            403,
          );
        }
      }
      const hasAdmin = application !== "storefront";
      for (const route of [
        "/admin",
        "/admin/login",
        "/admin/account/settings",
        "/admin/account/security",
        "/admin/account/preferences",
        "/admin/orders",
        "/admin/orders/test-id",
        "/admin/support/test-id",
        "/admin/catalog",
        "/admin/coupons",
        "/admin/submissions",
        "/admin/submissions/test-id",
        "/admin/reviews",
        "/admin/reviews/test-id",
        "/admin/reports",
        "/admin/jobs",
        "/admin/calendar",
        "/admin/finance",
        "/admin/support",
      ]) {
        const response = await fetch(origin + route);
        assert.equal(response.status, hasAdmin ? 200 : 404, route);
        assert.equal(response.headers.get("cache-control"), "no-store");
        if (hasAdmin) {
          const html = await response.text();
          assert.match(html, /data-portal="admin"/);
          assert.doesNotMatch(
            html,
            /class="service-explorer"|class="home-hero"/,
          );
          if (route === "/admin/login") {
            // DESIGN §7.4: staff sign-in is a centred column with the logo
            // and the "Admin" pill; no art, no steel logo stage, no slogan.
            assert.match(html, /data-layout="column"/);
            assert.doesNotMatch(html, /data-layout="(?:scene|split)"/);
            assert.match(
              html,
              /<p class="sign-in-mark">[\s\S]*?<span class="staff-pill">Admin<\/span><\/p>/,
            );
            assert.doesNotMatch(html, /class="sign-in-(?:brand|art)"/);
            assert.doesNotMatch(html, /class="sign-in-story"/);
            assert.doesNotMatch(html, /sign-in-gate-carved/);
          }
          const assets = [
            ...html.matchAll(/(?:src|href)="(\/admin\/assets\/[^"?]+)"/g),
          ].map((match) => match[1]);
          assert.ok(
            assets.length > 0,
            "Admin assets must use a separate namespace",
          );
          const asset = await fetch(origin + assets[0]);
          assert.equal(asset.status, 200);
          assert.match(asset.headers.get("cache-control"), /immutable/);
        }
      }
      if (hasAdmin)
        for (const [route, lead] of [
          // #939: the fixed line comes with the title, whoever asks.
          ["content", /Drafts stay private\./],
          ["customers", /Find customer wallets/],
          ["team/boosters", /Find booster work/],
          ["team/staff", /Manage staff authority/],
          ["finance", /Review received funds/],
          ["reports", /Preview and download/],
          ["news", /Create game updates/],
          ["discounts", /Automatic offers/],
          ["support", /Customer, seller and order/],
          ["shop", /Manage supplier deliveries/],
          ["shop/orders", /Delivery starts after/],
          ["shop/suppliers", /Browse supplier offers/],
          // The article's own state is not fixed text: its place stays empty.
          ["news/test-id", /^$/],
        ]) {
          const answers = [];
          for (const headers of [
            {},
            { Cookie: "bp-admin-session=synthetic-cookie" },
          ]) {
            const html = await (
              await fetch(`${origin}/admin/${route}`, { headers })
            ).text();
            answers.push(
              /<div class="page-heading-after">(.*?)<\/div>/s.exec(html)?.[1],
            );
          }
          assert.match(answers[0], lead, route);
          // One paragraph of plain text and nothing after it.
          assert.match(
            answers[0],
            /^(?:<p class="staff-lead"[^>]*>[^<]*<\/p>)?$/,
            route,
          );
          assert.equal(answers[1], answers[0], route);
        }
      assert.equal(
        (await fetch(origin + "/admin.data")).status,
        hasAdmin ? 200 : 404,
      );
      const games = await fetch(origin + "/games");
      assert.equal(games.status, application === "admin" ? 404 : 200);
      if (application !== "admin") {
        const html = await games.text();
        assert.match(html, /<h1[^>]*>Games<\/h1>/);
        assert.match(html, /No games yet/);
        assert.match(
          html,
          /Published games and their available services will appear here\./,
        );
        assert.doesNotMatch(html, /data-portal="admin"/);
      }
      for (const route of [
        "/booster/login",
        "/booster/account/settings",
        "/booster/account/security",
        "/booster/account/preferences",
      ]) {
        const response = await fetch(origin + route);
        assert.equal(
          response.status,
          application === "admin" ? 404 : 200,
          route,
        );
        assert.equal(response.headers.get("cache-control"), "no-store");
        if (application !== "admin") {
          const html = await response.text();
          assert.match(html, /data-portal="booster"/);
          assert.doesNotMatch(html, /data-portal="admin"/);
        }
      }
      assert.equal((await fetch(origin + "/admin/missing-page")).status, 404);
      assert.equal((await fetch(origin + "/administrator")).status, 404);
      assert.equal((await fetch(origin + "/admin/.env")).status, 404);
    },
  );
}

for (const published of [true, false]) {
  test(
    `production startup requires matching published legal revision (${String(published)})`,
    { timeout: 15000 },
    async (t) => {
      const backend = createServer((req, res) => {
        res.setHeader("Content-Type", "application/json");
        if (req.url === "/api/v1/auth/session") {
          res.end(JSON.stringify({ terms_version: "published-v2" }));
        } else if (req.url === "/api/v1/site/legal") {
          res.end(
            JSON.stringify({
              kind: "legal",
              version: 2,
              release_id: published ? "published-id" : "",
              label: published ? "published-v2" : "wrong-version",
              data: {
                text: "Approved published terms for this isolated startup check.",
              },
              updated_at: new Date().toISOString(),
            }),
          );
        } else {
          res.statusCode = 404;
          res.end();
        }
      });
      const backendPort = await listen(backend);
      t.after(() => new Promise((resolve) => backend.close(resolve)));
      const frontendPort = await port();
      const origin = "http://127.0.0.1:" + frontendPort;
      const child = spawn(process.execPath, ["server.mjs"], {
        env: {
          ...process.env,
          HOST: "127.0.0.1",
          PORT: String(frontendPort),
          APP_ENV: "production",
          API_ORIGIN: "http://127.0.0.1:" + backendPort,
          PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
          TERMS_VERSION: "bootstrap-v1",
          ACCOUNT_TERMS_TEXT: "Approved retained bootstrap text",
          TRUST_PROXY_CIDRS: "",
        },
        stdio: "ignore",
      });
      t.after(() => stop(child));
      if (published) {
        await started(child, origin);
        assert.match(
          await (await fetch(origin + "/terms")).text(),
          /Approved published terms/,
        );
        assert.match(
          await (await fetch(origin + "/terms?version=bootstrap-v1")).text(),
          /Approved retained bootstrap text/,
        );
      } else {
        const [code] = await once(child, "exit");
        assert.notEqual(code, 0);
      }
    },
  );
}

test(
  "media host forwards only anonymous video byte reads (MEDIA211)",
  { timeout: 20000 },
  async (t) => {
    const seen = [];
    const backend = createServer((req, res) => {
      seen.push({
        url: req.url,
        method: req.method,
        cookie: req.headers.cookie ?? null,
        origin: req.headers["x-playora-request-origin"] ?? null,
        range: req.headers.range ?? null,
        ifRange: req.headers["if-range"] ?? null,
      });
      if (req.url === "/api/v1/auth/session") {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ terms_version: "test-v1" }));
        return;
      }
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Set-Cookie", "bp-customer-browser=minted; Path=/");
      res.statusCode = 206;
      res.setHeader("Content-Range", "bytes 0-1/10");
      res.end("01");
    });
    const backendPort = await listen(backend);
    t.after(() => new Promise((resolve) => backend.close(resolve)));
    const chosen = await port();
    const host = (name) => `${name}.localhost:${String(chosen)}`;
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        APP_ENV: "test",
        FRONTEND_APP: "storefront",
        HOST: "127.0.0.1",
        PORT: String(chosen),
        API_ORIGIN: "http://127.0.0.1:" + String(backendPort),
        PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
        PUBLIC_ORIGIN: "http://" + host("customer"),
        ADMIN_PUBLIC_ORIGIN: "http://" + host("admin"),
        BOOSTER_PUBLIC_ORIGIN: "http://" + host("booster"),
        MEDIA_PUBLIC_ORIGIN: "http://" + host("media"),
      },
      stdio: "ignore",
    });
    t.after(() => stop(child));
    await started(child, `http://127.0.0.1:${String(chosen)}/healthz`);
    const send = (hostname, path, method = "GET") =>
      new Promise((resolve, reject) => {
        const req = httpRequest(
          {
            host: "127.0.0.1",
            port: chosen,
            path,
            method,
            headers: {
              Host: hostname,
              Cookie: "bp-customer-session=secret-session",
              Range: "bytes=0-1",
              "If-Range": '"synthetic-video"',
            },
          },
          (res) => {
            res.resume();
            res.on("end", () => {
              resolve(res);
            });
          },
        );
        req.on("error", reject);
        req.end();
      });
    const id = "11111111-1111-4111-8111-111111111111";
    for (const path of [
      `/api/v1/videos/${id}`,
      `/api/v1/media/videos/${id}/stream?expires=1&signature=s&disposition=inline&sid=x`,
    ]) {
      for (const method of ["GET", "HEAD"]) {
        const response = await send(host("media"), path, method);
        assert.equal(response.statusCode, 206, `${method} ${path}`);
        assert.equal(response.headers["set-cookie"], undefined);
        assert.equal(response.headers["x-robots-tag"], "noindex, nofollow");
        assert.equal(response.headers["content-range"], "bytes 0-1/10");
        const forwarded = seen.at(-1);
        assert.equal(forwarded.method, method);
        assert.equal(forwarded.cookie, null);
        assert.equal(forwarded.range, "bytes=0-1");
        assert.equal(forwarded.ifRange, '"synthetic-video"');
        assert.equal(forwarded.origin, "http://" + host("customer"));
      }
    }
    const forwardedBefore = seen.length;
    for (const [path, method] of [
      [`/api/v1/videos/${id}`, "POST"],
      [`/api/v1/media/videos/${id}/stream?sid=x`, "POST"],
      [`/api/v1/media/videos/${id}/stream/extra`, "GET"],
      [`/api/v1/admin/media/videos/${id}/stream?sid=x`, "GET"],
      [`/api/v1/media/videos/${id}/content?expires=1`, "GET"],
      ["/api/v1/me", "GET"],
      ["/api/v1/admin/media/videos/" + id + "/content", "GET"],
      ["/", "GET"],
      ["/games", "GET"],
      [`/api/v1/videos/${id}/extra`, "GET"],
    ]) {
      const response = await send(host("media"), path, method);
      assert.equal(response.statusCode, 404, `${method} ${path}`);
    }
    assert.equal(seen.length, forwardedBefore, "nothing else reached the API");
    // The proxied customer host no longer serves video bytes (M211-E-11),
    // keeps cookies on other API reads and advertises the media origin.
    for (const path of [
      `/api/v1/videos/${id}`,
      `/api/v1/media/videos/${id}/stream?sid=x`,
    ])
      assert.equal((await send(host("customer"), path)).statusCode, 404, path);
    assert.equal(seen.length, forwardedBefore);
    await send(host("customer"), "/api/v1/auth/session");
    assert.equal(seen.at(-1).cookie, "bp-customer-session=secret-session");
    const page = await send(host("customer"), "/healthz");
    assert.match(
      page.headers["content-security-policy"],
      new RegExp(`media-src 'self' blob: http://${host("media")};`),
    );
  },
);

test(
  "cookieless video stream lifecycle (MEDIA211, PERF-3)",
  { timeout: 30000 },
  async (t) => {
    const id = "11111111-1111-4111-8111-111111111111";
    const stream = `/api/v1/media/videos/${id}/stream?expires=1&signature=synthetic&disposition=inline&sid=`;
    const cancelledUpstream = Promise.withResolvers();
    const mutationStarted = Promise.withResolvers();
    const mutationFinished = Promise.withResolvers();
    let finishMutation;
    const timers = new Set();
    const backend = createServer((req, res) => {
      if (
        req.url === stream + "slowstream" ||
        req.url === "/api/v1/perf3-idle"
      ) {
        res.writeHead(200, {
          "Content-Type": "video/mp4",
          "Content-Length": "2",
        });
        res.write("0");
        // A real idle gap exceeds the ordinary 12 s allowance, but stays well
        // below the unchanged 60 s video timeout. No production timer override.
        const timer = setTimeout(() => res.end("1"), 13500);
        timers.add(timer);
        res.on("close", () => {
          clearTimeout(timer);
          timers.delete(timer);
        });
        return;
      }
      if (req.url === stream + "cancelledstream") {
        res.writeHead(206, {
          "Content-Type": "video/mp4",
          "Content-Range": "bytes 0-999999/1000000",
          "Content-Length": "1000000",
        });
        res.on("close", () => cancelledUpstream.resolve());
        res.write("0");
        return;
      }
      if (
        req.method === "POST" &&
        req.url === "/api/v1/orders/perf3-mutation"
      ) {
        let body = "";
        req.on("data", (chunk) => (body += chunk));
        req.on("end", () => {
          // This synthetic operation waits until the browser has departed.
          // Its upstream response must remain open until the work completes.
          mutationStarted.resolve(body);
          finishMutation = () => {
            const remainedOpen = !res.destroyed;
            res.end('{"completed":true}');
            mutationFinished.resolve(remainedOpen);
          };
        });
        return;
      }
      res.writeHead(404).end();
    });
    const backendPort = await listen(backend);
    t.after(async () => {
      for (const timer of timers) clearTimeout(timer);
      backend.closeAllConnections();
      await new Promise((resolve) => backend.close(resolve));
    });
    const chosen = await port();
    const host = (name) => `${name}.localhost:${String(chosen)}`;
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        APP_ENV: "test",
        FRONTEND_APP: "storefront",
        HOST: "127.0.0.1",
        PORT: String(chosen),
        API_ORIGIN: "http://127.0.0.1:" + String(backendPort),
        PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
        PUBLIC_ORIGIN: "http://" + host("customer"),
        ADMIN_PUBLIC_ORIGIN: "http://" + host("admin"),
        BOOSTER_PUBLIC_ORIGIN: "http://" + host("booster"),
        MEDIA_PUBLIC_ORIGIN: "http://" + host("media"),
      },
      stdio: "ignore",
    });
    t.after(() => stop(child));
    await started(child, `http://127.0.0.1:${String(chosen)}/healthz`);
    const request = (hostname, path, method = "GET") =>
      httpRequest({
        host: "127.0.0.1",
        port: chosen,
        method,
        path,
        headers: { Host: host(hostname) },
      });
    const within = async (promise, ms, message) => {
      let timer;
      try {
        return await Promise.race([
          promise,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(message)), ms);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    };
    const collect = (hostname, path) =>
      new Promise((resolve, reject) => {
        const req = request(hostname, path);
        req.on("error", reject);
        req.on("response", (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("error", reject);
          res.on("end", () => resolve({ status: res.statusCode, body }));
        });
        req.end();
      });

    await t.test(
      "slow stream survives the ordinary API idle timeout",
      async () => {
        const startedAt = performance.now();
        const [response] = await Promise.all([
          collect("media", stream + "slowstream"),
          assert.rejects(
            collect("customer", "/api/v1/perf3-idle"),
            { code: "ECONNRESET" },
            "ordinary API reads must retain their shorter idle timeout",
          ),
        ]);
        assert.deepEqual(response, { status: 200, body: "01" });
        assert.ok(performance.now() - startedAt >= 13000);
      },
    );

    await t.test("cancelled stream promptly closes its upstream", async () => {
      const req = request("media", stream + "cancelledstream");
      t.after(() => req.destroy());
      const received = new Promise((resolve, reject) => {
        req.on("error", reject);
        req.on("response", (res) => {
          res.on("error", () => {}); // Intentional downstream cancellation.
          res.once("data", () => {
            res.destroy();
            resolve(res.statusCode);
          });
        });
      });
      req.end();
      assert.equal(await within(received, 2000, "stream did not start"), 206);
      await within(cancelledUpstream.promise, 2000, "upstream remained open");
    });

    await t.test(
      "ordinary mutation completes after downstream disconnect",
      async () => {
        const req = request(
          "customer",
          "/api/v1/orders/perf3-mutation",
          "POST",
        );
        t.after(() => req.destroy());
        req.on("error", () => {}); // The client intentionally disconnects.
        req.end("synthetic-complete-body");
        assert.equal(
          await within(mutationStarted.promise, 2000, "mutation did not start"),
          "synthetic-complete-body",
        );
        const closed = new Promise((resolve) => req.once("close", resolve));
        req.destroy();
        await closed;
        // Allow the downstream close to propagate before completing the work.
        await new Promise((resolve) => setTimeout(resolve, 250));
        finishMutation();
        assert.equal(await mutationFinished.promise, true);
      },
    );
  },
);

test(
  "the API proxy keeps one request one request, whatever body it carries",
  { timeout: 20000 },
  async (t) => {
    const seen = [];
    const backend = createServer((req, res) => {
      let size = 0;
      req.on("data", (chunk) => (size += chunk.length));
      req.on("end", () => {
        seen.push(`${req.method} ${req.url} ${size}`);
        res.end("ok");
      });
    });
    backend.on("clientError", (error, socket) => {
      seen.push(error.code);
      socket.destroy();
    });
    const apiPort = await listen(backend);
    const frontendPort = await port();
    const child = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        APP_ENV: "test",
        FRONTEND_APP: "storefront",
        PORT: String(frontendPort),
        API_ORIGIN: `http://127.0.0.1:${apiPort}`,
        PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
      },
      stdio: "ignore",
    });
    t.after(async () => {
      await stop(child);
      backend.closeAllConnections();
      backend.close();
    });
    await started(child, `http://127.0.0.1:${frontendPort}/healthz`);
    const send = (text) =>
      new Promise((resolve, reject) => {
        let answer = "";
        const socket = connect(frontendPort, "127.0.0.1", () =>
          socket.write(text),
        );
        socket.on("data", (chunk) => (answer += chunk));
        socket.on("error", reject);
        socket.on("close", () => resolve(answer.split("\r\n")[0]));
      });
    const inner = "GET /inner HTTP/1.1\r\nHost: inner\r\n\r\n";
    const framings = [
      `Content-Length: ${inner.length}\r\n\r\n${inner}`,
      `Transfer-Encoding: chunked\r\n\r\n${inner.length.toString(16)}\r\n${inner}\r\n0\r\n\r\n`,
    ];
    for (const method of [
      "GET",
      "HEAD",
      "OPTIONS",
      "TRACE",
      "DELETE",
      "POST",
      "PUT",
      "PATCH",
    ])
      for (const framing of framings) {
        seen.length = 0;
        const line = await send(
          `${method} /api/v1/outer HTTP/1.1\r\nHost: outer\r\nConnection: close\r\n${framing}`,
        );
        // A second round trip on the shared connection shows anything left over.
        await send(
          "GET /api/v1/next HTTP/1.1\r\nHost: next\r\nConnection: close\r\n\r\n",
        );
        const refused = !["POST", "PUT", "PATCH"].includes(method);
        assert.match(line, refused ? /^HTTP\/1.1 400 / : /^HTTP\/1.1 200 /);
        assert.deepEqual(
          seen,
          refused
            ? ["GET /api/v1/next 0"]
            : [`${method} /api/v1/outer ${inner.length}`, "GET /api/v1/next 0"],
          `${method} ${framing.split(":")[0]}`,
        );
      }
    // An unfinished hidden request must not swallow the next visitor's request,
    // also when more headers than Node keeps hide the length.
    const unfinished = "GET /inner HTTP/1.1\r\nHost: inner\r\nX-Rest: ";
    for (const method of ["GET", "DELETE"])
      for (const filler of ["", "a:\r\n".repeat(1100)]) {
        seen.length = 0;
        await send(
          `${method} /api/v1/outer HTTP/1.1\r\nHost: outer\r\nConnection: close\r\n${filler}Content-Length: ${unfinished.length}\r\n\r\n${unfinished}`,
        );
        await send(
          "GET /api/v1/visitor HTTP/1.1\r\nHost: visitor\r\nConnection: close\r\n\r\n",
        );
        assert.equal(seen.at(-1), "GET /api/v1/visitor 0");
        assert.ok(!seen.some((entry) => entry.includes("/inner")));
      }
    for (const method of ["GET", "DELETE", "POST"]) {
      seen.length = 0;
      const line = await send(
        `${method} /api/v1/empty HTTP/1.1\r\nHost: outer\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
      );
      assert.match(line, /^HTTP\/1.1 200 /);
      assert.deepEqual(seen, [`${method} /api/v1/empty 0`]);
    }
  },
);
