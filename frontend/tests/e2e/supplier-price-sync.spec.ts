import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

declare global {
  interface Window {
    priceRequests: { path: string; method: string; body: unknown }[];
  }
}
// Synthetic self-hosted fixture; no backend, supplier, account data or external request.
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/price-sync-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/price-sync", import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    appType: "spa",
    server: {
      host: "127.0.0.1",
      port: 0,
      fs: { allow: [fileURLToPath(new URL("../../../", import.meta.url))] },
    },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing preview address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const section = (page: Page) => page.locator("section.price-checks").first();
// The two views are a SegmentedControl (DESIGN §6.3): a labelled group of
// pressed-state buttons switched in place, not navigation.
const sections = (page: Page) =>
  page.getByRole("group", { name: "Shop product sections" });
async function products(page: Page) {
  const button = sections(page).getByRole("button", {
    name: "Products",
    exact: true,
  });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
}
async function attention(page: Page) {
  const button = sections(page).getByRole("button", {
    name: /^Needs attention/,
  });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(section(page).getByRole("heading", { level: 2 })).toBeVisible();
}
async function review(page: Page, title: string) {
  await section(page)
    .getByRole("button", { name: `Review ${title}`, exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: title, exact: true });
  await expect(dialog).toBeVisible();
  return dialog;
}
async function closeReview(page: Page, title: string) {
  await page
    .getByRole("dialog", { name: title, exact: true })
    .getByRole("button", { name: `Close ${title}`, exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: title, exact: true }),
  ).not.toBeVisible();
  await expect(
    section(page).getByRole("button", { name: `Review ${title}`, exact: true }),
  ).toBeFocused();
}
async function open(
  page: Page,
  stage = "mixed",
  width = 1440,
  view: "products" | "attention" = "attention",
) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`${origin}/admin/shop?stage=${stage}`);
  // AdmShop: the product filters card replaced the "Products" heading.
  await expect(
    page.getByRole("search", { name: "Filter products" }),
  ).toBeVisible();
  if (view === "attention") await attention(page);
}
const productTable = (page: Page) =>
  page.getByRole("table", { name: "Shop products" });
const shots = process.env.PRICE_SYNC_SHOTS;
async function shot(page: Page, name: string) {
  if (shots)
    await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
}

// D7: from 1280 the table fits its column (no sideways scroll region) and
// its header sticks under the page header, so a long product name must wrap
// in its own cell instead of widening the page.
for (const width of [1280, 1440])
  test(`a long product name wraps in its cell with the sticky header intact at ${String(width)}px`, async ({
    page,
  }) => {
    await open(page, "mixed", width, "products");
    // AdmShop: a staff table; the product name is the first cell's link.
    const table = productTable(page);
    const cell = table
      .locator("td:first-child")
      .filter({ hasText: /^Supercalifragilistic/ });
    await expect(cell).toBeVisible();
    const layout = await page.evaluate(() => {
      const region = document.querySelector(".staff-table-wrap");
      const cell = [
        ...document.querySelectorAll(".staff-t td:first-child a"),
      ].find((item) => item.textContent.startsWith("Supercalifragilistic"));
      if (!region || !cell) throw new Error("Missing table or long cell");
      const box = region.getBoundingClientRect();
      const own = cell.getBoundingClientRect();
      return {
        page: document.documentElement.scrollWidth - innerWidth,
        table: Math.round(
          (region.querySelector("table")?.getBoundingClientRect().right ?? 0) -
            box.right,
        ),
        cellInside: own.left >= box.left - 1 && own.right <= box.right + 1,
        lines: Math.round(
          own.height / parseFloat(getComputedStyle(cell).lineHeight || "20"),
        ),
      };
    });
    expect(layout.page).toBe(0);
    expect(layout.table).toBeLessThanOrEqual(1);
    expect(layout.cellInside).toBe(true);
    expect(layout.lines).toBeGreaterThan(1);
    // The header row stays at the top of the window while the rows scroll
    // (the page header scrolls away, #558): it is sticky at --sticky-top, and
    // nothing between it and the page is a scroll container that would trap it.
    const header = table.locator("thead th").first();
    await expect(header).toHaveCSS("position", "sticky");
    const sticky = await header.evaluate((head) => {
      const probe = document.createElement("div");
      probe.style.blockSize = "var(--sticky-top)";
      document.body.append(probe);
      const expected = probe.getBoundingClientRect().height;
      probe.remove();
      const trapped: string[] = [];
      for (
        let node = head.parentElement;
        node && node !== document.body;
        node = node.parentElement
      ) {
        const style = getComputedStyle(node);
        if (
          ["auto", "scroll", "hidden"].includes(style.overflowX) ||
          ["auto", "scroll", "hidden"].includes(style.overflowY)
        )
          trapped.push(node.className || node.tagName);
      }
      return {
        top: parseFloat(getComputedStyle(head).top),
        expected,
        trapped,
      };
    });
    // Nothing is pinned above the page (#558), so the head sticks at 0.
    expect(sticky.expected).toBe(0);
    expect(Math.abs(sticky.top - sticky.expected)).toBeLessThanOrEqual(1);
    expect(sticky.trapped).toEqual([]);
  });

