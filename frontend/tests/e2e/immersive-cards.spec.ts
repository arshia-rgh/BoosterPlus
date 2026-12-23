import { expect, test, type Locator } from "@playwright/test";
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
    // Card #560 / P-6: every game list page opens with the game band (its
    // h1 and the section tabs); the hub's band carries the lead and is
    // followed by the service cards; each sub-page's band names it and
    // P-2 tiles follow. Band copy/h1, content and FAQ share one content
    // edge inside their full-bleed bands (DESIGN §4.4).
    test(`${section || "services"} cards and aligned game rail at ${String(width)}`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`${origin}/games/mobile-legends/${section}`);
      // Card #561: shop tiles are `li.shop-tile` (canvas Shop board).
      const cards = page.locator(
        section === "boosting"
          ? ".game-package"
          : section === "shop"
            ? ".shop-tile"
            : section === "news"
              ? ".news-card"
              : section
                ? ".immersive-card"
                : ".game-service",
      );
      await expect(cards.first()).toBeVisible();
      await cards.last().scrollIntoViewIfNeeded();
      const h1 = page.locator("main h1");
      await expect(h1).toHaveCount(1);
      // The band's h1 as the canvas words it (game-band.tsx bandTitle).
      const titles: Record<string, string> = {
        "": "Mobile Legends",
        boosting: "Mobile Legends boosting",
        shop: "Shop",
        accounts: "Accounts",
        news: "News & guides",
      };
      await expect(h1).toHaveText(titles[section] ?? "");
      await expect(
        page.getByRole("navigation", { name: "Mobile Legends sections" }),
      ).toBeVisible();
      // The band's content box, not the full-bleed band itself.
      const rail = await page
        .locator(".game-local-content > :first-child")
        .boundingBox();
      const head = await page
        .locator(section ? "main h1" : ".game-band-copy")
        .boundingBox();
      expect(rail).not.toBeNull();
      expect(head?.x).toBeCloseTo(rail?.x ?? 0, 0);
      if (!section) expect(head?.width).toBeCloseTo(rail?.width ?? 0, 0);
      // F-05 (round 23): the FAQ shows where the catalog has entries for
      // that page's service; these untagged entries are boosting ones, so
      // the hub and boosting show it. Card #561: the canvas Shop board also
      // ends with the game's FAQ. Accounts and news don't show it.
      const faqShown = !section || section === "boosting" || section === "shop";
      await expect(page.locator(".game-faq")).toHaveCount(faqShown ? 1 : 0);
      if (faqShown) {
        const faq = await page.locator(".game-faq h2").boundingBox();
        expect(faq?.x).toBeCloseTo(rail?.x ?? 0, 0);
        expect(faq?.width ?? Infinity).toBeLessThanOrEqual(
          (rail?.width ?? 0) + 1,
        );
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      for (const card of await cards.all()) {
        if (section === "accounts") await expectAccountTextFits(card);
        if (section === "boosting")
          // §6.7: the whole package tile is one link.
          await expect(card).toHaveAttribute(
            "href",
            /\/games\/mobile-legends\/packages\//,
          );
        const bounds = await card.evaluate((e) => {
          const outer = e.getBoundingClientRect();
          return [
            ...e.querySelectorAll(
              "h3, .immersive-copy, .tile-plate, .game-service-body, .game-package-ranks, .game-package-name, .shop-tile-media, .shop-tile-body, .news-card-media, .news-card-copy",
            ),
          ].every((child) => {
            const inner = child.getBoundingClientRect();
            return (
              inner.left >= outer.left - 1 &&
              inner.right <= outer.right + 1 &&
              inner.top >= outer.top - 1 &&
              inner.bottom <= outer.bottom + 1
            );
          });
        });
        expect(bounds).toBe(true);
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
      // P-6: sections part by alternating bands, never a ruled line.
      const rules = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".game-faq, .game-local-content, .game-discovery",
          ),
        ].map((node) => getComputedStyle(node, "::before").content),
      );
      expect(rules.every((rule) => rule === "none")).toBe(true);
      // The section space before the FAQ: at least 32 px from the last
      // rendered content box to the FAQ heading.
      if (faqShown) {
        const gap = await page.evaluate(() => {
          const heading = document.querySelector(".game-faq h2");
          const content = [
            ...document.querySelectorAll(
              ".game-local-content *, .game-discovery *",
            ),
          ]
            .map((node) => node.getBoundingClientRect())
            .filter((box) => box.height > 0);
          if (!heading || !content.length) return 0;
          return (
            heading.getBoundingClientRect().top -
            Math.max(...content.map((box) => box.bottom))
          );
        });
        expect(gap).toBeGreaterThanOrEqual(32);
      }
    });
  }
