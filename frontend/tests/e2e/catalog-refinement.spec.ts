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
    // D8: the legacy query moves to its boosting path (301). A game with one
    // boosting service opens the custom configurator; packages open the
    // boosting list. The intent now lives in the path itself.
    const moved =
      path === "custom"
        ? `/games/${slug}/boosting/custom`
        : `/games/${slug}/boosting`;
    await expect(page).toHaveURL(moved);
    await page.reload();
    await expect(page).toHaveURL(moved);
    // R-038 / card #560: on the boosting list the band's section tabs mark
    // Boosting as the current section (they replaced the "Boosting type"
    // tabs). The configurator has no band: its crumbs lead back to Boosting.
    // The hub's band and its art stay on the hub.
    if (path === "custom") {
      const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
      await expect(
        crumbs.getByRole("link", { name: "Boosting", exact: true }),
      ).toHaveAttribute("href", `/games/${slug}/boosting`);
      await expect(
        page.getByRole("navigation", { name: / sections$/ }),
      ).toHaveCount(0);
    } else
      await expect(
        page
          .getByRole("navigation", { name: / sections$/ })
          .getByRole("link", { name: "Boosting", exact: true }),
      ).toHaveAttribute("aria-current", "page");
    await expect(page.locator(".game-band-hero[data-hub]")).toHaveCount(0);
    if (path === "custom")
      await expect(
        page.getByRole("heading", { name: "Fixed packages", exact: true }),
      ).toHaveCount(0);
    // Back returns to the directory with the intent; forward restores it.
    await page.goBack();
    await expect(page).toHaveURL(`/games?path=${path}`);
    await page.goForward();
    await expect(page).toHaveURL(moved);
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
  // 04 §5.2: the play-mode field (this game's Mode) reads as radio cards.
  await page.getByRole("radio", { name: "Duo", exact: true }).check();
  // R-045: the figure's row keeps its height and reads "Updating…" while
  // the estimate request runs.
  const result = page.getByRole("region", { name: "Price estimate" });
  await expect(result.getByText("Updating…", { exact: true })).toBeVisible();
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
    banner.getByRole("button", { name: "Open menu", exact: true }),
  ).toBeVisible();
  // Below 1024 the links give way to "Open menu"; signed out, "Sign in"
  // stays in the header beside it (DESIGN §7.2).
  await expect(
    banner.getByRole("navigation", { name: "Main navigation", exact: true }),
  ).toBeHidden();
  await expect(
    banner.getByRole("link", { name: "Sign in", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});