for (const width of [320, 390, 768, 1440]) {
  test(`products and supplier review dialogs stay usable without overflow at ${String(width)}px`, async ({
    page,
  }) => {
    await open(page, "mixed", width, "products");
    const checks = section(page);
    await expect(checks).toBeHidden();
    await expect(page.locator(".shop-attention-summary")).toContainText(
      "Checks every 8 hours.",
    );
    await expect(productTable(page)).toBeVisible();
    await attention(page);
    await expect(checks.locator(".price-alerts > li > h3")).toHaveText([
      "Diamonds · Türkiye",
      /^Supercalifragilistic/,
      "86 Diamonds · Global",
      "Twilight Pass bundle",
      "Starlight Membership · Philippines",
      "Weekly Diamond Pass · Indonesia",
    ]);
    // One explicit review action per compact alert; business actions are in its dialog.
    for (const row of await checks.locator(".price-alerts > li").all()) {
      const action = row.getByRole("button", { name: /^Review / });
      await expect(action).toHaveCount(1);
      expect(
        Math.round((await action.boundingBox())?.height ?? 0),
      ).toBeGreaterThanOrEqual(44);
      await expect(
        row.getByRole("button", { name: /Keep my price|Dismiss/ }),
      ).toHaveCount(0);
    }
    const alertTitles = await checks
      .locator(".price-alerts > li > h3")
      .allTextContents();
    expect(alertTitles).toHaveLength(6);
    for (const title of alertTitles) {
      const dialog = await review(page, title);
      // 44 px targets; tokens in rem may land a sub-pixel under 44.
      for (const action of await dialog.locator(".price-actions > *").all())
        expect(
          Math.round((await action.boundingBox())?.height ?? 0),
        ).toBeGreaterThanOrEqual(44);
      const layout = await dialog.locator(".price-actions").evaluate((item) => {
        const actions = [...item.children];
        const left = item.getBoundingClientRect().left;
        return {
          primary: actions.filter((node) => !node.hasAttribute("data-variant"))
            .length,
          margins: actions.every(
            (node) => getComputedStyle(node).marginLeft === "0px",
          ),
          rowStarts: actions
            .filter(
              (node, index) =>
                index === 0 ||
                node.getBoundingClientRect().top >
                  (actions[index - 1]?.getBoundingClientRect().top ?? 0) + 1,
            )
            .map((node) =>
              Math.round(node.getBoundingClientRect().left - left),
            ),
        };
      });
      expect(layout.primary).toBe(1);
      expect(layout.margins).toBe(true);
      expect(new Set(layout.rowStarts).size).toBe(1);
      for (const amountList of await dialog.locator(".price-amounts").all()) {
        const amounts = await amountList.evaluate((list) => {
          const pairs = [...list.children].map((pair) =>
            pair.getBoundingClientRect(),
          );
          return {
            width: list.getBoundingClientRect().width,
            sideBySide: (pairs[1]?.top ?? 0) === (pairs[0]?.top ?? 0),
          };
        });
        expect(amounts.width).toBeLessThanOrEqual(448.5);
        expect(amounts.sideBySide).toBe(width >= 480);
      }
      expect(await noOverflow(page)).toBe(true);
      if (title === "86 Diamonds · Global") {
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
          [],
        );
        await shot(page, `mixed-review-${String(width)}`);
      }
      await closeReview(page, title);
    }
    await products(page);
    await expect(productTable(page)).toBeVisible();
    expect(await noOverflow(page)).toBe(true);
  });
}

