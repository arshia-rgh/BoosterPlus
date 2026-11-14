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
  await page
    .locator(".game-service-card")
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
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }),
  ).toContainText(name ?? "");
  await page.goBack();
  await expect(page).toHaveURL(`/games/${slug}/boosting`);
  await expect(heading).toHaveText(name ?? "");
  await page.locator(`a[href="/games/${slug}/packages/pack"]`).click();
  await expect(page).toHaveURL(`/games/${slug}/packages/pack`);
  await expect(page.locator(".game-stage")).toHaveCount(0);
  await expect(page.locator(".game-local-content h1")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(`/games/${slug}/boosting`);
  await heading.evaluate((element) => {
    element.setAttribute("data-persistence-check", "returned");
  });
  await page.goto(`/games/${slug}`);
  await expect(page).toHaveURL(`/games/${slug}`);
  await page.locator(`a[href="/games/${slug}/reviews"]`).click();
  await expect(page).toHaveURL(`/games/${slug}/reviews`);
  await expect(heading).toHaveAttribute("data-persistence-check", "returned");
  await page.reload();
  await expect(heading).toHaveText(name ?? "");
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
  await expect(page.locator(".game-local-content h2").first()).toBeFocused();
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
