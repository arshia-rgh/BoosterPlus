import { test, expect, type Page } from "@playwright/test";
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
        `../../node_modules/.vite-workspace-dialog-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(
      new URL("../fixtures/workspace-dialog", import.meta.url),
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
    throw Error("Missing fixture origin");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});
for (const kind of ["delivery", "settings"]) {
  test(`browser Back reveals a usable leave guard over ${kind} review and preserves the draft`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    await page.getByRole("link", { name: `Open ${kind} workspace` }).click();
    await page.getByRole("button", { name: "Open review" }).click();
    const note = page.getByLabel("Decision note");
    await note.fill("Keep this unsent decision for review.");
    await page.goBack();
    // Round 8 (F6): the leave prompt is a modal alert dialog over the review,
    // its heading takes focus, "Stay" is the primary and leaving is
    // secondary.
    const guard = page.getByRole("alertdialog", {
      name: "Leave without saving these changes?",
    });
    await expect(guard).toBeVisible();
    await expect(guard.getByRole("heading")).toBeFocused();
    await expect(
      guard.getByRole("button", { name: "Leave without saving" }),
    ).toBeEnabled();
    await guard.getByRole("button", { name: "Stay", exact: true }).click();
    await expect(guard).toHaveCount(0);
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(note).toHaveValue("Keep this unsent decision for review.");
    await expect(note).toBeFocused();
    await page.goBack();
    await guard.getByRole("button", { name: "Leave without saving" }).click();
    await expect(
      page.getByRole("heading", { name: "Outside workspace" }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
  test(`pending ${kind} review keeps the leave guard reachable and prevents discarding`, async ({
    page,
  }) => {
    await page.goto(origin);
    await page.getByRole("link", { name: `Open ${kind} workspace` }).click();
    await page.getByRole("button", { name: "Open review" }).click();
    await page.getByLabel("Decision note").fill("Pending request context");
    await page.getByRole("button", { name: "Simulate pending state" }).click();
    await page.goBack();
    const guard = page.getByRole("alertdialog", {
      name: "Leave without saving these changes?",
    });
    await expect(guard.getByRole("heading")).toBeFocused();
    await expect(
      guard.getByRole("button", { name: "Leave without saving" }),
    ).toBeDisabled();
    await guard.getByRole("button", { name: "Stay", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel("Decision note")).toHaveValue(
      "Pending request context",
    );
    await page
      .getByRole("button", { name: "Finish simulated pending state" })
      .click();
    await page.goBack();
    await expect(
      guard.getByRole("button", { name: "Leave without saving" }),
    ).toBeEnabled();
  });
}

test("a second Escape can't close a form that asks before it closes", async ({
  page,
}) => {
  await page.goto(origin);
  await page.getByRole("link", { name: "Open settings workspace" }).click();
  await page.getByRole("button", { name: "Open review" }).click();
  const note = page.getByLabel("Decision note");
  await note.fill("Keep this unsent decision.");
  const dialog = page.getByRole("dialog", { name: "Private settings" });
  for (let press = 0; press < 3; press++) {
    await page.keyboard.press("Escape");
    // Long enough for a close by the browser to land.
    await page.waitForTimeout(150);
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Discard this draft?" }),
    ).toBeFocused();
  }
  await dialog.getByRole("button", { name: "Return to form" }).click();
  await expect(note).toHaveValue("Keep this unsent decision.");
  await page.keyboard.press("Escape");
  await dialog.getByRole("button", { name: "Discard draft" }).click();
  await expect(dialog).toHaveCount(0);
});

// Card #994: showModal() puts a form that comes back on top of everything.
for (const [name, stepAside] of [
  [
    "a failed refresh",
    async (page: Page) => {
      for (const lost of [true, false]) {
        await page.evaluate((detail) => {
          window.dispatchEvent(new CustomEvent("fixture:lost", { detail }));
        }, lost);
        await expect(page.locator(".chat-form-dialog[open]")).toHaveCount(
          lost ? 0 : 1,
        );
      }
    },
  ],
  [
    "Back and Stay",
    async (page: Page) => {
      await page.goBack();
      await page
        .getByRole("alertdialog", {
          name: "Leave without saving these changes?",
        })
        .getByRole("button", { name: "Stay", exact: true })
        .click();
      await expect(page.locator(".chat-form-dialog[open]")).toHaveCount(1);
    },
  ],
] as const)
  test(`the code window stays above its form after ${name}`, async ({
    page,
  }) => {
    await page.goto(origin);
    await page.getByRole("link", { name: "Open settings workspace" }).click();
    await page.getByRole("button", { name: "Open review" }).click();
    const note = page.getByLabel("Decision note");
    await note.fill("Keep this answer.");
    await page.getByRole("button", { name: "Send with a code" }).click();
    const confirm = page.getByRole("dialog", { name: "Confirm it’s you" });
    const code = confirm.getByRole("textbox");
    await code.fill("123");
    await stepAside(page);
    await expect(code).toBeFocused();
    await expect(code).toHaveValue("123");
    await page.keyboard.type("4");
    await expect(code).toHaveValue("1234");
    // A real click reaches it only when nothing lies over it.
    await confirm
      .getByRole("button", { name: "Close", exact: true })
      .click({ timeout: 5000 });
    await expect(confirm).toHaveCount(0);
    await expect(note).toHaveValue("Keep this answer.");
    await note.click({ timeout: 5000 });
  });
