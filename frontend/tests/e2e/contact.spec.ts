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
  // Card #558: the footer no longer repeats the support address (DESIGN
  // §7.3); its Help column links to this page instead.
  await expect(
    page
      .getByRole("contentinfo")
      .locator('a[href="mailto:support@playoragames.com"]'),
  ).toHaveCount(0);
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
  // Help keeps one position on every page (WCAG 3.2.6): the footer's Help
  // column at every width; the header has no Help link (DESIGN §7.2, §7.3).
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Help", exact: true }),
  ).toHaveCount(0);
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const help = page
      .getByRole("contentinfo")
      .getByRole("navigation", { name: "Help", exact: true });
    await help.getByRole("link", { name: "Contact", exact: true }).click();
    await expect(page).toHaveURL(/\/contact$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Contact PLAYORA" }),
    ).toBeVisible();
  }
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
