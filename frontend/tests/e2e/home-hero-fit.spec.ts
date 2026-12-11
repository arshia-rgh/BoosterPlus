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
// DESIGN.md §8.4 (O1(e)): every game but Mobile Legends says "Build this boost".
const lolPrimary = {
  ...primary,
  live: "Build this boost",
  closed: "Build this boost",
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

// Card #462: League of Legends' primary is whole on the first screen at
// 1440 × 900 and 390 × 844 with the fixture's longest names, and its
// picture starts at or below the fold (never a sliver) on wide screens.
for (const lang of ["en", "ar"] as const)
  for (const state of ["live", "shop", "closed"] as const)
    test(`League of Legends' primary is on the first screen (${lang}, ${state})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(
        `${origin}/?lang=${lang}&state=${state}&game=league-of-legends`,
      );
      const action = page.locator(".lol-actions .btn");
      await expect(action).toHaveCount(1);
      if (lang === "en") await expect(action).toHaveText(lolPrimary[state]);
      // The long name breaks between words, never inside one: plain spaces
      // (toHaveText would fold no-break spaces).
      expect(
        await page.locator(".home-title bdi").evaluate((e) => e.textContent),
      ).toBe("League of Legends");
      for (const [width, height] of [
        [390, 844],
        [1440, 900],
        [1920, 1080],
      ] as const) {
        await page.setViewportSize({ width, height });
        await page.evaluate(() => document.fonts.ready);
        const [bottom, picture] = await action.evaluate((element) => [
          element.getBoundingClientRect().bottom + scrollY,
          (document
            .querySelector(".home-after-hero .home-aperture")
            ?.getBoundingClientRect().top ?? Infinity) + scrollY,
        ]);
        const size = `${String(width)} × ${String(height)}`;
        expect(bottom, size).toBeLessThanOrEqual(height);
        if (width >= 1440) expect(picture, size).toBeGreaterThanOrEqual(height);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
    });
