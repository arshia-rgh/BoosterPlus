import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    root: fileURLToPath(
      new URL("../fixtures/supplier-routing", import.meta.url),
    ),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/supplier-routing-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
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
/**
 * Admin editors are read-only below 768 (DESIGN §7.4, 04 §14.1 C; the
 * read-only state is checked separately). Editing flows on the phone
 * project therefore run at the narrowest editing width.
 */
async function editingWidth(page: Page) {
  const size = page.viewportSize();
  if (size && size.width < 768)
    await page.setViewportSize({ width: 768, height: size.height });
}
const workspace = (page: Page) =>
  page.getByRole("region", { name: "Private supplier offers" });
async function open(page: Page, stage = "ready") {
  await page.goto(
    `${origin}/admin/shop/product-86?section=routing&stage=${stage}`,
  );
  // Below 768 the sourcing region is not shown (R-088), so the ready signal
  // there is the record's header.
  await expect(
    (page.viewportSize()?.width ?? 1280) >= 768
      ? workspace(page).getByRole("button", { name: "Review source" }).first()
      : page.locator("h1.record-title"),
  ).toBeVisible();
}
async function review(page: Page, index: number) {
  const area = workspace(page);
  await area.getByRole("button", { name: "Review source" }).nth(index).click();
  await area.getByLabel("PLAYORA product").selectOption("product-86");
  await area.getByRole("button", { name: "Continue", exact: true }).click();
  for (const checkbox of await area
    .getByRole("checkbox", { name: /^Confirm / })
    .all())
    await checkbox.check();
  await area
    .getByLabel(index === 0 ? /^Player ID/ : /^Player number/)
    .selectOption("player_id");
  await area.getByRole("button", { name: "Continue", exact: true }).click();
  await area.getByRole("checkbox", { name: /I reviewed this offer/ }).check();
  await area
    .getByRole("button", { name: "Confirm source in this draft" })
    .click();
}
for (const width of [320, 390, 768, 1440])
  test(`private sourcing stays readable at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await open(page, "long");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (width < 768) {
      // Admin editors are read-only below 768 (DESIGN §7.4, 04 §14.1 C).
      // R-088 / Round 10 (H1): the record's header and the note stay; the
      // sourcing region and its actions are not shown, so nothing can change.
      await expect(
        page.getByRole("note").filter({
          hasText: "Editing needs a larger screen.",
        }),
      ).toBeVisible();
      await expect(page.locator("h1.record-title")).toBeVisible();
      // AdmShopProduct: the product card names the product and its game.
      const product = page.locator(".shop-editor-card-head");
      await expect(
        product.getByRole("heading", {
          level: 2,
          name: "86 Diamonds · Global",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        product.getByText("Mobile Legends", { exact: true }),
      ).toBeVisible();
      await expect(workspace(page)).toBeHidden();
      await expect(
        page.getByRole("button", { name: "Review source" }),
      ).toBeHidden();
      await expect(
        page.getByRole("button", { name: "Save private supplier offer" }),
      ).toBeHidden();
      await page.screenshot({
        path: info.outputPath(`source-read-only-${String(width)}.png`),
        fullPage: true,
      });
      expect(
        (
          await new AxeBuilder({ page })
            .include("main")
            .withTags(["wcag2a", "wcag2aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      return;
    }
    await workspace(page)
      .getByRole("button", { name: "Review source" })
      .first()
      .click();
    await workspace(page)
      .getByLabel("PLAYORA product")
      .selectOption("product-86");
    await workspace(page)
      .getByRole("button", { name: "Continue", exact: true })
      .click();
    await expect(workspace(page).getByLabel(/^Player ID/)).toHaveValue("");
    await expect(
      workspace(page).getByRole("checkbox", {
        name: "Confirm guaranteed amount",
      }),
    ).not.toBeChecked();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`source-comparison-${String(width)}.png`),
      fullPage: true,
    });
    expect(
      (
        await new AxeBuilder({ page })
          .include(".routing-workspace")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  });
// D3 (round 12, L4): exactly one h1 per page state, locked below 768 and
// editable from 768. It is the record's heading (AdmShopProduct: "Shop
// product editor", the product title an h2 in its card), and route focus
// lands on it after a client-side move into the record.
for (const width of [390, 1024])
  test(`the product title is the single h1 and takes route focus at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/admin/shop`);
    await expect(page.locator("h1")).toHaveText(["Private shop catalog"]);
    await page.getByRole("link", { name: "Open the product" }).click();
    await expect(page.locator("h1.record-title")).toBeVisible();
    const heading = page.locator("h1");
    await expect(heading).toHaveCount(1);
    await expect(heading).toHaveText("Shop product editor");
    await expect(heading).toBeFocused();
    await expect(
      page.getByRole("heading", { level: 2, name: "86 Diamonds · Global" }),
    ).toBeVisible();
  });

test("the one supplier offer is confirmed before a private save; existing publication is untouched", async ({
  page,
}, info) => {
  await editingWidth(page);
  await open(page);
  await expect(
    workspace(page).getByRole("button", {
      name: "Save private supplier offer",
    }),
  ).toBeDisabled();
  await review(page, 0);
  await workspace(page)
    .getByRole("button", { name: "Save private supplier offer" })
    .click();
  await expect(
    workspace(page).getByText(
      "Private source review saved. The published product has not changed.",
    ),
  ).toBeVisible();
  await expect(
    workspace(page).getByRole("button", { name: /^Publish|enable purchases/i }),
  ).toHaveCount(0);
  await expect(
    workspace(page).getByText("Saved review", { exact: true }),
  ).toHaveCount(1);
  await expect(
    workspace(page).getByText("Needs review", { exact: true }),
  ).toHaveCount(0);
  const writes = await page.evaluate(() =>
    window.routingRequests.filter((request) => request.method === "POST"),
  );
  expect(writes.map((request) => request.path)).toEqual([
    "/api/v1/admin/shop/products/product-86/routing",
  ]);
  await page.screenshot({
    path: info.outputPath("private-saved.png"),
    fullPage: true,
  });
});
test("a draft with a second provider cannot be saved until one offer remains", async ({
  page,
}, info) => {
  await editingWidth(page);
  await open(page, "mixed");
  const area = workspace(page);
  await expect(
    area.getByText(/^This product links more than one supplier offer\. Keep /),
  ).toBeVisible();
  await expect(
    area.getByRole("button", { name: "Save private supplier offer" }),
  ).toBeDisabled();
  await expect(
    area.getByText("Choose an offer from the private catalog"),
  ).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("mixed-provider.png"),
    fullPage: true,
  });
  await area.getByRole("button", { name: "Remove offer" }).nth(1).click();
  await expect(area.getByText(/more than one supplier offer/)).toHaveCount(0);
  await review(page, 0);
  await expect(
    area.getByRole("button", { name: "Save private supplier offer" }),
  ).toBeEnabled();
  expect(
    await page.evaluate(
      () =>
        window.routingRequests.filter((request) => request.method === "POST")
          .length,
    ),
  ).toBe(0);
  expect(
    (
      await new AxeBuilder({ page })
        .include(".routing-workspace")
        .withTags(["wcag2a", "wcag2aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
});
// Below 768 the editor is read-only (covered above), so the price review
// form is checked at the narrowest editing width.
for (const width of [768, 1440])
  test(`private price review stays readable at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await open(page);
    const area = workspace(page);
    await area.getByRole("button", { name: "Review source" }).first().click();
    await area.getByLabel("PLAYORA product").selectOption("product-86");
    await area.getByRole("button", { name: "Continue", exact: true }).click();
    for (const checkbox of await area
      .getByRole("checkbox", { name: /^Confirm / })
      .all())
      await checkbox.check();
    await area.getByLabel(/^Player ID/).selectOption("player_id");
    await area.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(area.getByLabel("Markup (%)")).toHaveValue("15");
    await page.screenshot({
      path: info.outputPath(`price-markup-${String(width)}.png`),
      fullPage: true,
    });
    await area.getByLabel("Price rule", { exact: true }).selectOption("fixed");
    await area.getByLabel("Unit price (USD)").fill("5.00");
    const acknowledgement = area.getByRole("checkbox", {
      name: /I reviewed this offer/,
    });
    await expect(acknowledgement).not.toBeChecked();
    await expect(
      area.getByRole("button", { name: "Confirm source in this draft" }),
    ).toBeEnabled();
    await area
      .getByRole("button", { name: "Confirm source in this draft" })
      .click();
    await expect(area.getByRole("alert")).toHaveText(
      "Confirm this private review before saving.",
    );
    await expect(area.getByRole("alert")).toBeFocused();
    expect(
      await page.evaluate(
        () =>
          window.routingRequests.filter((request) => request.method === "POST")
            .length,
      ),
    ).toBe(0);
    await acknowledgement.check();
    await expect(area.getByRole("alert")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`price-fixed-${String(width)}.png`),
      fullPage: true,
    });
    expect(
      (
        await new AxeBuilder({ page })
          .include(".routing-workspace")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  });
