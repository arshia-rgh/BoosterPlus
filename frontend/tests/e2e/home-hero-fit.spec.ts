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

// Card #464: Wild Rift's thumb climb. Its primary starts on the first screen
// with the longest fixture name, the column is 420 px at every width, and
// the 9:16 picture takes columns 10–12, its top at the h1's first line.
const wildRiftPrimary = {
  live: "Build this boost",
  shop: "Browse accounts",
  closed: "Build this boost",
} as const;
for (const lang of ["en", "ar"] as const)
  for (const state of ["live", "shop", "closed"] as const)
    test(`Wild Rift's primary starts on the first screen (${lang}, ${state})`, async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=${state}`);
      const action = page.locator(".home-tool .home-hero-actions .btn");
      await expect(action).toHaveCount(1);
      if (lang === "en")
        await expect(action).toHaveText(wildRiftPrimary[state]);
      const column = page.locator(".wr");
      if (state === "live") {
        // Choose the longest name and its marks, so the column is at its tallest.
        await page
          .getByRole("radio", { name: "Diamond", exact: true })
          .check({ force: true });
        const tiers = page.locator(".wr-tiers");
        const before = await tiers.evaluate((row) => row.scrollLeft);
        await page.locator(".wr-pip").last().click();
        // The press hands over to Goal, focuses Now's tier (not chosen), and
        // leaves the row where the visitor left it.
        await expect(page.locator(".wr-switch input").last()).toBeChecked();
        await expect(
          page.getByRole("radio", { name: "Diamond", exact: true }),
        ).toBeFocused();
        await expect(
          page.getByRole("radio", { name: "Diamond", exact: true }),
        ).not.toBeChecked();
        expect(await tiers.evaluate((row) => row.scrollLeft)).toBe(before);
      }
      // 1024 × 768 is asserted only before any choice (the next test): once
      // a tier is chosen the column is taller and the primary ends near
      // 785 px (en) and 836 px (ar), an open owner question on card #464.
      for (const [width, height] of [
        [390, 844],
        [1440, 900],
        [1920, 1080],
      ] as const) {
        await page.setViewportSize({ width, height });
        const bottom = await action.evaluate(
          (element) => element.getBoundingClientRect().bottom + scrollY,
        );
        // The whole button, not only its top edge.
        expect(
          bottom,
          `${String(width)} × ${String(height)}`,
        ).toBeLessThanOrEqual(height);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        const box = await column.boundingBox();
        expect(box?.width).toBeLessThanOrEqual(420);
        if (width >= 1440) expect(box?.width).toBe(420);
      }
      await page.setViewportSize({ width: 1440, height: 900 });
      // One actions region; with another service open it is the live link,
      // after the greyed fieldset at the column's inline start.
      await expect(page.locator(".home-tool .home-hero-actions")).toHaveCount(
        1,
      );
      if (state === "shop") {
        const [fieldset, actions] = await page.evaluate(() =>
          [".home-tool > .wr-fieldset", ".home-tool > .home-hero-actions"].map(
            (selector) => {
              const rect = document
                .querySelector(selector)
                ?.getBoundingClientRect();
              return (
                rect && {
                  left: rect.left,
                  right: rect.right,
                  top: rect.top,
                  bottom: rect.bottom,
                }
              );
            },
          ),
        );
        expect(actions?.top ?? 0).toBeGreaterThanOrEqual(fieldset?.bottom ?? 1);
        if (lang === "en")
          expect(
            Math.abs((actions?.left ?? 0) - (fieldset?.left ?? 1)),
          ).toBeLessThan(1);
        else
          expect(
            Math.abs((actions?.right ?? 0) - (fieldset?.right ?? 1)),
          ).toBeLessThan(1);
      }
      const [h1, picture, wrap] = await page.evaluate(() =>
        [".home-title", ".home-aperture", ".home-stage"].map((selector) => {
          const rect = document
            .querySelector(selector)
            ?.getBoundingClientRect();
          return rect && { top: rect.top, left: rect.left, right: rect.right };
        }),
      );
      expect(Math.abs((picture?.top ?? 0) - (h1?.top ?? 1))).toBeLessThan(2);
      // At the content's end edge: right in English, left in Arabic.
      if (lang === "en")
        expect(
          Math.abs((picture?.right ?? 0) - (wrap?.right ?? 1)),
        ).toBeLessThan(1);
      else
        expect(Math.abs((picture?.left ?? 0) - (wrap?.left ?? 1))).toBeLessThan(
          1,
        );
    });

test("Wild Rift's tier row scrolls only when asked, and arrow keys bring the choice into view (card #464)", async ({
  page,
}) => {
  for (const lang of ["en", "ar"] as const) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=live`);
    const row = page.locator(".wr-tiers");
    await expect(row).toHaveCSS("scroll-snap-type", "inline mandatory");
    expect(await row.evaluate((element) => element.scrollLeft)).toBe(0);
    await page.waitForTimeout(500);
    // Never moves on its own.
    expect(await row.evaluate((element) => element.scrollLeft)).toBe(0);
    await page.getByRole("radio", { name: "Iron", exact: true }).focus();
    for (let step = 0; step < 9; step++)
      await page.keyboard.press(lang === "ar" ? "ArrowLeft" : "ArrowRight");
    const last = page.getByRole("radio", { name: "Challenger", exact: true });
    await expect(last).toBeChecked();
    await expect(last.locator("xpath=..")).toBeInViewport();
    const [tile, edge] = await last.evaluate((input) => {
      const scroller = input.closest(".wr-tiers")?.getBoundingClientRect();
      const label = input.closest("label")?.getBoundingClientRect();
      return [label, scroller];
    });
    // Inside the row's box in either direction.
    expect(tile && edge && tile.left >= edge.left - 1).toBe(true);
    expect(tile && edge && tile.right <= edge.right + 1).toBe(true);
  }
});

