import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import decodeQR from "qr/decode.js";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import enrollment from "../fixtures/mfa/enrollment.json" with { type: "json" };
declare global {
  interface Window {
    mfaRequests: { path: string; method: string }[];
    finishMFAVerification?: () => void;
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
        `../../.cache/mfa-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/mfa", import.meta.url)),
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

async function open(
  page: Page,
  portal = "customer",
  stage = "setup",
  width = 1440,
  account = false,
  long = false,
) {
  await page.setViewportSize({ width, height: 900 });
  const path = account
    ? "/account/security"
    : portal === "customer"
      ? "/login"
      : `/${portal}/login`;
  await page.goto(
    `${origin}${path}?portal=${portal}&stage=${stage}${long ? "&long=1" : ""}`,
  );
  await page
    .getByRole("button", { name: "Set up authenticator", exact: true })
    .click();
  // Customer Settings names it as the Security board does (card #564).
  await expect(
    page.getByRole("dialog", {
      name:
        account && portal === "customer"
          ? "Set up authenticator"
          : "Set up your authenticator",
    }),
  ).toBeVisible();
}
const dialog = (page: Page) => page.locator("dialog[open]");
async function shot(page: Page, name: string) {
  if (process.env.MFA_SHOTS)
    await page.screenshot({
      path: `${process.env.MFA_SHOTS}/${name}.png`,
      fullPage: false,
    });
}
async function verify(page: Page) {
  await page.getByLabel("Six-digit authenticator code").fill("123456");
  await page
    .getByRole("button", { name: /^(Enable|Verify) authenticator$/ })
    .click();
}
async function scan(page: Page, expected: string) {
  const pixels = await page
    .locator(".mfa-setup-qr")
    .evaluate(async (element) => {
      const image = element as HTMLImageElement;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Missing canvas");
      context.drawImage(image, 0, 0);
      return {
        width: canvas.width,
        height: canvas.height,
        data: [...context.getImageData(0, 0, canvas.width, canvas.height).data],
      };
    });
  expect(
    decodeQR({ ...pixels, data: new Uint8ClampedArray(pixels.data) }),
  ).toBe(expected);
}
for (const portal of ["customer", "admin", "booster"] as const) {
  test(`${portal} backend QR and recovery lifecycle`, async ({ page }) => {
    await open(page, portal);
    await expect(dialog(page).getByRole("heading")).toBeFocused();
    await scan(page, enrollment[portal].url);
    await expect(
      page.getByText(enrollment[portal].secret, { exact: true }),
    ).toHaveCount(0);
    await shot(page, `${portal}-setup`);
    await verify(page);
    await expect(
      page.getByRole("dialog", { name: "Save your recovery codes" }),
    ).toBeVisible();
    await expect(dialog(page).getByRole("heading")).toBeFocused();
    await expect(page.locator(".mfa-recovery-codes code")).toHaveCount(10);
    await shot(page, `${portal}-recovery`);
    const count = await page.evaluate(() => window.mfaRequests.length);
    await page
      .getByRole("button", { name: "Close recovery codes for now" })
      .click();
    await expect(
      page.getByRole("button", { name: "Save recovery codes" }),
    ).toBeFocused();
    await page.getByRole("button", { name: "Save recovery codes" }).click();
    await expect(page.locator(".mfa-recovery-codes code")).toHaveCount(10);
    expect(await page.evaluate(() => window.mfaRequests.length)).toBe(count);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Save recovery codes" }).click();
    await page
      .getByRole("checkbox", { name: "I saved my recovery codes" })
      .check();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(page.locator(".mfa-recovery-codes code")).toHaveCount(0);
  });
}
for (const width of [320, 344, 360])
  test(`Pro sign-in keeps “authenticator” whole at ${String(width)} px with 200% text (#672)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/booster/login?portal=booster&stage=setup`);
    const button = page.getByRole("button", {
      name: "Set up authenticator",
      exact: true,
    });
    await expect(button).toBeVisible();
    // Card #564: no board titles the authenticator step, so its heading is
    // not drawn; the button carries the word.
    const heading = page.locator(".sign-in-auth h2");
    await expect(heading).toHaveCount(1);
    await expect(heading).toBeHidden();
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    // Measure the real face: the fallback font is wider.
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    for (const element of [button])
      expect(
        await element.evaluate((node) => {
          const range = document.createRange();
          const text =
            node.querySelector(".ui-button-label")?.firstChild ??
            node.firstChild;
          if (!text?.textContent) return "no text";
          const start = text.textContent.indexOf("authenticator");
          range.setStart(text, start);
          range.setEnd(text, start + "authenticator".length);
          return range.getClientRects().length;
        }),
      ).toBe(1);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
for (const width of [320, 390, 768, 1440]) {
  test(`customer account setup and recovery fit ${String(width)}px`, async ({
    page,
  }) => {
    await open(page, "customer", "setup", width, true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await shot(page, `account-${String(width)}-setup`);
    await page.getByRole("button", { name: "Show setup key" }).click();
    await expect(
      page.getByText(enrollment.customer.secret, { exact: true }),
    ).toBeVisible();
    expect(
      await dialog(page).evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBe(true);
    await shot(page, `account-${String(width)}-key`);
    await page.getByRole("button", { name: "Hide setup key" }).click();
    await verify(page);
    await expect(
      page.getByRole("dialog", { name: "Save your recovery codes" }),
    ).toBeVisible();
    expect(
      await dialog(page).evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBe(true);
    await shot(page, `account-${String(width)}-recovery`);
    if (width < 600) {
      await page
        .getByRole("button", { name: "Done", exact: true })
        .scrollIntoViewIfNeeded();
      await expect(
        page.locator(".mfa-recovery-codes code").last(),
      ).toBeVisible();
      await shot(page, `account-${String(width)}-recovery-bottom`);
    }
    const results = await new AxeBuilder({ page })
      .include("dialog[open]")
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
test("Escape cancels setup, restores focus and does not bypass staff sign-in", async ({
  page,
}) => {
  await open(page, "admin");
  await page.getByRole("button", { name: "Show setup key" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(
    page.getByText(enrollment.admin.secret, { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Set up authenticator" }),
  ).toBeFocused();
  expect(
    await page.evaluate(
      () =>
        window.mfaRequests.filter((v) => v.path.endsWith("/mfa/enroll")).length,
    ),
  ).toBe(1);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  await expect(
    page.getByRole("button", { name: "Show setup key" }),
  ).toBeVisible();
});
test("native modal traps focus and ignores backdrop clicks", async ({
  page,
}) => {
  await open(page);
  await page.mouse.click(4, 4);
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("heading").focus();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(
      await page.evaluate(
        () => document.activeElement?.closest("dialog") !== null,
      ),
    ).toBe(true);
  }
  expect(
    (await new AxeBuilder({ page }).include("dialog[open]").analyze())
      .violations,
  ).toEqual([]);
});
test("wrong code preserves setup and focuses its error field", async ({
  page,
}) => {
  await open(page, "admin", "error", 390);
  await verify(page);
  await expect(page.getByLabel("Six-digit authenticator code")).toBeFocused();
  await expect(page.getByLabel("Six-digit authenticator code")).toHaveAttribute(
    "aria-describedby",
    /error/,
  );
  await expect(page.locator(".mfa-setup-qr")).toBeVisible();
  await shot(page, "verification-error");
});
test("expiry removes the key and requires an explicit new enrollment", async ({
  page,
}) => {
  await page.clock.install();
  await open(page, "admin");
  await page.getByRole("button", { name: "Show setup key" }).click();
  await page.clock.fastForward(600_001);
  await expect(
    page.getByRole("dialog", { name: "Setup expired" }),
  ).toBeVisible();
  await expect(page.locator(".mfa-setup-qr")).toHaveCount(0);
  await expect(
    page.getByText(enrollment.admin.secret, { exact: true }),
  ).toHaveCount(0);
  await shot(page, "setup-expired");
  expect(
    await page.evaluate(
      () =>
        window.mfaRequests.filter((v) => v.path.endsWith("/mfa/enroll")).length,
    ),
  ).toBe(1);
  await page.getByRole("button", { name: "Start setup again" }).click();
  await expect(
    page.getByRole("dialog", { name: "Set up your authenticator" }),
  ).toBeVisible();
});
test("in-flight verification cannot be dismissed or regenerated, including expiry", async ({
  page,
}) => {
  await page.clock.install();
  await open(page, "booster", "busy", 320);
  await verify(page);
  await expect(page.getByRole("button", { name: "Verifying…" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeVisible();
  await shot(page, "verification-busy");
  await page.clock.fastForward(600_001);
  await expect(
    page.getByRole("dialog", { name: "Setup expired" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start setup again" }),
  ).toHaveCount(0);
  await page.evaluate(() => window.finishMFAVerification?.());
  await expect(
    page.getByRole("dialog", { name: "Save your recovery codes" }),
  ).toBeVisible();
});
test("clipboard denial keeps codes selectable and refresh failures retain recovery", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Denied")) },
    }),
  );
  await open(page, "customer", "refresh-error", 390);
  await verify(page);
  await page.getByRole("button", { name: "Copy codes" }).click();
  await expect(
    page.getByText("Couldn’t copy. Select the codes and copy them."),
  ).toBeVisible();
  await expect(page.locator(".mfa-recovery-codes code")).toHaveCount(10);
  await shot(page, "recovery-copy-denied");
});
test("long account QR decodes and enlarged text reflows", async ({ page }) => {
  await open(page, "customer", "setup", 320, true, true);
  await scan(page, enrollment.long.url);
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.getByRole("button", { name: "Show setup key" }).click();
  expect(
    await dialog(page).evaluate((e) => e.scrollWidth <= e.clientWidth),
  ).toBe(true);
  await shot(page, "long-account-enlarged-text");
});
