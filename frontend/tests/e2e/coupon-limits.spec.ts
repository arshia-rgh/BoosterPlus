import { expect, test, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// Card #145: the coupon editor shows the staff discount limits. Synthetic
// self-hosted fixture; no backend, funds or external request.
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/coupon-limits-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/coupon-limits", import.meta.url)),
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
    throw new Error("Missing fixture address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

const shots = fileURLToPath(
  new URL("../../../.cache/coupon-limits", import.meta.url),
);
async function save(
  page: Page,
  query: string,
  kind: "percentage" | "fixed",
  value: string,
  minimum = "0",
) {
  const arabic = query.includes("lang=ar");
  await page.goto(`${origin}/?${query}`);
  await page
    .getByRole("button", { name: arabic ? "قسيمة جديدة" : "New coupon" })
    .click();
  await page.locator('input[name="code"]').fill("SPRING60");
  await page.locator('input[name="name"]').fill("Spring sale");
  // Card #574: the board draws Enabled as a switch and the kind as a button group.
  const enable = page.getByRole("switch", {
    name: arabic ? "تفعيل القسيمة" : "Enable coupon",
  });
  await enable.click();
  await expect(enable).toHaveAttribute("aria-checked", "true");
  await page
    .getByRole("group", { name: arabic ? "نوع الخصم" : "Discount kind" })
    .getByRole("button", {
      name: {
        percentage: arabic ? "نسبة مئوية" : "Percentage",
        fixed: arabic ? "مبلغ ثابت بالوحدات الصغرى" : "Fixed minor-unit amount",
      }[kind],
      exact: true,
    })
    .click();
  await page.locator('input[name="value"]').fill(value);
  await page.locator('select[name="currency"]').selectOption("USD");
  await page.locator('input[name="minimum_subtotal"]').fill(minimum);
  await page
    .getByRole("button", { name: arabic ? "حفظ القسيمة" : "Save coupon" })
    .click();
}

test("administrators and the owner see the coupon limits", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Coupons are edited at 768 px and wider.",
  );
  mkdirSync(shots, { recursive: true });
  for (const [query, kind, value, minimum, message] of [
    [
      "role=administrator",
      "percentage",
      "60",
      "0",
      "Discounts above 50% need the owner. Enter 50 or less.",
    ],
    [
      "role=administrator",
      "fixed",
      "600",
      "1000",
      "A fixed coupon can be at most 50% of the minimum subtotal. Raise the minimum subtotal or lower the amount.",
    ],
    [
      "role=owner",
      "percentage",
      "95",
      "0",
      "Discounts above 90% are not allowed. Enter 90 or less.",
    ],
    [
      "role=administrator&lang=ar",
      "percentage",
      "60",
      "0",
      /^وحده المالك يستطيع تحديد خصم يتجاوز \S+%\. أدخل \S+ أو أقل\.$/,
    ],
    [
      "role=owner&lang=ar",
      "fixed",
      "950",
      "1000",
      /^لا يمكن أن تتجاوز القسيمة الثابتة \S+% من الحد الأدنى للمجموع الفرعي\./,
    ],
  ] as const) {
    await save(page, query, kind, value, minimum);
    const issue = page
      .getByText(message, typeof message === "string" ? { exact: true } : {})
      .first();
    await expect(issue).toBeVisible();
    await issue.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `${shots}/${query.replaceAll(/[=&]/g, "-")}-${kind}.png`,
    });
  }
});
