import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { expectAccountTextFits } from "./discount-card-bounds";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache: concurrent optimizers for other fixture roots
    // would otherwise reload this page mid-test.
    cacheDir: fileURLToPath(
      new URL("../../node_modules/.vite-immersive-cards", import.meta.url),
    ),
    root: fileURLToPath(
      new URL("../fixtures/immersive-cards", import.meta.url),
    ),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 0,
      fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
    },
    logLevel: "error",
  });
  await server.listen();
  const a = server.httpServer?.address();
  if (!a || typeof a === "string") throw new Error("No review address");
  origin = `http://127.0.0.1:${String(a.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
for (const width of [320, 390, 820, 1440])
  for (const section of ["", "shop", "boosting", "accounts", "news"]) {
    // 04 §4–§8: the hub carries the aperture header and ServiceCards; each
    // sub-page carries the game bar and its own h1. Header/h1, content and
    // FAQ share one container edge (DESIGN §4.4).
    test(`${section || "services"} cards and aligned game rail at ${String(width)}`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`${origin}/games/mobile-legends/${section}`);
      const cards = page.locator(
        section ? ".immersive-card" : ".game-service-card",
      );
      await expect(cards.first()).toBeVisible();
      await cards.last().scrollIntoViewIfNeeded();
      const h1 = page.locator("main h1");
      await expect(h1).toHaveCount(1);
      await expect(h1).toHaveText(
        section
          ? `Mobile Legends ${section === "boosting" ? "boosting" : section}`
          : "Mobile Legends",
      );
      if (section)
        await expect(
          page.getByRole("navigation", { name: "Mobile Legends sections" }),
        ).toBeVisible();
      else await expect(page.locator(".game-bar")).toHaveCount(0);
      const rail = await page.locator(".game-local-content").boundingBox();
      const head = await page
        .locator(section ? "main h1" : ".game-hub-header")
        .boundingBox();
      const faq = await page.locator(".game-faq").boundingBox();
      expect(rail).not.toBeNull();
      expect(head?.x).toBeCloseTo(rail?.x ?? 0, 0);
      if (!section) expect(head?.width).toBeCloseTo(rail?.width ?? 0, 0);
      // The FAQ keeps the rail's start edge at a reading measure (§2.3).
      expect(faq?.x).toBeCloseTo(rail?.x ?? 0, 0);
      expect(faq?.width ?? Infinity).toBeLessThanOrEqual(
        (rail?.width ?? 0) + 1,
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      for (const card of await cards.all()) {
        if (section === "accounts") await expectAccountTextFits(card);
        if (section === "boosting") {
          expect(
            await card.evaluate((e) => getComputedStyle(e).paddingLeft),
          ).toBe("0px");
          await expect(card.getByRole("link")).toHaveText(/View package/);
        }
        const bounds = await card.evaluate((e) => {
          const outer = e.getBoundingClientRect();
          return [
            ...e.querySelectorAll("h3, .immersive-copy, .game-service-copy"),
          ].every((child) => {
            const inner = child.getBoundingClientRect();
            return (
              inner.left >= outer.left &&
              inner.right <= outer.right + 1 &&
              inner.top >= outer.top &&
              inner.bottom <= outer.bottom + 1
            );
          });
        });
        expect(bounds).toBe(true);
        expect(
          await card.evaluate((node) => {
            const label = node.querySelector(
              ".account-image-placeholder > span:not(.account-placeholder-icon)",
            );
            const copy = node.querySelector(".immersive-copy");
            if (!label || !copy) return true;
            const bottom = label.getBoundingClientRect().bottom;
            return [...copy.children].every(
              (child) => child.getBoundingClientRect().top >= bottom + 8,
            );
          }),
        ).toBe(true);
        expect(
          await card.evaluate(
            (e) =>
              e.scrollWidth <= e.clientWidth + 2 &&
              e.scrollHeight <= e.clientHeight + 2,
          ),
        ).toBe(true);
      }
      await cards.first().scrollIntoViewIfNeeded();
      await page.locator(".game-local-content").screenshot({
        path: info.outputPath(`${section || "services"}-${String(width)}.png`),
        animations: "disabled",
      });
      if (width === 390 || width === 1440)
        expect(
          (
            await new AxeBuilder({ page })
              .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
              .analyze()
          ).violations,
        ).toEqual([]);
      // The redesign drops the ruled FAQ separator: sections are parted by
      // the World register's section space, never a line (§4.2, §5.3).
      const parting = await page.evaluate(() => {
        const faq = document.querySelector(".game-faq");
        const above = [
          ...document.querySelectorAll(".game-local-content, .game-discovery"),
        ];
        if (!faq) return null;
        // Measure from the last rendered content box, not the margin edge.
        const content = above
          .flatMap((node) => [...node.querySelectorAll("*")])
          .map((node) => node.getBoundingClientRect())
          .filter((box) => box.height > 0);
        return {
          rules: [faq, ...above].map(
            (node) => getComputedStyle(node, "::before").content,
          ),
          gap:
            faq.getBoundingClientRect().top -
            Math.max(...content.map((box) => box.bottom)),
        };
      });
      expect(parting?.rules.every((rule) => rule === "none")).toBe(true);
      expect(parting?.gap ?? 0).toBeGreaterThanOrEqual(32);
    });
  }
test("short-copy cards keep their minimum shape across grid breakpoints", async ({
  page,
}) => {
  await page.goto(`${origin}/games/mobile-legends/shop?short-cards=1`);
  const card = page.locator(".service-tiles > .immersive-card");
  await expect(card).toHaveCount(1);
  for (const width of [649, 650, 651, 1099, 1100, 1101, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const bounds = await card.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return {
        width: box.width,
        height: box.height,
        minimum:
          25 * parseFloat(getComputedStyle(document.documentElement).fontSize),
        fits: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    expect(bounds.height).toBeCloseTo(
      width <= 650 ? bounds.minimum : Math.max(bounds.minimum, bounds.width),
      0,
    );
    expect(bounds.fits).toBe(true);
  }
});
test("regular account cards keep their minimum and contain copy across breakpoints", async ({
  page,
}) => {
  await page.goto(`${origin}/games/mobile-legends/accounts?short-cards=1`);
  const card = page.locator(".account-card-grid > .immersive-card");
  await expect(card).toHaveCount(1);
  for (const width of [579, 580, 581, 649, 650, 651, 1099, 1100, 1101, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expectAccountTextFits(card);
    const bounds = await card.evaluate((node) => {
      const outer = node.getBoundingClientRect();
      const copy = node
        .querySelector(".immersive-copy")
        ?.getBoundingClientRect();
      return {
        width: outer.width,
        height: outer.height,
        minimum:
          25 * parseFloat(getComputedStyle(document.documentElement).fontSize),
        copyFits:
          !!copy && copy.top >= outer.top && copy.bottom <= outer.bottom + 1,
        noOverflow:
          document.documentElement.scrollWidth <= innerWidth &&
          node.scrollWidth <= node.clientWidth + 2 &&
          node.scrollHeight <= node.clientHeight + 2,
      };
    });
    const minimum =
      width <= 650 ? bounds.minimum : Math.max(bounds.minimum, bounds.width);
    expect(bounds.height).toBeGreaterThanOrEqual(minimum - 1);
    if (width >= 1099) expect(bounds.height).toBeCloseTo(minimum, 0);
    expect(bounds.copyFits).toBe(true);
    expect(bounds.noOverflow).toBe(true);
  }
});
for (const missing of [false, true])
  test(`private account preview keeps intrinsic layout ${missing ? "without" : "with"} artwork`, async ({
    page,
  }) => {
    await page.goto(
      `${origin}/games/mobile-legends/accounts?private-preview=1${missing ? "&missing-art=1" : ""}`,
    );
    const grid = page.locator(".private-account-card-preview");
    const card = grid.locator(".immersive-card");
    await expect(card).toHaveCount(1);
    await expect(
      card.getByText("Account card preview · private"),
    ).toBeVisible();
    await expect(card).toHaveCSS("aspect-ratio", "auto");
    for (const width of [580, 651, 1101, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await expectAccountTextFits(card);
      const bounds = await card.evaluate((node) => {
        const outer = node.getBoundingClientRect();
        const copy = node
          .querySelector(".immersive-copy")
          ?.getBoundingClientRect();
        const rem = parseFloat(
          getComputedStyle(document.documentElement).fontSize,
        );
        return {
          width: outer.width,
          maximum: 23 * rem,
          minimum: getComputedStyle(node).minHeight,
          expectedMinimum: `${String(25 * rem)}px`,
          copyFits:
            !!copy && copy.top >= outer.top && copy.bottom <= outer.bottom + 1,
          noOverflow:
            node.scrollWidth <= node.clientWidth + 2 &&
            node.scrollHeight <= node.clientHeight + 2,
        };
      });
      expect(bounds.width).toBeLessThanOrEqual(bounds.maximum + 1);
      expect(bounds.minimum).toBe(bounds.expectedMinimum);
      expect(bounds.copyFits).toBe(true);
      expect(bounds.noOverflow).toBe(true);
      if (missing)
        await expect(
          card.getByText("No account screenshot", { exact: true }),
        ).toBeVisible();
    }
  });
test("keyboard card navigation reaches compact details and returns to the game shop", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${origin}/games/mobile-legends/shop`);
  // Sub-pages keep the game context in the game bar outside <main> and name
  // the page in the h1 (04 §6.1, DESIGN §7.1/§7.3).
  const shell = page.locator("main.game-shell");
  const bar = page.getByRole("navigation", { name: "Mobile Legends sections" });
  await expect(shell.locator("h1")).toHaveText("Mobile Legends shop");
  await expect(bar.getByRole("link", { name: "Shop" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Reduced motion is a token switch (DESIGN §10): every duration collapses.
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--dur-fast")
        .trim(),
    ),
  ).toBe("0.01ms");
  for (const node of [shell, bar])
    await node.evaluate((e) => {
      e.setAttribute("data-original", "yes");
    });
  const link = page.getByRole("link", {
    name: "View details for 86 Diamonds · Global",
  });
  await expect(link).toHaveAttribute(
    "href",
    "/games/mobile-legends/shop/product-0",
  );
  await link.focus();
  await expect(link).toBeFocused();
  await link.press("Enter");
  await expect(page).toHaveURL(`${origin}/games/mobile-legends/shop/product-0`);
  await expect(page.locator(".game-shell.detail-shell")).toBeVisible();
  await expect(shell).toHaveAttribute("data-original", "yes");
  await expect(bar).toHaveAttribute("data-original", "yes");
  await expect(shell).toHaveClass(/\bdetail-shell\b/);
  // Route change focuses the detail page's h1 (DESIGN §7.4, §9 2.4.3).
  const details = shell.getByRole("heading", {
    level: 1,
    name: "Product details",
  });
  await expect(details).toBeVisible();
  await expect(details).toBeFocused();
  await expect(page.locator(".game-hub-header")).toHaveCount(0);
  // Back returns to the same game shop with its card (origin 6a5acc4).
  await page.goBack();
  await expect(page).toHaveURL(`${origin}/games/mobile-legends/shop`);
  await expect(page.locator(".game-hub-header h1")).toHaveText(
    /Mobile Legends/,
  );
  await expect(link).toBeVisible();
});
test("missing artwork, long copy and 200 percent text preserve readable cards", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.route(/\/(catalog-assets|artwork)\//, (r) =>
    r.request().resourceType() === "image" ? r.abort() : r.continue(),
  );
  await page.goto(`${origin}/games/mobile-legends/shop`);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const card = page.locator(".immersive-card").last();
  await card.scrollIntoViewIfNeeded();
  await expect(card.getByRole("heading")).toBeVisible();
  await expect(
    card.getByText("Ordering temporarily unavailable"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(await card.evaluate((e) => e.scrollHeight <= e.clientHeight + 2)).toBe(
    true,
  );
  await card.screenshot({
    path: info.outputPath("failure-zoom.png"),
    animations: "disabled",
  });
});

for (const width of [1001, 1024, 1100]) {
  test(`active and paused service cards fit their tracks at ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/games/mobile-legends?review-states=1`);
    await expect(page.locator(".game-service-card.is-paused")).toBeVisible();
    const cards = page.locator(".game-service-card");
    expect(await cards.count()).toBeGreaterThan(1);
    expect(
      await cards.evaluateAll((nodes) => {
        const boxes = nodes.map((node) => node.getBoundingClientRect());
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          boxes.every(
            (box, i) =>
              box.left >= 0 &&
              box.right <= innerWidth &&
              boxes
                .slice(i + 1)
                .every(
                  (other) =>
                    box.bottom <= other.top + 1 ||
                    other.bottom <= box.top + 1 ||
                    box.right <= other.left + 1 ||
                    other.right <= box.left + 1,
                ),
          )
        );
      }),
    ).toBe(true);
  });
}

