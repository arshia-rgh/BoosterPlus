import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // A private dependency cache: specs running in parallel never re-optimise
    // each other's fixture.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-suppliers-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/suppliers", import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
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
    throw new Error("Missing isolated preview address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
test("draft filters show unprepared offers separately from existing listings", async ({
  page,
}, info) => {
  await page.goto(origin + "/admin/shop/suppliers?stage=listing-filter");
  // AdmSuppliers: imported offers are table rows; the draft filter is a
  // segmented control in the find card (no "More filters" disclosure).
  const products = page.getByRole("table", { name: "Imported products" });
  const rows = (name?: RegExp) =>
    name
      ? products.locator("tbody tr").filter({ hasText: name })
      : products.locator("tbody tr");
  const drafts = (name: string) =>
    page
      .getByRole("group", { name: "PLAYORA drafts" })
      .getByRole("button", { name, exact: true })
      .click();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await drafts("Not added to drafts");
    await expect(rows(/Weekly Diamond Pass/)).toBeVisible();
    await expect(rows(/86 Diamonds/)).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(`not-added-${String(width)}.png`),
      fullPage: true,
    });
    await drafts("Already added");
    await expect(
      products.getByRole("link", { name: "Open listing draft" }),
    ).toBeVisible();
    await expect(rows(/Weekly Diamond Pass/)).toHaveCount(0);
    await drafts("All offers");
    await expect(rows()).toHaveCount(2);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze())
      .violations,
  ).toEqual([]);
});
/** J2 / R-088: below 768 the admin is for reading; edit entry points hide. */
async function phoneLocked(page: Page, names: string[]) {
  await expect(
    page.getByRole("note").filter({
      hasText: "Editing needs a larger screen.",
    }),
  ).toBeVisible();
  for (const name of names)
    await expect(page.getByRole("button", { name, exact: true })).toBeHidden();
}
test("private library and exact pricing are readable across responsive layouts", async ({
  page,
}, info) => {
  await page.goto(origin + "/admin/shop/suppliers");
  await expect(page.getByText("2 imported products · 2 offers")).toBeVisible();
  for (const width of [1440, 1024, 768, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    // #1050: a catalog status stays inside its pill and the pill inside its
    // card; at 768 the board gives Purchasing a row of its own.
    expect(
      await page.locator(".supplier-status-grid").evaluate((grid) => {
        const card = grid.getBoundingClientRect();
        return [...grid.querySelectorAll(".list-pill")]
          .filter((pill) => {
            const box = pill.getBoundingClientRect();
            return (
              pill.scrollWidth > pill.clientWidth + 1 ||
              box.left < card.left - 1 ||
              box.right > card.right + 1
            );
          })
          .map((pill) => pill.textContent);
      }),
    ).toEqual([]);
    if (width === 768)
      expect(
        await page
          .locator(".supplier-status-grid")
          .evaluate(
            (grid) =>
              getComputedStyle(grid).gridTemplateColumns.split(" ").length,
          ),
      ).toBe(2);
    await page.screenshot({
      path: info.outputPath(`library-${String(width)}.png`),
      fullPage: true,
    });
  }
  // The loop ends at 320, where reviewing an offer is not offered (J2).
  await phoneLocked(page, ["Review Player ID"]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Review Player ID" }).click();
  await expect(
    page.getByRole("heading", { name: "Mobile Legends · 86 Diamonds" }),
  ).toBeFocused();
  await page.getByLabel("Price rule").selectOption("fixed");
  await page.getByLabel("Fixed unit selling price (USD)").fill("12.345");
  await page.getByRole("button", { name: "Save private offer" }).click();
  await expect(page.getByLabel("Fixed unit selling price (USD)")).toBeFocused();
  await expect(
    page.getByText(
      "Enter a positive USD price with at most two decimal places.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByLabel("Price rule").selectOption("default");
  await expect(
    page.getByText("Check the highlighted fields before continuing."),
  ).toHaveCount(0);
  await expect(page.getByLabel("Fixed unit selling price (USD)")).toHaveCount(
    0,
  );
  await page.getByLabel("Price rule").selectOption("fixed");
  await page.getByLabel("Fixed unit selling price (USD)").fill("12.50");
  await expect(page.getByText("USD 12.50")).toBeVisible();
  await expect(
    page.getByText("Check the highlighted fields before continuing."),
  ).toHaveCount(0);
  await expect(page.getByText("Nexus · Sandbox · Private offer")).toBeVisible();
  await page
    .getByLabel("PLAYORA game")
    .selectOption("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  await page.getByLabel("Reviewed account region").fill("Global");
  await page.getByLabel("Reviewed delivery method").selectOption("id");
  for (const width of [1440, 768, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`offer-${String(width)}.png`),
      fullPage: true,
    });
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  // The loop ends at 320, where the offer form is not shown (R-088).
  await phoneLocked(page, ["Save private offer"]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Save private offer" }).click();
  await expect(
    page.getByText("Private offer saved. Nothing was published."),
  ).toBeVisible();
  await expect(page.getByText("USD 12.50")).toBeVisible();
  await page.getByRole("button", { name: "Default markup: 15.00%" }).click();
  await page.getByLabel("Default markup (%)").fill("1001");
  await page.getByRole("button", { name: "Save default markup" }).click();
  await expect(page.getByLabel("Default markup (%)")).toBeFocused();
  await page.getByLabel("Default markup (%)").fill("20");
  await expect(
    page.getByText("Check the highlighted fields before continuing."),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Save default markup" }).click();
  await expect(
    page.getByText(
      "Default markup saved. Fixed prices and individual overrides were preserved.",
    ),
  ).toBeVisible();
  await expect(page.getByText("USD 12.50")).toBeVisible();
  await page.getByRole("button", { name: "Import private catalog" }).click();
  await expect(
    page.getByRole("button", { name: "Cancel import" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Import complete: 2 products and 2 offers. Nothing was published.",
    ),
  ).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("USD 12.50")).toBeVisible();
});
test("failure, conflict, cancelled imports and session expiry preserve clear recovery", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(origin + "/admin/shop/suppliers?stage=empty");
  await expect(
    page.getByRole("heading", { name: "Start with a private import" }),
  ).toBeVisible();
  // J2: importing is not offered on a phone; the recovery flow runs at 768.
  await phoneLocked(page, ["Import private catalog"]);
  await page.setViewportSize({ width: 768, height: 1000 });
  await page.getByRole("button", { name: "Import private catalog" }).click();
  await page.getByRole("button", { name: "Cancel import" }).click();
  await expect(
    page.getByText(
      "Import cancelled. The previous complete catalog is unchanged.",
    ),
  ).toBeVisible();
  await page.goto(origin + "/admin/shop/suppliers?stage=conflict");
  await page.getByRole("button", { name: "Review Account sign-in" }).click();
  await page.getByLabel("Reviewed account region").fill("Türkiye");
  await page.getByRole("button", { name: "Save private offer" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "The catalog or saved settings changed",
  );
  await expect(page.getByLabel("Reviewed account region")).toHaveValue(
    "Türkiye",
  );
  await page.getByRole("button", { name: "Back to products" }).click();
  await expect(
    page.getByRole("heading", { name: "Discard these offer changes?" }),
  ).toBeVisible();
  // A viewport shot, guarded: the page fits at scale 1 before and after.
  // Chromium's full-page capture on the mobile project resizes the window
  // and back, and in about 1 run of 4 leaves the visual viewport at scale 4
  // (192 of 768 px) with nothing overflowing: a harness effect, not a state
  // a user reaches, and it misplaced the next click.
  await page
    .getByRole("heading", { name: "Discard these offer changes?" })
    .scrollIntoViewIfNeeded();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        (visualViewport?.scale ?? 1) === 1,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("conflict-390.png") });
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        (visualViewport?.scale ?? 1) === 1,
    ),
  ).toBe(true);
  await page.evaluate(() => {
    window.supplierFixtureRequests = [];
  });
  await page.getByRole("button", { name: "Discard changes" }).click();
  await page.getByRole("button", { name: "Reload saved settings" }).click();
  await page.getByRole("button", { name: "Review Account sign-in" }).click();
  await expect(page.getByLabel("Reviewed account region")).toHaveValue(
    "Saved by another administrator",
  );
  expect(
    await page.evaluate(() =>
      window.supplierFixtureRequests.filter(
        (request) => request.method === "POST",
      ),
    ),
  ).toEqual([]);
  await page.getByLabel("Reviewed account region").fill("Türkiye");
  await page.getByRole("button", { name: "Save private offer" }).click();
  await expect(
    page.getByText("Private offer saved. Nothing was published."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Review Account sign-in" }).click();
  await page.evaluate(() =>
    window.dispatchEvent(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "admin" },
      }),
    ),
  );
  await expect(
    page.getByRole("heading", { name: "Admin access changed" }),
  ).toBeVisible();
  await expect(page.getByLabel("Reviewed account region")).toHaveCount(0);
  await page.goto(origin + "/admin/shop/suppliers?stage=error");
  await expect(
    page.getByText(/The supplier library could not be loaded/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByText("Supplier unit cost")).toHaveCount(0);
});

test("live Nexus purchasing has clear owner controls and keeps pause available", async ({
  page,
}, info) => {
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(
      origin +
        "/admin/shop/suppliers?stage=live-paused&connection=nexus-production",
    );
    await expect(page.getByText("New live purchases paused")).toBeVisible();
    await expect(
      page.getByText(/Live purchases spend your Nexus balance/),
    ).toBeVisible();
    if (width < 768) {
      // J2 / R-088: neither switch is offered on a phone.
      await phoneLocked(page, [
        "Enable live purchases",
        "Pause new live purchases",
      ]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      continue;
    }
    await page.getByRole("button", { name: "Enable live purchases" }).click();
    await expect(page.getByText("Live purchasing enabled")).toBeVisible();
    await page
      .getByRole("button", { name: "Pause new live purchases" })
      .click();
    await expect(page.getByText("New live purchases paused")).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`live-purchasing-${String(width)}.png`),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.goto(
      origin +
        "/admin/shop/suppliers?stage=live-pause-unconfigured&connection=nexus-production",
    );
    await page
      .getByLabel("Supplier environment")
      .selectOption("nexus-production");
    await expect(
      page.getByRole("button", { name: "Pause new live purchases" }),
    ).toBeEnabled();
    await page.screenshot({
      path: info.outputPath(`live-pause-unconfigured-${String(width)}.png`),
      fullPage: true,
    });
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
