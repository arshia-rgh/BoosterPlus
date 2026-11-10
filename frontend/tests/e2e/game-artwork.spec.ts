import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture } from "./identity-fixtures";
// Supersedes the retired homepage character-showcase journeys. The historic rig
// remains component-tested; the accepted runtime now uses equal game hubs.
for (const game of ["mlbb", "wow", "lol", "valorant", "dota", "wildrift"]) {
  test(`game ${game} preserves its framing, device motion and failed-image fallback`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const path = `/games/${fixture(info.project.name, `discovery_${game}`)}`;
    await page.goto(path);
    await expect(page.locator(".game-shell")).toHaveAttribute(
      "data-motion",
      "full",
    );
    const backdrop = page.locator(".game-backdrop img");
    await expect(backdrop).toHaveCSS("animation-name", "game-background-drift");
    const hero = page.locator(".game-stage-art");
    const source = await hero.getAttribute("src");
    expect(source).toContain(`/catalog-assets/game-${game}-1536.`);
    await expect(backdrop).toHaveAttribute("src", source ?? "");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(".game-shell")).toHaveAttribute(
      "data-motion",
      "reduced",
    );
    await expect(backdrop).toHaveCSS("animation-name", "none");
    await page.reload();
    await expect(page.locator(".game-shell")).toHaveAttribute(
      "data-motion",
      "reduced",
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(
      page.getByRole("button", { name: /background motion|device motion/i }),
    ).toHaveCount(0);
    await expect(backdrop).toHaveCSS("animation-name", "none");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.route(`**/catalog-assets/game-${game}-1536.*`, (route) =>
      route.abort(),
    );
    await page.reload();
    await expect(page.locator(".game-stage-compact")).toBeVisible();
    await expect(page.locator(".game-backdrop")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Choose a service" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "← All games" })).toBeVisible();
    await page.locator(".game-stage").screenshot({
      path: `.cache/di04-fallback-${game}-${info.project.name}.png`,
    });
  });
}

// Between the tablet and wide layouts a card used to be wider than its column.
test("service cards stay inside their columns at every two-column width", async ({
  page,
}, info) => {
  const path = `/games/${fixture(info.project.name, "discovery_mlbb")}`;
  for (const width of [720, 1000, 1001, 1024, 1100, 1151, 1152, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    await expect(page.locator(".game-service-card").first()).toBeVisible();
    const layout = await page.evaluate(() => {
      const grid = document.querySelector(".game-service-grid");
      const edges = grid?.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        left: edges?.left ?? 0,
        right: edges?.right ?? 0,
        cards: [...document.querySelectorAll(".game-service-card")].map(
          (card) => {
            const box = card.getBoundingClientRect();
            return { left: box.left, right: box.right, height: box.height };
          },
        ),
      };
    });
    expect(layout.overflow, `sideways scroll at ${String(width)}px`).toBe(0);
    expect(layout.cards.length).toBeGreaterThanOrEqual(2);
    const [first, second] = layout.cards;
    if (!first || !second) throw new Error("Two service cards are required");
    // Two columns: the first card ends before the second begins, inside the grid.
    expect(first.left).toBeGreaterThanOrEqual(layout.left - 0.5);
    expect(first.right).toBeLessThan(second.left);
    expect(second.right).toBeLessThanOrEqual(layout.right + 0.5);
    for (const card of layout.cards)
      expect(card.height).toBeGreaterThanOrEqual(395);
  }
});