// P-2: a tile is a 4:3 plate on top, then its copy, at every grid width; it
// has no minimum height of its own and its copy never overflows. A shop tile
// (card #561) is its 4:3 picture, then its body.
async function plateTile(
  tile: Locator,
  media = ".tile-plate",
  body = ".immersive-copy",
) {
  return tile.evaluate(
    (node, [mediaSelector, bodySelector]) => {
      const outer = node.getBoundingClientRect();
      const plate = node
        .querySelector(mediaSelector ?? "")
        ?.getBoundingClientRect();
      const copy = node
        .querySelector(bodySelector ?? "")
        ?.getBoundingClientRect();
      return {
        ratio: plate ? plate.width / plate.height : 0,
        copyBelow: !!plate && !!copy && copy.top >= plate.bottom - 1,
        copyFits:
          !!copy && copy.top >= outer.top && copy.bottom <= outer.bottom + 1,
        noOverflow:
          document.documentElement.scrollWidth <= innerWidth &&
          node.scrollWidth <= node.clientWidth + 2 &&
          node.scrollHeight <= node.clientHeight + 2,
      };
    },
    [media, body],
  );
}
test("short-copy cards keep their minimum shape across grid breakpoints", async ({
  page,
}) => {
  await page.goto(`${origin}/games/mobile-legends/shop?short-cards=1`);
  const card = page.locator(".shop-tiles > .shop-tile");
  await expect(card).toHaveCount(1);
  // The Shop board's grid changes at 768 (two columns below, four above).
  for (const width of [649, 650, 651, 767, 768, 1099, 1100, 1101, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const tile = await plateTile(card, ".shop-tile-media", ".shop-tile-body");
    expect(tile.ratio).toBeCloseTo(4 / 3, 1);
    expect(tile.copyBelow).toBe(true);
    expect(tile.copyFits).toBe(true);
    expect(tile.noOverflow).toBe(true);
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
    const tile = await plateTile(card);
    expect(tile.ratio).toBeCloseTo(4 / 3, 1);
    expect(tile.copyBelow).toBe(true);
    expect(tile.copyFits).toBe(true);
    expect(tile.noOverflow).toBe(true);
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
        const media = node
          .querySelector(".immersive-media")
          ?.getBoundingClientRect();
        return {
          width: outer.width,
          maximum: 23 * rem,
          mediaBelow:
            !!media && !!copy && media.height > 0 && copy.top >= media.bottom,
          copyFits:
            !!copy && copy.top >= outer.top && copy.bottom <= outer.bottom + 1,
          noOverflow:
            node.scrollWidth <= node.clientWidth + 2 &&
            node.scrollHeight <= node.clientHeight + 2,
        };
      });
      expect(bounds.width).toBeLessThanOrEqual(bounds.maximum + 1);
      // The preview keeps its picture (16:10) with the copy below it; the
      // old 25 rem minimum height went with the immersive card.
      expect(bounds.mediaBelow).toBe(true);
      expect(bounds.copyFits).toBe(true);
      expect(bounds.noOverflow).toBe(true);
      if (missing) {
        // R-070: without a screenshot the frame shows the typographic card
        // (rank emblem and counts), never a "No account screenshot" label.
        await expect(card.locator(".account-type-card")).toBeVisible();
        await expect(
          card.getByText("No account screenshot", { exact: true }),
        ).toHaveCount(0);
      }
    }
  });
