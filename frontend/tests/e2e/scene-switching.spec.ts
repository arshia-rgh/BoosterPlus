import { expect, test, type Route } from "@playwright/test";
import { fixture } from "./identity-fixtures";

const name = "Mobile Legends";

// The homepage character switcher and the hub's stage art are retired
// (P-5): the hub's pictures are its header banner or thumbnail and the
// service rows' pictures. Holding every hub picture must not hold up
// navigation, and the game bar (R-038) stays mounted throughout.
test("delayed game artwork does not block service navigation", async ({
  page,
}, info) => {
  const held: Route[] = [];
  const hold = (route: Route) => {
    if (route.request().resourceType() === "image") held.push(route);
    else void route.fallback();
  };
  await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, hold);
  const slug = fixture(info.project.name, "discovery_mlbb");
  await page.goto(`/games/${slug}`, { waitUntil: "domcontentloaded" });
  const heading = page.getByRole("heading", { level: 1, name, exact: true });
  await expect(heading).toBeVisible();
  // A game without approved art may show no picture at all; when it does,
  // its pictures are held until navigation is done.
  if ((await page.locator("main img").count()) > 0)
    await expect.poll(() => held.length).toBeGreaterThan(0);
  const bar = page.getByRole("navigation", { name: `${name} sections` });
  await bar.evaluate((element) => {
    element.dataset.identity = "preserved";
  });
  await page
    .locator(".game-services a.game-service")
    .filter({ hasText: "Boosting" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: `${name} boosting` }),
  ).toBeFocused();
  await expect(bar).toHaveAttribute("data-identity", "preserved");
  await page.unroute(/\.(avif|webp|jpe?g|png)(\?.*)?$/, hold);
  // Navigation cancels pictures of the page it left; the rest load now.
  for (const route of held) await route.continue().catch(() => undefined);
  await expect(bar).toHaveAttribute("data-identity", "preserved");
  // DESIGN §7.4: returning to the hub focuses its h1 (shared RouteFocus).
  await bar.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(heading).toBeFocused();
});

// "discovery failures and mismatched releases recover without hiding game
// services" moved to app/catalog/featured-offers.test.tsx: the hub's and the
// service pages' offers are now read on the server with the page (BT-06,
// round 7), so a browser can no longer fail that read on its own.
