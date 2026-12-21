import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import prepared from "../fixtures/mlbb-catalog/configuration.json" with { type: "json" };
let server: ViteDevServer;
let origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache per spec and worker: a shared optimizer would
    // reload other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-mlbb-catalog-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/mlbb-catalog", import.meta.url)),
    publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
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

for (const width of [390, 1280]) {
  test(`MLBB preferences keep service choices without generated surcharge figures at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/?catalog=167`);
    await page.locator(".boost-preference-group > .disclosure-trigger").click();
    const win = page.getByRole("group", {
      name: "Win-rate preference (required)",
      exact: true,
    });
    const delivery = page.getByRole("group", {
      name: "Delivery preference (required)",
      exact: true,
    });
    await expect(win.getByRole("radio")).toHaveCount(3);
    await expect(delivery.getByRole("radio")).toHaveCount(3);
    // Card #643: every single choice is the same radio card as the play mode.
    await expect(win.locator("label.choice-card")).toHaveCount(3);
    await expect(delivery.locator("label.choice-card")).toHaveCount(3);
    await win
      .getByRole("radio", { name: "Exactly 100% · +200%", exact: true })
      .check();
    await delivery
      .getByRole("radio", { name: "Within 24 hours · +25%", exact: true })
      .check();
    // #643: a chosen card has one jade border and no second outline ring.
    await expect(delivery.locator("label.choice-card[data-checked]")).toHaveCSS(
      "outline-style",
      "none",
    );
    await expect(
      page.getByLabel(/Minimum delivery hours|Maximum delivery hours/),
    ).toHaveCount(0);
    const hero = page.getByRole("group", {
      name: "Preferred heroes",
      exact: true,
    });
    const generatedHint = page.getByText(
      /^(Adds [0-9.]+% of the base estimate\.|No surcharge without a selection\.)$/,
    );
    await expect(generatedHint).toHaveCount(0);
    await hero.getByRole("searchbox").fill("Aldous");
    await page.screenshot({
      path: info.outputPath(`heroes-empty-${String(width)}.png`),
      fullPage: true,
    });
    await hero.getByRole("checkbox", { name: "Aldous", exact: true }).check();
    await expect(
      hero.getByRole("button", { name: "Remove Aldous", exact: true }),
    ).toBeVisible();
    await expect(generatedHint).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(`heroes-one-${String(width)}.png`),
      fullPage: true,
    });
    await hero.getByRole("searchbox").fill("Yu Zhong");
    await hero.getByRole("checkbox", { name: "Yu Zhong", exact: true }).check();
    await expect(
      hero.getByRole("button", { name: "Remove Yu Zhong", exact: true }),
    ).toBeVisible();
    await expect(
      hero.getByRole("button", { name: "Remove Aldous", exact: true }),
    ).toBeVisible();
    await expect(generatedHint).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(`heroes-multiple-${String(width)}.png`),
      fullPage: true,
    });
    await hero
      .getByRole("button", { name: "Remove Aldous", exact: true })
      .click();
    await hero
      .getByRole("button", { name: "Remove Yu Zhong", exact: true })
      .click();
    await expect(hero.getByRole("button", { name: /^Remove / })).toHaveCount(0);
    await expect(generatedHint).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
