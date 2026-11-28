import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Public discovery and read-only navigation only. No external channel, mailto,
// message, payment, or real-provider sign-in is opened by this test.
test("public contact stays available before sign-in and preserves the private-support return", async ({
  page,
}, info) => {
  await page.goto("/contact");
  await expect(
    page.getByRole("heading", { level: 1, name: "Contact PLAYORA" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: "support@playoragames.com" }),
  ).toHaveAttribute("href", "mailto:support@playoragames.com");
  // The footer also carries the support address (R21); its link must match.
  // On phones the footer folds its sections into disclosures, so the link
  // is checked by its exact address rather than by visibility.
  await expect(
    page
      .getByRole("contentinfo")
      .locator('a[href="mailto:support@playoragames.com"]'),
  ).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "Email for account access" }),
  ).toHaveAttribute("href", "mailto:support@playoragames.com");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByRole("link", { name: "Go to your messages" }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: `.cache/contact138-${info.project.name}-${String(width)}.png`,
      fullPage: true,
    });
  }
  // Help keeps one header position: in the header at 768+, in the menu sheet below.
  const help = page
    .getByRole("banner")
    .getByRole("link", { name: "Help", exact: true })
    .first();
  if (await help.isVisible()) await help.click();
  else {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page
      .getByRole("dialog", { name: "Menu" })
      .getByRole("link", { name: "Help", exact: true })
      .click();
  }
  await expect(page).toHaveURL(/\/contact$/);
  await page.getByRole("link", { name: "Contact and support" }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await page.getByRole("link", { name: "Go to your messages" }).click();
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fsupport$/);
  await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(
    page
      .getByRole("main")
      .getByRole("link", { name: "support@playoragames.com" }),
  ).toBeVisible();
});
