import { readFile } from "node:fs/promises";
import { test, expect, chromium } from "@playwright/test";
import { configuration, isolatedContext, identityCookie, renewIdentity } from "./context.mjs";
import { routeCase } from "./routes.mjs";
import { privateJSON, pinnedRequest } from "../bin/safety.mjs";

const coverage = JSON.parse(await readFile(new URL("../config/coverage.json", import.meta.url), "utf8"));
let config, state, catalog;
async function verifyPublishedVideo(page) {
  const video = page.locator("main video");
  const source = config.media_origin + catalog.public_video.path;
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute("src", source);
  await expect
    .poll(
      () =>
        video.evaluate(
          (element) =>
            element.currentSrc === element.src &&
            element.videoWidth > 0 &&
            element.videoHeight > 0 &&
            Number.isFinite(element.duration) &&
            element.duration > 0 &&
            !element.error,
        ),
      { timeout: 20000 },
    )
    .toBe(true);
  // Muting permits automated playback without granting browser-wide autoplay.
  await video.evaluate(async (element) => {
    element.muted = true;
    await element.play();
  });
  await expect
    .poll(
      () =>
        video.evaluate((element) => {
          const frames = element.getVideoPlaybackQuality();
          return element.currentTime > 0 && frames.totalVideoFrames > frames.droppedVideoFrames && !element.error;
        }),
      { timeout: 15000 },
    )
    .toBe(true);
  const seek = await video.evaluate((element) => {
    element.pause();
    const target = element.duration / 2;
    element.currentTime = target;
    return target;
  });
  await expect
    .poll(
      () =>
        video.evaluate(
          (element, target) => !element.seeking && Math.abs(element.currentTime - target) < 0.1 && !element.error,
          seek,
        ),
      { timeout: 10000 },
    )
    .toBe(true);
}
test.beforeAll(async () => {
  config = await configuration();
  state = await privateJSON(config.state_file);
  catalog = await privateJSON(config.catalog_file);
  expect(state.marker).toBe(config.env_marker);
  expect(catalog.marker).toBe(config.env_marker);
});