test("Wild Rift's pip fills over --dur-value, and at once under reduced motion (card #464)", async ({
  page,
}) => {
  const duration = () =>
    page
      .locator(".wr-pip")
      .nth(1)
      .evaluate(
        (element) =>
          parseFloat(getComputedStyle(element, "::after").transitionDuration) *
          1000,
      );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(`${origin}/?game=wild-rift&lang=en&state=live`);
  await page
    .getByRole("radio", { name: "Gold", exact: true })
    .check({ force: true });
  expect(await duration()).toBe(320);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await duration()).toBeLessThanOrEqual(0.01);
});

test("Wild Rift's divisions and pips stay inside the column, legends inline or above (card #464)", async ({
  page,
}) => {
  for (const lang of ["en", "ar"] as const)
    // 1024: the 386 px column, just above the inline-legend threshold.
    for (const width of [360, 390, 1024]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=live`);
      // Diamond: four divisions and six pips (0–5), the widest rows.
      await page
        .getByRole("radio", { name: "Diamond", exact: true })
        .check({ force: true });
      const outside = await page.evaluate(() => {
        const column = document.querySelector(".wr")?.getBoundingClientRect();
        if (!column) return ["no column"];
        return [
          ...document.querySelectorAll(
            ".wr-group:not(:has(.wr-tiers)) :is(.wr-opt, .wr-pip)",
          ),
        ]
          .map((element) => element.getBoundingClientRect())
          .filter(
            (rect) =>
              rect.left < column.left - 0.5 || rect.right > column.right + 0.5,
          )
          .map((rect) => `${String(rect.left)}–${String(rect.right)}`);
      });
      expect(outside, `${lang} ${String(width)}`).toEqual([]);
    }
});

test("Wild Rift's focused tier never sits under the row's fade (card #464)", async ({
  page,
}) => {
  for (const lang of ["en", "ar"] as const)
    for (const [width, height] of [
      [390, 844],
      [1024, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=live`);
      await page.getByRole("radio", { name: "Iron", exact: true }).focus();
      for (let step = 0; step < 6; step++)
        await page.keyboard.press(lang === "ar" ? "ArrowLeft" : "ArrowRight");
      const diamond = page.getByRole("radio", { name: "Diamond", exact: true });
      await expect(diamond).toBeFocused();
      // The fade is --space-10 (40 px) at the row's inline end.
      const clear = await diamond.evaluate((input, rtl) => {
        const row = input.closest(".wr-tiers")?.getBoundingClientRect();
        const tile = input.closest("label")?.getBoundingClientRect();
        if (!row || !tile) return -1;
        return rtl ? tile.left - row.left : row.right - tile.right;
      }, lang === "ar");
      expect(clear, `${lang} ${String(width)}`).toBeGreaterThanOrEqual(39);
    }
});

