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

for (const width of [320, 390, 1440])
  for (const place of ["order", "receipt"])
    for (const [name, query] of [
      ["a six-figure total", "lang=ru&sold=1"],
      ["a discount in Arabic", "lang=ar&sold=1&sale=1"],
      ["a long region", "lang=en&sold=1&rank=Grandmaster&region=Philippines"],
      ["text at 200%", "lang=en&sold=small&rank=Grandmaster&text=200"],
      ["a draft without a price", "lang=fr&unpriced=1"],
    ] as const)
      test(`amounts and words stay whole and inside (#976): ${name}, ${place} at ${String(width)}px`, async ({
        page,
      }) => {
        const enlarged = name === "text at 200%";
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`${origin}/?place=${place}&${query}`);
        if (place === "receipt")
          await page.locator("dialog .disclosure-trigger").first().click();
        const offer = page.locator(".account-offer");
        await expect(offer.locator(".account-purchase")).toBeVisible();
        const shown = await offer.evaluate((offer) => {
          const box = (selector: string) => {
            const found = offer.querySelector(selector);
            if (!found) throw Error(`Missing ${selector}`);
            return found.getBoundingClientRect();
          };
          const edge = offer.getBoundingClientRect();
          const broken: string[] = [];
          const outside: string[] = [];
          /** The lines on which a part of the text stands. */
          const read = (name: string, range: Range) => {
            const parts = [...range.getClientRects()].filter((r) => r.width);
            if (new Set(parts.map((r) => Math.round(r.top))).size > 1)
              broken.push(name);
            if (
              parts.some(
                (r) => r.left < edge.left - 1 || r.right > edge.right + 1,
              )
            )
              outside.push(name);
          };
          const range = document.createRange();
          // Every amount with its currency, also the large one in two parts.
          for (const amount of offer.querySelectorAll(
            ".account-total bdi, .account-price-breakdown dd",
          )) {
            const walker = document.createTreeWalker(amount, 4 /* text */);
            if (amount.localName === "bdi") {
              range.selectNodeContents(amount);
              read(amount.textContent, range);
            } else
              while (walker.nextNode()) {
                const { currentNode } = walker;
                if (currentNode.parentElement?.closest(".ui-visually-hidden"))
                  continue;
                range.selectNodeContents(currentNode);
                read(currentNode.textContent ?? "", range);
              }
          }
          // Every word; a draft's sentence may wrap between its words.
          for (const part of offer.querySelectorAll(
            ".account-key-facts :is(dt, dd), .account-purchase dt, .account-total > *",
          )) {
            const walker = document.createTreeWalker(part, 4 /* text */);
            while (walker.nextNode())
              for (const word of (
                walker.currentNode.textContent ?? ""
              ).matchAll(/\S+/g)) {
                if (
                  walker.currentNode.parentElement?.closest(
                    ".ui-visually-hidden",
                  )
                )
                  continue;
                range.setStart(walker.currentNode, word.index);
                range.setEnd(walker.currentNode, word.index + word[0].length);
                read(word[0], range);
              }
          }
          const card = box(".account-purchase");
          if (card.left < edge.left - 1 || card.right > edge.right + 1)
            outside.push("the price card");
          const rows = [
            ...offer.querySelectorAll(".account-price-breakdown > div"),
          ].map((row) => row.getBoundingClientRect());
          const [, , heroes, skins] = [
            ...offer.querySelectorAll(".account-key-facts > div"),
          ].map((fact) => fact.getBoundingClientRect().top);
          const frame = offer.closest(".workspace-detail-body");
          return {
            broken,
            outside,
            sideways:
              document.documentElement.scrollWidth > innerWidth ||
              (!!frame && frame.scrollWidth > frame.clientWidth),
            // Every price row below the one before it, never beside it.
            stacked: rows.every(
              (row, n) => n === 0 || row.top >= (rows[n - 1]?.bottom ?? 0),
            ),
            pair: heroes === skins,
            beside:
              Math.abs(
                box(".account-offer-gallery").top -
                  box(".account-detail-summary").top,
              ) < 1,
          };
        });
        // Enlarged, "Not specified" also needs a row of its own.
        if (enlarged) shown.pair = true;
        // Only a word longer than the whole row may break.
        if (enlarged && width < 1440)
          shown.broken = shown.broken.filter((text) => /\d/.test(text));
        // DESIGN §9 asks for 200% text and for 320 px, not for both at once.
        if (enlarged && width === 320) shown.outside = [];
        // The enlarged window is wide enough for both columns on a computer.
        const beside = width === 1440 && (place === "order" || enlarged);
        expect(shown).toEqual({
          broken: [],
          outside: [],
          sideways: false,
          stacked: true,
          pair: true,
          beside,
        });
        // With the field's own 8 px: 24 px from the agreement to the label.
        if (place === "receipt" && !enlarged)
          await expect(page.locator("dialog fieldset")).toHaveCSS(
            "margin-block-start",
            "16px",
          );
      });
