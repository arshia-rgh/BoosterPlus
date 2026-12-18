import { expect, test } from "@playwright/test";

test("public pages have no full-page ambient picture (Direction C)", async ({
  page,
}) => {
  const pictureRequests: string[] = [];
  page.on("request", (request) => {
    if (/ascension-/.test(request.url())) pictureRequests.push(request.url());
  });
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/contact");
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.locator(".site-ambient")).toHaveCount(0);
  expect(pictureRequests).toEqual([]);
});

test("workspace shortcuts remain readable with enlarged text and restore drawer focus", async ({
  page,
}) => {
  // Synthetic, read-only layout fixtures. Real identity/permission journeys run separately.
  for (const role of ["customer", "booster"] as const) {
    await page.route("**/api/v1/**", async (route) => {
      const session = {
        user: {
          id: "chrome-fixture",
          portal: role,
          email: "chrome@example.test",
          email_verified: true,
          deleted: false,
          display_name: "Layout reviewer",
          role,
          staff_alias: "Reviewer",
          suspended: false,
          mfa_enabled: role === "booster",
          notify_updates: true,
        },
        portal: role,
        csrf_token: "fixture".repeat(10),
        google_enabled: false,
        google_linked: false,
        mfa_required: false,
        capabilities:
          role === "booster" ? ["self", "booster"] : ["self", "account"],
        terms_version: "fixture",
        terms_url: "/terms",
      };
      await route.fulfill({
        json: new URL(route.request().url()).pathname.endsWith(
          `/auth/portals/${role}/session`,
        )
          ? session
          : { items: [], orders: [], next: "", next_before: 0, limit: 20 },
      });
    });
    const pictureRequests: string[] = [];
    page.on("request", (request) => {
      if (/ascension-/.test(request.url())) pictureRequests.push(request.url());
    });
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(role === "booster" ? "/booster/orders" : "/orders");
    // Below 1024 (DESIGN §7.1, §7.3) the customer side list is the
    // "Account section" picker; the Pro menu sits behind "Open navigation".
    const opener = page.getByRole("button", {
      name: role === "booster" ? /^Open navigation$/ : /^Account section /,
    });
    await expect(opener).toBeVisible();
    const navigation = page.getByRole("navigation", {
      name: role === "booster" ? "Pro navigation" : "Account section",
      exact: true,
    });
    // The customer picker is itself the landmark and stays on screen; only
    // its list opens and closes (card #586).
    const panel =
      role === "booster"
        ? navigation
        : navigation.locator(".section-picker-list");
    // 04 §1.2: the page header is the h1 alone; the shell names the workspace.
    await expect(page.locator(".page-heading .eyebrow")).toHaveCount(0);
    expect(
      await page
        .locator(".experience")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
    ).toBe("rgba(0, 0, 0, 0)");
    await expect(page.locator(".site-ambient")).toHaveCount(0);
    expect(pictureRequests).toEqual([]);
    // Panels stay flat on the page colour directly under the header.
    await expect(page.locator(".experience-glow")).toBeHidden();
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    // Measure the longest word as well as the page: overflow checks alone miss
    // labels broken into letter stacks inside artificially narrow grid columns.
    await opener.click();
    await expect(panel).toBeVisible();
    const problems = await panel.locator("a,button").evaluateAll((items) => {
      return items
        .filter((item) => {
          const style = getComputedStyle(item);
          const measure = document.createElement("span");
          measure.style.font = style.font;
          measure.style.whiteSpace = "nowrap";
          measure.textContent =
            item.textContent
              .split(/\s+/)
              .sort((a, b) => b.length - a.length)[0] ?? "";
          document.body.append(measure);
          const width = measure.getBoundingClientRect().width;
          measure.remove();
          return width > item.clientWidth;
        })
        .map((item) => item.textContent);
    });
    expect(problems).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(panel).not.toBeVisible();
    await expect(opener).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
    // Secondary destinations: the Pro avatar menu (DESIGN §7.3), and for
    // customers the "More" group of the same picker.
    const more =
      role === "booster"
        ? page.getByRole("button", { name: "Account menu", exact: true })
        : opener;
    await more.click();
    const drawer = role === "booster" ? page.getByRole("menu") : panel;
    await expect(drawer).toBeVisible();
    const destination =
      role === "booster" ? "/booster/account/security" : "/account/settings";
    const ownSettings = drawer.getByRole(
      role === "booster" ? "menuitem" : "link",
      { name: role === "booster" ? "Security" : "Settings", exact: true },
    );
    await expect(ownSettings).toHaveAttribute("href", destination);
    await page.keyboard.press("Escape");
    await expect(drawer).not.toBeVisible();
    await expect(more).toBeFocused();
    await more.click();
    await ownSettings.click();
    await expect(page).toHaveURL(new URL(destination, page.url()).href);
    await expect(drawer).not.toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: role === "booster" ? "Account security" : "Settings",
        exact: true,
      }),
    ).toBeFocused();
    // 04 §1.2: the page header is the h1 alone; the shell names the workspace.
    await expect(page.locator(".page-heading .eyebrow")).toHaveCount(0);
    await page.unroute("**/api/v1/**");
  }
});
