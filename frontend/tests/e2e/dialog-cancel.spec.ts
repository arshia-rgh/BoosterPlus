import { test, expect } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache per spec and worker: a shared optimizer would
    // reload other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-dialog-cancel-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/dialog-cancel", import.meta.url)),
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
    throw Error("Missing fixture origin");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

test("dismissing the file picker asks no dialog to close", async ({
  browserName,
  page,
}) => {
  test.skip(
    browserName !== "chromium",
    "Only Chromium can dismiss a file picker from a test; dialog.test.tsx covers the rule.",
  );
  await page.goto(origin);
  // The browser itself sends the field's cancel, as when a person presses
  // Cancel in the picker.
  const browser = await page.context().newCDPSession(page);
  await browser.send("Page.setInterceptFileChooserDialog", {
    enabled: true,
    cancel: true,
  });
  const field = page.getByLabel("Proof");
  const dismissed = field.evaluate(
    (element) =>
      new Promise<boolean>((resolve) => {
        element.addEventListener("cancel", (event) => {
          resolve(event.isTrusted);
        });
      }),
  );
  await field.click();
  expect(await dismissed).toBe(true);
  // A later Escape is the only thing the dialog hears.
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Heard")).toHaveText("outer cancel");
  await expect(page.getByRole("dialog", { name: "Outer" })).toBeVisible();
});
test("Escape in an inner dialog closes only that one", async ({ page }) => {
  await page.goto(origin);
  // By keyboard: Safari does not focus a button that is clicked.
  await page.getByRole("button", { name: "Open inner" }).press("Enter");
  await expect(page.getByRole("dialog", { name: "Inner" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Inner" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Open inner" })).toBeFocused();
  await expect(page.getByLabel("Heard")).toHaveText(
    "inner cancel, inner close",
  );
  await expect(page.getByRole("dialog", { name: "Outer" })).toBeVisible();
});

// Card #936: Chromium closes the outer dialog on the third Escape in a row,
// whatever the page says; it comes back, but never over its own question.
test("a question stays above the dialog that asked it", async ({ page }) => {
  await page.goto(origin);
  await page.getByRole("button", { name: "Ask before closing" }).click();
  const question = page.getByRole("dialog", { name: "Question" });
  await page.keyboard.press("Escape");
  await expect(question).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(question).toBeVisible();
  const stay = question.getByRole("button", { name: "Stay" });
  await expect(stay).toBeFocused();
  // A real click reaches it only when nothing lies over it.
  await stay.click({ timeout: 5000 });
  await expect(question).toHaveCount(0);
  await expect(page.locator("dialog[open]")).toHaveCount(1);
});
