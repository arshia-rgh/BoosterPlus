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