test("overridden prices show exact old and new supplier costs", async ({
  page,
}) => {
  await open(page);
  const plainRow = section(page)
    .locator(".price-alerts > li")
    .filter({ hasText: "86 Diamonds · Global" });
  await expect(plainRow.getByText("Supplier price changed")).toBeVisible();
  const plain = await review(page, "86 Diamonds · Global");
  await expect(plain).toContainText("Your fixed price was not changed.");
  await expect(plain.locator("dt")).toHaveText(["Supplier cost", "Your price"]);
  // The arrow is an icon (hidden); its spoken word is "to".
  await expect(plain.locator("dd").first()).toHaveText("USD 1.005 to USD 1.20");
  await expect(plain.locator("dd").first().locator("svg")).toHaveCount(1);
  await expect(plain.locator("dd").nth(1)).toHaveText("USD 12.34");
  await expect(plain.locator(".price-actions > *")).toHaveText([
    "Keep my price for 86 Diamonds · Global",
    "Change fixed price for 86 Diamonds · Global",
    "Open product for 86 Diamonds · Global",
  ]);
  await expect(plain.getByText(/below the new supplier cost/)).toHaveCount(0);
  await closeReview(page, "86 Diamonds · Global");
  const below = await review(page, "Twilight Pass bundle");
  await expect(below.locator("dt").first()).toHaveText(
    "Supplier cost for 5 units",
  );
  await expect(below).toContainText(
    "Your price is below the new supplier cost.",
  );
  await expect(below.locator(".price-actions > *").first()).toHaveText(
    "Change fixed price for Twilight Pass bundle",
  );
  await expect(
    below.getByRole("link", { name: /Change fixed price/ }),
  ).toHaveAttribute("href", /\/admin\/shop\/suppliers\?q=mlbb%3Adiamonds%3A/);
  await closeReview(page, "Twilight Pass bundle");
  // Problems that block sales still offer no dismissal inside the review.
  const blocked = await review(page, "Diamonds · Türkiye");
  await expect(
    blocked.locator(".price-actions").getByRole("button"),
  ).toHaveCount(0);
  await closeReview(page, "Diamonds · Türkiye");
  await expect(section(page)).toContainText(
    "choose Refresh draft from supplier settings",
  );
});

test("keeping a price moves focus to the next alert and announces it", async ({
  page,
}) => {
  await open(page);
  const checks = section(page);
  await review(page, "86 Diamonds · Global");
  await checks
    .getByRole("button", { name: /Keep my price for 86 Diamonds/ })
    .click();
  await expect(
    checks.getByRole("heading", { level: 3, name: "Twilight Pass bundle" }),
  ).toBeFocused();
  await expect(checks.locator(".price-feedback")).toHaveText(
    "Kept your price for 86 Diamonds · Global.",
  );
  await expect(
    checks.getByRole("heading", { level: 2, name: "Supplier checks" }),
  ).toBeVisible();
  // The last item moves focus back to the previous one.
  await review(page, "Weekly Diamond Pass · Indonesia");
  await checks
    .getByRole("button", { name: /Dismiss for Weekly Diamond Pass/ })
    .click();
  await expect(
    checks.getByRole("heading", {
      level: 3,
      name: "Starlight Membership · Philippines",
    }),
  ).toBeFocused();
  await expect(checks.locator(".price-feedback")).toHaveText(
    "Alert dismissed for Weekly Diamond Pass · Indonesia.",
  );
});

test("the only alert returns focus to the section heading", async ({
  page,
}) => {
  await open(page, "single");
  const checks = section(page);
  await review(page, "86 Diamonds · Global");
  await checks.getByRole("button", { name: /Keep my price/ }).click();
  await expect(
    checks.getByRole("heading", { level: 2, name: "Supplier checks" }),
  ).toBeFocused();
  await expect(page.locator(".shop-attention-summary")).toContainText(
    "No items need your attention.",
  );
  await shot(page, "single-after");
});

