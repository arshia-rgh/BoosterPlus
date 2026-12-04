import { expect, test, type Page } from "@playwright/test";

// Read-only layout fixtures; real authentication/orders run in their own journeys.
async function panelSession(
  page: Page,
  portal: "customer" | "booster" | "admin",
) {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (portal === "booster" && path === "/api/v1/booster/wallet/balance") {
      await route.fulfill({
        json: {
          available_minor: "4200",
          held_minor: "1000",
          frozen: false,
          promo_available_minor: "0",
          pending_earnings_minor: "0",
          version: 1,
          eligible_promo_by_category: {
            shop: "0",
            accounts: "0",
            boosting: "0",
          },
        },
      });
      return;
    }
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
      await expect(page.locator(".list-filter-bar")).toHaveCount(0);
      await expect(page.getByText("No orders yet")).toBeVisible();
      await page.goto("/orders?search=mobile");
    }
    // LISTS232: every queue uses the shared ListFilters (search, Search, a
    // Filters modal and removable chips).
    const filters = page.getByRole("region", {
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
    } else {
      // Workspace header (DESIGN §7.1): portal mark, wallet chip, bell and
      // avatar menu; no storefront links or Menu sheet.
      const header = page.locator(".site-header .header-actions");
      await expect(header).toBeVisible();
      await expect(page.locator(".site-header .menu-button")).toHaveCount(
        portal === "customer" ? 1 : 0,
      );
      await expect(page.locator(".site-header .menu-button")).toBeHidden();
      if (portal === "booster") {
        const wallet = header.getByRole("button", {
          name: "Wallet, cash USD 42.00, spending credit USD 0.00",
          exact: true,
        });
        await expect(wallet).toBeVisible();
        expect((await wallet.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      }
      await expect(
        header.getByRole("button", { name: "Account menu", exact: true }),
      ).toBeVisible();
      // Bottom bar below 768: five items, labels always shown, one row.
      const nav = page.getByRole("navigation", {
        name:
          portal === "booster" ? "Booster navigation" : "Account navigation",
        exact: true,
      });
      const boxes = await nav.locator("a").evaluateAll((items) =>
        items.map((item) => {
          const r = item.getBoundingClientRect();
          return { top: r.top, bottom: r.bottom, height: r.height };
        }),
      );
      expect(boxes).toHaveLength(5);
      expect(new Set(boxes.map((box) => box.top)).size).toBe(1);
      expect(boxes[0]?.bottom).toBeLessThanOrEqual(844);
      expect(boxes.every((box) => box.height >= 44)).toBe(true);
      const items: [string, string][] =
        portal === "booster"
          ? [
              ["Home", "/booster"],
              ["Orders", "/booster/orders"],
              ["Calendar", "/booster/calendar"],
              ["Earnings", "/booster/earnings"],
              ["Wallet", "/booster/wallet"],
            ]
          : [
              ["Overview", "/account"],
              ["Orders", "/orders"],
              ["Messages", "/support"],
              ["Wallet", "/account/wallet"],
              ["Selling", "/sell"],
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
    if (portal !== "admin") {
      await expect(
        page.getByRole("button", { name: "Account menu", exact: true }),
      ).toBeVisible();
      // Narrow workspace headers show the PLAYORA symbol as the portal mark.
      await expect(page.locator(".site-header .brand-symbol")).toBeVisible();
      const avatar = page.getByRole("button", {
        name: "Account menu",
        exact: true,
      });
      await avatar.click();
      await expect(page.getByRole("menu")).toBeVisible();
      await expect(
        page.getByRole("menuitem", { name: "Sign out", exact: true }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(avatar).toBeFocused();
    } else {
      const menu = page.getByRole("button", { name: "Menu", exact: true });
      await menu.click();
      // The admin menu is a disclosure panel; the toggle stays "Menu" with
      // aria-expanded.
      await expect(menu).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Staff navigation" }),
      ).toBeVisible();
      expect((await menu.boundingBox())?.height).toBeLessThan(120);
      await reflows(page);
      await page.keyboard.press("Escape");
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
