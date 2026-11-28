import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture } from "./identity-fixtures";
// Supersedes the retired homepage character-showcase journeys. The historic rig
// remains component-tested; the accepted runtime now uses equal game hubs.
const names = {
  mlbb: "Mobile Legends",
  wow: "World of Warcraft",
  lol: "League of Legends",
  valorant: "VALORANT",
  dota: "Dota 2",
  wildrift: "Wild Rift",
} as const;
/**
 * Looping or long animations inside the hub header. D3 and the THREEJS239
 * rules allow no ambient loops outside the hero and hub stages' Full tier, and
 * anything over 5 s needs a pause control; a short load fade doesn't count.
 */
function headerAnimations(page: Page) {
  return page.locator(".game-hub-header").evaluate(
    (header) =>
      header.getAnimations({ subtree: true }).filter((animation) => {
        const timing = animation.effect?.getTiming();
        const duration = Number(timing?.duration ?? 0);
        return (
          animation.playState === "running" &&
          (timing?.iterations === Infinity || duration > 5000)
        );
      }).length,
  );
}
for (const [game, name] of Object.entries(names)) {
  test(`game ${game} preserves its framing, device motion and failed-image fallback`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const path = `/games/${fixture(info.project.name, `discovery_${game}`)}`;
    await page.goto(path);
    // R-039 as amended by P-5: the hub header shows the owner-approved 21:9
    // banner, a 160 × 90 thumbnail, or the game's name alone. The catalog's
    // own hero artwork no longer renders on the hub, and nothing there moves:
    // the drifting backdrop and its motion modes went with the old stage.
    const header = page.locator(".game-hub-header");
    await expect(header.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(
      page.locator(`img[src*="/catalog-assets/game-${game}-1536."]`),
    ).toHaveCount(0);
    await expect(page.locator(".game-backdrop")).toHaveCount(0);
    expect(await headerAnimations(page)).toBe(0);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await headerAnimations(page)).toBe(0);
    await page.reload();
    await expect(header.getByRole("heading", { level: 1 })).toHaveText(name);
    expect(await headerAnimations(page)).toBe(0);
    await expect(
      page.getByRole("button", { name: /background motion|device motion/i }),
    ).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    // Every picture fails: the header keeps the h1 and drops the empty
    // frame, and the services and the game bar stay usable.
    await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, (route) =>
      route.abort(),
    );
    await page.reload();
    await expect(header.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect
      .poll(() =>
        header.evaluate(
          (element) =>
            [...element.querySelectorAll("img")].filter(
              (image) =>
                image.getBoundingClientRect().width > 0 &&
                image.complete &&
                image.naturalWidth === 0,
            ).length,
        ),
      )
      .toBe(0);
    await expect(page.locator(".game-backdrop")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Choose a service", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: `${name} sections` }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await header.screenshot({
      path: `.cache/di04-fallback-${game}-${info.project.name}.png`,
    });
  });
}

// Between the tablet and wide layouts a card used to be wider than its column.
// R-034: the hub's service cards are now service rows, two columns from 768.
test("service cards stay inside their columns at every two-column width", async ({
  page,
}, info) => {
  const path = `/games/${fixture(info.project.name, "discovery_mlbb")}`;
  for (const width of [720, 1000, 1001, 1024, 1100, 1151, 1152, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    await expect(page.locator(".service-rows > li").first()).toBeVisible();
    const layout = await page.evaluate(() => {
      const grid = document.querySelector(".game-services .service-rows");
      const edges = grid?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        left: edges?.left ?? 0,
        right: edges?.right ?? 0,
        cards: [
          ...document.querySelectorAll(".game-services .service-rows > li"),
        ].map((card) => {
          const box = card.getBoundingClientRect();
          return {
            left: box.left,
            right: box.right,
            top: box.top,
            bottom: box.bottom,
            height: box.height,
          };
        }),
      };
    });
    expect(layout.overflow, `sideways scroll at ${String(width)}px`).toBe(0);
    expect(layout.cards.length).toBeGreaterThanOrEqual(2);
    const [first, second] = layout.cards;
    if (!first || !second) throw new Error("Two service cards are required");
    expect(first.left).toBeGreaterThanOrEqual(layout.left - 0.5);
    expect(second.right).toBeLessThanOrEqual(layout.right + 0.5);
    if (width >= 768) {
      // Two columns from 768: the first row ends before the second begins.
      expect(first.right).toBeLessThan(second.left);
    } else {
      // One column below 768: the rows stack at the grid's full width.
      expect(second.top).toBeGreaterThanOrEqual(first.bottom);
      expect(first.right).toBeLessThanOrEqual(layout.right + 0.5);
    }
    // The row's floor is 88 px (service-rows.css), not the old card's 400.
    for (const card of layout.cards)
      expect(card.height).toBeGreaterThanOrEqual(88);
  }
});
