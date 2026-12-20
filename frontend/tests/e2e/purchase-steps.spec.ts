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
        `../../.cache/purchase-steps-${process.env.TEST_WORKER_INDEX ?? "0"}`,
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
  test(`step rows at 320 px with 200% text: numerals whole, no idle stop (#677, ${lang})`, async ({
    page,
  }) => {
    await open(page, lang);
    for (const list of await page.locator(".purchase-steps").all()) {
      const state = await list.evaluate((element) => ({
        overflowsDown: element.scrollHeight > element.clientHeight,
        // #677: the numerals sat about 6 px low, across the node's ring,
        // and the row cut their bottoms.
        offCentre: Array.from(
          element.querySelectorAll(".purchase-steps-number"),
          (node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            const text = range.getBoundingClientRect();
            const box = node.getBoundingClientRect();
            return (
              Math.abs(text.top + text.bottom - box.top - box.bottom) / 2 > 1
            );
          },
        ).some(Boolean),
      }));
      expect(state.overflowsDown).toBe(false);
      expect(state.offCentre).toBe(false);
      // #586: a stop only while the row scrolls sideways. The
      // ResizeObserver settles it after the text grows.
      await expect
        .poll(() =>
          list.evaluate(
            (element) =>
              element.getAttribute("tabindex") ===
              (element.scrollWidth > element.clientWidth ? "0" : null),
          ),
        )
        .toBe(true);
    }
  });
