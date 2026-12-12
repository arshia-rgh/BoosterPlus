import { expect, test } from "@playwright/test";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";

// Card #456 (FINAL-r2 §2.1): every greyed hero-tool region reads at the
// disabled value .45 as a whole. The components' own disabled opacity is
// reset inside it, so nothing compounds to a fainter value, and hidden
// hit-target inputs stay invisible.
let server: ViteDevServer;
let origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envFile: false,
    cacheDir: fileURLToPath(
      new URL("../../node_modules/.vite-home-greyed", import.meta.url),
    ),
    root: fileURLToPath(new URL("../fixtures/home-greyed", import.meta.url)),
    publicDir: false,
    server: { host: "127.0.0.1", port: 0 },
    logLevel: "error",
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string")
    throw new Error("Missing fixture server address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

test("greyed hero tools render every control at .45, with hidden hit targets kept at 0", async ({
  page,
}) => {
  await page.goto(`${origin}/`);
  // The shared frame twice, every field control, Mobile Legends' ladder
  // and actions (card #460), Dota 2's board with and without published
  // medals (card #461), World of Warcraft's cards and panel (card #465),
  // League of Legends' situation, column and actions (card #462),
  // VALORANT's readout, controls and actions (card #463), and Wild Rift's
  // column twice (card #464).
  await expect(page.locator("[data-greyed]")).toHaveCount(17);
  const regions = await page.evaluate(() => {
    const hidden =
      ".choice-card > input, .rank-ladder-mode-option > input, .rank-sheet-cell > input";
    return [...document.querySelectorAll<HTMLElement>("[data-greyed]")].map(
      (region) => {
        const box = region.getBoundingClientRect();
        const wrong: string[] = [];
        let checked = 0;
        for (const element of region.querySelectorAll<HTMLElement>("*")) {
          const rect = element.getBoundingClientRect();
          if (!rect.width || !rect.height) continue;
          if (getComputedStyle(element).visibility === "hidden") continue;
          let product = 1;
          for (
            let node: HTMLElement | null = element;
            node && node !== region.parentElement;
            node = node.parentElement
          )
            product *= Number(getComputedStyle(node).opacity);
          const want = element.matches(hidden) ? 0 : 0.45;
          checked += 1;
          if (Math.abs(product - want) > 0.01)
            wrong.push(
              `${element.tagName.toLowerCase()}.${element.className} ${product.toFixed(3)}`,
            );
        }
        return {
          // An actions region holds its one button; every other region more.
          least: region.matches(".home-hero-actions") ? 1 : 4,
          box: box.width * box.height,
          // A decorative region (VALORANT's readout) sits outside it, but
          // only when it is hidden and holds no control.
          fieldset:
            !!region.closest("fieldset:disabled") ||
            (region.getAttribute("aria-hidden") === "true" &&
              !region.querySelector("input, select, button, a, [tabindex]")),
          grey: getComputedStyle(region).filter,
          checked,
          wrong,
        };
      },
    );
  });
  for (const region of regions) {
    expect(region.box).toBeGreaterThan(0);
    expect(region.fieldset).toBe(true);
    expect(region.grey).toBe("grayscale(1)");
    expect(region.checked).toBeGreaterThanOrEqual(region.least);
    expect(region.wrong).toEqual([]);
  }
  // Every control inside is really disabled.
  for (const control of await page
    .locator("[data-greyed] :is(input, select, button)")
    .all())
    await expect(control).toBeDisabled();
  // The live primary sits after the fieldset, at full opacity.
  const primary = page.getByRole("link", { name: "Browse accounts" });
  await expect(primary).toBeEnabled();
  expect(
    await primary.evaluate((link) => !!link.closest("[data-greyed]")),
  ).toBe(false);
});

test("nothing in a greyed hero tool scrolls or takes focus", async ({
  page,
}) => {
  // Card #548: Wild Rift's tier row overflowed once all its tiers were
  // drawn, and a disabled row that scrolls becomes a Tab stop.
  await page.goto(`${origin}/`);
  await expect(page.locator("[data-greyed]").first()).toBeVisible();
  const scrollers = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        "[data-greyed], [data-greyed] *",
      ),
    ]
      .filter(
        (element) =>
          element.scrollWidth > element.clientWidth + 1 &&
          /auto|scroll/.test(getComputedStyle(element).overflowX),
      )
      .map((element) => element.className),
  );
  expect(scrollers).toEqual([]);
  // Nothing in it can be picked, so nothing shows a hand cursor.
  const pointers = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-greyed] *")]
      .filter((element) => getComputedStyle(element).cursor === "pointer")
      .map((element) => element.className),
  );
  expect(pointers).toEqual([]);
});
