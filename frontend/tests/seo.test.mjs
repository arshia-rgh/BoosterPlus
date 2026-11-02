import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const publicOrigin = "https://playora.example";
const title = "PLAYORA Games | Game Top-Ups, Boosting & Accounts";
const description =
  "Shop game top-ups, explore boosting services and browse game accounts at PLAYORA Games. See available games, prices and delivery details.";
const assets = [
  "/brand/playora-icon-96.png",
  "/favicon.ico",
  "/brand/playora-logo-512.png",
];

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

async function freePort() {
  const server = createServer();
  const chosen = await listen(server);
  await new Promise((resolve) => server.close(resolve));
  return chosen;
}

function send(port, host, path, { method = "GET", headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: { ...headers, Host: host },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("error", reject);
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.setTimeout(10000, () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
    req.end();
  });
}

async function start(t, apiPort, extra = {}) {
  const port = await freePort();
  const env = {
    ...process.env,
    APP_ENV: "test",
    FRONTEND_APP: "storefront",
    HOST: "127.0.0.1",
    PORT: String(port),
    API_ORIGIN: `http://127.0.0.1:${apiPort}`,
    PUBLIC_ORIGIN: publicOrigin,
    ADMIN_PUBLIC_ORIGIN: "",
    BOOSTER_PUBLIC_ORIGIN: "",
    PROXY_SHARED_KEY: randomBytes(32).toString("hex"),
    TRUST_PROXY_CIDRS: "",
    ...extra,
  };
  // Production uses PUBLIC_ORIGIN; the optional historical SEO alias is absent.
  delete env.PUBLIC_SITE_ORIGIN;
  const child = spawn(process.execPath, ["server.mjs"], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      output = (output + chunk.toString()).slice(-8000);
    });
  t.after(async () => {
    if (child.exitCode !== null) return;
    const closed = once(child, "exit");
    child.kill("SIGTERM");
    await closed;
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null)
      throw new Error(`SEO fixture frontend failed to start: ${output}`);
    try {
      if ((await send(port, "127.0.0.1", "/healthz")).status === 200)
        return port;
    } catch {
      // Bounded startup polling only; no production API or data is involved.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`SEO fixture startup timed out: ${output}`);
}

function game(slug, overrides = {}) {
  return {
    id: `synthetic-${slug}`,
    slug,
    name: slug === "fixture-game" ? "Mobile Legends: Bang Bang" : slug,
    description: "Synthetic public catalog for SEO qualification",
    asset: "/catalog-assets/game-mlbb-640.jpg",
    asset_alt: "Mobile Legends game artwork",
    paused: false,
    published: true,
    archived: false,
    revision: 1,
    capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
      service,
      state: "active",
      description: "",
      reason: "",
    })),
    ...overrides,
  };
}

function assertNoStore(value) {
  assert.deepEqual(
    [...new Set(value.split(",").map((item) => item.trim()))],
    ["no-store"],
  );
}