test("Wild Rift's message line stays a live region while the climb is valid (card #464)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/?game=wild-rift&lang=en&state=live`);
  await page
    .getByRole("radio", { name: "Gold", exact: true })
    .check({ force: true });
  await page.getByRole("radio", { name: /^Goal/ }).check({ force: true });
  await page
    .getByRole("radio", { name: "Diamond", exact: true })
    .check({ force: true });
  // Valid: nothing to say, yet still in the tree, so a later problem is
  // announced rather than appearing with its text already in place.
  const status = page.locator(".wr").getByRole("status");
  await expect(status).toHaveText("");
  await expect(status).toHaveCount(1);
  await page
    .getByRole("radio", { name: "Silver", exact: true })
    .check({ force: true });
  await expect(status).toHaveText(/Your goal must be above Gold/);
});

test("Wild Rift's primary is on the first screen at 1024 × 768 before any choice (card #464)", async ({
  page,
}) => {
  // The rows wait for the first tier; after it the column is taller, and
  // at 1024 the primary moves below the fold (an owner question).
  for (const lang of ["en", "ar"] as const) {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=live`);
    const bottom = await page
      .locator(".home-tool .home-hero-actions .btn")
      .evaluate((element) => element.getBoundingClientRect().bottom + scrollY);
    expect(bottom, lang).toBeLessThanOrEqual(768);
  }
});

test("Wild Rift's arrow keys choose marks and the top tiers on Now without handing over (card #464)", async ({
  page,
}) => {
  for (const lang of ["en", "ar"] as const) {
    const next = lang === "ar" ? "ArrowLeft" : "ArrowRight";
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=live`);
    const now = page.getByRole("radio", { name: /^(Now|الآن)/ });
    // Gold by keyboard, then 0 → 3 marks.
    await page.getByRole("radio", { name: "Iron", exact: true }).focus();
    for (let step = 0; step < 3; step++) await page.keyboard.press(next);
    await expect(
      page.getByRole("radio", { name: "Gold", exact: true }),
    ).toBeChecked();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.locator(".wr-pip input").first()).toBeFocused();
    for (let step = 0; step < 3; step++) await page.keyboard.press(next);
    await expect(page.locator(".wr-pip input").nth(3)).toBeChecked();
    await expect(page.locator(".wr-pip input").nth(3)).toBeFocused();
    await expect(now).toBeChecked();
    // Diamond → Challenger, still on Now, focus kept on the row.
    await page.getByRole("radio", { name: "Diamond", exact: true }).focus();
    for (let step = 0; step < 3; step++) await page.keyboard.press(next);
    await expect(
      page.getByRole("radio", { name: "Challenger", exact: true }),
    ).toBeChecked();
    await expect(
      page.getByRole("radio", { name: "Challenger", exact: true }),
    ).toBeFocused();
    await expect(now).toBeChecked();
  }
});

