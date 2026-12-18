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
 * Looping or long animations inside the hub's game band. D3 and the THREEJS239
 * rules allow no ambient loops outside the hero and hub stages' Full tier, and
 * anything over 5 s needs a pause control; a short load fade doesn't count.
 */
function headerAnimations(page: Page) {
  return page.locator(".game-band-hero").evaluate(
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
    // Card #560: the hub opens with the game band (the approved picture
    // behind the h1, or the h1 alone). The catalog's own hero artwork does
    // not render on the hub, and nothing there moves: the drifting backdrop
    // and its motion modes went with the old stage.
    const header = page.locator(".game-band-hero");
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
    // Every picture fails: the band keeps the h1 and shows no broken
    // picture, and the services and the band's section tabs stay usable.
    await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, (route) =>
      route.abort(),
    );
    await page.reload();
    await expect(header.getByRole("heading", { level: 1 })).toHaveText(name);
    // R-030: BoardPicture removes a failed file, so with or without approved
    // art the band holds no image at all (immersive-cards.spec checks the
    // approved-art case on its fixture).
    await expect(header.locator("picture, img")).toHaveCount(0);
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
// Card #560: the hub's service cards (.game-service), two columns from 768.
test("service cards stay inside their columns at every two-column width", async ({
  page,
}, info) => {
  const path = `/games/${fixture(info.project.name, "discovery_mlbb")}`;
  for (const width of [720, 1000, 1001, 1024, 1100, 1151, 1152, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    await expect(page.locator(".game-services > li").first()).toBeVisible();
    const layout = await page.evaluate(() => {
      const grid = document.querySelector(".game-services");
      const edges = grid?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        left: edges?.left ?? 0,
        right: edges?.right ?? 0,
        cards: [...document.querySelectorAll(".game-services > li")].map(
          (card) => {
            const box = card.getBoundingClientRect();
            return {
              left: box.left,
              right: box.right,
              top: box.top,
              bottom: box.bottom,
              height: box.height,
            };
          },
        ),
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
    // The card's floor is 180 px (.game-service in game-band.css).
    for (const card of layout.cards)
      expect(card.height).toBeGreaterThanOrEqual(180);
  }
});

// Card #560 (C1): a service card's link may wrap, but it never runs past the
// card's edge, and its arrow stays on the last word, in English and Arabic.
test("hub service-card links stay inside their cards at 320 and 768", async ({
  page,
}, info) => {
  const slug = fixture(info.project.name, "discovery_mlbb");
  for (const width of [320, 768])
    for (const prefix of ["", "/ar"]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${prefix}/games/${slug}`);
      await expect(page.locator(".game-service-cta").first()).toBeVisible();
      const outside = await page.evaluate(() =>
        [...document.querySelectorAll(".game-service-cta")].flatMap((cta) => {
          const card = cta.closest(".game-service")?.getBoundingClientRect();
          // The link is stretched to the card; its text is what overflows
          // (D2), so measure the text's own box.
          const text = document.createRange();
          text.selectNodeContents(cta);
          const box = text.getBoundingClientRect();
          const arrow = cta.querySelector(".game-nowrap")?.textContent ?? "";
          return !card ||
            box.left < card.left - 0.5 ||
            box.right > card.right + 0.5 ||
            arrow.trim() === ""
            ? [cta.textContent]
            : [];
        }),
      );
      expect(outside, `${prefix || "/en"} at ${String(width)}`).toEqual([]);
    }
});