test("a stale alert asks for a reload; other failures keep the alert", async ({
  page,
}) => {
  await open(page, "conflict");
  const checks = section(page);
  await review(page, "86 Diamonds · Global");
  await checks
    .getByRole("button", { name: /Keep my price for 86 Diamonds/ })
    .click();
  await expect(checks).toContainText("This alert changed since you loaded it.");
  const reload = checks.getByRole("button", { name: "Reload alerts" });
  await expect(reload).toBeFocused();
  // A repeat acknowledgement could only conflict again until reloaded.
  await expect(
    checks.getByRole("button", { name: /Keep my price for 86 Diamonds/ }),
  ).toBeDisabled();
  await shot(page, "conflict");
  await reload.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(checks.locator(".price-feedback")).toHaveText(
    "Alerts reloaded.",
  );
  await expect(checks.getByRole("heading", { level: 2 })).toBeFocused();
  await open(page, "ack-error");
  await review(page, "86 Diamonds · Global");
  await section(page)
    .getByRole("button", { name: /Keep my price for 86 Diamonds/ })
    .click();
  await expect(section(page).locator(".price-error")).toBeFocused();
  await expect(
    page.getByRole("dialog", { name: "86 Diamonds · Global", exact: true }),
  ).toBeVisible();
  await expect(
    section(page)
      .locator(".price-alerts > li > h3")
      .filter({ hasText: /^86 Diamonds · Global$/ }),
  ).toHaveCount(1);
});

test("schedule, run and loading states stay quiet and truthful", async ({
  page,
}) => {
  await open(page, "many");
  await shot(page, "state-many");
  await expect(section(page)).toContainText("Needs attention (63)");
  await expect(section(page)).toContainText(
    "Showing the 50 oldest of 63 alerts.",
  );
  await open(page, "quiet");
  await expect(section(page)).not.toHaveAttribute("data-prominent", "true");
  await expect(page.locator(".shop-attention-summary")).toContainText(
    "No items need your attention. Checks every 8 hours.",
  );
  const recent = section(page).locator(".disclosure");
  await expect(recent).not.toHaveAttribute("data-open");
  await recent.locator(".disclosure-trigger").click();
  await expect(recent).toContainText("Customer price USD 10.00 to USD 10.50");
  await expect(recent).toContainText(
    "Supplier cost for 2 units USD 3.00 to USD 2.80",
  );
  await shot(page, "quiet-open");
  await open(page, "fresh");
  await shot(page, "state-fresh");
  await expect(page.locator(".shop-attention-summary")).toContainText(
    "No successful sync recorded yet.",
  );
  await expect(section(page).locator(".disclosure")).toHaveCount(0);
  await open(page, "off");
  await shot(page, "state-off");
  await expect(page.locator(".shop-attention-summary")).toContainText(
    "Automatic supplier checks are off.",
  );
  await expect(section(page)).toContainText("Needs attention (2)");
  await open(page, "running");
  await shot(page, "state-running");
  await expect(page.locator(".shop-attention-summary")).toContainText(
    "Syncing supplier offers",
  );
  await open(page, "failed");
  await shot(page, "state-failed");
  await expect(page.locator(".shop-attention-summary")).toContainText(
    "Couldn’t check the supplier.",
  );
  await open(page, "stopped");
  await shot(page, "state-stopped");
  await expect(page.locator(".shop-attention-summary")).toContainText(
    "The last sync did not finish.",
  );
  await page.goto(`${origin}/admin/shop?stage=loading`);
  await expect(
    page.getByRole("status").filter({ hasText: "Loading supplier checks…" }),
  ).toBeVisible();
  await page.goto(`${origin}/admin/shop?stage=error`);
  const summary = page.getByRole("region", { name: "Supplier check summary" });
  await expect(
    summary.getByText("Supplier checks couldn't be loaded."),
  ).toBeVisible();
  await expect(
    summary.getByRole("button", { name: "Retry supplier checks" }),
  ).toBeVisible();
  await shot(page, "state-error");
  await attention(page);
  await expect(
    section(page).getByText("Supplier checks couldn't be loaded."),
  ).toBeVisible();
  await expect(
    section(page).getByRole("button", { name: "Retry supplier checks" }),
  ).toBeVisible();
  await products(page);
  // The product list is never blocked by the alerts read.
  await expect(productTable(page)).toBeVisible();
});