function locations(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

test(
  "built public SEO uses trusted brand identity, published paginated sitemaps and indexable logo files",
  { timeout: 120000 },
  async (t) => {
    let mode = "home";
    const catalogRequests = [];
    const api = createServer((req, res) => {
      const url = new URL(req.url, "http://fixture.invalid");
      res.setHeader("Content-Type", "application/json");
      if (url.pathname === "/api/v1/catalog/games") {
        catalogRequests.push({
          after: url.searchParams.get("after") ?? "",
          cookie: req.headers.cookie,
        });
        if (mode === "failure") return res.writeHead(503).end("{}");
        const after = url.searchParams.get("after");
        if (mode === "home")
          return res.end(
            JSON.stringify({ games: [game("fixture-game")], next: "" }),
          );
        if (mode === "loop")
          return res.end(
            JSON.stringify({
              games: [game("fixture-game")],
              next: "fixture-game",
            }),
          );
        if (after)
          return res.end(
            JSON.stringify({
              games: [
                game(mode === "unsafe" ? "../private" : "second-game", {
                  capabilities: ["boost", "accounts", "shop", "news"].map(
                    (service) => ({
                      service,
                      state: service === "shop" ? "active" : "off",
                      description: "",
                      reason: "",
                    }),
                  ),
                }),
              ],
              next: "",
            }),
          );
        return res.end(
          JSON.stringify({
            games: [
              game("fixture-game"),
              game("private-game", { published: false }),
              game("archived-game", { archived: true }),
              game("paused-game", { paused: true }),
              game("all-off-game", {
                capabilities: ["boost", "accounts", "shop", "news"].map(
                  (service) => ({
                    service,
                    state: "off",
                    description: "",
                    reason: "",
                  }),
                ),
              }),
            ],
            next: "fixture-game",
          }),
        );
      }
      if (url.pathname.endsWith("/news-sitemap"))
        return res.end(
          JSON.stringify({
            items: [
              { slug: "fixture-guide", updated_at: "2026-10-29T00:00:00Z" },
            ],
          }),
        );
      if (url.pathname === "/api/v1/site/figures")
        return res.end(
          JSON.stringify({
            as_of: new Date().toISOString(),
            stale_at: new Date(Date.now() + 300000).toISOString(),
            services: ["shop"],
            region_examples: [],
            support_24_7: false,
          }),
        );
      if (url.pathname === "/api/v1/public/reviews")
        return res.end(JSON.stringify({ items: [] }));
      if (url.pathname.endsWith("/session"))
        return res.end(
          JSON.stringify({
            portal: "customer",
            user: null,
            csrf_token: "synthetic-".repeat(6),
            google_enabled: false,
            google_linked: false,
            mfa_required: false,
            capabilities: [],
            terms_version: "synthetic-v1",
            terms_url: "/terms",
          }),
        );
      res.writeHead(404).end("{}");
    });
    const apiPort = await listen(api);
    t.after(() => new Promise((resolve) => api.close(resolve)));
    const port = await start(t, apiPort);
    const origin = `http://127.0.0.1:${port}`;
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const context = await browser.newContext({ reducedMotion: "reduce" });
    t.after(() => context.close());
    await context.route("**/*", (route) => {
      const target = new URL(route.request().url());
      return target.origin === origin ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1440, height: 1000 });
    const response = await page.goto(origin, { waitUntil: "networkidle" });
    assert.equal(response.status(), 200);
    assert.equal(response.headers()["x-robots-tag"], undefined);
    const metadata = await page.evaluate(() => ({
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content,
      canonical: document.querySelector('link[rel="canonical"]')?.href,
      siteName: document.querySelector('meta[property="og:site_name"]')
        ?.content,
      icons: [...document.querySelectorAll('link[rel="icon"]')].map((node) =>
        node.getAttribute("href"),
      ),
      structured: [
        ...document.querySelectorAll('script[type="application/ld+json"]'),
      ].map((node) => ({
        value: JSON.parse(node.textContent),
        nonce: node.nonce,
      })),
    }));
    assert.equal(metadata.title, title);
    assert.equal(metadata.description, description);
    assert.equal(metadata.canonical, publicOrigin + "/");
    assert.equal(metadata.siteName, "PLAYORA Games");
    assert.ok(metadata.icons.includes(assets[0]));
    assert.ok(metadata.icons.includes(assets[1]));
    const nodes = metadata.structured.flatMap(
      ({ value }) => value["@graph"] ?? [value],
    );
    const website = nodes.find((node) => node["@type"] === "WebSite");
    const organization = nodes.find((node) => node["@type"] === "Organization");
    assert.equal(website.name, "PLAYORA Games");
    assert.equal(website.url, publicOrigin + "/");
    assert.equal(organization.name, "PLAYORA Games");
    assert.equal(organization.url, publicOrigin + "/");
    assert.equal(
      typeof organization.logo === "string"
        ? organization.logo
        : organization.logo.url,
      publicOrigin + assets[2],
    );
    assert.equal(organization.sameAs, undefined);
    for (const script of metadata.structured) {
      assert.ok(script.nonce);
      assert.ok(
        response
          .headers()
          ["content-security-policy"].includes(`'nonce-${script.nonce}'`),
      );
    }
    for (const path of assets) {
      const result = await send(port, "forged.invalid", path);
      assert.equal(result.status, 200, path);
      assert.equal(result.headers["x-robots-tag"], undefined, path);
      assert.match(result.headers["cache-control"], /must-revalidate/);
      if (path.endsWith(".png")) {
        assert.equal(result.headers["content-type"], "image/png");
        assert.deepEqual(
          [...result.body.subarray(0, 8)],
          [137, 80, 78, 71, 13, 10, 26, 10],
        );
        const size = path.endsWith("96.png") ? 96 : 512;
        assert.equal(result.body.readUInt32BE(16), size);
        assert.equal(result.body.readUInt32BE(20), size);
      } else {
        assert.deepEqual([...result.body.subarray(0, 4)], [0, 0, 1, 0]);
        assert.ok(result.body.readUInt16LE(4) > 0);
      }
      const head = await send(port, "127.0.0.1", path, { method: "HEAD" });
      assert.equal(head.status, 200);
      assert.equal(head.body.length, 0);
      const conditional = await send(port, "127.0.0.1", path, {
        headers: { "If-None-Match": result.headers.etag },
      });
      assert.equal(conditional.status, 304);
      assert.equal(conditional.headers["x-robots-tag"], undefined);
    }
    for (const path of [
      "/login",
      "/account",
      "/api/v1/auth/session",
      "/brand/google-signin.png",
      "/brand/not-public.png",
      "/favicon.ico/extra",
      "/missing-private-route",
    ]) {
      const result = await send(port, "127.0.0.1", path);
      assert.equal(result.headers["x-robots-tag"], "noindex, nofollow", path);
    }

    const capture = process.env.SEO204_CAPTURE_DIR;
    if (capture) {
      await mkdir(capture, { recursive: true });
      await page.screenshot({
        path: join(capture, "home-desktop.png"),
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({
        path: join(capture, "home-mobile.png"),
        fullPage: true,
      });
      await writeFile(
        join(capture, "metadata.json"),
        JSON.stringify(metadata, null, 2),
      );
      const specimen = await context.newPage();
      await specimen.setViewportSize({ width: 1200, height: 1000 });
      await specimen.setContent(
        `<!doctype html><html><head><title>PLAYORA existing-symbol specimens</title><style>body{font:16px system-ui;margin:24px;background:#ddd}section{padding:24px;margin:16px 0;display:flex;gap:32px;align-items:center}.light{background:#fff;color:#111}.dark{background:#09110f;color:#fff}figure{margin:0}figcaption{margin-top:10px}.logo{width:160px;height:160px}</style></head><body><h1>PLAYORA existing symbol — SEO204</h1><p>Actual PNG at 16, 32, 48 and 96 CSS pixels; existing vector shown for comparison.</p>${["light", "dark"].map((theme) => `<section class="${theme}">${[16, 32, 48, 96].map((size) => `<figure><img src="${origin}${assets[0]}" width="${size}" height="${size}" alt="PLAYORA"><figcaption>${size} px PNG</figcaption></figure>`).join("")}<figure><img src="${origin}/brand/playora-symbol.svg" width="96" height="96" alt="Existing PLAYORA symbol"><figcaption>96 px existing SVG</figcaption></figure><figure><img class="logo" src="${origin}${assets[2]}" alt="PLAYORA organization logo"><figcaption>512 px source logo</figcaption></figure></section>`).join("")}</body></html>`,
      );
      await specimen.evaluate(async () => {
        await Promise.all([...document.images].map((image) => image.decode()));
      });
      await specimen.screenshot({
        path: join(capture, "logo-specimens.png"),
        fullPage: true,
      });
      await specimen.close();
    }

    mode = "sitemap";
    const index = await send(port, "forged.invalid", "/sitemap.xml", {
      headers: {
        Cookie: "private-session=never-forward",
        "X-Forwarded-Host": "evil.invalid",
      },
    });
    assert.equal(index.status, 200);
    assert.match(index.headers["content-type"], /application\/xml/);
    assertNoStore(index.headers["cache-control"]);
    assert.equal(index.headers["x-robots-tag"], undefined);
    assert.deepEqual(locations(index.body.toString()), [
      publicOrigin + "/sitemap-pages.xml",
      publicOrigin + "/games/fixture-game/news/sitemap.xml",
    ]);
    const pages = await send(port, "forged.invalid", "/sitemap-pages.xml");
    assert.equal(pages.status, 200);
    assertNoStore(pages.headers["cache-control"]);
    assert.equal(pages.headers["x-robots-tag"], undefined);
    const urls = locations(pages.body.toString());
    for (const path of [
      "/",
      "/games",
      "/accounts",
      "/terms",
      "/how-it-works",
      "/games/fixture-game",
      "/games/fixture-game/shop",
      "/games/fixture-game/accounts",
      "/games/fixture-game/news",
      "/games/second-game",
      "/games/second-game/shop",
    ])
      assert.ok(urls.includes(publicOrigin + path), path);
    assert.equal(new Set(urls).size, urls.length);
    assert.doesNotMatch(
      pages.body.toString(),
      /private-game|archived-game|paused-game|all-off-game|evil\.invalid|forged\.invalid|second-game\/news/,
    );
    assert.ok(catalogRequests.some((read) => read.after === "fixture-game"));
    assert.ok(catalogRequests.every((read) => read.cookie === undefined));
    const news = await send(
      port,
      "127.0.0.1",
      "/games/fixture-game/news/sitemap.xml",
    );
    assert.equal(news.status, 200);
    assert.deepEqual(locations(news.body.toString()), [
      publicOrigin + "/games/fixture-game/news/fixture-guide",
    ]);
    const robots = await send(port, "forged.invalid", "/robots.txt");
    assert.equal(robots.status, 200);
    assert.match(
      robots.body.toString(),
      /Sitemap: https:\/\/playora\.example\/sitemap\.xml/,
    );
    assert.doesNotMatch(
      robots.body.toString(),
      /evil\.invalid|forged\.invalid/,
    );
    for (mode of ["failure", "loop", "unsafe"]) {
      for (const path of ["/sitemap.xml", "/sitemap-pages.xml"]) {
        const result = await send(port, "127.0.0.1", path);
        assert.equal(result.status, 503, `${mode}: ${path}`);
        assertNoStore(result.headers["cache-control"]);
        assert.doesNotMatch(result.body.toString(), /<urlset|<sitemapindex/);
      }
    }
  },
);

test(
  "public brand exceptions never remove private portal indexing protections",
  { timeout: 30000 },
  async (t) => {
    const api = createServer((_req, res) => res.writeHead(404).end("{}"));
    const apiPort = await listen(api);
    t.after(() => new Promise((resolve) => api.close(resolve)));
    const extra = {
      ADMIN_PUBLIC_ORIGIN: "https://admin.playora.example",
      BOOSTER_PUBLIC_ORIGIN: "https://pro.playora.example",
    };
    for (const application of ["storefront", "admin"]) {
      const port = await start(t, apiPort, {
        ...extra,
        FRONTEND_APP: application,
      });
      const host =
        application === "admin"
          ? "admin.playora.example"
          : "pro.playora.example";
      for (const path of [
        ...assets,
        "/robots.txt",
        "/sitemap.xml",
        "/sitemap-pages.xml",
      ]) {
        const result = await send(port, host, path);
        assert.equal(
          result.headers["x-robots-tag"],
          "noindex, nofollow",
          `${host}${path}`,
        );
        if (path.endsWith(".xml"))
          assert.doesNotMatch(result.body.toString(), /<sitemapindex|<urlset/);
      }
      const unknown = await send(port, "evil.invalid", assets[0]);
      assert.equal(unknown.status, 421);
    }
  },
);

test(
  "built game and news documents retain published metadata while missing readers stay excluded",
  { timeout: 60000 },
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
    fixture.configuration.name = "SEO Fixture Game";
    fixture.configuration.description =
      "Published game description for the isolated SEO reader check.";
    for (const capability of fixture.configuration.discovery.capabilities)
      capability.state = "active";
    const release = {
      id: "synthetic-release",
      game_id: "synthetic-game",
      slug: "fixture-game",
      version: 1,
      paused: false,
      created_at: "2026-10-29T00:00:00Z",
      configuration: fixture.configuration,
    };
    const article = {
      id: "synthetic-article",
      game_slug: "fixture-game",
      revision_id: "synthetic-article-revision",
      definition: {
        title: "Published SEO fixture guide",
        slug: "fixture-guide",
        kind: "guide",
        summary:
          "An original published summary used only by the isolated reader check.",
        author: "PLAYORA Editorial Team",
        source: "",
        source_url: "",
        game_version: "",
        asset: "",
        asset_alt: "",
        asset_source: "",
        reviewed: true,
        blocks: [
          {
            kind: "paragraph",
            text: "This synthetic article is served only by the qualification fixture.",
            level: 0,
            url: "",
            alt: "",
            source: "",
            items: [],
            headers: [],
            rows: [],
          },
        ],
      },
      published_at: "2026-10-29T00:00:00Z",
      updated_at: "2026-10-29T00:00:00Z",
      redirect: false,
    };
    const api = createServer((req, res) => {
      const url = new URL(req.url, "http://fixture.invalid");
      res.setHeader("Content-Type", "application/json");
      if (url.pathname === "/api/v1/catalog/games/fixture-game")
        return res.end(JSON.stringify(release));
      if (url.pathname === "/api/v1/games/fixture-game/news")
        return res.end(JSON.stringify({ items: [article], next: "" }));
      if (url.pathname === "/api/v1/games/fixture-game/news/fixture-guide")
        return res.end(JSON.stringify(article));
      res.writeHead(404).end("{}");
    });
    const apiPort = await listen(api);
    t.after(() => new Promise((resolve) => api.close(resolve)));
    const port = await start(t, apiPort);
    const origin = `http://127.0.0.1:${port}`;
    const browser = await chromium.launch();
    t.after(() => browser.close());
    // The initial server document must carry the correct metadata without
    // depending on client hydration or a later JavaScript-only correction.
    const context = await browser.newContext({ javaScriptEnabled: false });
    t.after(() => context.close());
    await context.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    const page = await context.newPage();
    const records = [];
    for (const expected of [
      {
        path: "/games/fixture-game",
        title: "SEO Fixture Game — PLAYORA",
        description: fixture.configuration.description,
      },
      {
        path: "/games/fixture-game/news",
        title: "News & guides — PLAYORA",
      },
      {
        path: "/games/fixture-game/news/fixture-guide",
        title: "Published SEO fixture guide — PLAYORA",
        description: article.definition.summary,
      },
    ]) {
      const response = await page.goto(origin + expected.path, {
        waitUntil: "domcontentloaded",
      });
      assert.equal(response.status(), 200, expected.path);
      assert.doesNotMatch(response.headers()["x-robots-tag"] ?? "", /noindex/i);
      const metadata = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name="description"]')
          ?.content,
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        robots: [...document.querySelectorAll('meta[name="robots"]')].map(
          (node) => node.content,
        ),
        structured: document.querySelectorAll(
          'script[type="application/ld+json"]',
        ).length,
      }));
      assert.equal(metadata.title, expected.title, expected.path);
      if (expected.description)
        assert.equal(metadata.description, expected.description, expected.path);
      assert.equal(metadata.canonical, publicOrigin + expected.path);
      assert.ok(
        metadata.robots.every((value) => !/noindex/i.test(value)),
        expected.path,
      );
      assert.equal(
        metadata.structured,
        0,
        "Homepage brand graph must not be duplicated on reader pages",
      );
      records.push({
        path: expected.path,
        status: response.status(),
        ...metadata,
      });
    }
    for (const path of [
      "/games/missing-game",
      "/games/Bad_Game",
      "/games/missing-game/news",
      "/games/fixture-game/news/missing-guide",
      "/games/fixture-game/news/Bad_Guide",
    ]) {
      const response = await page.goto(origin + path, {
        waitUntil: "domcontentloaded",
      });
      assert.equal(response.status(), 404, path);
      const metadata = await page.evaluate(() => ({
        canonical: document.querySelector('link[rel="canonical"]')?.href,
        robots: [...document.querySelectorAll('meta[name="robots"]')].map(
          (node) => node.content,
        ),
      }));
      assert.ok(
        /noindex/i.test(response.headers()["x-robots-tag"] ?? "") ||
          metadata.robots.some((value) => /noindex/i.test(value)),
        `Missing reader must be excluded: ${path}`,
      );
      assert.equal(metadata.canonical, undefined, path);
      records.push({ path, status: response.status(), ...metadata });
    }
    if (process.env.SEO204_CAPTURE_DIR) {
      await mkdir(process.env.SEO204_CAPTURE_DIR, { recursive: true });
      await writeFile(
        join(process.env.SEO204_CAPTURE_DIR, "public-reader-metadata.json"),
        JSON.stringify(records, null, 2),
      );
    }
  },
);
