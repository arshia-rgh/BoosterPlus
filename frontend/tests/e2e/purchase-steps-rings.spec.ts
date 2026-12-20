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
        `../../.cache/purchase-steps-rings-${process.env.TEST_WORKER_INDEX ?? "0"}`,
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

type Box = { top: number; bottom: number; left: number; right: number };

// Every back control a phone shows, focused in turn: where its focus ring
// falls against the box that clips it and the step nodes around it.
async function rings(page: Page) {
  const found: { name: string; ring: Box; clip: Box; nodes: Box[] }[] = [];
  // The in-list links are clipped to 1 px until focused, so focus each.
  const backs = page.locator(".purchase-stepper .purchase-steps-back:visible");
  for (let i = 0; i < (await backs.count()); i++) {
    const back = backs.nth(i);
    await back.focus();
    // The ring is drawn, so its width is real, not an outline of 0.
    await expect(back).toHaveCSS("outline-style", "solid");
    found.push(
      await back.evaluate((el) => {
        const style = getComputedStyle(el);
        const out =
          parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth);
        const r = el.getBoundingClientRect();
        const ring = {
          top: r.top - out,
          bottom: r.bottom + out,
          left: r.left - out,
          right: r.right + out,
        };
        const stepper = el.closest(".purchase-stepper");
        const list = el.closest(".purchase-steps");
        let clip: Box;
        if (list) {
          const l = list.getBoundingClientRect();
          // overflow clips at the padding box.
          clip = {
            top: l.top + list.clientTop,
            bottom: l.top + list.clientTop + list.clientHeight,
            left: l.left + list.clientLeft,
            right: l.left + list.clientLeft + list.clientWidth,
          };
        } else {
          // Above the list: kept off the line above and the nodes below by
          // the stepper's own height; sideways it may reach into the page's
          // margin, not past the screen.
          const s = (stepper as Element).getBoundingClientRect();
          clip = {
            top: s.top,
            bottom: s.bottom,
            left: 0,
            right: document.documentElement.clientWidth,
          };
        }
        const nodes = [
          ...(stepper as Element).querySelectorAll(".purchase-steps-number"),
        ].map((n) => {
          const b = n.getBoundingClientRect();
          return { top: b.top, bottom: b.bottom, left: b.left, right: b.right };
        });
        return {
          name: el.getAttribute("aria-label") ?? "",
          ring,
          clip,
          nodes,
        };
      }),
    );
    expect(found.at(-1)?.name).toBeTruthy();
  }
  return found;
}

const inside = (ring: Box, box: Box) =>
  ring.top >= box.top - 0.5 &&
  ring.bottom <= box.bottom + 0.5 &&
  ring.left >= box.left - 0.5 &&
  ring.right <= box.right + 0.5;
const meets = (ring: Box, box: Box) =>
  ring.top < box.bottom &&
  ring.bottom > box.top &&
  ring.left < box.right &&
  ring.right > box.left;

for (const lang of ["en", "ar"] as const)
  for (const [width, size] of [
    [390, 100],
    [320, 200],
  ] as const)
    test(`phone stepper focus rings are whole and clear at ${String(width)} px, ${String(size)}% text (#676, ${lang})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${origin}/${lang === "ar" ? "?lang=ar" : ""}`);
      await expect(page.locator(".purchase-steps")).toHaveCount(2);
      await page.addStyleTag({
        content: `html { font-size: ${String(size)}% !important; }`,
      });
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      // At rest the ring room changes nothing: each list's margin box is
      // as tall as its tallest step, even where a page's rhythm rule in a
      // later layer resets list margins or padding (the game pages do).
      await page.addStyleTag({
        content: "@layer features { .page ol { margin: 0; padding: 0; } }",
      });
      const rest = await page.locator(".purchase-steps").evaluateAll((all) =>
        all.map((ol) => {
          const style = getComputedStyle(ol);
          const box =
            ol.getBoundingClientRect().height +
            parseFloat(style.marginBlockStart) +
            parseFloat(style.marginBlockEnd);
          const tallest = Math.max(
            ...[...ol.children].map((li) => li.getBoundingClientRect().height),
          );
          return Math.abs(box - tallest) < 0.5;
        }),
      );
      expect(rest).toEqual([true, true]);
      // A host's own, larger ring, as the review dialog has (3 px at a 3 px
      // offset, legacy layer): the stepper keeps its ring inside its room.
      await page.addStyleTag({
        content:
          "@layer legacy { .page :is(a, button):focus-visible { outline: 3px solid red; outline-offset: 3px; } }",
      });
      const found = await rings(page);
      // The checkout stepper's compact "Details" and in-list "Choose".
      expect(found).toHaveLength(2);
      for (const { name, ring, clip, nodes } of found) {
        // Whole: not cut by the scroll box; clear: inside the stepper's own
        // box (so off the line above) and off every step node.
        expect.soft({ name, whole: inside(ring, clip) }).toEqual({
          name,
          whole: true,
        });
        expect
          .soft({ name, touches: nodes.some((n) => meets(ring, n)) })
          .toEqual({
            name,
            touches: false,
          });
      }
    });
