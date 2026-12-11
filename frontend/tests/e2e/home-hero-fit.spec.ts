import { expect, test, type Locator } from "@playwright/test";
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

// Card #461: Dota 2's medal board. From 1024 the whole tool stands beside
// the h1 (columns 8-12, its top on the h1's) and the 4:5 picture sits under
// it in columns 1-3; Arabic mirrors the places, never the picture. The
// primary starts on the first screen, and at 1440 × 900 the picture ends on
// it (live and with nothing published; the shop-or-accounts state is the
// owner's call, OWNER-PREVIEW.md).
for (const lang of ["en", "ar", "ru"] as const)
  for (const state of ["live", "names", "blank"] as const)
    test(`Dota 2's medal board fits its places (${lang}, ${state})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${origin}/?game=dota-2&lang=${lang}&state=${state}`);
      const action = page.locator(".dota-tool .home-hero-actions .btn");
      await expect(action).toHaveCount(1);
      if (lang === "en")
        await expect(action).toHaveText(
          state === "names" ? "Browse accounts" : "Build this boost",
        );
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        const box = await page.evaluate(() => {
          const rect = (selector: string) => {
            const found = document.querySelector(selector);
            if (!found) throw new Error(`Missing ${selector}`);
            const { left, right, top, bottom } = found.getBoundingClientRect();
            return {
              left,
              right,
              top: top + scrollY,
              bottom: bottom + scrollY,
            };
          };
          return {
            stage: rect(".home-stage"),
            title: rect(".home-title"),
            tool: rect(".dota-tool"),
            aperture: rect(".home-aperture"),
            action: rect(".dota-tool .home-hero-actions .btn"),
            // A mirrored picture carries a negative horizontal scale, in
            // `transform` or (as this codebase mirrors) in `scale`.
            mirrored: [
              ...document.querySelectorAll(".home-aperture, .home-aperture *"),
            ].some((node) => {
              const style = getComputedStyle(node);
              return (
                style.transform.startsWith("matrix(-") ||
                style.scale.startsWith("-")
              );
            }),
            wide: document.documentElement.scrollWidth,
          };
        });
        const at = `${String(width)} × ${String(height)}`;
        // Phone landscape (844 × 390, 932 × 430) is open owner decision (d)
        // on card #461: the primary is not on the first screen there yet.
        if (width >= 1024 || height >= 500)
          expect(box.action.top, at).toBeLessThan(height);
        expect(box.wide, at).toBeLessThanOrEqual(width);
        expect(box.mirrored, at).toBe(false);
        if (width < 1024) continue;
        const column = (box.stage.right - box.stage.left + 24) / 12;
        const start = (edge: { left: number; right: number }) =>
          lang === "ar"
            ? box.stage.right - edge.right
            : edge.left - box.stage.left;
        const end = (edge: { left: number; right: number }) =>
          lang === "ar"
            ? box.stage.right - edge.left
            : edge.right - box.stage.left;
        expect(Math.abs(box.tool.top - box.title.top), at).toBeLessThan(2);
        expect(Math.abs(start(box.tool) - 7 * column), at).toBeLessThan(2);
        expect(Math.abs(start(box.aperture)), at).toBeLessThan(2);
        expect(
          Math.abs(end(box.aperture) - (3 * column - 24)),
          at,
        ).toBeLessThan(2);
        expect(box.aperture.top, at).toBeGreaterThan(box.title.bottom);
        if (width === 1440 && state !== "names")
          expect(box.aperture.bottom, at).toBeLessThanOrEqual(height);
      }
    });

test("Dota 2's pips appear at once under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/?game=dota-2&state=live`);
  // A medal with stars shows its pips; a second medal fades them in anew.
  await page.locator(".dota-tile").nth(1).click();
  await page.locator(".dota-tile").nth(2).click();
  const pips = page.locator(".dota-pips-row");
  await expect(pips).toBeVisible();
  expect(await pips.evaluate((element) => element.getAnimations().length)).toBe(
    0,
  );
  expect(
    await pips.evaluate((element) => getComputedStyle(element).opacity),
  ).toBe("1");
});

// Card #461, "The Ascent": the 4:5 picture climbs to the highest chosen
// medal and a resting pointer previews a medal's height; it never moves
// under reduced motion. Chosen stars light in order and clear at once.
test("Dota 2's picture climbs with the chosen medal", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/?game=dota-2&state=live`);
  const tool = page.locator(".home-tool").first();
  // The fixture's aperture has no art: add one picture to measure.
  const picture = await tool.evaluateHandle((element) => {
    const img = document.createElement("img");
    element.querySelector(".home-aperture")?.append(img);
    return img;
  });
  const lift = () =>
    tool.evaluate((element) =>
      getComputedStyle(element).getPropertyValue("--lift"),
    );
  const at = () =>
    picture.evaluate((element) => {
      element.getAnimations().forEach((animation) => {
        animation.finish();
      });
      return getComputedStyle(element).translate;
    });
  const duration = () =>
    picture.evaluate((element) => getComputedStyle(element).transitionDuration);
  const tile = (index: number) => page.locator(".dota-tile").nth(index);
  const [now, goal] = [0, 1].map((index) =>
    page.locator(".rank-ladder-mode-option").nth(index),
  ) as [Locator, Locator];
  expect(await at()).toBe("0px -7%");
  expect(await duration()).toBe("0.6s");
  // The highest chosen medal sets the height, whichever side holds it.
  // The pointer leaves each choice, so the height is the choice, not a hover.
  await tile(1).click();
  await page.mouse.move(0, 0);
  expect(await lift()).toBe("1");
  await goal.click();
  await tile(5).click();
  await page.mouse.move(0, 0);
  expect(await lift()).toBe("5");
  expect(await at()).toBe("0px 3%");
  await now.click();
  await tile(6).click();
  await page.mouse.move(0, 0);
  expect(await lift()).toBe("6");
  // A resting fine pointer previews a choosable medal, never a blocked one.
  await goal.click();
  const fine = await page.evaluate(
    () => matchMedia("(hover: hover) and (pointer: fine)").matches,
  );
  await tile(2).hover();
  expect(await lift()).toBe("6");
  await tile(7).hover();
  expect(await lift()).toBe(fine ? "7" : "6");
  await page.mouse.move(0, 0);
  expect(await lift()).toBe("6");

  // Stars light in order and clear at once.
  await now.click();
  await tile(4).click();
  const pips = page.locator(".dota-pip");
  await expect(pips).toHaveCount(5);
  const lit = await pips.evaluateAll((elements) =>
    elements.map((element) => {
      element.setAttribute("data-filled", "");
      const mark = element.querySelector(".dota-pip-mark");
      return mark ? getComputedStyle(mark, "::before").transitionDelay : "";
    }),
  );
  expect(lit).toEqual(["0s, 0s", "0.04s", "0.08s", "0.12s", "0.16s"]);
  const cleared = await pips.evaluateAll((elements) =>
    elements.map((element) => {
      element.removeAttribute("data-filled");
      const mark = element.querySelector(".dota-pip-mark");
      return mark ? getComputedStyle(mark, "::before").transitionDuration : "";
    }),
  );
  expect(new Set(cleared)).toEqual(new Set(["0s"]));

  // Still under the account's Reduce motion and under the OS setting.
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    document.documentElement.dataset.motion = "reduce";
  });
  expect(await at()).toBe("0px -7%");
  expect(await duration()).toBe("0s");
  await page.evaluate(() => {
    delete document.documentElement.dataset.motion;
  });
  expect(await duration()).toBe("0.6s");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await at()).toBe("0px -7%");
  expect(await duration()).toBe("0s");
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