for (const width of [390, 1440])
  test(`complete game rail and paused service at ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${origin}/games/mobile-legends?review-states=1`);
    const paused = page.locator(".game-service-card.is-paused");
    await expect(paused).toContainText("Ordering temporarily unavailable");
    await expect(paused).not.toHaveAttribute("href");
    await page.locator(".game-faq").scrollIntoViewIfNeeded();
    await page.locator(".game-hub-header").scrollIntoViewIfNeeded();
    await page.locator(".game-shell").screenshot({
      path: info.outputPath(`whole-game-${String(width)}.png`),
      animations: "disabled",
    });
    await page.goto(`${origin}/games/mobile-legends/boosting?review-states=1`);
    const card = page.locator(".immersive-card").first();
    await expect(card.getByText("USD 25.00 – 35.00")).toBeVisible();
    await expect(card.getByText("EUR 22.00")).toBeVisible();
    await card.screenshot({
      path: info.outputPath(`multi-price-${String(width)}.png`),
      animations: "disabled",
    });
  });

// DESIGN §7.4 / §12 and 04 §4 replace the right-bleeding hero (IMMERSIVE189)
// with the hub header template: aperture and text inside the content
// container, aperture 7 · text 5 from 1024, side by side at 768–1023, and on
// phones a 40svh aperture above the text. The template is fixed: the
// catalog's copy side no longer moves the text.
for (const width of [320, 390, 820, 1440, 1920])
  test(`hub header aperture and text follow the hub template at ${String(width)}`, async ({
    page,
  }, info) => {
    const height = 1000;
    await page.setViewportSize({ width, height });
    await page.goto(`${origin}/games/mobile-legends`);
    const header = page.locator(".game-hub-header"),
      art = header.locator(".game-hub-art"),
      text = header.locator(".game-hub-text"),
      rail = page.locator(".game-local-content");
    await expect(art.locator("img")).toBeVisible();
    await expect(text.getByRole("heading", { level: 1 })).toHaveText(
      "Mobile Legends",
    );
    const rb = await rail.boundingBox(),
      hb = await header.boundingBox(),
      ab = await art.boundingBox(),
      tb = await text.boundingBox();
    if (!rb || !hb || !ab || !tb) throw new Error("Missing hub header boxes");
    // Header, art and content share the container's start and end edges.
    expect(ab.x).toBeCloseTo(rb.x, 0);
    expect(hb.x + hb.width).toBeCloseTo(rb.x + rb.width, 0);
    expect(tb.x + tb.width).toBeLessThanOrEqual(rb.x + rb.width + 1);
    if (width >= 768) {
      // Side by side, text after the art, on the same row.
      expect(tb.x).toBeGreaterThan(ab.x + ab.width);
      expect(tb.y).toBeLessThan(ab.y + ab.height);
      if (width >= 1024) {
        // 7 : 5 columns of the 12-column grid.
        expect(ab.width / tb.width).toBeCloseTo(7 / 5, 1);
        expect(ab.width).toBeGreaterThan(tb.width);
      } else expect(ab.width).toBeCloseTo(tb.width, 0);
    } else {
      // Phones: aperture 40svh above the text, full container width.
      expect(ab.height).toBeCloseTo(Math.max(200, height * 0.4), 0);
      expect(ab.width).toBeCloseTo(rb.width, 0);
      expect(tb.y).toBeGreaterThanOrEqual(ab.y + ab.height);
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await header.screenshot({
      path: info.outputPath(`hub-header-${String(width)}.png`),
      animations: "disabled",
    });
  });

test("missing account artwork stays separate from long copy at 200 percent text", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(`${origin}/games/mobile-legends/accounts`);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  const card = page
    .locator(".immersive-card")
    .filter({ has: page.locator(".account-image-placeholder") })
    .first();
  await card.scrollIntoViewIfNeeded();
  await expect(
    card.getByText("No account screenshot", { exact: true }),
  ).toBeVisible();
  expect(
    await card.evaluate((node) => {
      const label = node.querySelector(
        ".account-image-placeholder > span:not(.account-placeholder-icon)",
      );
      const copy = node.querySelector(".immersive-copy");
      if (!label || !copy) return false;
      const bottom = label.getBoundingClientRect().bottom;
      return (
        [...copy.children].every(
          (child) => child.getBoundingClientRect().top >= bottom + 8,
        ) && node.scrollHeight <= node.clientHeight + 2
      );
    }),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expectAccountTextFits(card);
  await card.screenshot({
    path: info.outputPath("account-fallback-text200-390.png"),
    animations: "disabled",
  });
});
