import { readFile } from "node:fs/promises";
import { test, expect, chromium } from "@playwright/test";
import { configuration, isolatedContext, identityCookie, renewIdentity } from "./context.mjs";
import { routeCase } from "./routes.mjs";
import { privateJSON, pinnedRequest } from "../bin/safety.mjs";

const coverage = JSON.parse(await readFile(new URL("../config/coverage.json", import.meta.url), "utf8"));
let config, state, catalog;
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
      if (entry.kind === "redirect" || entry.kind === "xml") {
        if (entry.identity) await renewIdentity(config, entry.identity);
        const headers = entry.identity ? { Cookie: identityCookie(entry.identity) } : {};
        const response = await pinnedRequest(config, config.origins[entry.portal] + entry.path, { headers });
        expect(response.status).toBe(entry.status);
        if (entry.kind === "redirect")
          expect(new URL(response.headers.location, config.origins[entry.portal]).href).toBe(entry.location);
        else {
          expect(response.headers["content-type"]).toContain("application/xml");
          expect(response.body).toContain("<urlset");
          expect(response.body).toContain(`/games/${catalog.games[0].slug}/news/${catalog.browser_data.news_slug}`);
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
        if (entry.heading)
          await expect(page.getByRole("heading", { name: entry.heading, exact: true }).first()).toBeVisible();
        else await expect(page.locator("main h1").first()).toBeVisible();
        if (entry.expectedState === "invalid-unsubscribe-link")
          await expect(
            page.getByText("This link is no longer current or has already been used.", { exact: true }),
          ).toBeVisible();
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