// The motion spec on card #464: the selection slides, the camera climbs,
// a mouse previews a tier, and nothing moves under reduced motion.
for (const lang of ["en", "ar"] as const)
  // The camera is checked by the value it writes: today's 9:16 picture fills
  // its window, so it has no room to move until the owner's 1:2 one lands.
  test(`Wild Rift's switch slides and its camera value climbs (${lang}, card #464)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=live`);
    const art = page.locator(".home-tool > .home-aperture[data-art]");
    await expect(art).toHaveCount(1);
    const climb = () =>
      art.evaluate((element) =>
        (element as HTMLElement).style.getPropertyValue("--wr-climb"),
      );
    const fill = () =>
      page
        .locator(".wr-switch")
        .evaluate((element) => getComputedStyle(element, "::before").translate);
    // At rest nothing has moved.
    expect(await climb()).toBe("");
    expect(await fill()).toBe("none");
    await page.locator(".wr-tier").nth(3).click(); // Gold
    expect(await climb()).toBe("0.333");
    // A mouse on Challenger shows its height; leaving the column returns.
    await page.locator(".wr-tier").nth(9).hover(); // Challenger
    expect(await climb()).toBe("1.000");
    await page.mouse.move(5, 5);
    expect(await climb()).toBe("0.333");
    // A touch passing over a tier previews nothing.
    await page
      .locator(".wr-tier")
      .nth(9)
      .dispatchEvent("pointerover", { pointerType: "touch", bubbles: true });
    expect(await climb()).toBe("0.333");
    // Goal: the fill travels toward the inline end, left in Arabic.
    await page.locator(".wr-switch label").last().click();
    await expect
      .poll(fill)
      .toBe(lang === "ar" ? "calc(-100% - 4px)" : "calc(100% + 4px)");
  });

test("Wild Rift's tool keeps still under reduced motion (card #464)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/?game=wild-rift&lang=en&state=live`);
  await page.locator(".wr-tier").nth(3).click(); // Gold
  await page.locator(".wr-tier").nth(9).hover(); // Challenger
  const art = page.locator(".home-tool > .home-aperture[data-art]");
  expect(
    await art.evaluate((element) =>
      (element as HTMLElement).style.getPropertyValue("--wr-climb"),
    ),
  ).toBe("");
  // No flight into the recap (CSS transitions run instantly here).
  expect(
    await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter(
            (animation) =>
              !(animation instanceof CSSTransition) &&
              !(animation instanceof CSSAnimation),
          ).length,
    ),
  ).toBe(0);
});

test("Wild Rift's greyed switch shows no selection fill (card #464)", async ({
  page,
}) => {
  await page.goto(`${origin}/?game=wild-rift&lang=en&state=shop`);
  expect(
    await page
      .locator(".wr-switch")
      .evaluate(
        (element) => getComputedStyle(element, "::before").backgroundColor,
      ),
  ).toBe("rgba(0, 0, 0, 0)");
});