test("product rows carry alert and automatic update badges", async ({
  page,
}) => {
  await open(page, "mixed", 1440, "products");
  const rows = productTable(page).locator("tbody tr");
  await expect(
    rows.filter({ hasText: "86 Diamonds · Global" }).locator(".price-badges"),
  ).toContainText(/Supplier price changed\s*Price updated \d/);
  await expect(
    rows.filter({ hasText: "172 Diamonds" }).locator(".price-badges"),
  ).toHaveText(/^Price updated/);
  await expect(
    rows.filter({ hasText: "manual coaching" }).locator(".price-badges"),
  ).toHaveCount(0);
});

for (const status of [
  "override_changed",
  "requirements_changed",
  "unavailable",
]) {
  test(`the editor shows the ${status} notice above its toolbar`, async ({
    page,
  }) => {
    // R-088: the editor (notice and toolbar) shows from 768.
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto(`${origin}/admin/shop/synthetic-product?status=${status}`);
    const notice = page.locator("section.price-editor");
    await expect(notice).toBeVisible();
    expect(
      await page.evaluate(() => {
        const box = document.querySelector("section.price-editor");
        // AdmShopProduct: Save and Refresh moved to the page header; the
        // notice sits directly above the section's fields.
        return box?.nextElementSibling?.tagName === "FIELDSET";
      }),
    ).toBe(true);
    await expect(
      notice.getByRole("link", { name: /Open product/ }),
    ).toHaveCount(0);
    expect(await noOverflow(page)).toBe(true);
    await shot(page, `editor-${status}`);
    if (status === "override_changed") {
      await notice.getByRole("button", { name: /Keep my price/ }).click();
      await expect(page.getByText("Your price was kept.")).toBeFocused();
      await shot(page, "editor-after-keep");
    }
  });
}

test("the editor notes a recent automatic update quietly", async ({ page }) => {
  await page.goto(`${origin}/admin/shop/synthetic-product?status=repriced`);
  await expect(page.locator(".price-editor-recent")).toContainText(
    "Price updated automatically on",
  );
  await expect(page.locator("section.price-editor")).toHaveCount(0);
  await shot(page, "editor-repriced");
});

test("the supplier catalog opens on the alert's product reference", async ({
  page,
}) => {
  await page.goto(`${origin}/admin/shop/suppliers?q=mlbb:diamonds:86`);
  await expect(
    page.getByRole("textbox", { name: /search/i }).first(),
  ).toHaveValue("mlbb:diamonds:86");
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.priceRequests.some((r) =>
          r.path.includes("/library?q=mlbb%3Adiamonds%3A86"),
        ),
      ),
    )
    .toBe(true);
});

