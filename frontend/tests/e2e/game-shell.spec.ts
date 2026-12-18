import { measuredInteraction } from "./integrated-capture";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture } from "./identity-fixtures";

test("game identity leads into focused service and package pages with recovery on missing options", async ({
  page,
}, info) => {
  const slug = fixture(info.project.name, "work_slug");
  await page.goto(`/games/${slug}`);
  const heading = page.getByRole("heading", { level: 1 });
  const name = await heading.textContent();
  await heading.evaluate((element) => {
    element.setAttribute("data-persistence-check", "original");
  });
  // Card #560: the hub's service cards are whole-card links.
  await page
    .locator(".game-services a.game-service")
    .filter({ hasText: "Boosting" })
    .click();
  await expect(page).toHaveURL(`/games/${slug}/boosting`);
  const custom = page.getByRole("link", {
    name: "Build a custom boost",
    exact: true,
  });
  await expect(custom).toHaveAttribute(
    "href",
    `/games/${slug}/boosting/custom`,
  );
  await measuredInteraction(
    page,
    `game-service-${info.project.name}`,
    async () => {
      await custom.click();
      await expect(page).toHaveURL(`/games/${slug}/boosting/custom`);
      await expect(heading).toBeFocused();
    },
  );
  await expect(page.locator(".game-stage")).toHaveCount(0);
  await expect(page.getByRole("main")).toHaveCount(1);
  // Card #560: the configurator has no band; its crumbs (Games / game /
  // Boosting / service) keep the game context.
  const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs).toContainText(name ?? "");
  await expect(
    crumbs.getByRole("link", { name: "Boosting", exact: true }),
  ).toHaveAttribute("href", `/games/${slug}/boosting`);
  await page.goBack();
  await expect(page).toHaveURL(`/games/${slug}/boosting`);
  // L4 / R-038: each section page's h1 names the game and the section.
  await expect(heading).toHaveText(`${name ?? ""} boosting`);
  await page.locator(`a[href="/games/${slug}/packages/pack"]`).click();
  await expect(page).toHaveURL(`/games/${slug}/packages/pack`);
  await expect(page.locator(".game-stage")).toHaveCount(0);
  await expect(page.locator(".game-local-content h1")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`/games/${slug}/boosting`);
  // R-038 / card #560: the band's section tabs are the persistent part of
  // the game shell (each section has its own h1, L4), so they are what must
  // survive client-side moves. The old "← Back to choose a service" link
  // went with the stage; the tabs' Overview returns to the hub.
  const bar = page.getByRole("navigation", { name: `${name ?? ""} sections` });
  await bar.evaluate((element) => {
    element.setAttribute("data-persistence-check", "returned");
  });
  await bar.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page).toHaveURL(`/games/${slug}`);
  await bar.locator(`a[href="/games/${slug}/reviews"]`).click();
  await expect(page).toHaveURL(`/games/${slug}/reviews`);
  await expect(bar).toHaveAttribute("data-persistence-check", "returned");
  await page.reload();
  await expect(heading).toHaveText(`${name ?? ""} reviews`);
  // D8: an unknown old address still reports the missing option.
  await page.goto(`/games/${slug}/services/missing`);
  await expect(
    page.getByRole("heading", { name: "This option is unavailable" }),
  ).toBeVisible();
  await expect(heading).toHaveText("This option is unavailable");
  await expect(
    page.getByRole("link", { name: "Back to game services" }),
  ).toHaveAttribute("href", `/games/${slug}`);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("link", { name: "Back to game services" }).click();
  // DESIGN §7.4: a move between game pages focuses the new page's h1
  // (the shared RouteFocus), here the hub's game name.
  await expect(page).toHaveURL(`/games/${slug}`);
  await expect(heading).toHaveText(name ?? "");
  await expect(heading).toBeFocused();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("an unavailable parent game retains an accessible recovery title", async ({
  page,
}) => {
  const response = await page.goto("/games/unpublished-di01-fixture");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Game unavailable",
  );
  await expect(page).toHaveTitle("Game unavailable — PLAYORA");
  await expect(
    page.getByRole("link", { name: "Choose another game" }),
  ).toHaveAttribute("href", "/games");
});
