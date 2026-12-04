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
        `../../node_modules/.vite-supplier-attention-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(
      new URL("../fixtures/supplier-attention", import.meta.url),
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
for (const width of [390, 1440]) {
  for (const state of [
    "source-overrun",
    "source-unknown",
    "source-unselected",
  ]) {
    test(`purchase source ${state} stays clear at ${String(width)}px`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(origin + "/admin/delivery?state=" + state);
      await page
        .getByText("Supplier evidence and references", { exact: true })
        .click();
      const summary = page.getByRole("region", {
        name: "Purchase source",
        exact: true,
      });
      await expect(summary).toBeVisible();
      await expect(summary.getByRole("button")).toHaveCount(0);
      await expect(
        page.getByRole("button", {
          name: /Retry after funding|Retry delivery/,
        }),
      ).toHaveCount(0);
      await expect(
        page
          .locator(".order-fact-grid > div")
          .filter({ has: page.getByText("Accepted total", { exact: true }) }),
      ).toHaveText(/Accepted total\s*USD 17.25/);
      if (state === "source-overrun") {
        await expect(
          summary.getByText("FazerCards · Production", { exact: true }),
        ).toBeVisible();
        await expect(
          summary.getByText(/^fazercards:synthetic-86-diamonds-global-/),
        ).toBeVisible();
        // LocalTime (DESIGN §2.4) renders its own <time>; the summary still
        // wraps it in a second one, so check the innermost element.
        await expect(summary.locator("time:not(:has(time))")).toHaveAttribute(
          "datetime",
          "2026-10-28T09:00:00Z",
        );
        await expect(
          summary.getByText("USD 2.234567890123456789", { exact: true }),
        ).toBeVisible();
        await expect(
          summary.getByText("USD 0.234567890123456789 above saved ceiling", {
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          summary.getByText(
            "PLAYORA covers this difference. The accepted customer total is unchanged.",
          ),
        ).toBeVisible();
      } else if (state === "source-unknown") {
        await expect(
          summary.getByText("Nexus · Production", { exact: true }),
        ).toBeVisible();
        await expect(
          summary.getByText("Not recorded", { exact: true }),
        ).toHaveCount(1);
        await expect(
          summary.getByText("Not confirmed", { exact: true }),
        ).toHaveCount(2);
        await expect(summary.locator("time")).toHaveCount(0);
        await expect(summary.getByText(/^USD 0(?:\.0+)?$/)).toHaveCount(0);
        await expect(
          page.getByRole("button", {
            name: "Check supplier status",
            exact: true,
          }),
        ).toBeVisible();
      } else {
        await expect(
          summary.getByText(
            "Checking delivery availability. A source will be selected after verified payment.",
          ),
        ).toBeVisible();
        await expect(summary.locator("dl")).toHaveCount(0);
        await expect(summary.getByText(/Nexus|FazerCards|USD/)).toHaveCount(0);
      }
      if (state !== "source-unselected") {
        await expect(
          summary.getByText(
            "This source is fixed for this purchase. It receives one purchase request only; later checks are read-only and never switch source.",
          ),
        ).toBeVisible();
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .include(".supplier-staff-review")
            .withTags(["wcag2a", "wcag2aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      expect(
        await page.evaluate(() =>
          window.attentionRequests.some((request) => request.method !== "GET"),
        ),
      ).toBe(false);
      await page.screenshot({
        path: info.outputPath(`${state}-${String(width)}.png`),
        fullPage: true,
      });
    });
  }
}
for (const state of ["source-overrun", "source-unknown", "source-unselected"]) {
  test(`purchase source ${state} remains private from customers`, async ({
    page,
  }) => {
    await page.goto(origin + "/delivery?state=" + state);
    await expect(page.locator(".supplier-delivery")).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Purchase source", exact: true }),
    ).toHaveCount(0);
    expect(await page.locator("body").innerText()).not.toMatch(
      /Nexus|FazerCards|procurement|supplier cost|saved ceiling|cost variance|synthetic-legacy|fazercards:synthetic/i,
    );
    expect(
      await page.evaluate(() =>
        window.attentionRequests.some((request) =>
          request.path.includes("/admin/"),
        ),
      ),
    ).toBe(false);
  });
}
test("purchase source clears on an admin identity change", async ({ page }) => {
  await page.goto(origin + "/admin/delivery?state=source-overrun");
  await page
    .locator(".disclosure-trigger")
    .filter({ hasText: "Supplier evidence and references" })
    .click();
  await expect(
    page.getByRole("region", { name: "Purchase source", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("boosterplus:session-changed", {
        detail: { portal: "admin" },
      }),
    );
  });
  await expect(
    page.getByRole("region", { name: "Purchase source", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("USD 2.234567890123456789", { exact: true }),
  ).toHaveCount(0);
});
for (const width of [1440, 768, 390, 320]) {
  test(`staff funding refusal explains the next step without retry at ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/admin/delivery?state=balance");
    const panel = page.locator(".supplier-attention");
    await expect(
      panel.getByRole("heading", {
        name: "Needs attention · Supplier balance was too low",
      }),
    ).toBeVisible();
    await expect(panel.getByText(/It will not be sent again/)).toBeVisible();
    await expect(panel.getByText("Processing", { exact: true })).toBeVisible();
    await expect(panel.getByText(/^Used once/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /retry|buy again|purchase again/i }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Take over delivery" }),
    ).toBeVisible();
    await page.screenshot({
      path: info.outputPath(`balance-${String(width)}.png`),
      fullPage: true,
    });
    await page
      .getByText("Supplier diagnostics and history", { exact: true })
      .click();
    await page.getByRole("button", { name: "Show supplier response" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("pre")).toContainText("NOT_ENOUGH_SHOP_BALANCE");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`diagnostics-${String(width)}.png`),
      fullPage: true,
    });
    expect(
      await page.evaluate(() =>
        window.attentionRequests.some(
          (r) => r.method !== "GET" && !r.path.endsWith("/diagnostics"),
        ),
      ),
    ).toBe(false);
  });
}
for (const width of [390, 1440]) {
  test(`unknown outcome warns about duplicate delivery at ${String(width)}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/admin/delivery?state=unknown");
    // The admin phone note (J2) is also a note on this page.
    await expect(
      page.getByRole("note").filter({ hasText: "Duplicate delivery risk." }),
    ).toBeVisible();
    await expect(
      page.getByText("Unknown · may still be delivered", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Take over delivery" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Mark order failed" }).click();
    await expect(
      page.getByLabel(
        "I understand some or all of this order may still reach the customer",
      ),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Close review", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Check supplier status", exact: true })
      .click();
    await expect(
      page.getByText(/only reads the supplier’s status/),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include(".supplier-staff-review")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    const writes = await page.evaluate(() =>
      window.attentionRequests.filter((r) => r.method !== "GET"),
    );
    expect(writes.map((r) => r.path.split("/").at(-1))).toEqual(["check"]);
    await page.screenshot({
      path: info.outputPath(`unknown-${String(width)}.png`),
      fullPage: true,
    });
  });
}
for (const state of [
  "balance",
  "region",
  "owned",
  "unknown",
  "partial",
  "source-recovery",
  "closed",
]) {
  test(`customer ${state} stays processing without supplier details`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + "/delivery?state=" + state);
    await expect(
      page.getByRole("button", { name: "Refresh delivery", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".supplier-delivery")).toBeVisible();
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(
      /Nexus|FazerCards|supplier|balance|NOT_ENOUGH|REGION_RESTRICTED|PRODUCT_ALREADY_BOUGHT|retry|diagnostics|Delivered 0|couldn’t be completed|needs support review/i,
    );
    if (state === "closed")
      await expect(
        page.getByRole("heading", { name: "Order cancelled" }),
      ).toBeVisible();
    else
      await expect(
        page.getByRole("heading", { name: "Delivery processing" }),
      ).toBeVisible();
    expect(
      await page.evaluate(() =>
        window.attentionRequests.some((r) => r.path.includes("/admin/")),
      ),
    ).toBe(false);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`customer-${state}.png`),
      fullPage: true,
    });
  });
}
test("staff without delivery access get a clear exit", async ({ page }) => {
  await page.goto(origin + "/admin/delivery?state=forbidden");
  await expect(page.getByRole("alert")).toHaveText(
    "Delivery access changed. Check access again or sign in to an administrator or owner account.",
  );
  await expect(page.getByText("Checking delivery controls…")).toHaveCount(0);
});
test("historical attempts stay read-only and the queue flags attention", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/admin/delivery?state=history");
  await page
    .getByText("Supplier diagnostics and history", { exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Earlier release · request 2 · rejected",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Purchase request · rejected" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /retry/i })).toHaveCount(0);
  await page.goto(origin + "/admin/delivery?state=queue");
  await expect(
    page.locator("td").filter({ hasText: /^Needs attention$/ }),
  ).toHaveCount(2);
  await page.screenshot({
    path: info.outputPath("staff-queue.png"),
    fullPage: true,
  });
});
for (const width of [390, 1440]) {
  test(`FazerCards unknown outcome is held for staff at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/admin/delivery?state=source-recovery");
    await expect(
      page.getByRole("heading", {
        name: "Needs attention · Purchase outcome unknown",
      }),
    ).toBeVisible();
    // The admin phone note (J2) is also a note on this page.
    await expect(
      page.getByRole("note").filter({ hasText: "Duplicate delivery risk." }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Check supplier status", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByRole("button", { name: /retry/i })).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .include(".supplier-staff-review")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`fazer-unknown-${String(width)}.png`),
      fullPage: true,
    });
  });
}

