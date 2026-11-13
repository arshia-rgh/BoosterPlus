import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { mkdir, readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import path from "node:path";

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
        `../../node_modules/.vite-rank-goal-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/live-estimate", import.meta.url)),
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
    throw new Error("Missing isolated preview address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

async function isolate(page: Page) {
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const send = (json: unknown, status = 200) =>
      route.fulfill({ status, json });
    if (request.method() === "GET" && path.endsWith("/session"))
      return send({
        portal: "customer",
        user: null,
        csrf_token: "x".repeat(48),
        google_enabled: false,
        google_linked: false,
        mfa_required: false,
        capabilities: [],
        terms_version: "fixture",
        terms_url: "/terms",
      });
    if (request.method() === "GET" && path.endsWith("/discovery"))
      return send({
        game_id: "synthetic-game",
        release_id: "ui149",
        capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
          service,
          state: "active",
          description: "Isolated fixture",
          reason: "",
        })),
        promotions: [],
        metrics: [],
      });
    if (
      request.method() === "GET" &&
      (path.endsWith("/accounts") || path.endsWith("/shop"))
    )
      return send({ items: [], next: "" });
    if (
      request.method() === "POST" &&
      /\/(estimate|discount|validate)$/.test(path)
    ) {
      const input = request.postDataJSON() as {
        answers: Record<string, unknown>;
        code?: string;
      };
      if (path.endsWith("/validate"))
        return send({ answers: input.answers, issues: [] });
      if (input.code === "ERROR") return send({ code: "internal_error" }, 503);
      const amount =
        Array.isArray(input.answers.heroes) && input.answers.heroes.length
          ? "3000"
          : "2500";
      return send({
        release_id: "ui149",
        version: 1,
        evaluator: "pricing-v1",
        expires_at: new Date(Date.now() + 900000).toISOString(),
        outcome: input.code === "MANUAL" ? "manual_review" : "estimated",
        currency: "USD",
        amount_minor: amount,
        answers: input.answers,
        lines: [
          {
            key: "demo",
            label: "Synthetic review amount",
            amount_minor: amount,
          },
        ],
        issues: [],
      });
    }
    return send({ code: "not_found" }, 404);
  });
}

async function open(page: Page, width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await isolate(page);
  await page.goto(`${origin}/games/mobile-legends/boosting/custom`);
  await expect(
    page.getByRole("region", { name: "Current rank", exact: true }),
  ).toBeVisible();
}
/** The rank cards of one side (04 §5.2 "Rank inputs"). */
function rankGroup(page: Page, side: "Starting" | "Target") {
  return page.getByRole("group", {
    name: new RegExp(`^${side} rank / division`),
  });
}
async function pickRank(
  page: Page,
  side: "Starting" | "Target",
  family: string,
) {
  await rankGroup(page, side)
    .getByRole("radio", { name: family, exact: true })
    .check();
}
const stars = (page: Page, name: RegExp) =>
  page.getByRole("spinbutton", { name });
/**
 * Below 1024 the live summary is the phone action bar (04 §5.2 "390"). It
 * stays stuck to the bottom only while it fits in 40% of the screen, and then
 * a focused field must stay clear of it; a taller bar returns to the flow.
 * Returns the bottom edge of the visible area the bar leaves free.
 */
async function freeBottom(page: Page) {
  const bar = await page
    .getByRole("complementary", { name: "Selection summary" })
    .evaluate((node) => ({
      position: getComputedStyle(node).position,
      top: node.getBoundingClientRect().top,
      height: node.getBoundingClientRect().height,
      viewport: innerHeight,
    }));
  if (bar.position !== "sticky" && bar.position !== "fixed")
    return bar.viewport;
  expect(bar.height).toBeLessThanOrEqual(bar.viewport * 0.4);
  return Math.min(bar.viewport, bar.top);
}
const families = [
  "Warrior",
  "Elite",
  "Master",
  "Grandmaster",
  "Epic",
  "Legend",
  "Mythic",
  "Mythical Honor",
  "Mythical Glory",
  "Mythical Immortal",
];
async function capture(page: Page, name: string) {
  const folder = process.env.RANK_SHOTS;
  if (!folder) return;
  await mkdir(folder, { recursive: true });
  const cards = page.locator(".rank-goal-card");
  for (const [index, suffix] of [
    [0, ""],
    [1, "-target"],
  ] as const) {
    const card = cards.nth(index);
    const box = await card.boundingBox();
    const summary = await page
      .getByRole("complementary", { name: "Selection summary" })
      .boundingBox();
    if (!box || !summary) throw new Error("Missing capture geometry");
    const sticky = await page
      .getByRole("complementary", { name: "Selection summary" })
      .evaluate((node) => getComputedStyle(node).position === "sticky");
    const offset = sticky ? summary.height + 32 : 32;
    await page.evaluate(
      ({ y, offset }) => {
        window.scrollTo(0, window.scrollY + y - offset);
      },
      { y: box.y, offset },
    );
    await page.screenshot({ path: path.join(folder, `${name}${suffix}.png`) });
  }
}
for (const width of [760, 1051, 1440]) {
  test(`staff rank preview keeps full-width controls at ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/admin.html`);
    await expect(page.locator(".admin-sidebar")).toBeAttached();
    await pickRank(page, "Starting", "Epic");
    await pickRank(page, "Target", "Mythical Immortal");
    const controls = page.locator(".rank-goal-controls");
    await controls.first().scrollIntoViewIfNeeded();
    const folder = process.env.RANK_SHOTS;
    if (folder) {
      await mkdir(folder, { recursive: true });
      await page.screenshot({
        path: path.join(folder, `staff-ranks-${String(width)}.png`),
      });
    }
    for (const fields of await controls.all()) {
      const full = await fields.boundingBox();
      const cards = await fields.locator(".rank-picker-cards").boundingBox();
      if (!full || !cards) throw new Error("Missing staff rank geometry");
      expect(cards.width).toBeGreaterThanOrEqual(full.width - 4);
      expect(cards.width).toBeLessThanOrEqual(full.width + 1);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}
for (const width of [320, 390, 640, 760, 768, 1051, 1280, 1440]) {
  test(`rank cards keep exact selections and accessible layout at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, width);
    await pickRank(page, "Starting", "Epic");
    await pickRank(page, "Target", "Mythical Glory");
    await stars(page, /Target stars/).fill("50");
    const chosen = page.locator(".rank-card[data-checked]");
    await expect(chosen).toHaveCount(2);
    for (const card of await chosen.all()) {
      await expect(card.locator("img")).toBeVisible();
      await expect(card.locator(".rank-card-check")).toBeVisible();
      expect(
        await card
          .locator("img")
          .evaluate(
            (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
          ),
      ).toBe(true);
    }
    // 44 px targets (§9) on every card.
    for (const card of await page.locator(".rank-card").all()) {
      const box = await card.boundingBox();
      if (!box) throw new Error("Missing rank card");
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const sides = page.locator(".rank-goal-card");
    const current = await sides.nth(0).boundingBox(),
      target = await sides.nth(1).boundingBox();
    if (!current || !target) throw new Error("Missing rank sides");
    // Current rank, then target rank (04 §5.2 layout).
    expect(target.y).toBeGreaterThanOrEqual(current.y + current.height);
    // 390: two columns; from 768: five by two.
    const tops = await rankGroup(page, "Starting")
      .locator(".rank-card")
      .evaluateAll((cards) =>
        cards.map((card) => Math.round(card.getBoundingClientRect().top)),
      );
    expect(tops).toHaveLength(10);
    expect(new Set(tops).size).toBe(width >= 768 ? 2 : 5);
    await capture(page, `ranks-${String(width)}`);
    expect(
      (
        await new AxeBuilder({ page })
          .include(".guided-configuration")
          .analyze()
      ).violations,
    ).toEqual([]);
  });
}
test("rank family images, selection and native keyboard work", async ({
  page,
}) => {
  await open(page);
  const current = rankGroup(page, "Starting");
  const cards = current.locator(".rank-card");
  await expect(cards).toHaveCount(10);
  for (const [index, family] of families.entries()) {
    const card = cards.nth(index);
    const image = card.locator("img");
    await expect(card.locator(".rank-card-name")).toHaveText(family);
    await expect(image).toHaveAttribute(
      "src",
      "/artwork/mlbb-ranks/ranks-176-v1.webp",
    );
    // 48 px emblems (04 §5.2): one 48 px cell of the ten-cell sheet each.
    await expect(image).toHaveCSS(
      "transform",
      `matrix(1, 0, 0, 1, ${String(-48 * index)}, 0)`,
    );
    await expect
      .poll(() =>
        image.evaluate(
          (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
        ),
      )
      .toBe(true);
    await current.getByRole("radio", { name: family, exact: true }).check();
    await expect(card).toHaveAttribute("data-checked", "true");
  }
  await capture(page, "immortal");
  await pickRank(page, "Starting", "Epic");
  const epic = current.getByRole("radio", { name: "Epic", exact: true });
  await epic.focus();
  // Native radios: arrow keys move the choice, Tab leaves the group.
  await page.keyboard.press("ArrowRight");
  const legend = current.getByRole("radio", { name: "Legend", exact: true });
  await expect(legend).toBeFocused();
  await expect(legend).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(current.getByLabel("Division", { exact: true })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(current.getByLabel("Division", { exact: true })).toHaveValue(
    "IV",
  );
  await capture(page, "keyboard");
});
test("targets below the current rank show why they cannot be chosen", async ({
  page,
}) => {
  await open(page, 390);
  await pickRank(page, "Starting", "Legend");
  const target = rankGroup(page, "Target");
  for (const family of families.slice(0, 5))
    await expect(
      target.getByRole("radio", { name: new RegExp(`^${family}`) }),
    ).toBeDisabled();
  await expect(
    target.getByText("Pick a rank above your current one"),
  ).toHaveCount(5);
  await capture(page, "disabled-targets");
});
for (const width of [320, 1440]) {
  test(`all rank cards share one decoded image without further requests at ${String(width)}`, async ({
    page,
  }) => {
    let finishImage: () => void = () => {
      throw new Error("Missing delayed image release");
    };
    const delayedImage = new Promise<void>((resolve) => {
      finishImage = resolve;
    });
    let requests = 0;
    await page.route("**/artwork/mlbb-ranks/**", async (route) => {
      requests += 1;
      await delayedImage;
      await route.continue();
    });
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends/boosting/custom`, {
      waitUntil: "domcontentloaded",
    });
    const current = rankGroup(page, "Starting");
    await pickRank(page, "Starting", "Epic");
    await expect(
      current.getByRole("radio", { name: "Epic", exact: true }),
    ).toBeChecked();
    finishImage();
    const images = current.locator(".rank-card img");
    await expect(images).toHaveCount(10);
    for (const image of await images.all())
      await image.evaluate((img: HTMLImageElement) => img.decode());
    const originals = await images.elementHandles();
    expect(requests).toBe(1);
    await page.context().setOffline(true);
    for (const [index, family] of families.entries()) {
      await current.getByRole("radio", { name: family, exact: true }).check();
      const state = await images
        .nth(index)
        .evaluate((img: HTMLImageElement, original) => {
          const parent = img.parentElement;
          if (!parent) throw new Error("Missing image frame");
          const frame = parent.getBoundingClientRect();
          const image = img.getBoundingClientRect();
          return {
            same: img === original,
            ready:
              img.complete &&
              img.naturalWidth === 1760 &&
              img.naturalHeight === 176,
            cell: (frame.left - image.left) / frame.width,
            width: image.width / frame.width,
            height: image.height / frame.height,
            clipped: getComputedStyle(parent).overflow === "hidden",
          };
        }, originals[index]);
      expect(state.same).toBe(true);
      expect(state.ready).toBe(true);
      expect(state.cell).toBeCloseTo(index, 4);
      expect(state.width).toBeCloseTo(10, 4);
      expect(state.height).toBeCloseTo(1, 4);
      expect(state.clipped).toBe(true);
    }
    expect(requests).toBe(1);
  });
}
for (const width of [390, 1440]) {
  test(`server-rendered rank cells work before hydration under production CSP at ${String(width)}`, async ({
    browser,
  }) => {
    // Render the real component, not a client-mounted approximation: CSP blocks
    // style attributes parsed from HTML even when later CSSOM updates would work.
    const { RankEmblem, rankArtwork } = (await server.ssrLoadModule(
      fileURLToPath(
        new URL("../../app/catalog/rank-goal-fields.tsx", import.meta.url),
      ),
    )) as typeof import("../../app/catalog/rank-goal-fields");
    const labels = [
      "Warrior III",
      "Elite I",
      "Master IV",
      "Grandmaster V",
      "Epic V",
      "Legend I",
      "Mythic",
      "Mythical Honor",
      "Mythical Glory",
      "Mythical Immortal",
    ];
    const markup = renderToStaticMarkup(
      createElement(
        "main",
        { className: "fixed-visual" },
        labels.map((label) =>
          createElement(
            "section",
            { key: label, className: "fixed-rank" },
            createElement(RankEmblem, {
              source: rankArtwork("mobile-legends", label),
            }),
            createElement("strong", null, label),
          ),
        ),
      ),
    );
    const css = (
      await Promise.all([
        readFile(
          new URL("../../app/catalog/rank-goal-fields.css", import.meta.url),
          "utf8",
        ),
        readFile(
          new URL("../../app/catalog/package-detail.css", import.meta.url),
          "utf8",
        ),
      ])
    ).join("\n");
    const policy =
      "default-src 'none'; style-src 'self'; img-src 'self'; script-src 'none'; base-uri 'none'";
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width, height: 900 },
    });
    try {
      const page = await context.newPage();
      await page.route(`${origin}/rank-ssr.css`, (route) =>
        route.fulfill({
          contentType: "text/css",
          body: css,
        }),
      );
      await page.route(`${origin}/rank-ssr`, (route) =>
        route.fulfill({
          contentType: "text/html",
          headers: { "Content-Security-Policy": policy },
          body: `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Server rank fixture</title><link rel="stylesheet" href="/rank-ssr.css"></head><body>${markup}</body></html>`,
        }),
      );
      const response = await page.goto(`${origin}/rank-ssr`);
      expect(response?.headers()["content-security-policy"]).toBe(policy);
      await expect(page.locator("[style], style, script")).toHaveCount(0);
      const ranks = page.locator(".fixed-rank");
      await expect(ranks.locator("strong")).toHaveText(labels);
      await expect(ranks.locator("img")).toHaveCount(10);
      for (const [index, image] of (
        await ranks.locator("img").all()
      ).entries()) {
        const geometry = await image.evaluate((img: HTMLImageElement) => {
          const parent = img.parentElement;
          if (!parent) throw new Error("Missing server-rendered rank frame");
          const frame = parent.getBoundingClientRect();
          const picture = img.getBoundingClientRect();
          return {
            ready:
              img.complete &&
              img.naturalWidth === 1760 &&
              img.naturalHeight === 176,
            cell: (frame.left - picture.left) / frame.width,
            width: picture.width / frame.width,
            height: picture.height / frame.height,
            square: frame.width / frame.height,
            clipped: getComputedStyle(parent).overflow === "hidden",
          };
        });
        expect(geometry.ready).toBe(true);
        expect(geometry.cell).toBeCloseTo(index, 4);
        expect(geometry.width).toBeCloseTo(10, 4);
        expect(geometry.height).toBeCloseTo(1, 4);
        expect(geometry.square).toBeCloseTo(1, 4);
        expect(geometry.clipped).toBe(true);
      }
      const folder = process.env.RANK_SHOTS;
      if (folder) {
        await mkdir(folder, { recursive: true });
        await page.screenshot({
          path: path.join(folder, `ssr-rank-csp-${String(width)}.png`),
          fullPage: true,
        });
      }
    } finally {
      await context.close();
    }
  });
}
for (const width of [390, 1440]) {
  test(`fixed package rank images keep their cells and responsive proportions at ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends/packages/epic_to_legend`);
    const ranks = page.locator(".fixed-ranks");
    await expect(ranks).toBeVisible();
    await expect(ranks.locator(".fixed-rank strong")).toHaveText([
      "Epic V",
      "Legend V",
    ]);
    const images = ranks.locator("img");
    await expect(images).toHaveCount(2);
    for (const [index, image] of (await images.all()).entries()) {
      await expect(image).toHaveAttribute(
        "src",
        "/artwork/mlbb-ranks/ranks-176-v1.webp",
      );
      await image.evaluate((img: HTMLImageElement) => img.decode());
      const geometry = await image.evaluate((img: HTMLImageElement) => {
        const parent = img.parentElement;
        if (!parent) throw new Error("Missing fixed rank image frame");
        const frame = parent.getBoundingClientRect();
        const picture = img.getBoundingClientRect();
        return {
          ready: img.complete && img.naturalWidth === 1760,
          cell: (frame.left - picture.left) / frame.width,
          square: frame.width / frame.height,
          frameWidth: frame.width,
          width: picture.width / frame.width,
          height: picture.height / frame.height,
          clipped: getComputedStyle(parent).overflow === "hidden",
        };
      });
      expect(geometry.ready).toBe(true);
      expect(geometry.cell).toBeCloseTo(4 + index, 4);
      expect(geometry.square).toBeCloseTo(1, 4);
      expect(geometry.width).toBeCloseTo(10, 4);
      expect(geometry.height).toBeCloseTo(1, 4);
      // The rank pair sits in the package aperture with 96 px emblems at
      // every width (04 §5.3; the old 3.7 rem phone size is gone).
      expect(geometry.frameWidth).toBeCloseTo(96, 1);
      expect(geometry.clipped).toBe(true);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    const folder = process.env.RANK_SHOTS;
    if (folder) {
      await mkdir(folder, { recursive: true });
      await page.locator(".fixed-visual").screenshot({
        path: path.join(folder, `fixed-package-ranks-${String(width)}.png`),
      });
    }
  });
}
test("failed emblem leaves labels, star bounds and estimates usable", async ({
  page,
}) => {
  await page.route("**/artwork/mlbb-ranks/**", (route) => route.abort());
  await open(page, 390);
  await expect(page.locator(".rank-goal-card img")).toHaveCount(0);
  await expect(
    page.getByRole("complementary", { name: "Selection summary" }),
  ).toContainText("USD 25.00");
  await capture(page, "failed-images");
});
test("large text and invalid stars remain visible without changing answers", async ({
  page,
}) => {
  await open(page, 390);
  await page.addStyleTag({ content: "html {font-size: 200% !important;}" });
  await pickRank(page, "Starting", "Mythical Immortal");
  await stars(page, /Current stars/).fill("3");
  await stars(page, /Target stars/).focus();
  await expect(
    page.getByText("Mythical Immortal has 100 to 10000 stars."),
  ).toBeVisible();
  await stars(page, /Target stars/).scrollIntoViewIfNeeded();
  const label = await stars(page, /Target stars/).evaluate((node) => {
    const label = document.querySelector(`label[for="${node.id}"]`);
    if (!label) throw new Error("Missing target star label");
    const rect = label.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom };
  });
  expect(label.top).toBeGreaterThanOrEqual(0);
  // Clear of the phone action bar while it stays stuck (04 §5.2 "390").
  expect(label.bottom).toBeLessThanOrEqual(await freeBottom(page));
  await expect(stars(page, /Current stars/)).toHaveValue("3");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await capture(page, "large-text-error");
});
for (const width of [390, 1280]) {
  test(`estimate errors and manual review preserve the rank cards at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, width);
    const price = page.getByRole("complementary", {
      name: "Selection summary",
    });
    const current = rankGroup(page, "Starting").getByRole("radio", {
      checked: true,
    });
    const selected = (await current.getAttribute("value")) ?? "";
    await page.getByText("Add a coupon", { exact: true }).click();
    await page.getByRole("textbox", { name: "Coupon code" }).fill("ERROR");
    await expect(price).toContainText("couldn’t calculate an estimate");
    await expect(current).toHaveAttribute("value", selected);
    await capture(page, `error-${String(width)}`);
    await page.getByRole("textbox", { name: "Coupon code" }).fill("MANUAL");
    await expect(price).toContainText("manual price review");
    await expect(current).toHaveAttribute("value", selected);
    await capture(page, `manual-${String(width)}`);
  });
}
test("review and edit keep the same chosen rank without duplicate inputs", async ({
  page,
}) => {
  await open(page, 390);
  const chosen = page
    .locator(".rank-card[data-checked] .rank-card-name")
    .first();
  const family = (await chosen.textContent()) ?? "";
  // The form's own step button; the selection bar repeats "Continue" (04 §5.2).
  await page
    .locator(".configuration-actions")
    .getByRole("button", { name: "Continue", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your boost details", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".rank-goal-card")).toHaveCount(0);
  if (process.env.RANK_SHOTS)
    await page.screenshot({
      path: path.join(process.env.RANK_SHOTS, "review-step.png"),
    });
  await page.getByRole("button", { name: "Edit choices" }).click();
  await expect(
    rankGroup(page, "Starting").getByRole("radio", { checked: true }),
  ).toHaveAccessibleName(family);
  await expect(page.locator(".rank-goal-card")).toHaveCount(2);
  await capture(page, "edit-restored");
});
test("unavailable service keeps artwork and disabled selection controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await isolate(page);
  await page.goto(`${origin}/games/mobile-legends/boosting/custom?paused=1`);
  for (const side of ["Starting", "Target"] as const)
    for (const radio of await rankGroup(page, side).getByRole("radio").all())
      await expect(radio).toBeDisabled();
  await expect(stars(page, /Current stars/)).toBeDisabled();
  await capture(page, "unavailable");
});
test("enlarged keyboard focus keeps its field label visible without manual scrolling", async ({
  page,
}) => {
  await open(page, 390);
  await page.addStyleTag({ content: "html {font-size:200% !important;}" });
  await stars(page, /Current stars/).focus();
  // Tab reaches the checked target card, then the target stars, each in
  // view with its label without manual scrolling.
  const targetCard = rankGroup(page, "Target").getByRole("radio", {
    checked: true,
  });
  const targetStars = stars(page, /Target stars/);
  for (const control of [targetCard, targetStars]) {
    for (let step = 0; step < 6; step += 1) {
      if (await control.evaluate((node) => node === document.activeElement))
        break;
      await page.keyboard.press("Tab");
    }
    await expect(control).toBeFocused();
    const geometry = await control.evaluate((node) => {
      const label =
        document.querySelector(`label[for="${node.id}"]`) ??
        node.closest("label");
      if (!label) throw new Error("Missing focused label");
      const bounds = node.getBoundingClientRect(),
        text = label.getBoundingClientRect();
      return { top: text.top, bottom: bounds.bottom };
    });
    expect(geometry.top).toBeGreaterThanOrEqual(0);
    // Focus scrolls the field clear of the stuck phone bar (04 §5.2 "390").
    expect(geometry.bottom).toBeLessThanOrEqual(await freeBottom(page));
  }
  if (process.env.RANK_SHOTS)
    await page.screenshot({
      path: path.join(process.env.RANK_SHOTS, "keyboard-large-unscrolled.png"),
    });
});
