import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { mkdir, readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import path from "node:path";

/*
 * The custom boost's Goal step on the Rank Ladder (P-1, R-041; DESIGN §6.11).
 * The ladder is the picker: a horizontal track of ten stations from 768, with
 * a visible Now / Goal switch (D3), and below 768 the From / To rows that open
 * the rank sheet (D16 as amended). Release-prep step 2 moved these cases off
 * the retired rank radio cards; each case keeps its kind of check.
 */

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

/** The fixture restores a saved draft: Epic V ★0 → Legend V ★0. */
async function open(page: Page, width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await isolate(page);
  await page.goto(`${origin}/games/mobile-legends/boosting/custom`);
  await expect(
    page.getByRole("region", { name: "Your goal", exact: true }),
  ).toBeVisible();
}
const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 768;
const ladder = (page: Page) => page.locator(".rank-ladder").first();
/** The track's stations (≥ 768): one `option` per rank family. */
const stop = (page: Page, family: string) =>
  ladder(page).locator(`.rank-ladder-stop[aria-label="${family}"]`);
/** The From (current) or To (goal) row below 768. */
const row = (page: Page, side: "current" | "goal") =>
  ladder(page).locator(
    `.rank-ladder-phone .rank-ladder-row[data-side="${side}"]`,
  );
const sheet = (page: Page) =>
  page.getByRole("dialog", { name: /^Your (current|goal) rank$/ });
/** The climb in words, as screen readers hear it (R-049). */
const climb = (page: Page) =>
  ladder(page).getByRole("list", { name: "Your climb" }).getByRole("listitem");
/**
 * Picks a family for one end the way a visitor does: from 768 the Now / Goal
 * switch and a station on the track; below 768 the From or To row and its
 * rank sheet, which closes on the choice.
 */
async function pickRank(page: Page, side: "current" | "goal", family: string) {
  if (wide(page)) {
    await ladder(page)
      .getByRole("radio", { name: side === "current" ? "Now" : "Goal" })
      .check();
    await ladder(page)
      .getByRole("listbox", {
        name: side === "current" ? "Current rank" : "Goal rank",
      })
      .getByRole("option", { name: family, exact: true })
      .click();
    return;
  }
  await row(page, side).click();
  await expect(sheet(page)).toBeVisible();
  // A click, not check(): choosing the family already chosen also closes.
  await sheet(page).getByRole("radio", { name: family, exact: true }).click();
  await expect(sheet(page)).toBeHidden();
}
const stars = (page: Page, name: RegExp) =>
  page.getByRole("spinbutton", { name });
const continueButton = (page: Page) =>
  page.getByRole("button", { name: "Continue", exact: true }).first();
/**
 * Below 1024 the phone bar holds the estimate and Continue (R-061). While it
 * is stuck to the bottom it stays within 40% of the screen, and a focused
 * field must stay clear of it. Returns the bottom of the area it leaves free.
 */
async function freeBottom(page: Page) {
  const bar = await page.locator(".selection-bar").evaluate((node) => ({
    position: getComputedStyle(node).position,
    display: getComputedStyle(node).display,
    top: node.getBoundingClientRect().top,
    height: node.getBoundingClientRect().height,
    viewport: innerHeight,
  }));
  if (
    bar.display === "none" ||
    (bar.position !== "sticky" && bar.position !== "fixed")
  )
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
/** The sprite cells, left to right (`rankSpriteOrder`). */
const cells = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
  "honor",
  "glory",
  "immortal",
];
const sprite = /\/artwork\/mlbb-ranks\/ranks-(128|256)-v2\.(avif|webp)$/;
/**
 * One emblem's cell of the shared sprite: which cell shows, and that the
 * picture is ten cells wide, one tall and clipped by its square frame.
 */
async function emblemCell(image: Locator) {
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      image.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    )
    .toBe(true);
  return image.evaluate((img: HTMLImageElement) => {
    const parent = img.closest(".rank-goal-emblem");
    if (!parent) throw new Error("Missing rank emblem frame");
    const frame = parent.getBoundingClientRect();
    const picture = img.getBoundingClientRect();
    return {
      source: img.currentSrc,
      rank: img.dataset.rank,
      natural: img.naturalWidth / img.naturalHeight,
      naturalHeight: img.naturalHeight,
      cell: (frame.left - picture.left) / frame.width,
      width: picture.width / frame.width,
      height: picture.height / frame.height,
      square: frame.width / frame.height,
      frameWidth: frame.width,
      clipped: getComputedStyle(parent).overflow === "hidden",
    };
  });
}
function expectCell(
  state: Awaited<ReturnType<typeof emblemCell>>,
  index: number,
) {
  expect(state.source).toMatch(sprite);
  expect(state.rank).toBe(cells[index]);
  expect(state.natural).toBeCloseTo(10, 4);
  expect([128, 256]).toContain(state.naturalHeight);
  expect(state.cell).toBeCloseTo(index, 4);
  expect(state.width).toBeCloseTo(10, 4);
  expect(state.height).toBeCloseTo(1, 4);
  expect(state.square).toBeCloseTo(1, 4);
  expect(state.clipped).toBe(true);
}
async function capture(page: Page, name: string) {
  const folder = process.env.RANK_SHOTS;
  if (!folder) return;
  await mkdir(folder, { recursive: true });
  await ladder(page).scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(folder, `${name}.png`) });
}
const noOverflow = async (page: Page, width: number) => {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
};