for (const source of coverage.routes)
  for (const variant of source.variants)
    test(`${source.portal} ${source.pattern} (${variant})`, async () => {
      const entry = routeCase(source, variant, catalog, state, config);
      if (entry.kind !== "html") {
        if (entry.identity) await renewIdentity(config, entry.identity);
        const headers = entry.identity ? { Cookie: identityCookie(entry.identity) } : {};
        const response = await pinnedRequest(config, config.origins[entry.portal] + entry.path, { headers });
        expect(response.status).toBe(entry.status);
        if (entry.kind === "redirect")
          expect(new URL(response.headers.location, config.origins[entry.portal]).href).toBe(entry.location);
        else if (entry.kind === "robots") {
          expect(response.headers["content-type"]).toContain("text/plain");
          expect(response.body.trim().split(/\r?\n/)).toEqual([
            "User-agent: *",
            "Allow: /",
            "",
            `Sitemap: ${config.origins.customer}/sitemap.xml`,
          ]);
        } else {
          expect(response.headers["content-type"]).toContain("application/xml");
          const origin = config.origins.customer;
          const game = `/games/${catalog.games[0].slug}`;
          const index = entry.kind === "sitemap-index";
          const root = index ? "sitemapindex" : "urlset";
          expect(response.body).toContain(`<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`);
          expect(response.body).toContain(`</${root}>`);
          const required = index
            ? ["/sitemap-pages.xml", game + "/news/sitemap.xml"]
            : entry.kind === "sitemap-pages"
              ? ["/", "/contact", game, game + "/news"]
              : [game + "/news/" + catalog.browser_data.news_slug];
          for (const path of required) expect(response.body).toContain(`<loc>${origin}${path}</loc>`);
          for (const location of response.body.matchAll(/<loc>([^<]+)<\/loc>/g))
            expect(new URL(location[1]).origin).toBe(origin);
        }
        return;
      }
      const { browser, context, traffic } = await isolatedContext(chromium, config, entry.identity);
      const page = await context.newPage();
      const scriptErrors = [],
        failedAPI = [],
        failedReads = [],
        pendingAPI = new Set();
      page.on("pageerror", (error) => scriptErrors.push(error.name));
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.pathname.startsWith("/api/") && !url.pathname.endsWith("/stream")) pendingAPI.add(request);
      });
      page.on("requestfinished", (request) => pendingAPI.delete(request));
      page.on("requestfailed", (request) => {
        pendingAPI.delete(request);
        if (["GET", "HEAD"].includes(request.method()) && request.failure()?.errorText !== "net::ERR_ABORTED")
          failedReads.push("network failure");
      });
      page.on("response", (response) => {
        const url = new URL(response.url());
        if (url.pathname.startsWith("/api/") && response.status() >= 400) failedAPI.push(response.status());
      });
      try {
        const response = await page.goto(config.origins[entry.portal] + entry.path, {
          waitUntil: "domcontentloaded",
          timeout: 30000,
        });
        expect(response?.status()).toBe(entry.status);
        await expect(page.locator("main").first()).toBeVisible();
        if (entry.clientPath)
          await expect.poll(() => new URL(page.url()).pathname, { timeout: 30000 }).toBe(entry.clientPath);
        else expect(new URL(page.url()).pathname).toBe(entry.path);
        expect(new URL(page.url()).origin).toBe(config.origins[entry.portal]);
        if (source.kind === "public" && source.pattern !== "/availability/unsubscribe") {
          // The public origin is configured for this isolated namespace. Keep
          // newly server-rendered catalog details indexable before hydration.
          const canonical = config.origins.customer + entry.path;
          await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", canonical);
          expect(
            await page
              .locator('meta[name="robots"]')
              .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("content") ?? "").join(",")),
          ).not.toMatch(/noindex/i);
          if (["/games/:slug/accounts/:id", "/games/:slug/shop/:id"].includes(source.pattern)) {
            const html = await response.text();
            expect(html).toMatch(/<link\b[^>]*\brel="canonical"/);
            expect(html).toContain(`href="${canonical}"`);
            expect(html).not.toMatch(/<meta\b[^>]*\bname="robots"[^>]*\bcontent="[^"]*noindex/i);
          }
        }
        if (entry.heading)
          await expect(page.getByRole("heading", { name: entry.heading, exact: true }).first()).toBeVisible();
        else await expect(page.locator("main h1").first()).toBeVisible();
        if (entry.expectedState === "invalid-unsubscribe-link")
          await expect(
            page.getByText("This link is no longer current or has already been used.", { exact: true }),
          ).toBeVisible();
        if (source.portal === "customer" && source.pattern === "/games/:slug/news/:article")
          await verifyPublishedVideo(page);
        await expect(page.locator(".playora-loading")).toHaveCount(0, { timeout: 30000 });
        await expect.poll(() => pendingAPI.size, { timeout: 30000 }).toBe(0);
        expect(scriptErrors).toEqual([]);
        expect(failedAPI).toEqual([]);
        expect(failedReads).toEqual([]);
        expect(traffic.refusedDestinations).toBe(0);
        expect(traffic.refusedSockets).toBe(0);
        // Controls are never clicked. Refused previews or other mutation requests
        // are reported explicitly and are not counted as exercised business flows.
        test.info().annotations.push({
          type: "coverage",
          description: `rendered route; read markers=${traffic.readMarkers}; refused non-read mutations=${traffic.refusedMutations}`,
        });
      } finally {
        await context.close();
        await browser.close();
      }
    });

test("private API readiness and liveness", async () => {
  for (const path of ["/health/live", "/health/ready"]) {
    const response = await pinnedRequest(config, config.api_origin + path);
    expect(response.status).toBe(200);
  }
});
