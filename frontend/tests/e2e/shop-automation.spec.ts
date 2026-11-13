import { expect, test } from "@playwright/test";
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
        `../../node_modules/.vite-shop-automation-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(
      new URL("../fixtures/shop-automation", import.meta.url),
    ),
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
for (const width of [320, 390, 1280]) {
  test(`automation template editing is clear at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/admin/shop/suppliers?view=automation");
    await expect(
      page.getByRole("heading", { name: "Shop automation" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Manage automation" }).click();
    await expect(page.getByLabel("Default markup (%)")).toHaveValue("15.00");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include("main")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`automation-${String(width)}.png`),
      fullPage: true,
    });
    const chooser = page.getByRole("button", {
      name: "Choose diamonds template",
    });
    await chooser.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel("Find a published product")).toBeFocused();
    await page.getByLabel("Find a published product").fill("86");
    await page.getByRole("button", { name: "Search templates" }).click();
    await expect(
      page.getByRole("button", {
        name: "Use 86 Diamonds · Global as template",
      }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`template-${String(width)}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(chooser).toBeFocused();
    expect(
      await page.evaluate(
        () =>
          window.shopAutomationRequests.filter(
            (request) => request.method !== "GET",
          ).length,
      ),
    ).toBe(0);
  });
  test(`staff delivery decisions stay explicit at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/admin/orders/synthetic-order?view=staff");
    await page.getByRole("button", { name: "Mark order failed" }).click();
    await expect(
      page.getByText(
        "Explain the failure to the customer. Select the refund box to credit the remaining paid amount to their wallet.",
      ),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Confirm: mark order failed" })
      .click();
    await expect(page.getByLabel("Reason shown to the customer")).toBeFocused();
    await expect(
      page.getByLabel("Reason shown to the customer"),
    ).toHaveAttribute("aria-invalid", "true");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include("main")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`staff-${String(width)}.png`),
      fullPage: true,
    });
    expect(
      await page.evaluate(
        () =>
          window.shopAutomationRequests.filter((request) =>
            request.path.endsWith("/resolve"),
          ).length,
      ),
    ).toBe(0);
  });
  test(`manual recipient details are protected at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/admin/orders/synthetic-order?view=manual");
    await page.getByRole("button", { name: "View delivery details" }).click();
    const dialog = page.getByRole("dialog", {
      name: "Private delivery details",
    });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("123456789")).toBeVisible();
    await expect(dialog.getByText("synthetic-private")).toHaveCount(0);
    expect(
      (
        await new AxeBuilder({ page })
          .include("dialog")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`recipient-${String(width)}.png`),
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "View delivery details" }),
    ).toBeFocused();
  });
  test(`provider refusal stays open for customer at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/orders/synthetic-order?view=customer");
    await expect(
      page.getByRole("heading", { name: "Delivery processing" }),
    ).toBeVisible();
    await expect(page.getByText(/your delivery is processing/)).toBeVisible();
    expect(await page.locator("main").innerText()).not.toMatch(
      /NEXUS|REGION_RESTRICTED|supplier|provider|Delivery couldn’t be completed/,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`customer-${String(width)}.png`),
      fullPage: true,
    });
  });
}
test("an uncertain purchase allows only an explicit failure decision without promising cancellation", async ({
  page,
}) => {
  await page.goto(origin + "/admin/orders/synthetic-order?view=uncertain");
  await expect(
    page.getByRole("button", {
      name: /Take over|Record completed/,
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Mark order failed" }).click();
  await expect(
    page.getByText(
      "Explain the failure to the customer. Select the refund box to credit the remaining paid amount to their wallet.",
    ),
  ).toBeVisible();
  // Nothing on the page may suggest the supplier order can still be stopped.
  expect(await page.locator("main").innerText()).not.toMatch(
    /cancel[^.\n]*\b(supplier|purchase)\b|\b(supplier|purchase)\b[^.\n]*cancel/i,
  );
  await expect(
    page.getByLabel(
      "I understand some or all of this order may still reach the customer",
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Reason shown to the customer")).toBeVisible();
  await expect(page.getByLabel("Internal note (staff only)")).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        window.shopAutomationRequests.filter(
          (request) => request.method !== "GET",
        ).length,
    ),
  ).toBe(0);
});
