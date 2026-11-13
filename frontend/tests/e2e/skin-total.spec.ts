import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// The public Skins fact is the reviewed total, never a sum of the named groups.
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    root: fileURLToPath(new URL("../fixtures/skin-total", import.meta.url)),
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
    throw new Error("Missing fixture address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

const shots = process.env.SKIN_TOTAL_SHOTS;
const rows: [string, string, string | null][] = [
  ["total_groups", "412", "Skin collection · 3 of 412 listed"],
  ["total_only", "412", null],
  ["total_empty", "412", null],
  ["groups_only", "Not specified", "Skin collection · 3 listed"],
  ["zero_empty", "0", "Skin collection"],
  ["empty_only", "0", "Skin collection"],
  ["zero_only", "0", null],
  ["unknown", "Not specified", null],
  ["long", "10000", "Skin collection · 3 of 10000 listed"],
];
for (const width of [320, 390, 820, 1440])
  for (const [scene, fact, heading] of rows)
    test(`${scene} at ${String(width)}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${origin}/?scene=${scene}`);
      for (const facts of await page.locator(".account-key-facts").all())
        await expect(
          facts
            .locator("div")
            .filter({ hasText: /^Skins/ })
            .locator("dd"),
        ).toHaveText(fact);
      const collection = page.locator("section.account-skin-collection");
      if (heading === null) await expect(collection).toHaveCount(0);
      else {
        await expect(
          collection.locator(
            ":scope .disclosure-heading > .disclosure-trigger",
          ),
        ).toHaveText(heading);
      }
      if (scene.endsWith("_empty") && heading) {
        await collection
          .locator(":scope .disclosure-heading > .disclosure-trigger")
          .click();
        await expect(
          page.getByText("This account has no skins."),
        ).toBeVisible();
      }
      if (scene === "total_groups" || scene === "long") {
        await collection
          .locator(":scope .disclosure-heading > .disclosure-trigger")
          .click();
        await expect(
          collection.getByText("Collector", { exact: false }).first(),
        ).toBeVisible();
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      // No fact value breaks mid-word, in the card or the detail panel.
      const broken = await page
        .locator(".account-key-facts dd")
        .evaluateAll((values) =>
          values.flatMap((value) => {
            const node = value.firstChild;
            if (!node?.nodeValue) return [];
            const found: string[] = [];
            for (const match of node.nodeValue.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, match.index);
              range.setEnd(node, match.index + match[0].length);
              if (range.getClientRects().length > 1) found.push(match[0]);
            }
            return found;
          }),
        );
      expect(broken).toEqual([]);
      if (shots)
        await page.screenshot({
          path: `${shots}/public-${scene}-${String(width)}.png`,
          fullPage: true,
        });
      const axe = await new AxeBuilder({ page })
        .include(".account-key-facts")
        .include(".account-description")
        .analyze();
      expect(axe.violations).toEqual([]);
    });

test("an older accepted record keeps the figure its buyer saw", async ({
  page,
}) => {
  await page.goto(`${origin}/?scene=groups_only&accepted`);
  if (shots)
    await page.screenshot({
      path: `${shots}/accepted-no-total.png`,
      fullPage: true,
    });
  await expect(
    page
      .locator(".account-profile .account-key-facts div")
      .filter({ hasText: /^Skins/ })
      .locator("dd"),
  ).toHaveText("3");
  await expect(
    page
      .locator("section.account-skin-collection")
      .locator(":scope .disclosure-heading > .disclosure-trigger"),
  ).toHaveText("Skin collection");
});

for (const width of [320, 390, 820, 1440])
  test(`catalog staff map the seller's total at ${String(width)}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/?view=intake`);
    await page.getByText("Fields for the public account summary").click();
    const map = page.getByLabel("Total skins field");
    await expect(map).toHaveValue("total_skins");
    await expect(map.locator("option")).toContainText([
      "Not mapped",
      "Hero count",
      "Total skins",
      "Matches",
    ]);
    if (shots) {
      await map.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `${shots}/catalog-mapping-${String(width)}.png`,
      });
    }
  });