// Keep each viewport independently bounded: six axe scans and full-page
// screenshots in one journey can exceed the default budget on the shared host.
// Each case retains the complete linked-choice, rank, artwork and a11y checks.
for (const width of [320, 768, 1280]) {
  test(`MLBB linked choices, actual stars and artwork remain usable at ${String(width)}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin);
    await page.locator(".boost-preference-group > .disclosure-trigger").click();
    const hero = page.getByRole("group", {
      name: "Preferred heroes",
      exact: true,
    });
    const search = hero.getByRole("searchbox");
    await search.fill("Kagura");
    await hero.getByRole("checkbox", { name: "Kagura", exact: true }).check();
    await expect(
      page.getByLabel("Preferred lane", { exact: true }),
    ).toHaveValue("option_3");
    await search.fill("Miya");
    await hero.getByRole("checkbox", { name: "Miya", exact: true }).check();
    await expect(
      page.getByLabel("Preferred lane", { exact: true }),
    ).toBeDisabled();
    await hero
      .getByRole("button", { name: "Remove Miya", exact: true })
      .click();
    await expect(search).toBeFocused();
    await hero
      .getByRole("button", { name: "Clear search", exact: true })
      .click();
    await expect(hero.getByText(/1 (of \d+ )?selected/)).toBeVisible();
    // D13: one "Where you play" question lists servers grouped by region;
    // choosing a server stores it and its region (where-you-play.tsx, the
    // regionOf unit cases). Japan sits in the East Asia group (option_4).
    const where = page.getByLabel("Where you play (required)", {
      exact: true,
    });
    await where.selectOption("option_13");
    await expect(where).toHaveValue("option_13");
    expect(
      await where.evaluate((node: HTMLSelectElement) => {
        const chosen = node.selectedOptions[0];
        return [
          chosen?.textContent,
          chosen?.parentElement instanceof HTMLOptGroupElement
            ? chosen.parentElement.label
            : "",
        ];
      }),
    ).toEqual(["Japan", "East Asia"]);
    await expect(page.getByLabel(/^Region\b/)).toHaveCount(0);
    // The Rank Ladder (P-1, R-041; DESIGN §6.11) is the picker: the Now /
    // Goal switch and a tile on the track, at every width since card #560
    // (the tiles replaced the phone From row and its rank sheet). Mythical
    // Glory has no divisions, so its tile selects catalog key option_27
    // directly.
    const goal = page.getByRole("region", { name: "Your goal", exact: true });
    const ladder = goal.locator(".rank-ladder");
    await ladder.getByRole("radio", { name: "Now" }).check();
    await ladder
      .getByRole("listbox", { name: "Current rank" })
      .getByRole("option", { name: "Mythical Glory", exact: true })
      .click();
    await expect(
      ladder.locator('.rank-ladder-stop[aria-label="Mythical Glory"]'),
    ).toHaveAttribute("data-end", "current");
    await expect(
      ladder.getByRole("list", { name: "Your climb" }).getByRole("listitem"),
    ).toHaveText(["Current: Mythical Glory"]);
    // Under the ladder the stars field states the rank's range (R-055).
    const stars = page.getByLabel("Current stars (50–99) (required)", {
      exact: true,
    });
    await expect(
      goal.getByLabel("Current stars (50–99) (required)", { exact: true }),
    ).toBeVisible();
    await stars.fill("6");
    await expect(stars).not.toHaveAttribute("aria-invalid", "true");
    await stars.press("Tab");
    await expect(stars).toHaveAttribute("aria-invalid", "true");
    await stars.fill("62");
    await stars.press("Tab");
    await expect(stars).not.toHaveAttribute("aria-invalid", "true");
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const layout = await hero.evaluate((e) => {
      const search = e
        .querySelector('input[type="search"]')
        ?.getBoundingClientRect();
      const choices = e
        .querySelector(".catalog-choice-options")
        ?.getBoundingClientRect();
      return {
        display: getComputedStyle(e).display,
        searchWidth: search?.width ?? 0,
        available: e.clientWidth,
        below: !!search && !!choices && choices.top >= search.bottom,
      };
    });
    expect(layout.display).toBe("block");
    expect(layout.searchWidth).toBeGreaterThan(layout.available * 0.6);
    expect(layout.below).toBe(true);
    await page.screenshot({
      path: info.outputPath(`mlbb-form-${String(width)}.png`),
      fullPage: true,
    });
    await page
      .getByRole("link", { name: "Fixed packages", exact: true })
      .click();
    // P-2 / card #560: each package is a whole-card link whose decorative
    // rank pair shows its climb's two emblems, or a glyph when the climb is
    // unknown (game-pages.tsx BoostingPage); its name says the climb. All
    // four fixture packages have a climb.
    const cards = page.locator("a.game-box.game-package");
    await expect(cards).toHaveCount(4);
    for (const card of await cards.all()) {
      await expect(card).toHaveAttribute("href", /\/packages\//);
      await expect(card.locator(".game-package-ranks")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      await expect(card.locator(".game-package-name")).toHaveText(/\S/);
      const emblems = card.locator(".game-package-ranks img[data-rank]");
      await expect(emblems).toHaveCount(2);
      for (const image of await emblems.all()) {
        await image.scrollIntoViewIfNeeded();
        await expect
          .poll(() =>
            image.evaluate((e) => (e as HTMLImageElement).naturalWidth),
          )
          .toBeGreaterThan(0);
      }
    }
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`mlbb-packages-${String(width)}.png`),
      fullPage: true,
    });
  });
}
test("prepared admin imports reject stale sources and preserve the publication boundary", async ({
  page,
}, info) => {
  await page.goto(`${origin}/?section=import`);
  await page
    .getByText("Import or export a prepared configuration", { exact: true })
    .click();
  const input = page.getByLabel(/Catalog configuration/);
  await input.fill(JSON.stringify(prepared));
  await page
    .getByRole("button", { name: "Review import", exact: true })
    .click();
  await expect(page.getByRole("alert")).toBeVisible();
  await input.fill(JSON.stringify({ ...prepared, base_revision: 242 }));
  await page
    .getByRole("button", { name: "Review import", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("outdated");
  await input.fill(JSON.stringify({ ...prepared, base_revision: 243 }));
  await page
    .getByRole("button", { name: "Review import", exact: true })
    .click();
  await expect(
    page.getByText("Replace the draft configuration for Mobile Legends", {
      exact: true,
    }),
  ).toBeVisible();
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.screenshot({
      path: info.outputPath(`mlbb-import-${String(width)}.png`),
      fullPage: true,
    });
  }
  await page
    .getByRole("button", { name: "Use in unsaved draft", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("unsaved draft");
  await expect(
    page.getByRole("button", {
      name: "Export saved configuration",
      exact: true,
    }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Discard unsaved edits", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Export saved configuration",
      exact: true,
    }),
  ).toBeEnabled();
  const downloadPending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export saved configuration", exact: true })
    .click();
  const download = await downloadPending;
  expect(download.suggestedFilename()).toBe(
    "playora-mobile-legends-revision-243.json",
  );
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream)
    chunks.push(Buffer.from(chunk as Uint8Array));
  expect(JSON.parse(Buffer.concat(chunks).toString("utf8"))).toEqual({
    ...prepared,
    base_revision: 243,
  });
});
