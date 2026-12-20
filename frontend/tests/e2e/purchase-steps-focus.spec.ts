import { expect, test, type Page } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// Synthetic self-hosted fixture; no backend, account data or external request.
let server: ViteDevServer, origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    cacheDir: fileURLToPath(
      new URL(
        `../../.cache/purchase-steps-focus-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/purchase-steps", import.meta.url)),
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

async function open(page: Page, lang: "en" | "ar") {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`${origin}/${lang === "ar" ? "?lang=ar" : ""}`);
  await expect(page.locator(".purchase-steps")).toHaveCount(2);
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

for (const lang of ["en", "ar"] as const)
  test(`step rows at 320 px with 200% text: Tab and Shift+Tab meet the same stops (#684, ${lang})`, async ({
    page,
  }) => {
    await open(page, lang);
    // Sentinels around the steppers, added here so the fixture stays shared.
    await page.evaluate(() => {
      for (const [name, place] of [
        ["Start", "afterbegin"],
        ["End", "beforeend"],
      ] as const) {
        const button = document.createElement("button");
        button.textContent = name;
        document.body.insertAdjacentElement(place, button);
      }
    });
    const stop = () =>
      page.evaluate(
        () =>
          document.activeElement?.getAttribute("aria-label") ??
          document.activeElement?.textContent.trim() ??
          "",
      );
    const walk = async (from: "Start" | "End", key: string) => {
      await page.getByRole("button", { name: from, exact: true }).focus();
      const stops: string[] = [];
      for (let i = 0; i < 12; i += 1) {
        await page.keyboard.press(key);
        // Let the ResizeObserver react to a label shown on focus.
        await page.waitForTimeout(50);
        const name = await stop();
        if (name === "Start" || name === "End") return stops;
        stops.push(name);
      }
      throw new Error(`No way out: ${stops.join(" → ")}`);
    };
    const forward = await walk("Start", "Tab");
    expect(forward.length).toBeGreaterThan(1);
    expect(await walk("End", "Shift+Tab")).toEqual([...forward].reverse());
  });