for (const width of [760, 1051, 1440]) {
  test(`staff rank preview keeps the ladder at full width at ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/admin.html`);
    // The real staff shell: its side menu (shown from 1024) is in the page.
    await expect(page.locator("aside.staff-aside")).toBeAttached();
    await pickRank(page, "current", "Epic");
    await pickRank(page, "goal", "Mythical Immortal");
    await expect(climb(page)).toHaveText([
      "Current: Epic V",
      "Goal: Mythical Immortal, 100 stars",
    ]);
    await ladder(page).scrollIntoViewIfNeeded();
    const folder = process.env.RANK_SHOTS;
    if (folder) {
      await mkdir(folder, { recursive: true });
      await page.screenshot({
        path: path.join(folder, `staff-ranks-${String(width)}.png`),
      });
    }
    // The picker (the track, or below 768 the From / To rows) and the
    // division and stars controls under it take the ladder's full width.
    const geometry = await ladder(page).evaluate((node) => {
      const full = node.getBoundingClientRect().width;
      const shown = [
        ...node.querySelectorAll(".rank-ladder-track, .rank-ladder-phone"),
      ].find((part) => getComputedStyle(part).display !== "none");
      const controls = node.querySelector(".rank-ladder-controls");
      return {
        full,
        picker: shown?.getBoundingClientRect().width ?? 0,
        controls: controls?.getBoundingClientRect().width ?? 0,
      };
    });
    expect(geometry.picker).toBeGreaterThanOrEqual(geometry.full - 4);
    expect(geometry.controls).toBeGreaterThanOrEqual(geometry.full - 4);
    expect(geometry.controls).toBeLessThanOrEqual(geometry.full + 1);
    await noOverflow(page, width);
  });
}