for (const width of [320, 390, 768, 1440]) {
  test(`automatic supplier states at ${String(width)}px`, async ({ page }) => {
    await open(page, "automation", width);
    const checks = section(page);
    await expect(
      checks.getByRole("heading", { name: "Needs attention (2)" }),
    ).toBeVisible();
    await checks.getByText("Automatic updates (5)", { exact: true }).click();
    await expect(
      checks.getByText("Approved for automatic publication after checks pass."),
    ).toBeVisible();
    await expect(
      checks.getByText(
        "Paused by staff. Supplier checks will not resume sales.",
      ),
    ).toBeVisible();
    await expect(
      checks.getByText(/Waiting for a second successful check/),
    ).toBeVisible();
    await expect(checks.getByRole("button", { name: /Dismiss/ })).toHaveCount(
      0,
    );
    await checks.getByText(/Recent automatic updates · last 7 days/).click();
    await expect(
      checks.getByText("Published automatically after checks passed"),
    ).toBeVisible();
    await expect(
      checks.getByText(
        /Released|Unreleased|Release status not provided|Waiting for release/,
      ),
    ).toHaveCount(0);
    const changedTitle =
      "Approved draft edited after review with a long title " +
      "LongUnbrokenTitle".repeat(5);
    const publication = await review(page, changedTitle);
    await expect(
      publication.getByRole("link", { name: /Review publication/ }),
    ).toHaveAttribute("href", /section=publication/);
    await closeReview(page, changedTitle);
    await products(page);
    const rows = productTable(page);
    await expect(
      rows.getByText("Supplier hold", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      rows.getByText("Confirming availability", { exact: true }),
    ).toBeVisible();
    await expect(
      rows.getByText("Availability check pending", { exact: true }).first(),
    ).toBeVisible();
    await attention(page);
    await expect(
      checks.getByRole("button", { name: "Reload status" }),
    ).toHaveAttribute("data-variant", "secondary");
    expect(await noOverflow(page)).toBe(true);
    expect(
      (await new AxeBuilder({ page }).include("section.price-checks").analyze())
        .violations,
    ).toEqual([]);
    await shot(page, `automation-${String(width)}`);
  });
}
test("manual supplier sync declares and queues automatic updates", async ({
  page,
}) => {
  await open(page, "automation", 390);
  const sync = section(page).getByRole("button", { name: "Sync now" });
  await sync.focus();
  await page.keyboard.press("Enter");
  await expect(
    section(page).getByText(
      "Supplier sync queued. Reload status to see the results.",
    ),
  ).toBeVisible();
  const writes = await page.evaluate(() =>
    window.priceRequests.filter((r) => r.method === "POST"),
  );
  expect(writes).toEqual([
    { path: "/api/v1/admin/shop/price-sync", method: "POST", body: {} },
  ]);
});
test("editor and supplier catalog show availability without metadata release states", async ({
  page,
}) => {
  // R-088: the editor shows from 768.
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(`${origin}/admin/shop/synthetic-product?status=automation`);
  await expect(
    page
      .locator("section.price-editor")
      .getByText("Availability check pending", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Approved for automatic publication after checks pass."),
  ).toBeVisible();
  await shot(page, "automation-editor");
  await page.goto(`${origin}/admin/shop/suppliers`);
  await expect(
    page
      .getByRole("table", { name: "Imported products" })
      .getByText("Available", { exact: true })
      .first(),
  ).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, "automation-catalog");
});

test("partial checks and archived automation remain explicit", async ({
  page,
}) => {
  await open(page, "partial", 390);
  await expect(
    page
      .locator(".shop-attention-summary")
      .getByText(/Some supplier offers couldn’t be checked/),
  ).toBeVisible();
  await shot(page, "automation-partial");
  // R-088: the editor shows from 768.
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto(`${origin}/admin/shop/synthetic-product?status=archived`);
  await expect(
    page.getByText("Archived. Automatic supplier updates are stopped."),
  ).toBeVisible();
  await expect(page.getByText(/Next retry:/)).toHaveCount(0);
  await expect(page.getByText(/Last successful check:/)).toBeVisible();
  await shot(page, "automation-archived");
});

for (const status of [
  "draft-unavailable",
  "draft-recovering",
  "draft-check-failed",
]) {
  test(`approved draft availability blocker ${status}`, async ({ page }) => {
    // R-088: the editor shows from 768.
    await page.setViewportSize({ width: 768, height: 900 });
    await page.goto(`${origin}/admin/shop/synthetic-product?status=${status}`);
    const notice = page.locator("section.price-editor");
    const expected =
      status === "draft-unavailable"
        ? "This approved draft stays private"
        : status === "draft-recovering"
          ? "second successful check before publication"
          : "Couldn’t check the supplier";
    await expect(notice.getByText(expected, { exact: false })).toBeVisible();
    await expect(
      notice.getByText("Approved for automatic publication after checks pass."),
    ).toHaveCount(0);
    expect(await noOverflow(page)).toBe(true);
    expect(
      (await new AxeBuilder({ page }).include("section.price-editor").analyze())
        .violations,
    ).toEqual([]);
    await shot(page, status);
  });
}

// R-088 / Round 10 (H1): below 768 the editor shows its record header and the
// note card; its price notice, toolbar and sections are not shown.
test("below 768 the shop editor is for reading", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(
    `${origin}/admin/shop/synthetic-product?status=override_changed`,
  );
  await expect(
    page.getByRole("note").filter({
      hasText: "Editing needs a larger screen.",
    }),
  ).toBeVisible();
  await expect(page.locator("h1.record-title")).toBeVisible();
  await expect(page.locator("section.price-editor")).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Save product draft" }),
  ).toBeHidden();
  expect(await noOverflow(page)).toBe(true);
});