test("stale imported evidence blocks adoption and validation errors preserve the source review", async ({
  page,
}, info) => {
  await editingWidth(page);
  await open(page, "stale");
  await expect(
    workspace(page).getByText("Import changed · review required"),
  ).toBeVisible();
  await workspace(page)
    .getByRole("checkbox", {
      name: "Apply these reviewed requirements and price to the private draft",
    })
    .check();
  await expect(
    workspace(page).getByRole("button", {
      name: "Apply to private product draft",
    }),
  ).toBeDisabled();
  await open(page, "save-error");
  await review(page, 0);
  await workspace(page)
    .getByRole("button", { name: "Save private supplier offer" })
    .click();
  await expect(
    workspace(page).getByText(
      "Review the current source fields before saving.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(workspace(page).locator(".routing-review-error")).toBeFocused();
  await expect(workspace(page).getByText("Reviewed in this tab")).toHaveCount(
    1,
  );
  await page.screenshot({
    path: info.outputPath("private-error.png"),
    fullPage: true,
  });
});
test("a conflicting save offers reload without silently resending or discarding the review", async ({
  page,
}) => {
  await editingWidth(page);
  await open(page, "conflict");
  await review(page, 0);
  await workspace(page)
    .getByRole("button", { name: "Save private supplier offer" })
    .click();
  await expect(
    workspace(page).getByText(
      "The product or import changed. Reload and review the current sources before saving again.",
    ),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        window.routingRequests.filter((request) => request.method === "POST")
          .length,
    ),
  ).toBe(1);
  await workspace(page)
    .getByRole("button", { name: "Reload current source review" })
    .click();
  await expect(
    workspace(page).getByRole("button", {
      name: "Save private supplier offer",
    }),
  ).toBeDisabled();
});