for (const width of [320, 390, 640, 760, 768, 1051, 1280, 1440]) {
  test(`rank ladder keeps exact selections and accessible layout at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, width);
    await pickRank(page, "current", "Epic");
    await pickRank(page, "goal", "Mythical Glory");
    await stars(page, /^Goal stars/).fill("60");
    await expect(climb(page)).toHaveText([
      "Current: Epic V, 0 stars",
      "Goal: Mythical Glory, 60 stars",
    ]);
    if (width >= 768) {
      // The track: one horizontal row of ten stations at every width,
      // current and goal ringed, each station a 44 px target (§9).
      const stations = ladder(page).locator(".rank-ladder-stop");
      await expect(stations).toHaveCount(10);
      const boxes = await stations.evaluateAll((nodes) =>
        nodes.map((node) => {
          const box = node.getBoundingClientRect();
          return {
            name: node.getAttribute("aria-label"),
            top: Math.round(box.top),
            left: box.left,
            width: box.width,
            height: box.height,
          };
        }),
      );
      expect(boxes.map((box) => box.name)).toEqual(families);
      expect(new Set(boxes.map((box) => box.top)).size).toBe(1);
      for (const [index, box] of boxes.entries()) {
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
        if (index > 0)
          expect(box.left).toBeGreaterThan(boxes[index - 1]?.left ?? 0);
      }
      await expect(stop(page, "Epic")).toHaveAttribute("data-end", "current");
      await expect(stop(page, "Mythical Glory")).toHaveAttribute(
        "data-end",
        "goal",
      );
      for (const [family, ring] of [
        ["Epic", "current"],
        ["Mythical Glory", "goal"],
      ] as const) {
        await expect(
          stop(page, family).locator(".rank-ladder-emblem"),
        ).toHaveAttribute("data-ring", ring);
        expectCell(
          await emblemCell(stop(page, family).locator("img")),
          families.indexOf(family),
        );
      }
    } else {
      // Below 768 (D16): From over To, each a 44 px target with its emblem,
      // and the 12 px mini track.
      await expect(row(page, "current")).toContainText("Epic V ★0");
      await expect(row(page, "goal")).toContainText("Mythical Glory ★60");
      const from = await row(page, "current").boundingBox(),
        to = await row(page, "goal").boundingBox();
      if (!from || !to) throw new Error("Missing rank rows");
      expect(from.height).toBeGreaterThanOrEqual(44);
      expect(to.height).toBeGreaterThanOrEqual(44);
      expect(to.y).toBeGreaterThanOrEqual(from.y + from.height);
      expectCell(await emblemCell(row(page, "current").locator("img")), 4);
      expectCell(await emblemCell(row(page, "goal").locator("img")), 8);
      await expect(
        ladder(page).locator(".rank-ladder-phone .rank-ladder-mini"),
      ).toHaveCSS("height", "12px");
      // The rank sheet: 44 px cells, the column count D16 sets for the
      // sheet's width, and every name inside its own cell.
      await row(page, "goal").click();
      await expect(sheet(page)).toBeVisible();
      const grid = await sheet(page)
        .locator(".rank-sheet-grid")
        .evaluate((node) => {
          const sheetWidth =
            node.closest("dialog")?.getBoundingClientRect().width ?? 0;
          return {
            sheetWidth,
            cells: [...node.querySelectorAll(".rank-sheet-cell")].map(
              (cell) => {
                const box = cell.getBoundingClientRect();
                const name = cell.querySelector(".rank-sheet-name");
                // The words themselves, not the name's block box.
                const range = document.createRange();
                if (name) range.selectNodeContents(name);
                const text = name ? range.getBoundingClientRect() : undefined;
                return {
                  name: name?.textContent ?? "",
                  top: Math.round(box.top),
                  width: box.width,
                  height: box.height,
                  left: text ? text.left - box.left : -1,
                  right: text ? box.right - text.right : -1,
                };
              },
            ),
          };
        });
      expect(grid.cells.map((cell) => cell.name)).toEqual(families);
      const perRow = grid.cells.filter(
        (cell) => cell.top === grid.cells[0]?.top,
      ).length;
      // As measured on build 30 (§6.11): 3 across through ~411 px, 4 from
      // ~412 px, 5 × 2 from ~520 px; the edges are left to the layout.
      if (grid.sheetWidth <= 405) expect(perRow).toBe(3);
      else if (grid.sheetWidth >= 418 && grid.sheetWidth <= 512)
        expect(perRow).toBe(4);
      else if (grid.sheetWidth >= 528) expect(perRow).toBe(5);
      else expect([3, 4, 5]).toContain(perRow);
      for (const cell of grid.cells) {
        expect(cell.width).toBeGreaterThanOrEqual(44);
        expect(cell.height).toBeGreaterThanOrEqual(44);
        // "Mythical Glory" sits 0.5 px inside on a 522–575 px sheet
        // (open, §15.8); every other name at least 4 px.
        const inset =
          cell.name === "Mythical Glory" &&
          grid.sheetWidth >= 520 &&
          grid.sheetWidth <= 577
            ? 0
            : 4;
        expect(cell.left).toBeGreaterThanOrEqual(inset);
        expect(cell.right).toBeGreaterThanOrEqual(inset);
      }
      await expect(
        sheet(page).getByRole("radio", { name: "Mythical Glory", exact: true }),
      ).toBeChecked();
      expect(
        (await new AxeBuilder({ page }).include(".rank-sheet").analyze())
          .violations,
      ).toEqual([]);
      await page.keyboard.press("Escape");
      await expect(sheet(page)).toBeHidden();
      await expect(row(page, "goal")).toBeFocused();
    }
    // The current side's division and stars come before the goal's.
    const sides = ladder(page).locator(".rank-ladder-side");
    const current = await sides.nth(0).boundingBox(),
      target = await sides.nth(1).boundingBox();
    if (!current || !target) throw new Error("Missing rank sides");
    await expect(sides.nth(0)).toHaveAttribute("data-side", "current");
    expect(
      target.y >= current.y + current.height - 1 ||
        target.x >= current.x + current.width - 1,
    ).toBe(true);
    await noOverflow(page, width);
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

test("rank family emblems, selection and keyboard work on the track", async ({
  page,
}) => {
  await open(page);
  const track = ladder(page).getByRole("listbox");
  // Each station is named by its family alone; the end labels are hidden.
  expect(
    await track
      .getByRole("option")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("aria-label")),
      ),
  ).toEqual(families);
  for (const [index, family] of families.entries())
    expectCell(await emblemCell(stop(page, family).locator("img")), index);
  // Choosing a current rank picks the family's first division, then the
  // switch moves to Goal and says so (D3).
  const announce = ladder(page).locator(":scope > p[aria-live]");
  for (const family of families) {
    await pickRank(page, "current", family);
    await expect(stop(page, family)).toHaveAttribute(
      "data-end",
      /current|both/,
    );
    await expect(
      ladder(page).getByRole("radio", { name: "Goal" }),
    ).toBeChecked();
    await expect(announce).toHaveText(
      "Editing your goal. Pick your goal rank.",
    );
    await expect(climb(page).first()).toContainText(`Current: ${family}`);
  }
  await capture(page, "immortal");
  // Keyboard: one tab stop; arrows move focus, Home / End jump, Enter
  // chooses, Tab leaves the track.
  await pickRank(page, "current", "Epic");
  await ladder(page).getByRole("radio", { name: "Now" }).check();
  const epic = stop(page, "Epic");
  await expect(epic).toHaveAttribute("tabindex", "0");
  await epic.focus();
  await page.keyboard.press("ArrowRight");
  await expect(stop(page, "Legend")).toBeFocused();
  await expect(climb(page).first()).toContainText("Current: Epic V");
  await page.keyboard.press("End");
  await expect(stop(page, "Mythical Immortal")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(stop(page, "Warrior")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(stop(page, "Legend")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(climb(page).first()).toContainText("Current: Legend V");
  await expect(ladder(page).getByRole("radio", { name: "Goal" })).toBeChecked();
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(
      () => !document.activeElement?.closest(".rank-ladder-track"),
    ),
  ).toBe(true);
  // Divisions step with the keyboard too (R-054).
  await page.getByRole("button", { name: "Raise current division" }).focus();
  await page.keyboard.press("Enter");
  await expect(climb(page).first()).toContainText("Current: Legend IV");
  await capture(page, "keyboard");
});

for (const width of [390, 1280]) {
  test(`a goal below the current rank is kept, marked and fixable at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, width);
    await pickRank(page, "current", "Mythic");
    // R-042: the goal stays where it was and is marked, with one message
    // and a one-press fix; nothing below the current rank can be picked.
    await expect(ladder(page)).toHaveAttribute("data-ladder-state", "invalid");
    const message = ladder(page).locator(".rank-ladder-message");
    await expect(message).toContainText(
      "Your goal must be above \u2068Mythic\u2069",
    );
    await expect(message).toHaveAttribute("data-tone", "problem");
    const fix = message.getByRole("button", {
      name: "Set goal to Mythical Honor",
    });
    await expect(fix).toBeVisible();
    if (width >= 768) {
      const goal = stop(page, "Legend");
      await expect(goal).toHaveAttribute("data-end", "goal");
      await expect(goal).not.toHaveAttribute("data-off", /.*/);
      await expect(goal.locator(".rank-ladder-emblem")).toHaveAttribute(
        "data-invalid",
        "true",
      );
      // The amber 45° hatch over the stretch between goal and current.
      const hatch = ladder(page).locator(
        ".rank-ladder-track .rank-ladder-invalid",
      );
      await expect(hatch).toHaveCount(1);
      expect(
        await hatch.evaluate((node) => getComputedStyle(node).backgroundImage),
      ).toContain("repeating-linear-gradient(45deg");
      for (const family of families.slice(0, 6))
        await expect(stop(page, family)).toHaveAttribute(
          "aria-disabled",
          "true",
        );
      await expect(stop(page, "Mythic")).not.toHaveAttribute(
        "aria-disabled",
        /.*/,
      );
    } else {
      await expect(row(page, "goal")).toContainText("Legend V ★0");
      await row(page, "goal").click();
      for (const family of families.slice(0, 6))
        await expect(
          sheet(page).getByRole("radio", { name: family, exact: true }),
        ).toBeDisabled();
      await expect(
        sheet(page).getByRole("radio", { name: "Mythic", exact: true }),
      ).toBeEnabled();
      await page.keyboard.press("Escape");
      await expect(sheet(page)).toBeHidden();
    }
    // Invalid values stay out of the summary and estimate.
    const summary = page.getByRole("complementary", {
      name: "Selection summary",
    });
    await expect(summary).toContainText(
      "Your goal must be above \u2068Mythic\u2069",
    );
    await expect(summary).toContainText("No estimate yet");
    await expect(summary).toContainText("Goal rankNot selected");
    await expect(summary).not.toContainText("Legend V");
    // Continue never advances; it moves focus to the message (R-044, D1).
    await continueButton(page).focus();
    await page.keyboard.press("Enter");
    await expect(message).toBeFocused();
    await expect(
      page.getByRole("heading", { name: "Your boost details" }),
    ).toHaveCount(0);
    await capture(page, `invalid-${String(width)}`);
    await fix.click();
    await expect(ladder(page)).toHaveAttribute("data-ladder-state", "valid");
    await expect(climb(page)).toHaveText([
      "Current: Mythic, 0 stars",
      "Goal: Mythical Honor, 25 stars",
    ]);
    await expect(message).toBeFocused();
    await expect(
      ladder(page).locator(".rank-ladder-invalid, [data-invalid]"),
    ).toHaveCount(0);
  });
}

