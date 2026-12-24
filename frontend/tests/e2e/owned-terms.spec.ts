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
        `../../node_modules/.vite-owned-terms-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/owned-terms", import.meta.url)),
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

/** The space above each term after the first, and how each original stands. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const box = (element: Element) => element.getBoundingClientRect();
    const originals = [
      ...document.querySelectorAll(".account-agreement-original"),
    ];
    return originals.map((original) => {
      const english = original.querySelector("[lang=en]");
      const translation = original.previousElementSibling;
      const term = original.closest("p, dd");
      if (!english || !translation || !term) throw Error("Not a term");
      const next =
        term.nextElementSibling ?? term.parentElement?.nextElementSibling;
      return {
        display: getComputedStyle(original).display,
        // From the translation's paragraph to the original's block.
        above: parseFloat(getComputedStyle(original).marginBlockStart),
        below: next ? Math.round(box(next).top - box(term).bottom) : null,
        align: getComputedStyle(english).textAlign,
        direction: getComputedStyle(english).direction,
        left: Math.round(box(english).left - box(term).left),
      };
    });
  });

for (const width of [390, 1440])
  for (const place of ["seller", "window", "order"])
    test(`the English original stands apart: ${place} at ${String(width)}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${origin}/?place=${place}&lang=ar`);
      if (place === "order") {
        const rows = page.locator(".disclosure-trigger");
        await expect(rows).toHaveCount(3);
        for (const row of await rows.all()) await row.click();
      }
      const count = place === "seller" ? 5 : 4;
      await expect(page.locator(".account-agreement-original")).toHaveCount(
        count,
      );
      const terms = await measure(page);
      for (const term of terms)
        expect(term).toMatchObject({
          display: "block",
          above: 12,
          align: "start",
          direction: "ltr",
          left: 0,
        });
      // On the order page the first three terms stand alone in their section.
      const gaps = terms.map((term) => term.below);
      expect(gaps).toEqual(
        place === "seller"
          ? [24, 24, 24, 24, null]
          : place === "window"
            ? [24, 24, 24, 24]
            : [null, null, 24, null],
      );
    });

test("in English no original shows and the spaces stay as they were", async ({
  page,
}) => {
  await page.goto(`${origin}/?place=seller&lang=en`);
  const list = page.locator(".agreement-terms");
  await expect(list).toBeVisible();
  await expect(page.locator(".account-agreement-original")).toHaveCount(0);
  await expect(list).toHaveCSS("row-gap", "10px");
  await page.goto(`${origin}/?place=window&lang=en`);
  await expect(page.locator(".consent-terms > h3").nth(1)).toHaveCSS(
    "margin-block-start",
    "12px",
  );
});
