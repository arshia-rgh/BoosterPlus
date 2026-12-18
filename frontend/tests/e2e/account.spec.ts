import { secondaryCapture } from "./secondary-capture";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, accountDestination, signOut } from "./identity-fixtures";

test("account overview, settings and mobile menu preserve focus, privacy and preferences", async ({
  page,
  request,
}, info) => {
  await signIn(page, request, `account-ux-${randomUUID()}@example.test`);
  // Copy review (132cd3c1): a new customer's empty overview is "Start with
  // a game", with a start link for each live game's services.
  await expect(
    page.getByRole("heading", { name: "Start with a game", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Profile", exact: true }),
  ).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    // Storefront header in the workspace (DESIGN §7.1, §7.2): the bell at
    // every width. The side list also links Notifications, so the bell is
    // found in the header.
    await expect(
      page.getByRole("banner").getByRole("link", { name: /^Account activity/ }),
    ).toBeVisible();
    const items = [
      "Overview",
      "Orders",
      "Messages",
      "Wallet",
      "Selling",
      "Saved items",
      "Reviews",
      "Availability alerts",
      "Notifications",
      "Settings",
      "Your data & privacy",
    ];
    if (width >= 1024) {
      const avatar = page.getByRole("button", {
        name: "Your account",
        exact: true,
      });
      await avatar.click();
      const menu = page.getByRole("menu", { name: "Account menu" });
      await expect(menu).toBeVisible();
      await expect(
        menu.getByRole("menuitem", { name: "Saved items", exact: true }),
      ).toHaveAttribute("href", "/favorites");
      await expect(
        menu.getByRole("menuitem", { name: "Administration" }),
      ).toHaveCount(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(avatar).toBeFocused();
      // From 1024 the "Your account" side list, labels always shown.
      const side = page.getByRole("navigation", {
        name: "Your account",
        exact: true,
      });
      await expect(side.getByRole("link")).toHaveText(items);
      await expect(
        side.getByRole("link", { name: "Overview", exact: true }),
      ).toHaveAttribute("aria-current", "page");
    } else {
      // Below 1024 the account is in the "Open menu" sheet (§7.2).
      const open = page.getByRole("button", { name: "Open menu", exact: true });
      await open.click();
      const sheet = page.getByRole("dialog", { name: "Menu" });
      await expect(sheet).toBeVisible();
      await expect(
        sheet.getByRole("link", { name: "Messages", exact: true }),
      ).toHaveAttribute("href", "/support");
      await expect(sheet.locator('a[href="/account"]')).toBeVisible();
      await expect(
        sheet.getByRole("button", { name: "Sign out", exact: true }),
      ).toBeVisible();
      await expect(
        sheet.getByRole("link", { name: "Administration" }),
      ).toHaveCount(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(open).toBeFocused();
      // The side list is the "Account section" picker (§7.3), naming the
      // current section over the same links.
      const picker = page.getByRole("button", {
        name: "Account section Overview",
        exact: true,
      });
      await picker.click();
      const list = page.getByRole("navigation", {
        name: "Account section",
        exact: true,
      });
      await expect(list.getByRole("link")).toHaveText(items);
      await expect(
        list.getByRole("link", { name: "Overview", exact: true }),
      ).toHaveAttribute("aria-current", "page");
      await page.keyboard.press("Escape");
      // The picker is the landmark and stays; its list closes (card #586).
      await expect(list.locator(".section-picker-list")).toBeHidden();
    }
  }
  await page.setViewportSize(
    info.project.use.viewport ?? { width: 1440, height: 900 },
  );
  await page.screenshot({
    path: `.cache/ux02-overview-${info.project.name}.png`,
    fullPage: true,
  });
  await accountDestination(page, "Profile");
  await page
    .getByLabel("Display name", { exact: true })
    .fill("A long player name ".repeat(5));
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  const name = await page
    .getByLabel("Display name", { exact: true })
    .inputValue();
  await accountDestination(page, "Preferences");
  await secondaryCapture(page, "preferences", info.project.name);
  await page.getByLabel("Email me order updates", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByText("Email preferences saved.")).toBeVisible();
  await page.reload();
  await expect(
    page.getByLabel("Email me order updates", { exact: true }),
  ).not.toBeChecked();
  await accountDestination(page, "Profile");
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    name,
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.screenshot({
    path: `.cache/ux02-profile-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto("/account/security?returnTo=%2Forders");
  await expect(
    page.getByRole("link", { name: "Return to your task" }),
  ).toHaveAttribute("href", "/orders");
  await page.goto("/account/security?returnTo=https%3A%2F%2Fevil.test");
  // The return link renders with these settings links, so the page is ready
  // and the absence below is real (the h1 can render before them).
  await expect(
    page.getByRole("navigation", { name: "Account settings", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Return to your task" }),
  ).toHaveCount(0);
  await signOut(page);
  await expect(
    page.getByRole("button", { name: "Continue with email" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Your account", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^Account section / }),
  ).toHaveCount(0);
  await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Your account", exact: true }),
  ).toHaveCount(0);
  expect((await page.request.get("/api/v1/me/overview")).status()).toBe(401);
});