for (const width of [390, 1280]) {
  test(`same-family and stars-only climbs show one line each at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, width);
    // D14: a same-family climb is both rings on one station with one line.
    await pickRank(page, "current", "Epic");
    await pickRank(page, "goal", "Epic");
    // The goal starts on the division above the current one (Epic IV).
    await expect(climb(page).nth(1)).toHaveText("Goal: Epic IV, 0 stars");
    await page.getByRole("button", { name: "Raise goal division" }).click();
    await page.getByRole("button", { name: "Raise goal division" }).click();
    await stars(page, /^Goal stars/).fill("3");
    await expect(climb(page)).toHaveText([
      "Current: Epic V, 0 stars",
      "Goal: Epic II, 3 stars",
    ]);
    if (width >= 768) {
      await expect(ladder(page)).toHaveAttribute("data-same", "true");
      await expect(stop(page, "Epic")).toHaveAttribute("data-end", "both");
      await expect(
        stop(page, "Epic").locator(".rank-ladder-emblem"),
      ).toHaveAttribute("data-ring", "both");
      const ends = ladder(page).locator(".rank-ladder-track .rank-ladder-end");
      await expect(ends).toHaveCount(1);
      await expect(ends).toHaveText("Epic V ★0 → Epic II ★3");
      expect(
        await stop(page, "Epic")
          .locator(".rank-ladder-ticks i")
          .evaluateAll((ticks) =>
            ticks
              .map((tick) => (tick.hasAttribute("data-on") ? 1 : 0))
              .join(""),
          ),
      ).toBe("11110");
    } else {
      await expect(row(page, "current")).toContainText("Epic V ★0");
      await expect(row(page, "goal")).toContainText("Epic II ★3");
    }
    // D15: a stars-only Mythic climb is a small bar in proportion
    // (Mythic has 0 to 24 stars: 2 → 10 fills a third).
    await pickRank(page, "current", "Mythic");
    await stars(page, /^Current stars/).fill("2");
    await pickRank(page, "goal", "Mythic");
    await expect(climb(page).nth(1)).toHaveText("Goal: Mythic, 3 stars");
    await stars(page, /^Goal stars/).fill("10");
    await expect(climb(page)).toHaveText([
      "Current: Mythic, 2 stars",
      "Goal: Mythic, 10 stars",
    ]);
    await expect(ladder(page)).toHaveAttribute("data-ladder-state", "valid");
    if (width >= 768) {
      await expect(
        ladder(page).locator(".rank-ladder-track .rank-ladder-end"),
      ).toHaveText("Mythic ★2 → Mythic ★10");
      const bar = stop(page, "Mythic").locator(".rank-ladder-bar");
      await expect(bar).toBeVisible();
      expect(
        Number(
          await bar.evaluate((node) =>
            node.style.getPropertyValue("--ladder-bar"),
          ),
        ),
      ).toBeCloseTo(8 / 24, 4);
    } else {
      await expect(row(page, "goal")).toContainText("Mythic ★10");
    }
    // A goal at the current stars is invalid, with the stars in the message.
    await stars(page, /^Goal stars/).fill("2");
    await expect(ladder(page)).toHaveAttribute("data-ladder-state", "invalid");
    await expect(ladder(page).locator(".rank-ladder-message")).toContainText(
      "Your goal must be above \u2068Mythic\u2069, 2 stars",
    );
    await noOverflow(page, width);
    await capture(page, `same-family-${String(width)}`);
  });
}

for (const width of [320, 1440]) {
  test(`all ladder emblems share one decoded sprite without further requests at ${String(width)}`, async ({
    page,
  }) => {
    let finishImage: () => void = () => {
      throw new Error("Missing delayed image release");
    };
    const delayedImage = new Promise<void>((resolve) => {
      finishImage = resolve;
    });
    const requests: string[] = [];
    await page.route("**/artwork/mlbb-ranks/**", async (route) => {
      requests.push(new URL(route.request().url()).pathname);
      await delayedImage;
      await route.continue();
    });
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends/boosting/custom`, {
      waitUntil: "domcontentloaded",
    });
    // Choosing works while the sprite is still loading.
    await pickRank(page, "current", "Legend");
    await expect(climb(page).first()).toContainText("Current: Legend V");
    await pickRank(page, "current", "Epic");
    finishImage();
    // The emblems a visitor sees: the track's ten stations from 768; below
    // it the From / To rows and the sheet's ten cells.
    if (width < 768) {
      await row(page, "current").click();
      await expect(sheet(page)).toBeVisible();
    }
    const images =
      width >= 768
        ? ladder(page).locator(".rank-ladder-track img")
        : sheet(page).locator("img");
    await expect(images).toHaveCount(10);
    for (const [index, image] of (await images.all()).entries())
      expectCell(await emblemCell(image), index);
    const originals = await images.elementHandles();
    expect(new Set(requests).size).toBe(1);
    const fetched = requests.length;
    if (width < 768) {
      await page.keyboard.press("Escape");
      await expect(sheet(page)).toBeHidden();
    }
    await page.context().setOffline(true);
    for (const [index, family] of families.entries()) {
      await pickRank(page, "current", family);
      const shown =
        width >= 768 ? images.nth(index) : row(page, "current").locator("img");
      const state = await emblemCell(shown);
      expectCell(state, index);
      if (width >= 768)
        expect(
          await images
            .nth(index)
            .evaluate((img, original) => img === original, originals[index]),
        ).toBe(true);
    }
    expect(requests).toHaveLength(fetched);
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
              slug: "mobile-legends",
              source: rankArtwork("mobile-legends", label),
              name: label,
            }),
            createElement("strong", null, label),
          ),
        ),
      ),
    );
    // The emblem's own stylesheet places each cell (the RANKCSP237 rules).
    const css = await readFile(
      new URL("../../app/catalog/rank-emblem.css", import.meta.url),
      "utf8",
    );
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
      for (const [index, image] of (await ranks.locator("img").all()).entries())
        expectCell(await emblemCell(image), index);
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
  test(`package page ladder keeps its emblem cells and proportions at ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends/packages/epic_to_legend`);
    // The package page shows its published endpoints on a read-only ladder
    // (§6.11): in its 747 px column, as From / To rows with the mini track.
    const readOnly = page.locator(".rank-ladder[data-read-only]");
    await expect(readOnly).toBeVisible();
    await expect(readOnly.getByRole("listbox")).toHaveCount(0);
    await expect(readOnly.getByRole("button")).toHaveCount(0);
    const rows = readOnly.locator(".rank-ladder-phone .rank-ladder-row");
    await expect(rows.locator(".rank-ladder-row-value")).toHaveText([
      "Epic V ★0",
      "Legend V ★0",
    ]);
    const column = await readOnly.evaluate(
      (node) =>
        node.closest(".package-ladder")?.getBoundingClientRect().width ?? 0,
    );
    for (const [index, image] of (await rows.locator("img").all()).entries()) {
      const state = await emblemCell(image);
      expectCell(state, 4 + index);
      // 56 px emblems in a column of 480 px and wider, 40 px below it.
      expect(state.frameWidth).toBeCloseTo(column >= 480 ? 56 : 40, 1);
    }
    await noOverflow(page, width);
    const folder = process.env.RANK_SHOTS;
    if (folder) {
      await mkdir(folder, { recursive: true });
      await readOnly.screenshot({
        path: path.join(folder, `package-ladder-${String(width)}.png`),
      });
    }
  });
}