test("keyboard card navigation reaches compact details and returns to the game shop", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${origin}/games/mobile-legends/shop`);
  // Card #560: list sub-pages keep the game context in the band's section
  // tabs and name the page in the band's h1 (04 §6.1, DESIGN §7.1/§7.3).
  const shell = page.locator("main.game-shell");
  const bar = page.getByRole("navigation", { name: "Mobile Legends sections" });
  await expect(shell.locator("h1")).toHaveText("Shop");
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
  await shell.evaluate((e) => {
    e.setAttribute("data-original", "yes");
  });
  // Card #561: the whole tile is one link, named by the product.
  const link = page.getByRole("link", {
    name: "86 Diamonds · Global",
    exact: true,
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
  // Detail pages have no band (canvas Package, Configurator): no tabs.
  await expect(bar).toHaveCount(0);
  await expect(shell).toHaveClass(/\bdetail-shell\b/);
  // Route change focuses the detail page's h1 (DESIGN §7.4, §9 2.4.3).
  const details = shell.getByRole("heading", {
    level: 1,
    name: "Product details",
  });
  await expect(details).toBeVisible();
  await expect(details).toBeFocused();
  await expect(page.locator(".game-band-hero")).toHaveCount(0);
  // Back returns to the same game shop with its card (origin 6a5acc4).
  await page.goBack();
  await expect(page).toHaveURL(`${origin}/games/mobile-legends/shop`);
  // The shop page names itself in its band's h1, Shop the current tab.
  await expect(page.locator("main h1")).toHaveText("Shop");
  await expect(bar.getByRole("link", { name: "Shop" })).toHaveAttribute(
    "aria-current",
    "page",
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
  const card = page.locator(".shop-tile").last();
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
    // Card #560: the hub's services are cards; a paused one is not a link.
    await expect(page.locator(".game-service[data-paused]")).toBeVisible();
    const cards = page.locator(".game-service");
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
    const paused = page.locator(".game-service[data-paused]");
    await expect(paused).toContainText("Ordering temporarily unavailable");
    await expect(paused).not.toHaveAttribute("href");
    await page.locator(".game-faq").scrollIntoViewIfNeeded();
    await page.locator(".game-band-hero").scrollIntoViewIfNeeded();
    await page.locator(".game-shell").screenshot({
      path: info.outputPath(`whole-game-${String(width)}.png`),
      animations: "disabled",
    });
    await page.goto(`${origin}/games/mobile-legends/boosting?review-states=1`);
    const card = page.locator(".game-package").first();
    await expect(card.getByText("USD 25.00 – 35.00")).toBeVisible();
    await expect(card.getByText("EUR 22.00")).toBeVisible();
    await card.screenshot({
      path: info.outputPath(`multi-price-${String(width)}.png`),
      animations: "disabled",
    });
  });

// Card #560 (canvas GameHub), replacing the P-5 hub header and its 21:9
// banner: the game's approved picture fills the hub's band edge to edge
// behind its copy (crumbs, state, h1, lead, tabs) and is the page's one
// high-priority image; the copy keeps the content container's edges.
for (const width of [320, 390, 820, 1440, 1920])
  test(`hub band art and copy follow the hub template at ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${origin}/games/mobile-legends`);
    const header = page.locator(".game-band-hero[data-hub]"),
      art = header.locator(".game-band-art"),
      text = header.locator(".game-band-copy"),
      rail = page.locator(".game-local-content > :first-child");
    await expect(art.locator("picture img")).toBeVisible();
    await expect(art.locator("picture img")).toHaveAttribute(
      "fetchpriority",
      "high",
    );
    await expect(page.locator('img[fetchpriority="high"]')).toHaveCount(1);
    await expect(text.getByRole("heading", { level: 1 })).toHaveText(
      "Mobile Legends",
    );
    const rb = await rail.boundingBox(),
      hb = await header.boundingBox(),
      ab = await art.boundingBox(),
      tb = await text.boundingBox();
    if (!rb || !hb || !ab || !tb) throw new Error("Missing hub band boxes");
    // The picture fills the whole band.
    expect(ab.x).toBeCloseTo(hb.x, 0);
    expect(ab.y).toBeCloseTo(hb.y, 0);
    expect(ab.width).toBeCloseTo(hb.width, 0);
    // Inside the band's 1 px bottom rule (border-block-end): its inner height.
    const inner = await header.evaluate((node) => node.clientHeight);
    expect(ab.height).toBeCloseTo(inner, 0);
    expect(hb.height - inner).toBeCloseTo(1, 0);
    // The band is full-bleed; its copy shares the content's start and end
    // edges and sits on the picture.
    expect(hb.width).toBeGreaterThan(rb.width);
    expect(tb.x).toBeCloseTo(rb.x, 0);
    expect(tb.x + tb.width).toBeCloseTo(rb.x + rb.width, 0);
    expect(tb.y).toBeGreaterThanOrEqual(ab.y);
    expect(tb.y + tb.height).toBeLessThanOrEqual(ab.y + ab.height + 1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await header.screenshot({
      path: info.outputPath(`hub-band-${String(width)}.png`),
      animations: "disabled",
    });
  });

// R-030 with approved art (game-artwork.spec runs against fixtures that
// may have none): a failed band or service picture is removed, never left
// as a broken image, and the band keeps its h1.
test("failed hub pictures leave no broken image", async ({ page }) => {
  await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, (route) =>
    route.request().resourceType() === "image"
      ? route.abort()
      : route.continue(),
  );
  await page.goto(`${origin}/games/mobile-legends`);
  const header = page.locator(".game-band-hero[data-hub]");
  await expect(header.getByRole("heading", { level: 1 })).toHaveText(
    "Mobile Legends",
  );
  // The art slot is there (art_approved), but its picture is gone.
  await expect(header.locator(".game-band-art")).toHaveCount(1);
  await expect(header.locator("picture, img")).toHaveCount(0);
  await expect(page.locator(".game-service-art picture")).toHaveCount(0);
});

test("missing account artwork stays separate from long copy at 200 percent text", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(`${origin}/games/mobile-legends/accounts`);
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  // P-2 / R-070: an account without screenshots shows its rank plate; the
  // long copy stays below the plate and inside the card.
  const card = page
    .locator(".account-card")
    .filter({ hasText: "Account with a longer collection title" })
    .first();
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator(".tile-plate")).toBeVisible();
  expect(
    await card.evaluate((node) => {
      const plate = node.querySelector(".tile-plate");
      const copy = node.querySelector(".immersive-copy");
      if (!plate || !copy) return false;
      const bottom = plate.getBoundingClientRect().bottom;
      return (
        [...copy.children].every(
          (child) => child.getBoundingClientRect().top >= bottom,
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
  });
});

// Card #563 (board News): three equal columns from 768 for any count, each
// cover fills its 16:9 box and only the card lifts on hover.
for (const width of [390, 768, 1440])
  test(`news grid keeps equal cards and full covers at ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    for (const count of [1, 2, 5]) {
      await page.goto(
        `${origin}/games/mobile-legends/news?news=${String(count)}`,
      );
      const cards = page.locator(".news-grid > .news-card");
      await expect(cards).toHaveCount(count);
      const shape = await page.evaluate(() => {
        const grid = document.querySelector(".news-grid");
        if (!grid) throw new Error("No news grid");
        const wide = [...grid.children].map((c) =>
          Math.round(c.getBoundingClientRect().width),
        );
        return {
          columns: getComputedStyle(grid).gridTemplateColumns.split(" ").length,
          widths: new Set(wide).size,
          loose: [...grid.querySelectorAll(".news-card-media")].filter((m) => {
            const image = m.querySelector("img");
            if (!image) return true;
            const a = m.getBoundingClientRect();
            const b = image.getBoundingClientRect();
            return (
              getComputedStyle(image).objectFit !== "cover" ||
              Math.abs(a.width - b.width) > 1 ||
              Math.abs(a.height - b.height) > 1 ||
              Math.abs(a.width / a.height - 16 / 9) > 0.05
            );
          }).length,
          scroll: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(shape, `${String(count)} articles`).toEqual({
        columns: width < 768 ? 1 : 3,
        widths: 1,
        loose: 0,
        scroll: false,
      });
    }
  });

test("a news card whose cover is missing or fails keeps the card's shape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(
    `${origin}/games/mobile-legends/news?news=3&text-led=1&broken-art=2`,
  );
  const cards = page.locator(".news-grid > .news-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(2).locator('img[src*="missing-115"]')).toHaveCount(0);
  for (const part of [".news-card-media", "h3"]) {
    const boxes = await Promise.all(
      [0, 1, 2].map((i) =>
        cards
          .nth(i)
          .locator(part)
          .evaluate((e) => {
            const box = e.getBoundingClientRect();
            return [Math.round(box.top), Math.round(box.width)];
          }),
      ),
    );
    expect(new Set(boxes.map(String)).size, part).toBe(1);
  }
});