for (const [width, refund] of [
  [390, true],
  [1440, false],
] as const) {
  test(`explicit shop failure decision at ${String(width)} pixels`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin + "/admin/delivery?state=region");
    await page.getByRole("button", { name: "Mark order failed" }).click();
    const box = page.getByLabel(
      "Refund the remaining paid amount of USD 5.75 to this wallet",
    );
    await expect(box).not.toBeChecked();
    await expect(
      page.getByText("Customer wallet · synthetic-customer"),
    ).toBeVisible();
    await page
      .getByLabel("Reason shown to the customer")
      .fill("We could not deliver the selected product.");
    await page
      .getByLabel("Internal note (staff only)")
      .fill("The supplier confirmed that no items were delivered.");
    if (refund) await box.check();
    else
      await page
        .getByLabel(
          "I checked that the customer-facing update explains why this action issues no wallet refund",
        )
        .check();
    await page.screenshot({
      path: info.outputPath("shop-refund-review.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Confirm: mark order failed" })
      .click();
    await expect(
      page.getByText(
        refund
          ? "This failure credited USD 5.75 to customer wallet synthetic-customer."
          : "This failure included no wallet credit.",
      ),
    ).toBeVisible();
    const writes = await page.evaluate(() =>
      window.attentionRequests.filter((r) => r.path.endsWith("/resolve")),
    );
    expect(writes).toHaveLength(1);
    expect(writes[0]?.body).toMatchObject({
      refund,
      ...(refund
        ? { refund_minor: "575", refund_token: "reviewed-refund-sources" }
        : {}),
    });
  });
}