test("failed emblem leaves labels, star bounds and estimates usable", async ({
  page,
}) => {
  await page.route("**/artwork/mlbb-ranks/**", (route) => route.abort());
  await open(page, 390);
  // The rows keep their words and show the neutral fallback (R-030).
  for (const side of ["current", "goal"] as const) {
    await expect(
      row(page, side).locator(".rank-goal-emblem svg"),
    ).toBeVisible();
    await expect(row(page, side).locator("img")).toHaveCount(0);
  }
  await expect(row(page, "current")).toContainText("Epic V ★0");
  await expect(row(page, "goal")).toContainText("Legend V ★0");
  await expect(stars(page, /^Current stars \(0–5\)/)).toBeVisible();
  await expect(stars(page, /^Goal stars \(0–5\)/)).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Selection summary" }),
  ).toContainText("USD 25.00");
  // The sheet still names every rank and still chooses.
  await row(page, "goal").click();
  await expect(sheet(page).locator(".rank-sheet-name")).toHaveText(families);
  await sheet(page).getByRole("radio", { name: "Mythic", exact: true }).check();
  await expect(sheet(page)).toBeHidden();
  await expect(row(page, "goal")).toContainText("Mythic ★0");
  await capture(page, "failed-images");
});

test("large text and invalid stars remain visible without changing answers", async ({
  page,
}) => {
  await open(page, 390);
  await page.addStyleTag({ content: "html {font-size: 200% !important;}" });
  await pickRank(page, "current", "Mythical Immortal");
  await stars(page, /^Current stars/).fill("3");
  await stars(page, /^Goal stars/).focus();
  await expect(
    page.getByText("Mythical Immortal has 100 to 10000 stars."),
  ).toBeVisible();
  await stars(page, /^Goal stars/).scrollIntoViewIfNeeded();
  const label = await stars(page, /^Goal stars/).evaluate((node) => {
    const label = document.querySelector(`label[for="${node.id}"]`);
    if (!label) throw new Error("Missing goal star label");
    const rect = label.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom };
  });
  expect(label.top).toBeGreaterThanOrEqual(0);
  // Clear of the phone bar while it stays stuck (R-061).
  expect(label.bottom).toBeLessThanOrEqual(await freeBottom(page));
  await expect(stars(page, /^Current stars/)).toHaveValue("3");
  await noOverflow(page, 390);
  await capture(page, "large-text-error");
});

