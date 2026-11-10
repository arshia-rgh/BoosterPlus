import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    root: fileURLToPath(new URL("../fixtures/account-skins", import.meta.url)),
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
for (const width of [320, 390, 820, 1280, 1440])
  test(`optional skin collection at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/api/v1/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/images"))
        return route.fulfill({ json: { images: [] } });
      return route.fulfill({
        status: 422,
        json: {
          code: "submission_invalid",
          issues: [
            {
              path: "attribute_3.groups.0.count",
              message: "Quantity must match the number of skin names.",
            },
          ],
        },
      });
    });
    await page.goto(origin);
    await page.getByText("Optional details", { exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Add skin group" }),
    ).toBeVisible();
    await expect(
      page.getByText("Skin collection (optional)", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Does this account have skins?", { exact: true }),
    ).toHaveCount(0);
    // Total skins comes first, and the groups are explicitly a partial list.
    const total = page.getByLabel(/^Total skins/);
    await expect(total).toBeVisible();
    const position = await total.evaluate((input, heading) => {
      const collection = [...document.querySelectorAll("*")].find(
        (node) => node.textContent.trim() === heading,
      );
      return collection
        ? input.compareDocumentPosition(collection) &
            Node.DOCUMENT_POSITION_FOLLOWING
        : 0;
    }, "Skin collection (optional)");
    expect(position).toBeTruthy();
    await expect(
      page.getByText(
        "List the skins you’d like to highlight. You don’t need to list them all.",
      ),
    ).toBeVisible();
    await expect(page.getByLabel("Skin category 1")).toHaveCount(0);
    // The collection spans the form even before a group exists, so it does
    // not jump when the first group is added.
    const widths = await page
      .locator(".seller-intake-fields")
      .filter({ has: page.locator(".cosmetic-collection") })
      .evaluate((grid) => {
        const field = grid.querySelector(".cosmetic-collection");
        const cell = field?.closest(".catalog-input");
        return {
          grid: grid.getBoundingClientRect().width,
          cell: cell?.getBoundingClientRect().width ?? 0,
        };
      });
    expect(widths.cell).toBeCloseTo(widths.grid, 0);
    await page.screenshot({
      path: info.outputPath(`empty-${String(width)}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Add skin group" }).click();
    await expect(page.getByLabel("Skin category 1")).toBeFocused();
    await page
      .getByLabel("Skin category 1")
      .selectOption({ label: "Collector" });
    await page.getByLabel("Quantity in group 1").fill("2");
    await page.getByLabel("Skin or hero names in group 1").fill("Aldous");
    // MEDIA203: Continue stops on unanswered required questions, so answer
    // them as a seller would; the server then rejects the skin quantity.
    await page.getByLabel(/^Hero count/).fill("120");
    await page.getByLabel(/^Highest rank/).selectOption({ index: 1 });
    await page.getByLabel(/^Collector rank/).selectOption({ index: 1 });
    await page.getByLabel(/^Matches/).fill("1500");
    await page
      .getByLabel(/^Why choose this account\?/)
      .fill("Two Collector skins and a strong ranked record.");
    // A blank total is stopped beside the field; 0 is a valid answer.
    await page
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await expect(total).toBeFocused();
    await expect(total).toHaveAttribute("aria-invalid", "true");
    await total.fill("0");
    await page
      .getByRole("button", { name: "Save and add photos", exact: true })
      .click();
    await expect(page.getByLabel("Quantity in group 1")).toBeFocused();
    await expect(page.getByLabel("Quantity in group 1")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(page.getByLabel("Quantity in group 1")).toBeInViewport();
    await page.screenshot({
      path: info.outputPath(`invalid-${String(width)}.png`),
      fullPage: true,
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "Remove skin group 1" }).click();
    await expect(
      page.getByRole("button", { name: "Add skin group" }),
    ).toBeFocused();
    await expect(page.getByLabel("Skin category 1")).toHaveCount(0);
  });
