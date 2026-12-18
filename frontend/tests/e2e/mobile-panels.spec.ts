import { expect, test, type Page } from "@playwright/test";

// Read-only layout fixtures; real authentication/orders run in their own journeys.
async function panelSession(
  page: Page,
  portal: "customer" | "booster" | "admin",
) {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/me/overview") {
      await route.fulfill({
        json: {
          attention: [],
          active: [],
          upcoming: [],
          messages: [],
          more_messages: false,
          more_attention: false,
          more_active: false,
          more_upcoming: false,
        },
      });
      return;
    }
    await route.fulfill({
      json: path.endsWith("/session")
        ? {
            user: {
              id: "mobile-fixture",
              email: "mobile@example.test",
              display_name: "Mobile reviewer",
              portal,
              role: portal === "admin" ? "owner" : portal,
              staff_alias: "Reviewer",
              suspended: false,
              mfa_enabled: portal !== "customer",
              notify_updates: true,
            },
            portal,
            csrf_token: "fixture".repeat(10),
            google_enabled: false,
            google_linked: false,
            mfa_required: false,
            capabilities: ["self", portal === "customer" ? "account" : portal],
            terms_version: "fixture",
            terms_url: "/terms",
          }
        : { items: [], orders: [], next: "", next_before: 0, limit: 20 },
    });
  });
}
async function reflows(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  const inputs = page.locator(
    "main input:not([type=checkbox]):not([type=radio]), main select, main textarea",
  );
  for (const input of await inputs.all()) {
    if (await input.isVisible())
      expect(
        await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
      ).toBeGreaterThanOrEqual(16);
  }
}
for (const portal of ["customer", "booster", "admin"] as const) {
  test(`${portal} mobile queue keeps filters compact, navigation usable and text readable`, async ({
    page,
  }) => {
    await panelSession(page, portal);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(portal === "customer" ? "/orders" : `/${portal}/orders`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (portal === "customer") {
      // R-017: no search or filters before there is a record; they show
      // while a filter is applied so it can be cleared.
      await expect(
        page.getByRole("search", { name: "Filter orders" }),
      ).toHaveCount(0);
      await expect(page.getByText("No orders yet")).toBeVisible();
      await page.goto("/orders?search=mobile");
    }
    // LISTS232: every queue uses the shared ListFilters (search, Search, a
    // Filters modal and removable chips).
    // Card #567 (board ProOrders): the Pro queue's filters are one search
    // form with an applied-at-once status select.
    // Card #566 (canvas Orders): the customer's filters are one search form
    // on the page, like the Pro queue's.
    const filters =
      portal === "admin"
        ? page.getByRole("region", { name: "Filter orders" })
        : page.getByRole("search", {
            name: portal === "booster" ? "Filter assignments" : "Filter orders",
          });
    await expect(filters).toBeVisible();
    expect((await filters.boundingBox())?.height).toBeLessThan(390);
    if (portal === "admin") {
      await filters.getByRole("button", { name: /^Filters/ }).click();
      const dialog = page.getByRole("dialog", { name: "Filter orders" });
      await dialog
        .getByLabel("Game slug", { exact: true })
        .fill("mobile-legends");
      await dialog
        .getByRole("button", { name: "Apply filters", exact: true })
        .click();
      await expect(page).toHaveURL(/game=mobile-legends/);
      // The applied value stays visible as a removable chip.
      await expect(
        page.getByRole("button", {
          name: "Remove game slug filter: mobile-legends",
        }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Clear all", exact: true })
        .click();
      await expect(page).not.toHaveURL(/game=/);
      await expect(
        page.getByRole("button", {
          name: "Remove game slug filter: mobile-legends",
        }),
      ).toHaveCount(0);
    } else if (portal === "customer") {
      // Storefront header in the workspace (DESIGN §7.1, §7.2): below 1024
      // the wallet and bell stay, the account and the links move into the
      // "Open menu" sheet.
      const header = page.locator(".site-header .header-actions");
      await expect(header).toBeVisible();
      await expect(
        header.getByRole("button", { name: "Open menu", exact: true }),
      ).toBeVisible();
      await expect(
        header.getByRole("link", { name: "Account activity", exact: true }),
      ).toBeVisible();
      await expect(
        header.getByRole("button", { name: "Your account", exact: true }),
      ).toBeHidden();
      // Below 1024 the side list is the "Account section" picker (§7.3):
      // one field naming the current section over the same links.
      await expect(page.locator("aside.ws-side")).toBeHidden();
      const picker = page.getByRole("button", {
        name: "Account section Orders",
        exact: true,
      });
      await expect(picker).toBeVisible();
      expect((await picker.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await picker.click();
      const nav = page.getByRole("navigation", {
        name: "Account section",
        exact: true,
      });
      await expect(nav).toBeVisible();
      const items: [string, string][] = [
        ["Overview", "/account"],
        ["Orders", "/orders"],
        ["Messages", "/support"],
        ["Wallet", "/account/wallet"],
        ["Selling", "/sell"],
        ["Saved items", "/favorites"],
        ["Reviews", "/reviews"],
        ["Availability alerts", "/availability"],
        ["Notifications", "/notifications"],
        ["Settings", "/account/settings"],
        ["Your data & privacy", "/privacy"],
      ];
      await expect(nav.getByRole("link")).toHaveText(
        items.map(([name]) => name),
      );
      for (const [name, href] of items)
        await expect(
          nav.getByRole("link", { name, exact: true }),
        ).toHaveAttribute("href", href);
      await expect(
        nav.getByRole("link", { name: "Orders", exact: true }),
      ).toHaveAttribute("aria-current", "page");
      // The list opens on the current section; Escape returns to the field.
      await expect(
        nav.getByRole("link", { name: "Orders", exact: true }),
      ).toBeFocused();
      await page.keyboard.press("Escape");
      // The picker is the landmark and stays; its list closes (card #586).
      await expect(nav.locator(".section-picker-list")).toBeHidden();
      await expect(picker).toBeFocused();
    } else {
      // Pro shell (DESIGN §7.1): no storefront header; the top bar holds
      // "Open navigation", the bell and the avatar.
      await expect(page.locator(".site-header")).toHaveCount(0);
      const top = page.locator("header.staff-top");
      await expect(top).toBeVisible();
      await expect(page.locator("aside.staff-aside")).toBeHidden();
      await expect(
        top.getByRole("link", { name: "Notifications", exact: true }),
      ).toBeVisible();
      await expect(
        top.getByRole("button", { name: "Account menu", exact: true }),
      ).toBeVisible();
      const open = top.getByRole("button", {
        name: "Open navigation",
        exact: true,
      });
      expect((await open.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await open.click();
      const nav = page
        .getByRole("dialog", { name: "Pro navigation" })
        .getByRole("navigation", { name: "Pro navigation", exact: true });
      await expect(nav).toBeVisible();
      const items: [string, string][] = [
        ["Today", "/booster"],
        ["Assigned work", "/booster/orders"],
        ["Calendar", "/booster/calendar"],
        ["Earnings", "/booster/earnings"],
        ["Wallet", "/booster/wallet"],
        ["Activity", "/booster/notifications"],
        ["Profile", "/booster/account/settings"],
        ["Security", "/booster/account/security"],
      ];
      await expect(nav.getByRole("link")).toHaveText(
        items.map(([name]) => name),
      );
      for (const [name, href] of items)
        await expect(
          nav.getByRole("link", { name, exact: true }),
        ).toHaveAttribute("href", href);
      const current = nav.getByRole("link", {
        name: "Assigned work",
        exact: true,
      });
      await expect(current).toHaveAttribute("aria-current", "page");
      await expect(current).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(nav).toBeHidden();
      await expect(open).toBeFocused();
    }
    for (const [width, height] of [
      [320, 740],
      [768, 1024],
      [844, 390],
    ] as const) {
      await page.setViewportSize({ width, height });
      await reflows(page);
    }
    await page.setViewportSize({ width: 320, height: 740 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await reflows(page);
    if (portal === "customer") {
      // The account sits in the "Open menu" sheet below 1024 (§7.2).
      const open = page.getByRole("button", { name: "Open menu", exact: true });
      await open.click();
      const sheet = page.getByRole("dialog", { name: "Menu" });
      await expect(sheet).toBeVisible();
      await expect(
        sheet.getByRole("link", { name: "Mobile reviewer", exact: true }),
      ).toHaveAttribute("href", "/account");
      await expect(
        sheet.getByRole("button", { name: "Sign out", exact: true }),
      ).toBeVisible();
      await reflows(page);
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(open).toBeFocused();
    } else if (portal === "booster") {
      const avatar = page.getByRole("button", {
        name: "Account menu",
        exact: true,
      });
      await expect(avatar).toBeVisible();
      await avatar.click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expect(
        page.getByRole("menuitem", { name: "Sign out", exact: true }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(avatar).toBeFocused();
    } else {
      // Below 1024 "Open navigation" opens the staff menu as a modal sheet
      // (DESIGN §7.3); Escape closes it and returns focus to the button.
      const menu = page.getByRole("button", {
        name: "Open navigation",
        exact: true,
      });
      await menu.click();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await expect(
        page
          .getByRole("dialog", { name: "Admin navigation" })
          .getByRole("navigation", { name: "Admin navigation" }),
      ).toBeVisible();
      expect((await menu.boundingBox())?.height).toBeLessThan(120);
      await reflows(page);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await expect(menu).toBeFocused();
    }
    await page.setViewportSize({ width: 768, height: 1024 });
    await reflows(page);
    expect(
      await page
        .getByLabel("Search game or full order ID", { exact: true })
        .evaluate((input) => {
          if (!(input instanceof HTMLInputElement)) return false;
          const label = input.labels?.item(0);
          if (!label) return false;
          const word = document.createElement("span");
          word.style.font = getComputedStyle(label).font;
          word.style.whiteSpace = "nowrap";
          word.textContent =
            label.textContent
              .split(/\s+/)
              .sort((a, b) => b.length - a.length)[0] ?? "";
          document.body.append(word);
          const readable =
            word.getBoundingClientRect().width <= label.clientWidth;
          word.remove();
          return readable;
        }),
    ).toBe(true);
  });
}