// Taste round 6: a wide (emblem) tile picked by a press snaps to the row's
// start, and the snapport keeps it clear of the 40 px start fade.
test("Wild Rift's pressed wide tier snaps clear of the start fade (card #464)", async ({
  page,
}) => {
  for (const lang of ["en", "ar"] as const)
    for (const [width, height] of [
      [1024, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`${origin}/?game=wild-rift&lang=${lang}&state=live`);
      const tile = page.locator(".wr-tier").nth(8); // Grandmaster
      await tile.click();
      await expect
        .poll(() =>
          tile.evaluate((label, rtl) => {
            const row = label.closest(".wr-tiers")?.getBoundingClientRect();
            const own = label.getBoundingClientRect();
            if (!row) return -1;
            return rtl ? row.right - own.right : own.left - row.left;
          }, lang === "ar"),
        )
        .toBeGreaterThanOrEqual(39);
    }
});

// Card #465: World of Warcraft's primary starts on the first screen at
// 1440 × 900 and 390 × 844 (and the other desktop sizes), live, greyed with
// another service's link and greyed with nothing open, with the fixture's
// longest names, in English and Arabic. Nothing widens the page.
const wowPrimary = {
  live: "Build this boost",
  news: "Read the news",
  closed: "Build this boost",
} as const;
for (const lang of ["en", "ar"] as const)
  for (const state of ["live", "news", "closed"] as const)
    test(`World of Warcraft's primary is on the first screen (${lang}, ${state})`, async ({
      page,
    }) => {
      await page.goto(
        `${origin}/?game=world-of-warcraft&lang=${lang}&state=${state}`,
      );
      const action = page.locator(".wow-tool .home-hero-actions .btn");
      await expect(action).toHaveCount(1);
      if (lang === "en") await expect(action).toHaveText(wowPrimary[state]);
      for (const [width, height] of [
        [390, 844],
        [1024, 768],
        [1440, 900],
        [1920, 1080],
      ] as const) {
        await page.setViewportSize({ width, height });
        const box = await action.evaluate((element) => {
          const rect = element.getBoundingClientRect();
          return { top: rect.top + scrollY, bottom: rect.bottom + scrollY };
        });
        // The whole button at the card's sizes (and 1920); at 1024 × 768 the
        // shared five-line h1 leaves room for its top only (#497).
        const edge = width === 1024 ? box.top : box.bottom;
        expect(
          edge,
          `${String(width)} × ${String(height)}`,
        ).toBeLessThanOrEqual(height);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
    });

// Taste r1 / UX r2 (card #465): choosing an activity never re-wraps a card
// or moves the panel (the fields are the activity's own), and an English
// description in an Arabic page keeps its own direction, so a clamped line
// ends in "…" after its text.
for (const lang of ["en", "ar"] as const)
  test(`World of Warcraft's cards keep their size when chosen (${lang})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      `${origin}/?game=world-of-warcraft&lang=${lang}&state=live`,
    );
    const panel = page.locator(".wow-tool .wow-panel");
    const top = () =>
      panel.evaluate((element) => element.getBoundingClientRect().top);
    const first = await top();
    const cards = page.locator(".wow-cards .choice-card");
    for (const index of [1, 2, 3, 0]) {
      await cards.nth(index).click();
      expect(await top(), `card ${String(index)}`).toBe(first);
    }
    // Impeccable r1: every name starts the same distance below its card's
    // top, and the check sits on the description line, not loose below it.
    const offsets = await cards.evaluateAll((items) =>
      items.map((card) => {
        const name = card.querySelector(".wow-card-text > span");
        return Math.round(
          (name?.getBoundingClientRect().top ?? 0) -
            card.getBoundingClientRect().top,
        );
      }),
    );
    expect(new Set(offsets).size).toBe(1);
    const check = await page.locator(".wow-check").evaluate((icon) => {
      const line = icon.closest(".wow-card-line")?.getBoundingClientRect();
      const box = icon.getBoundingClientRect();
      return !!line && box.top >= line.top && box.bottom <= line.bottom;
    });
    expect(check).toBe(true);
    const directions = await page
      .locator(".wow-card-clamp")
      .evaluateAll((lines) =>
        lines.map((line) => getComputedStyle(line).direction),
      );
    expect(new Set(directions)).toEqual(new Set(["ltr"]));
  });

// UX r3 (card #465): in Arabic every English description aligns with its
// name, on the right, and a clamped line still ends in "…" after its text.
test("World of Warcraft's descriptions line up with their names in Arabic", async ({
  page,
}) => {
  await page.goto(`${origin}/?game=world-of-warcraft&lang=ar&state=live`);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const edges = await page
      .locator(".wow-cards .choice-card")
      .evaluateAll((cards) =>
        cards.map((card) => {
          const right = (element: Element | null) => {
            if (!element) return Number.NaN;
            const range = document.createRange();
            range.selectNodeContents(element);
            const box = element.getBoundingClientRect();
            // An overflowing line is clipped at its box's right edge.
            return Math.min(range.getBoundingClientRect().right, box.right);
          };
          const line = card.querySelector(".wow-card-clamp");
          const outer = card.getBoundingClientRect();
          const inner = line?.getBoundingClientRect();
          return [
            right(card.querySelector(".wow-card-text > span > bdi")),
            right(line),
            // The line stays inside its card.
            inner && inner.left >= outer.left && inner.right <= outer.right
              ? 1
              : 0,
          ];
        }),
      );
    for (const [name = 0, line = 0, inside = 0] of edges) {
      expect(Math.abs(name - line), String(width)).toBeLessThanOrEqual(1);
      expect(inside, String(width)).toBe(1);
    }
  }
});

// UX r4 (card #465): from 1024 a description shows in full, never cut
// without its "…", in Arabic at 200% text too.
test("World of Warcraft's descriptions show in full from 1024", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const lang of ["en", "ar"] as const) {
    await page.goto(
      `${origin}/?game=world-of-warcraft&lang=${lang}&state=live`,
    );
    for (const size of ["100%", "200%"]) {
      await page.evaluate((value) => {
        document.documentElement.style.fontSize = value;
      }, size);
      const cut = await page
        .locator(".wow-card-clamp")
        .evaluateAll(
          (lines) =>
            lines.filter(
              (line) =>
                line.scrollHeight > line.clientHeight + 1 ||
                line.scrollWidth > line.clientWidth + 1,
            ).length,
        );
      expect(cut, `${lang} ${size}`).toBe(0);
    }
  }
});

// Card #465, MOTION-SPEC: "the flight path". Choosing a card slides the
// panorama to its stop (mirrored in Arabic); resting the mouse on another
// card turns it part way; reduced motion, the account setting, "Animated
// scenes: Off", the greyed tool and widths below 1024 keep it still.
const pan = (page: import("@playwright/test").Page) =>
  page
    .locator(".home-aperture[data-art]")
    .evaluate((box) => box.style.getPropertyValue("--wow-pan"));
const shift = (page: import("@playwright/test").Page) =>
  page.locator(".home-aperture[data-art] img").evaluate((img) => {
    const window = img.parentElement?.parentElement?.getBoundingClientRect();
    const own = img.getBoundingClientRect();
    return {
      left: own.left - (window?.left ?? 0),
      right: (window?.right ?? 0) - own.right,
    };
  });

for (const lang of ["en", "ar"] as const)
  test(`World of Warcraft's panorama flies to the chosen card (${lang})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(
      `${origin}/?game=world-of-warcraft&lang=${lang}&state=live&art=standin`,
    );
    await expect(page.locator(".home-aperture[data-art]")).toBeVisible();
    expect(await pan(page)).toBe("0.000");
    // The establishing shot plays once, then settles.
    await expect
      .poll(() =>
        page
          .locator(".home-aperture[data-art] picture")
          .evaluate((picture) => picture.getAnimations().length),
      )
      .toBe(1);
    await page
      .locator(".home-aperture[data-art] picture")
      .evaluate((picture) =>
        Promise.all(picture.getAnimations().map((shot) => shot.finished)),
      );
    // The reading start of the picture sits at the window's start edge.
    const rest = await shift(page);
    expect(Math.abs(lang === "en" ? rest.left : rest.right)).toBeLessThan(1);
    await page.getByRole("radio", { name: "Character leveling" }).check();
    expect(await pan(page)).toBe("0.667");
    await page.waitForTimeout(800);
    const window = await page
      .locator(".home-aperture[data-art]")
      .evaluate((box) => box.getBoundingClientRect().width);
    const moved = await shift(page);
    // Two thirds of half a window, in the reading direction.
    const travelled = lang === "en" ? -moved.left : -moved.right;
    expect(Math.abs(travelled - window / 3)).toBeLessThan(2);
    expect(
      await page
        .locator(".home-aperture[data-art] img")
        .evaluate((img) => getComputedStyle(img).scale),
    ).toBe(lang === "ar" ? "-1 1" : "1");
    // A mouse resting on another card turns it 40% of the way back.
    await page.locator(".wow-cards .choice-card").first().hover();
    await page.waitForTimeout(150);
    expect(await pan(page)).toBe("0.400");
    await page.mouse.move(5, 5);
    await page.waitForTimeout(200);
    expect(await pan(page)).toBe("0.667");
  });

