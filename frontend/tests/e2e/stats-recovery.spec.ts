import { expect, test } from "@playwright/test";
import { releaseSchema } from "../../app/catalog/model";
import { fixture } from "./identity-fixtures";

// Card #559: the rebuilt homepage shows no figures (its service cards count
// no options and it never reads /site/figures), so only the game page's
// Boosting row is left to recover and renew.
for (const scope of ["game"]) {
  test(`${scope} stats recover from a failed first read and renew while the page stays open`, async ({
    page,
    request,
  }, info) => {
    const game = scope === "game";
    const slug = game ? fixture(info.project.name, "discovery_mlbb") : "";
    const path = game ? `/games/${slug}` : "/";
    let binding = {};
    if (game) {
      const catalog = await request.get(`/api/v1/catalog/games/${slug}`);
      expect(catalog.ok()).toBe(true);
      const release = releaseSchema.parse(await catalog.json());
      binding = { game_id: release.game_id, release_id: release.id };
    }
    const time = new Date("2026-11-03T12:00:00Z");
    await page.clock.install({ time });
    let reads = 0;
    await page.route(
      game
        ? `**/api/v1/catalog/games/${slug}/figures`
        : "**/api/v1/site/figures",
      async (route) => {
        reads++;
        if (reads === 1) {
          await route.fulfill({ status: 503, json: { code: "unavailable" } });
          return;
        }
        const now = await page.evaluate(() => Date.now());
        await route.fulfill({
          json: {
            ...binding,
            as_of: new Date(now).toISOString(),
            stale_at: new Date(now + 300_000).toISOString(),
            offer_floor: reads === 2 ? 100 : 150,
            services: ["boost", "shop"],
            region_examples: [],
            service_floors: { boost: reads === 2 ? 100 : 150 },
            support_24_7: false,
          },
        });
      },
    );
    await page.goto(path);
    // R-034: the homepage's service rows replaced the hero figures line, so
    // on both pages the Boosting row counts options from service_floors.
    const panel = page.locator(
      game ? ".game-services" : 'section[aria-labelledby="home-services"]',
    );
    const unit = "options";
    await expect(
      panel.getByText(`At least 100 ${unit}`, { exact: true }),
    ).toHaveCount(1, { timeout: 10_000 });
    expect(reads).toBe(2);
    await page.clock.fastForward(300_001);
    await expect(
      panel.getByText(`At least 150 ${unit}`, { exact: true }),
    ).toHaveCount(1);
    await expect(page.getByText(/snapshot/i)).toHaveCount(0);
    expect(reads).toBe(3);
  });
}
