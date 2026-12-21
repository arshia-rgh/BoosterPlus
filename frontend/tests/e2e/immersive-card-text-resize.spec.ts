import { expect, test, type Locator } from "@playwright/test";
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
      new URL("../../node_modules/.vite-immersive-resize", import.meta.url),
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
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("No fixture address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

/**
 * Inspect actual text ranges as well as the copy box; visibility alone misses
 * clipping. DESIGN §6.7 deliberately caps a PackageCard's "what's included" at
 * two lines (the full text is on the package page, 04 §5.3); that clamp is the
 * only allowed vertical cut, and it must still show whole lines.
 */
const lineClamps = ".package-card-included";
async function expectCompleteCard(card: Locator) {
  const issues = await card.evaluate((element, clampSelector) => {
    const issues: string[] = [];
    for (const clamp of element.querySelectorAll<HTMLElement>(clampSelector)) {
      const style = getComputedStyle(clamp);
      const line = parseFloat(style.lineHeight);
      const lines = clamp.clientHeight / line;
      if (style.webkitLineClamp !== "2")
        issues.push(`${clamp.className}: not a two-line clamp`);
      if (!clamp.textContent.trim()) issues.push(`${clamp.className}: empty`);
      if (lines > 2.05 || Math.abs(lines - Math.round(lines)) > 0.05)
        issues.push(`${clamp.className}: shows ${String(lines)} lines`);
    }
    const cardBox = element.getBoundingClientRect();
    // A package card (card #560) is its own copy box; a shop tile's copy is
    // its body (card #561).
    const copy =
      element.querySelector(".immersive-copy, .shop-tile-body") ??
      (element.matches(".game-package") ? element : null);
    if (!copy) return ["Missing card copy"];
    const copyBox = copy.getBoundingClientRect();
    if (copyBox.top < cardBox.top - 1 || copyBox.bottom > cardBox.bottom + 1)
      issues.push("Copy box outside card");
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let text = walker.nextNode(); text; text = walker.nextNode()) {
      const parent = text.parentElement;
      if (
        !parent ||
        !text.textContent?.trim() ||
        parent.closest('[aria-hidden="true"]')
      )
        continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const rect of range.getClientRects()) {
        if (!rect.width || !rect.height) continue;
        for (
          let ancestor: Element | null = parent;
          ancestor;
          ancestor = ancestor.parentElement
        ) {
          const style = getComputedStyle(ancestor);
          const box = ancestor.getBoundingClientRect();
          const left = box.left + ancestor.clientLeft;
          const top = box.top + ancestor.clientTop;
          if (
            /(hidden|clip|auto|scroll)/.test(style.overflowX) &&
            (rect.left < left - 1 ||
              rect.right > left + ancestor.clientWidth + 1)
          )
            issues.push(
              `${text.textContent}: horizontally clipped by ${ancestor.className}`,
            );
          if (
            /(hidden|clip)/.test(style.overflowY) &&
            !ancestor.matches(clampSelector) &&
            (rect.top < top - 1 ||
              rect.bottom > top + ancestor.clientHeight + 1)
          )
            issues.push(
              `${text.textContent}: vertically clipped by ${ancestor.className}`,
            );
          if (ancestor === element) break;
        }
      }
    }
    const copyTextTop = Math.min(
      ...[...copy.children].map((child) => child.getBoundingClientRect().top),
    );
    for (const fallback of element.querySelectorAll(
      ".shop-artwork-unavailable, .loading-image-fallback, .account-image-placeholder > span:not(.account-placeholder-icon)",
    )) {
      // The aperture clips its art (DESIGN §5.5 `overflow: clip`): measure
      // the part of the fallback that can actually be seen.
      const own = fallback.getBoundingClientRect();
      const media = fallback.closest(".immersive-media, .shop-tile-media");
      const clip = media?.getBoundingClientRect();
      const box = clip
        ? {
            height: Math.max(
              0,
              Math.min(own.bottom, clip.bottom) - Math.max(own.top, clip.top),
            ),
            bottom: Math.min(own.bottom, clip.bottom),
          }
        : own;
      if (box.height && box.bottom > copyTextTop - 8)
        issues.push(
          `Artwork fallback ${fallback.className} overlaps copy: ${String(Math.round(box.bottom))} > ${String(Math.round(copyTextTop - 8))}`,
        );
    }
    if (
      element.scrollWidth > element.clientWidth + 2 ||
      element.scrollHeight > element.clientHeight + 2
    )
      issues.push(
        `Card content overflows: ${String(element.scrollWidth)}x${String(element.scrollHeight)} in ${String(element.clientWidth)}x${String(element.clientHeight)}`,
      );
    return issues;
  }, lineClamps);
  expect.soft(issues).toEqual([]);
}

async function cardDimensions(cards: Locator) {
  return cards.evaluateAll((elements) =>
    elements.map((element) => {
      const copy =
        element.querySelector(".immersive-copy, .shop-tile-body") ??
        (element.matches(".game-package") ? element : null);
      if (!copy) throw new Error("Missing card copy");
      return {
        width: element.getBoundingClientRect().width,
        minHeight: getComputedStyle(element).minHeight,
        padding: getComputedStyle(copy).padding,
        rootFont: getComputedStyle(document.documentElement).fontSize,
      };
    }),
  );
}