// R5 engineer 1–2: a choice never cancels the opening shot, and a shot that
// missed its window never plays on a later choice.
test("World of Warcraft's opening shot survives a choice and never plays late", async ({
  page,
}) => {
  const shots = (p: typeof page) =>
    p
      .locator(".home-aperture[data-art] picture")
      .evaluate((picture) =>
        picture.getAnimations().map((shot) => shot.playState),
      );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/?game=world-of-warcraft&state=live&art=standin`);
  await expect.poll(() => shots(page)).toEqual(["running"]);
  await page.getByRole("radio", { name: "Raids" }).check();
  expect(await shots(page)).toEqual(["running"]);

  // A picture that decodes after the 1.5 s window: no shot, then or later.
  const late = await page.context().newPage();
  await late.route("**/wow-standin-*", async (route) => {
    await new Promise((done) => setTimeout(done, 2000));
    await route.continue();
  });
  await late.setViewportSize({ width: 1440, height: 900 });
  await late.goto(`${origin}/?game=world-of-warcraft&state=live&art=standin`);
  await expect
    .poll(
      () =>
        late
          .locator(".home-aperture[data-art] img")
          .evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth,
          ),
      { timeout: 10_000 },
    )
    .toBeGreaterThan(0);
  await late.waitForTimeout(300);
  await late.getByRole("radio", { name: "Raids" }).check();
  await late.waitForTimeout(300);
  expect(await shots(late)).toEqual([]);
});

test("World of Warcraft's panorama stays still when motion is off", async ({
  browser,
}) => {
  const cases = [
    { name: "device", reducedMotion: "reduce" as const, storage: {} },
    { name: "account", storage: { "playora.motion": "reduce" } },
    { name: "scenes off", storage: { "playora.scenes": "off" } },
  ];
  for (const { name, storage, ...options } of cases) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      ...options,
    });
    await context.addInitScript((values) => {
      for (const [key, value] of Object.entries(values))
        localStorage.setItem(key, value);
    }, storage);
    const page = await context.newPage();
    await page.goto(`${origin}/?game=world-of-warcraft&state=live&art=standin`);
    await expect(page.locator(".home-aperture[data-art]")).toBeVisible();
    await page.getByRole("radio", { name: "Raids" }).check();
    expect(await pan(page), name).toBe("");
    expect(
      await page
        .locator(".home-aperture[data-art] picture")
        .evaluate((picture) => picture.getAnimations().length),
      name,
    ).toBe(0);
    await context.close();
  }
  // Greyed, and below 1024: still too.
  for (const [width, state] of [
    [1440, "closed"],
    [390, "live"],
  ] as const) {
    await using context = await browser.newContext({
      viewport: { width, height: 844 },
    });
    const page = await context.newPage();
    await page.goto(
      `${origin}/?game=world-of-warcraft&state=${state}&art=standin`,
    );
    await expect(page.locator(".home-aperture[data-art]")).toBeAttached();
    if (state === "live")
      await page.getByRole("radio", { name: "Raids" }).check();
    expect(await pan(page), `${state} ${String(width)}`).toBe("");
  }
});

// Owner decision C (11 December 2026): the homepage cards carry no rank
// icon, not even the Mythic+ keystone (card #514 may place it in the
// configurator), and the homepage never fetches the rank sheet; choices
// change no card's size.
test("World of Warcraft's homepage cards show and fetch no rank icon", async ({
  page,
}) => {
  const fetched: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("wow-ranks")) fetched.push(request.url());
  });
  for (const width of [1440, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/?game=world-of-warcraft&state=live`);
    const cards = page.locator(".wow-cards .choice-card");
    await expect(cards.first()).toBeVisible();
    expect(await page.locator(".wow-cards .rank-goal-emblem").count()).toBe(0);
    const heights = async () =>
      cards.evaluateAll((all) =>
        all.map((card) => Math.round(card.getBoundingClientRect().height)),
      );
    const before = await heights();
    const radios = page.locator(".wow-cards input[type=radio]");
    await expect(radios).toHaveCount(4);
    for (let i = (await radios.count()) - 1; i >= 0; i--) {
      await radios.nth(i).check();
      expect(await heights(), `${String(width)} card ${String(i)}`).toEqual(
        before,
      );
    }
  }
  expect(fetched).toEqual([]);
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
