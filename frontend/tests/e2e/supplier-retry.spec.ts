import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    root: fileURLToPath(new URL("../fixtures/supplier-retry", import.meta.url)),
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
for (const width of [1440, 768, 390, 320]) {
  test(`staff funding retry, diagnostics and keyboard at ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/admin/delivery?state=balance");
    await expect(
      page.getByRole("button", { name: "Retry after funding" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`balance-${String(width)}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Retry after funding" }).focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Retry delivery?" }),
    ).toBeFocused();
    await page.screenshot({
      path: info.outputPath(`confirm-${String(width)}.png`),
      fullPage: true,
    });
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Retry after funding" }),
    ).toBeFocused();
    await page
      .getByText("Supplier diagnostics and history", { exact: true })
      .click();
    await page
      .getByRole("button", { name: "Show response for attempt 1" })
      .click();
    await expect(page.locator("pre")).toContainText("NOT_ENOUGH_SHOP_BALANCE");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath(`diagnostics-${String(width)}.png`),
      fullPage: true,
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.getByRole("button", { name: "Retry after funding" }).click();
    await page.getByRole("button", { name: "Confirm retry" }).click();
    await expect(
      page.getByText(
        "Retry request recorded. Check the latest delivery status.",
      ),
    ).toBeFocused();
    expect(
      await page.evaluate(
        () =>
          window.retryReviewRequests.filter((r) =>
            r.path.endsWith("/supplier/retry"),
          ).length,
      ),
    ).toBe(1);
  });
}
for (const state of ["balance", "region", "owned", "unknown", "closed"]) {
  test(`customer ${state} is clean and useful`, async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + "/delivery?state=" + state);
    await expect(
      page.getByRole("button", { name: "Refresh delivery", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".supplier-delivery")).toBeVisible();
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(
      /Nexus|supplier balance|NOT_ENOUGH|REGION_RESTRICTED|PRODUCT_ALREADY_BOUGHT|Retry after funding|diagnostics/i,
    );
    if (state === "region")
      await expect(
        page.getByText(/product isn’t available for the account’s region/),
      ).toBeVisible();
    if (state === "owned")
      await expect(
        page.getByText(/account already has this item/),
      ).toBeVisible();
    if (state === "balance")
      await expect(
        page.getByRole("heading", { name: "Delivery delayed" }),
      ).toBeVisible();
    if (state === "closed")
      await expect(
        page.getByRole("heading", { name: "Order cancelled" }),
      ).toBeVisible();
    expect(
      await page.evaluate(() =>
        window.retryReviewRequests.some((r) => r.path.includes("/admin/")),
      ),
    ).toBe(false);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`customer-${state}.png`),
      fullPage: true,
    });
  });
}
for (const state of [
  "region",
  "owned",
  "unknown",
  "closed",
  "conflict",
  "low",
  "lost",
  "forbidden",
]) {
  test(`staff ${state} has a safe exit`, async ({ page }, info) => {
    await page.setViewportSize({ width: 768, height: 1000 });
    await page.goto(origin + "/admin/delivery?state=" + state);
    if (["conflict", "low", "lost"].includes(state)) {
      await page.getByRole("button", { name: "Retry after funding" }).click();
      await page.getByRole("button", { name: "Confirm retry" }).click();
      if (state === "lost") {
        await expect(
          page.getByText(
            "Couldn’t confirm the retry. Refresh delivery to check its status.",
          ),
        ).toBeVisible();
        await expect(page.getByRole("alert")).toHaveCount(1);
        await expect(page.getByRole("alert").locator("..")).toBeFocused();
        await expect(
          page.getByText("The service is unavailable. Please try again."),
        ).toHaveCount(0);
      } else await expect(page.getByRole("alert")).toBeVisible();
    } else {
      if (state === "forbidden") {
        await expect(page.getByRole("alert")).toHaveText(
          "Delivery access changed. Check access again or sign in to an administrator or owner account.",
        );
        await expect(page.getByText("Checking delivery controls…")).toHaveCount(
          0,
        );
      } else
        await expect(
          page.getByRole("region", { name: "Staff delivery controls" }),
        ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Retry after funding" }),
      ).toHaveCount(0);
    }
    await page.screenshot({
      path: info.outputPath(`staff-${state}.png`),
      fullPage: true,
    });
  });
}
test("staff duplicate submit is blocked and recent verification stays in context", async ({
  page,
}, info) => {
  await page.goto(origin + "/admin/delivery?state=submitting");
  await page.getByRole("button", { name: "Retry after funding" }).click();
  await page.getByRole("button", { name: "Confirm retry" }).click();
  await expect(
    page.getByRole("button", { name: "Requesting retry…" }),
  ).toBeDisabled();
  await page.screenshot({
    path: info.outputPath("submitting.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () =>
        window.retryReviewRequests.filter((r) =>
          r.path.endsWith("/supplier/retry"),
        ).length,
    ),
  ).toBe(1);
  await page.evaluate(() => {
    window.finishRetryReview();
  });
  await expect(
    page.getByText("Retry request recorded. Check the latest delivery status."),
  ).toBeVisible();
  await page.goto(origin + "/admin/delivery?state=mfa");
  await page.getByRole("button", { name: "Retry after funding" }).click();
  await page.getByRole("button", { name: "Confirm retry" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("recent-verification.png"),
    fullPage: true,
  });
  await page.getByLabel("Six-digit authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify and continue" }).click();
  await expect(
    page.getByText("Retry request recorded. Check the latest delivery status."),
  ).toBeFocused();
  const attempts = await page.evaluate(() =>
    window.retryReviewRequests.filter((r) =>
      r.path.endsWith("/supplier/retry"),
    ),
  );
  expect(attempts).toHaveLength(2);
  expect(attempts[0]?.body).toEqual(attempts[1]?.body);
});

test("accepted retry feedback survives real panel and parent refresh", async ({
  page,
}, info) => {
  await page.goto(origin + "/admin/delivery?state=refreshing");
  await page.getByRole("button", { name: "Retry after funding" }).click();
  await page.getByRole("button", { name: "Confirm retry" }).click();
  await expect(page.getByText("Loading delivery…")).toBeVisible();
  await expect(
    page.getByText("Retry request recorded. Check the latest delivery status."),
  ).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Checking delivery availability" }),
  ).toBeVisible();
  await expect(
    page.getByText("Retry request recorded. Check the latest delivery status."),
  ).toBeFocused();
  await expect(
    page.getByRole("button", { name: "Retry after funding" }),
  ).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("settled-retry.png"),
    fullPage: true,
  });
});
test("repeated failure history and queue have clear staff next steps", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/admin/delivery?state=history");
  await page
    .getByText("Supplier diagnostics and history", { exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Attempt 3 · rejected" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Attempt 2 · rejected" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Attempt 1 · rejected" }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("repeat-history.png"),
    fullPage: true,
  });
  await page.goto(origin + "/admin/delivery?state=queue");
  await expect(
    page.getByText("Retry needs review", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Delivery failed · needs review", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("staff-queue.png"),
    fullPage: true,
  });
});
