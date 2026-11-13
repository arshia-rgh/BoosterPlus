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
    const guard = page.getByRole("alert");
    await expect(guard).toBeVisible();
    await expect(guard).toBeFocused();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Discard drafts and leave" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Stay on review" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(note).toHaveValue("Keep this unsent decision for review.");
    await expect(note).toBeFocused();
    await page.goBack();
    await page
      .getByRole("button", { name: "Discard drafts and leave" })
      .click();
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
    await expect(page.getByRole("alert")).toBeFocused();
    await expect(
      page.getByRole("button", { name: "Discard drafts and leave" }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Stay on review" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByLabel("Decision note")).toHaveValue(
      "Pending request context",
    );
    await page
      .getByRole("button", { name: "Finish simulated pending state" })
      .click();
    await page.goBack();
    await expect(
      page.getByRole("button", { name: "Discard drafts and leave" }),
    ).toBeEnabled();
  });
}
