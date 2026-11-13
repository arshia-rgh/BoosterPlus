import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { fixture } from "./identity-fixtures";

test("legacy boosting intent survives the game directory, reload and back; form results stay clear", async ({
  page,
}, info) => {
  const slug = fixture(info.project.name, "work_slug");
  for (const path of ["custom", "packages"] as const) {
    await page.goto(`/games?path=${path}`);
    await page.locator(`a[href="/games/${slug}?path=${path}"]`).first().click();
    await expect(page).toHaveURL(`/games/${slug}?path=${path}`);
    await page.reload();
    await expect(
      page
        .getByRole("navigation", { name: "Boosting type" })
        .getByRole("link", {
          name: path === "custom" ? "Custom boosting" : "Fixed packages",
        }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("heading", {
        name: path === "custom" ? "Fixed packages" : "Custom boosting",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(page.locator(".game-stage-art")).toHaveCount(0);
    await expect(page.locator(".game-stage-compact")).toBeVisible();
    await page.getByRole("link", { name: "← All games" }).click();
    await expect(page).toHaveURL(`/games?path=${path}`);
    await page.goBack();
    await expect(page).toHaveURL(`/games/${slug}?path=${path}`);
  }
  await page.goto(`/games/${slug}/boosting/custom`);
  // D2 (12 November 2026): the storefront header carries Games and the
  // service links; on phones they move into the menu sheet.
  await expect(page.getByRole("banner")).toBeVisible();
  const summary = page.getByRole("complementary", {
    name: "Selection summary",
  });
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(summary).toContainText(
    "Check your selections to update the estimate",
  );
  await page.getByLabel("Mode (required)").selectOption("duo");
  await expect(
    summary.getByText("Updating your estimate…", { exact: true }),
  ).toBeVisible();
  const result = page.getByRole("region", { name: "Price estimate" });
  await expect(result).toContainText("manual price review");
  await expect(summary).toContainText(
    "Your selections need a manual price review",
  );
  await result.scrollIntoViewIfNeeded();
  const bounds = await page.locator(".dynamic-form").evaluate((form) => {
    const summary = form
      .querySelector(".selection-summary")
      ?.getBoundingClientRect();
    const result = form
      .querySelector('[aria-label="Price estimate"]')
      ?.getBoundingClientRect();
    if (!summary || !result) throw new Error("Missing summary or result");
    return {
      bottom: summary.bottom,
      top: summary.top,
      priceTop: result.top,
      priceBottom: result.bottom,
    };
  });
  expect(bounds.priceTop).toBeGreaterThanOrEqual(bounds.top);
  expect(bounds.priceBottom).toBeLessThanOrEqual(bounds.bottom);
  await page.screenshot({
    path: `.cache/hf02a-form-${info.project.name}.png`,
    fullPage: true,
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByRole("heading", { name: "Your boost details" }),
  ).toBeFocused();
  await expect(result).toContainText("manual price review");
  await page.setViewportSize({ width: 320, height: 480 });
  const banner = page.getByRole("banner");
  await expect(
    banner.getByRole("button", { name: "Menu", exact: true }),
  ).toBeVisible();
  // Below 768 sign-in lives in the menu sheet (DESIGN §12).
  await expect(
    banner.getByRole("link", { name: "Sign in", exact: true }),
  ).toBeHidden();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