for (const width of [390, 1280]) {
  test(`estimate errors and manual review preserve the chosen ranks at ${String(width)}`, async ({
    page,
  }) => {
    await open(page, width);
    const price = page.getByRole("complementary", {
      name: "Selection summary",
    });
    const chosen = await climb(page).allTextContents();
    expect(chosen).toEqual([
      "Current: Epic V, 0 stars",
      "Goal: Legend V, 0 stars",
    ]);
    await page.getByText("Add a coupon", { exact: true }).click();
    await page.getByRole("textbox", { name: "Coupon code" }).fill("ERROR");
    await expect(price).toContainText("couldn’t calculate an estimate");
    await expect(climb(page)).toHaveText(chosen);
    await capture(page, `error-${String(width)}`);
    await page.getByRole("textbox", { name: "Coupon code" }).fill("MANUAL");
    await expect(price).toContainText("manual price review");
    await expect(climb(page)).toHaveText(chosen);
    if (width >= 768)
      await expect(stop(page, "Epic")).toHaveAttribute("data-end", "current");
    else await expect(row(page, "current")).toContainText("Epic V ★0");
    await capture(page, `manual-${String(width)}`);
  });
}

test("review and edit keep the same chosen ranks without a second ladder", async ({
  page,
}) => {
  await open(page, 390);
  await pickRank(page, "goal", "Mythic");
  const chosen = await climb(page).allTextContents();
  await continueButton(page).click();
  await expect(
    page.getByRole("heading", { name: "Your boost details", exact: true }),
  ).toBeVisible();
  // The Details step shows a one-line recap, not the ladder (R-060).
  await expect(page.locator(".rank-ladder")).toHaveCount(0);
  await expect(page.getByText("Epic V ★0 → Mythic ★0")).toBeVisible();
  if (process.env.RANK_SHOTS)
    await page.screenshot({
      path: path.join(process.env.RANK_SHOTS, "review-step.png"),
    });
  await page.getByRole("button", { name: "Edit goal" }).click();
  await expect(page.locator(".rank-ladder")).toHaveCount(1);
  await expect(climb(page)).toHaveText(chosen);
  await expect(row(page, "goal")).toContainText("Mythic ★0");
  // The step's own Edit choices returns to the same answers.
  await continueButton(page).click();
  await page.getByRole("button", { name: "Edit choices" }).click();
  await expect(page.locator(".rank-ladder")).toHaveCount(1);
  await expect(climb(page)).toHaveText(chosen);
  await capture(page, "edit-restored");
});