for (const width of [320, 390, 820, 1440])
  for (const section of ["shop", "news", "accounts", "boosting"])
    for (const failedImages of [false, true])
      test(`${section} keeps full text at 100 and 200 percent, ${String(width)}px, images ${failedImages ? "failed" : "present"}`, async ({
        page,
      }, info) => {
        await page.setViewportSize({ width, height: 1000 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        if (failedImages)
          await page.route(/\/(catalog-assets|artwork)\//, (route) =>
            route.request().resourceType() === "image"
              ? route.abort()
              : route.continue(),
          );
        await page.goto(
          `${origin}/games/mobile-legends/${section}?valid-artwork=1`,
        );
        // Card #560: a package card is a `.game-package` link whose rank
        // pair (`.game-package-ranks`) is its plate.
        const packages = section === "boosting";
        // Card #561: shop tiles are `li.shop-tile` and show the item's art.
        const cards = page.locator(
          packages
            ? ".game-package"
            : section === "shop"
              ? ".shop-tile"
              : ".immersive-card",
        );
        const plate = packages ? ".game-package-ranks" : ".tile-plate";
        await expect(cards.first()).toBeVisible();
        // P-2: these tiles are plates, never pictures. Their only images are
        // the rank emblems of packages (two) and accounts (one); news here
        // has only shared key art, so its cards are text-led (R-073), as the
        // accounts' are typographic (R-070). Shop tiles (card #561) are not
        // plates: they take the picture checks below.
        const emblems = { boosting: 2, accounts: 1, shop: 0, news: 0 }[section];
        for (const card of await cards.all()) {
          await card.scrollIntoViewIfNeeded();
          // The staff "account card preview" shows the uploaded picture so
          // staff see the card; it keeps the original picture checks.
          if (
            !packages &&
            !(await card.evaluate((node) =>
              node.classList.contains("plate-card"),
            ))
          ) {
            if (failedImages)
              await expect(
                card.locator(
                  ".shop-artwork-unavailable, .loading-image-fallback, .account-image-placeholder",
                ),
              ).toHaveCount(1);
            else
              await expect
                .poll(() =>
                  card
                    .locator("img")
                    .evaluateAll(
                      (images) =>
                        images.length > 0 &&
                        images.every(
                          (image) =>
                            image instanceof HTMLImageElement &&
                            image.complete &&
                            image.naturalWidth > 0,
                        ),
                    ),
                )
                .toBe(true);
            continue;
          }
          await expect(card.locator(plate)).toHaveCount(1);
          await expect(
            card.locator(
              "img:not(.rank-goal-emblem img, .shop-region-badge img)",
            ),
          ).toHaveCount(0);
          await expect(card.getByText("Artwork unavailable")).toHaveCount(0);
          const emblem = card.locator(`${plate} .rank-goal-emblem`);
          await expect(emblem).toHaveCount(emblems ?? 0);
          if (failedImages)
            // A failed emblem keeps the neutral icon (RANK198).
            await expect(
              card.locator(`${plate} .rank-goal-emblem:not(:has(img))`),
            ).toHaveCount(emblems ?? 0);
          await expect
            .poll(() =>
              card
                .locator("img")
                .evaluateAll((images) =>
                  images.every(
                    (image) =>
                      image instanceof HTMLImageElement &&
                      image.complete &&
                      (image.naturalWidth > 0 || !image.isConnected),
                  ),
                ),
            )
            .toBe(true);
        }
        await page.evaluate(() => document.fonts.ready);
        for (const scale of [100, 200]) {
          if (scale === 200) {
            const dimensions = await cardDimensions(cards);
            await page.evaluate(() => {
              // Freeze computed values before applying them, so inheritance cannot multiply twice.
              // Keep root rem, viewport, spacing and card widths unchanged: this is text-only zoom.
              const sizes = [
                ...document.querySelectorAll<HTMLElement>(
                  ".immersive-card, .immersive-card *, .game-package, .game-package *, .shop-tile, .shop-tile *",
                ),
              ].map((element) => {
                const style = getComputedStyle(element);
                return {
                  element,
                  font: parseFloat(style.fontSize),
                  line: parseFloat(style.lineHeight),
                };
              });
              for (const { element, font, line } of sizes) {
                element.style.fontSize = `${String(font * 2)}px`;
                if (Number.isFinite(line))
                  element.style.lineHeight = `${String(line * 2)}px`;
              }
            });
            expect(await cardDimensions(cards)).toEqual(dimensions);
          }
          for (const card of await cards.all()) await expectCompleteCard(card);
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBe(true);
          await page.locator(".game-local-content").screenshot({
            path: info.outputPath(
              `${section}-${String(width)}-${failedImages ? "failed" : "present"}-text${String(scale)}.png`,
            ),
            animations: "disabled",
          });
        }
        const link = cards.first().locator(".immersive-link, .shop-tile-link");
        if (await link.count()) {
          await link.focus();
          await expect(link).toBeFocused();
          expect(
            await cards
              .first()
              .evaluate((element) => getComputedStyle(element).outlineStyle),
          ).toBe("solid");
        }
      });
