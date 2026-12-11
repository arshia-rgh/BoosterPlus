import { expect, test } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// Cards #456, #460 and #480: Mobile Legends' primary starts on the first
// screen, live and greyed, in English and Arabic, including a phone held
// sideways (844 × 390, 932 × 430).
let server: ViteDevServer;
let origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envFile: false,
    cacheDir: fileURLToPath(
      new URL("../../node_modules/.vite-home-hero", import.meta.url),
    ),
    root: fileURLToPath(new URL("../fixtures/home-hero", import.meta.url)),
    publicDir: false,
    server: { host: "127.0.0.1", port: 0 },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing fixture server address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

const primary = {
  live: "Build this climb",
  shop: "Open the shop",
  closed: "Build this climb",
} as const;
const sizes = [
  [844, 390],
  [932, 430],
  [390, 844],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const;

for (const lang of ["en", "ar"] as const)
  for (const state of ["live", "shop", "closed"] as const)
    test(`Mobile Legends' primary starts on the first screen (${lang}, ${state})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${origin}/?lang=${lang}&state=${state}`);
      const action = page.locator(".home-climb .home-hero-actions .btn");
      await expect(action).toHaveCount(1);
      if (lang === "en") await expect(action).toHaveText(primary[state]);
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const top = await action.evaluate(
          (element) => element.getBoundingClientRect().top + scrollY,
        );
        expect(top, `${String(width)} × ${String(height)}`).toBeLessThan(
          height,
        );
        // Nothing widens the page.
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
    });

// Card #463: VALORANT's greyed tool with its full stage, the longest names in
// the fixture. On a phone the decorative readout sits under the primary. The
// whole primary, not only its top, is on the first screen.
for (const lang of ["en", "ar"] as const)
  for (const state of ["accounts", "closed"] as const)
    test(`VALORANT's whole primary is on the first screen (${lang}, ${state})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${origin}/?lang=${lang}&game=valorant&state=${state}`);
      const action = page.locator(".home-val .home-hero-actions .btn");
      await expect(action).toHaveCount(1);
      await expect(page.locator(".home-val-modes input")).toHaveCount(2);
      if (lang === "en")
        await expect(action).toHaveText(
          state === "accounts" ? "Browse accounts" : "Build this boost",
        );
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const bottom = await action.evaluate(
          (element) => element.getBoundingClientRect().bottom + scrollY,
        );
        expect(
          bottom,
          `${String(width)} × ${String(height)}`,
        ).toBeLessThanOrEqual(height);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
    });