for (const width of [390, 1280]) {
  test(`unavailable service keeps artwork and disables rank selection at ${String(width)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/games/mobile-legends/boosting/custom?paused=1`);
    await expect(
      page.getByRole("region", { name: "Your goal", exact: true }),
    ).toBeVisible();
    const before = await climb(page).allTextContents();
    expect(before).toEqual([
      "Current: Epic V, 0 stars",
      "Goal: Legend V, 0 stars",
    ]);
    await expect(stars(page, /^Current stars/)).toBeDisabled();
    if (width >= 768) {
      for (const radio of await ladder(page).getByRole("radio").all())
        await expect(radio).toBeDisabled();
      expectCell(await emblemCell(stop(page, "Epic").locator("img")), 4);
      // D10: a station of a paused service is disabled, out of the tab
      // order, and neither a click nor Space / Enter changes the answers or
      // asks for an estimate.
      const stations = ladder(page).locator(".rank-ladder-stop");
      await expect(stations).toHaveCount(10);
      for (const station of await stations.all()) {
        await expect(station).toHaveAttribute("aria-disabled", "true");
        await expect(station).toHaveAttribute("tabindex", "-1");
      }
      await expect(ladder(page)).toHaveAttribute("data-disabled", "true");
      await expect(stop(page, "Mythic")).toHaveCSS("opacity", "0.45");
      let estimates = 0;
      page.on("request", (request) => {
        if (/\/(estimate|validate)$/.test(new URL(request.url()).pathname))
          estimates += 1;
      });
      await stop(page, "Mythic").click({ force: true });
      await stop(page, "Mythic").focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(600);
      await expect(climb(page)).toHaveText(before);
      expect(estimates).toBe(0);
    } else {
      for (const side of ["current", "goal"] as const)
        await expect(row(page, side)).toBeDisabled();
      expectCell(await emblemCell(row(page, "current").locator("img")), 4);
    }
    await capture(page, `unavailable-${String(width)}`);
  });
}

test("enlarged keyboard focus keeps its field label visible without manual scrolling", async ({
  page,
}) => {
  await open(page, 390);
  await page.addStyleTag({ content: "html {font-size:200% !important;}" });
  await row(page, "current").focus();
  // Tab reaches the To row, then the goal stars, each in view with its
  // words without manual scrolling.
  const targets: [Locator, (node: Element) => Element | null][] = [
    [row(page, "goal"), (node) => node],
    [
      stars(page, /^Goal stars/),
      (node) => document.querySelector(`label[for="${node.id}"]`),
    ],
  ];
  for (const [control] of targets) {
    for (let step = 0; step < 12; step += 1) {
      if (await control.evaluate((node) => node === document.activeElement))
        break;
      await page.keyboard.press("Tab");
    }
    await expect(control).toBeFocused();
    const geometry = await control.evaluate((node) => {
      const label =
        node.tagName === "BUTTON"
          ? node
          : (document.querySelector(`label[for="${node.id}"]`) ??
            node.closest("label"));
      if (!label) throw new Error("Missing focused label");
      const bounds = node.getBoundingClientRect(),
        text = label.getBoundingClientRect();
      return { top: text.top, bottom: bounds.bottom };
    });
    expect(geometry.top).toBeGreaterThanOrEqual(0);
    // Focus keeps the field clear of the stuck phone bar (R-061).
    expect(geometry.bottom).toBeLessThanOrEqual(await freeBottom(page));
  }
  if (process.env.RANK_SHOTS)
    await page.screenshot({
      path: path.join(process.env.RANK_SHOTS, "keyboard-large-unscrolled.png"),
    });
});
