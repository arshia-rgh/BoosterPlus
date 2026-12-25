import { expect, test, type Page } from "@playwright/test";
import { offerColumns, offerPriceProblems } from "./offer-price-layout";
import AxeBuilder from "@axe-core/playwright";
import { createServer, type ViteDevServer } from "vite";
import { fileURLToPath } from "node:url";
import { clipped } from "./home-page";

// Card #559: the climb band, a closed game's hero and the offer plates on
// the real homepage with a synthetic catalog (tests/fixtures/home). The
// browser environment publishes no game with a rank progression, so these
// flows cannot be reached there; home.spec.ts covers the rest on the real
// server. Every price here is synthetic.
let server: ViteDevServer;
let origin: string;
test.beforeAll(async () => {
  server = await createServer({
    configFile: false,
    envDir: false,
    // Own dependency cache per worker: a shared optimizer would reload
    // other specs' pages mid-test.
    cacheDir: fileURLToPath(
      new URL(
        `../../node_modules/.vite-home-${process.env.TEST_WORKER_INDEX ?? "0"}`,
        import.meta.url,
      ),
    ),
    root: fileURLToPath(new URL("../fixtures/home", import.meta.url)),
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
    throw new Error("Missing fixture server address");
  origin = `http://127.0.0.1:${String(address.port)}`;
});
test.afterAll(async () => {
  await server.close();
});

const HOUR = 3_600_000;
function offer(fields: Record<string, unknown>) {
  return {
    key: "climb",
    title: "Grandmaster to Mythical Glory",
    description: "",
    service: "boost",
    target: "package",
    package: "epic_to_legend",
    variant: "standard",
    release_id: "release-1",
    currency: "USD",
    amount_minor: "4990",
    starts_at: new Date(Date.now() - HOUR).toISOString(),
    priority: 4,
    indicative: false,
    ...fields,
  };
}
type EstimateRequest = {
  release_id: string;
  service: string;
  answers: Record<string, unknown>;
};
/** Answers every API read; returns the estimate requests as they come. */
async function isolate(page: Page, longAmount?: string) {
  const estimates: EstimateRequest[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const send = (json: unknown, status = 200) =>
      route.fulfill({ status, json });
    if (path.endsWith("/session"))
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
    if (path.endsWith("/discovery"))
      return send({
        game_id: "game-mobile-legends",
        release_id: "release-1",
        capabilities: ["boost", "accounts", "shop", "news"].map((service) => ({
          service,
          state: "active",
          description: "",
          reason: "",
        })),
        // The longest plate faces: a rank pair, an account rank with skins
        // and a shop title that wraps.
        promotions: [
          offer({
            original_minor: "5990",
            ...(longAmount && {
              amount_minor: longAmount,
              original_minor: undefined,
            }),
            remaining: 3,
            rank_route: {
              from: { rank: "option_10", label: "Grandmaster V" },
              to: { rank: "option_27", label: "Mythical Glory" },
            },
          }),
          offer({
            key: "account",
            title: "Mythical Immortal account with every season skin",
            service: "accounts",
            target: "account",
            package: undefined,
            variant: undefined,
            listing_id: "listing-1",
            account_rank: "Mythical Immortal",
            skin_count: 412,
            priority: 3,
          }),
          offer({
            key: "shop",
            title: "Weekly Diamond Pass bundle with a long reviewed title",
            service: "shop",
            target: "shop",
            package: undefined,
            variant: undefined,
            product_id: "00000000-0000-4000-8000-000000000001",
            quantity: 2,
            priority: 2,
          }),
          offer({
            key: "plain",
            title: "Legend to Mythic",
            package: "legend_to_mythic",
            priority: 1,
          }),
        ],
        metrics: [],
      });
    if (request.method() === "POST" && path.endsWith("/estimate")) {
      const input = request.postDataJSON() as EstimateRequest;
      estimates.push(input);
      // Synthetic: the figure follows the goal, so a new goal shows anew.
      const amount = String(1000 + 100 * estimates.length);
      return send({
        release_id: input.release_id,
        version: 1,
        evaluator: "pricing-v1",
        expires_at: new Date(Date.now() + 900_000).toISOString(),
        outcome: "estimated",
        currency: "USD",
        amount_minor: amount,
        answers: input.answers,
        lines: [
          { key: "climb", label: "Synthetic climb", amount_minor: amount },
        ],
        issues: [],
      });
    }
    if (request.method() === "POST" && path.endsWith("/validate"))
      return send({
        answers: (request.postDataJSON() as EstimateRequest).answers,
        issues: [],
      });
    if (path.endsWith("/accounts") || path.endsWith("/shop"))
      return send({ items: [], next: "" });
    return send({ code: "not_found" }, 404);
  });
  return estimates;
}

const climb = (page: Page) =>
  page.getByRole("region", { name: "See a climb before you build it" });

test("Now and Goal pick the climb, and Build this climb carries it to the configurator", async ({
  page,
}) => {
  const estimates = await isolate(page);
  await page.goto(`${origin}/`);
  const band = climb(page);
  const now = band.getByRole("button", { name: "Now", exact: true });
  const goal = band.getByRole("button", { name: "Goal", exact: true });
  const tiles = band.locator(".home-rank");
  // The board's example climb, with Goal chosen.
  await expect(goal).toHaveAttribute("aria-pressed", "true");
  await expect(tiles.nth(2)).toHaveAttribute("data-mark", "now");
  await expect(tiles.nth(5)).toHaveAttribute("data-mark", "goal");
  const summary = band.locator(".home-summary");
  await expect(summary).toContainText("Priced in the next step");
  await now.click();
  await expect(now).toHaveAttribute("aria-pressed", "true");
  await expect(band.getByText("Tap your current rank.")).toBeVisible();
  // The top rank cannot be the current one.
  await expect(tiles.last()).toHaveAttribute("data-off", "true");
  await tiles.nth(1).click();
  // Choosing the current rank moves on to the goal.
  await expect(goal).toHaveAttribute("aria-pressed", "true");
  await expect(tiles.nth(1)).toHaveAttribute("data-mark", "now");
  await expect(tiles.nth(1).getByRole("radio")).toBeDisabled();
  await expect(tiles.nth(0).getByRole("radio")).toBeDisabled();
  await tiles.nth(4).click();
  await expect(tiles.nth(4)).toHaveAttribute("data-mark", "goal");
  await expect(tiles.nth(2)).toHaveAttribute("data-mark", "span");
  await expect(tiles.nth(3)).toHaveAttribute("data-mark", "span");
  const from =
    (await tiles.nth(1).locator(".home-rank-name").textContent()) ?? "";
  const to =
    (await tiles.nth(4).locator(".home-rank-name").textContent()) ?? "";
  expect(from).not.toBe("");
  await expect(summary.locator(".home-summary-end").first()).toContainText(
    from,
  );
  await expect(summary.locator(".home-summary-end[data-goal]")).toContainText(
    to,
  );
  const build = band.getByRole("link", { name: "Build this climb" });
  const href = await build.getAttribute("href");
  expect(href).toMatch(/^\/games\/mobile-legends\/boosting\/[^/]+$/);
  // The hero's primary goes to the same configurator.
  await expect(
    page.locator("section.home-hero").getByRole("link", {
      name: "Build a climb",
    }),
  ).toHaveAttribute("href", href ?? "");
  await build.click();
  await expect(page).toHaveURL(`${origin}${href ?? ""}`);
  // catalog/climb-choice.ts: the visitor's own pair, not the example.
  const notice = page.getByText(/^We filled in /);
  await expect(notice).toContainText(from);
  await expect(notice).toContainText(to);
  await expect(notice).toContainText("Change anything below.");
  await expect(notice).not.toContainText("example");
  // Without defaults for every other input the home asks for no price.
  expect(estimates).toEqual([]);
});

test("the climb asks for an estimate when the ranks alone price it, and shows each figure", async ({
  page,
}) => {
  const estimates = await isolate(page);
  await page.goto(`${origin}/?priced`);
  const band = climb(page);
  const tiles = band.locator(".home-rank");
  await expect(tiles).toHaveCount(10);
  const keys = await tiles
    .locator("input")
    .evaluateAll((inputs) =>
      inputs.map((input) => (input as HTMLInputElement).value),
    );
  // One request after the debounce, for the example climb.
  await expect.poll(() => estimates.length).toBe(1);
  expect(estimates[0]).toMatchObject({
    release_id: "release-1",
    service: "rank_boost",
    answers: { from_rank: keys[2], to_rank: keys[5] },
  });
  const money = band.locator(".home-summary .home-money");
  await expect(money).toContainText("11.00");
  await tiles.nth(7).click();
  await expect.poll(() => estimates.length).toBe(2);
  expect(estimates[1]?.answers).toMatchObject({
    from_rank: keys[2],
    to_rank: keys[7],
  });
  await expect(money).toContainText("12.00");
  await expect(
    band.getByText(
      "Not reserved. Price and availability are confirmed when you continue.",
    ),
  ).toBeVisible();
});

test("the rail switches to a game that is not open yet, and the hero and ranks say so", async ({
  page,
}) => {
  await isolate(page);
  await page.goto(`${origin}/`);
  const hero = page.locator("section.home-hero");
  const rail = hero.getByRole("navigation", {
    name: "Choose a game",
    exact: true,
  });
  const dota = rail.getByRole("link", { name: /Dota 2/ });
  await expect(dota).toContainText("Not open yet");
  await dota.click();
  await expect(page).toHaveURL(`${origin}/?game=dota-2`);
  await expect(hero).toHaveAttribute("data-game", "dota-2");
  await expect(dota).toHaveAttribute("aria-current", "true");
  await expect(hero.getByRole("heading", { level: 1 })).toContainText("Dota 2");
  await expect(hero.locator(".ui-note")).toContainText(
    "Dota 2 is not open yet. Mobile Legends is open now.",
  );
  await expect(hero.locator(".home-actions")).toHaveCount(0);
  // Card #548: the ranks greyed, nothing to order.
  const band = climb(page);
  const ranks = band.getByRole("group", { name: "Dota 2 ranks" });
  await expect(ranks).toHaveAttribute("disabled", "");
  await expect(ranks.getByRole("radio")).toHaveCount(8);
  for (const radio of await ranks.getByRole("radio").all())
    await expect(radio).toBeDisabled();
  await expect(
    band.getByRole("button", { name: "Build this climb" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("region", { name: "Featured offers" }),
  ).toHaveCount(0);
  await rail.getByRole("link", { name: /Mobile Legends/ }).click();
  await expect(page).toHaveURL(`${origin}/`);
  await expect(hero).toHaveAttribute("data-game", "mobile-legends");
});

// #1038: the picked offers' amounts never break and the new price keeps
// the card's last line, in every language, from 320 px up.
for (const lang of ["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"] as const)
  test(`picked offers keep whole amounts in ${lang}`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await isolate(page);
    for (const width of [320, 360, 390, 430, 768, 1440] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${origin}/?lang=${lang}`);
      await expect(page.locator(".home-offer")).toHaveCount(4);
      await page.locator(".home-offers").screenshot({
        path: info.outputPath(`offer-prices-${lang}-${String(width)}.png`),
      });
      expect(
        await offerPriceProblems(page, "home"),
        `${String(width)} px`,
      ).toEqual([]);
      const drawn = width < 1024 ? 2 : 4;
      const { columns } = await offerColumns(page, ".home-offers", drawn);
      expect(columns).toBe(drawn);
    }
  });

// #1038: with 200% text the offers drop columns, down to one, so a whole
// amount stays inside its card; the drawn columns return at normal size.
for (const width of [320, 390, 768, 1024, 1440] as const)
  test(`picked offers fit enlarged text at ${String(width)}px`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await isolate(page);
    await page.goto(`${origin}/?lang=ar`);
    await expect(page.locator(".home-offer")).toHaveCount(4);
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    expect(await offerPriceProblems(page, "home")).toEqual([]);
    const { columns, expected } = await offerColumns(
      page,
      ".home-offers",
      width < 1024 ? 2 : 4,
    );
    expect(columns).toBe(expected);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });

// #1038, DESIGN §12: an amount wider than a full-width card breaks between
// currency and number, never inside the number, and is never cut off; in
// Russian, whose formatter joins them with a no-break space, too.
test("an amount too wide for one column breaks only at the currency", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 900 });
  await isolate(page, "12345678999");
  await page.goto(`${origin}/?lang=ru`);
  await expect(page.locator(".home-offer")).toHaveCount(4);
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  expect(await offerPriceProblems(page, "home", true)).toEqual([]);
  // It really is too wide: two lines, currency and number.
  const lines = await page
    .locator(".home-amount", { hasText: /123.456.789/ })
    .first()
    .evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return new Set(
        [...range.getClientRects()]
          .filter((rect) => rect.width > 0)
          .map((rect) => Math.round(rect.top)),
      ).size;
    });
  expect(lines).toBe(2);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

// Card #559: the ladder and the offer plates keep every word whole, nothing
// widens the page, and axe finds nothing, at the canvas widths and in Arabic.
for (const lang of ["en", "ar"] as const)
  // 1120 and 1290: the narrowest tiles just before and after the summary
  // moves beside the ladder (F-12).
  for (const width of [390, 768, 1120, 1290, 1440] as const)
    test(`the climb band and offer plates stay whole at ${String(width)}px (${lang})`, async ({
      page,
    }, info) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 900 });
      await isolate(page);
      await page.goto(`${origin}/?lang=${lang}`);
      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        lang === "ar" ? "rtl" : "ltr",
      );
      await expect(page.locator(".home-offer")).toHaveCount(4);
      await expect(page.locator(".home-rank")).toHaveCount(10);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      // Screenshots first, so a failure below still leaves the evidence.
      await page.locator(".home-climb").screenshot({
        path: info.outputPath(`home-climb-${lang}-${String(width)}.png`),
      });
      await page.locator(".home-offers").screenshot({
        path: info.outputPath(`home-offers-${lang}-${String(width)}.png`),
      });
      expect(
        await clipped(page, ".home-ladder, .home-summary, .home-offer"),
      ).toEqual([]);
      // F-12: a rank name stays inside its tile and breaks only between words.
      expect(
        await page.locator(".home-rank").evaluateAll((tiles) =>
          tiles.flatMap((tile) => {
            const name = tile.querySelector(".home-rank-name");
            if (!name) return [];
            const range = document.createRange();
            range.selectNodeContents(name);
            const lines = [...range.getClientRects()];
            const box = tile.getBoundingClientRect();
            const words = name.textContent.trim().split(/\s+/).length;
            const rows = new Set(lines.map((line) => Math.round(line.top)));
            return lines.some(
              (line) =>
                line.left < box.left - 0.5 || line.right > box.right + 0.5,
            ) || rows.size > words
              ? [name.textContent]
              : [];
          }),
        ),
      ).toEqual([]);
      // The tiles stay put when the mode changes (the hint never re-wraps).
      const top = () =>
        page
          .locator(".home-ladder-tiles")
          .evaluate(
            (tiles) =>
              tiles.getBoundingClientRect().top -
              (tiles.closest(".home-ladder")?.getBoundingClientRect().top ?? 0),
          );
      const before = await top();
      await page.locator(".home-ladder-head button").first().click();
      expect(await top()).toBe(before);
      await page.locator(".home-ladder-head button").last().click();
      expect(await top()).toBe(before);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    });

// Card #810: a long word must never widen the portal, and Pause with it, past
// the screen. Dota 2 is not open here, so its state label is the longest one.
for (const lang of ["en", "ar", "ru", "ja"] as const)
  test(`the hero and ladder fit phones and enlarged text (${lang})`, async ({
    page,
    browserName,
  }) => {
    await isolate(page);
    for (const game of ["mobile-legends", "dota-2"]) {
      await page.goto(`${origin}/?lang=${lang}&game=${game}`);
      await expect(page.locator("#home-title")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      const normal = new Map<number, number>();
      for (const [width, size] of [
        [320, "100%"],
        [352, "100%"],
        [360, "100%"],
        [375, "100%"],
        [384, "100%"],
        [390, "100%"],
        [768, "100%"],
        [768, "130%"],
        [768, "175%"],
        [360, "130%"],
        [390, "150%"],
        [1440, "130%"],
        [320, "200%"],
        [390, "200%"],
        [768, "200%"],
      ] as const) {
        await page.setViewportSize({ width, height: 900 });
        const checkWords =
          lang === "ja"
            ? size === "100%" && browserName === "chromium"
            : size !== "200%";
        const problems = await page.evaluate(
          ({ fontSize, checkWords }) => {
            document.documentElement.style.fontSize = fontSize;
            const issues: string[] = [];
            // The layout viewport itself: a phone's innerWidth grows with an
            // overflowing page and would hide it.
            const edge = document.documentElement.clientWidth;
            if (document.documentElement.scrollWidth > edge + 1)
              issues.push("Page overflows viewport");
            const find = (selector: string) => {
              const node = document.querySelector(selector);
              if (!node) throw new Error(`Missing ${selector}`);
              return node;
            };
            const words = (selector: string) => {
              const range = document.createRange();
              range.selectNodeContents(find(selector));
              return range.getBoundingClientRect();
            };
            const title = words("#home-title");
            const state = words(".home-hero-state");
            const pause = find(".home-pause").getBoundingClientRect();
            for (const [name, rect] of Object.entries({ title, pause }))
              if (rect.left < -1 || rect.right > edge + 1)
                issues.push(`${name} leaves the screen`);
            if (
              Math.min(state.right, pause.right) >
                Math.max(state.left, pause.left) &&
              Math.min(state.bottom, pause.bottom) >
                Math.max(state.top, pause.top)
            )
              issues.push("Pause covers the state");
            // Whole words below 200%. Japanese has no spaces: there a run of
            // katakana ("アイテム") stays whole at normal text size, in Chromium
            // only: WebKit may break a line between any two katakana.
            const ja = document.documentElement.lang === "ja";
            if (checkWords) {
              const words = ja ? /[ァ-ヶー]+/gu : /[\p{L}\p{N}]+/gu;
              const range = document.createRange();
              const walk = document.createTreeWalker(find("#home-title"), 4);
              while (walk.nextNode()) {
                const text = walk.currentNode.textContent ?? "";
                for (const word of text.matchAll(words)) {
                  range.setStart(walk.currentNode, word.index);
                  range.setEnd(walk.currentNode, word.index + word[0].length);
                  const lines = [...range.getClientRects()].map((r) => r.top);
                  if (Math.max(...lines) - Math.min(...lines) > 5)
                    issues.push(`"${word[0]}" is split`);
                }
              }
            }
            return issues;
          },
          { fontSize: size, checkWords },
        );
        expect(problems, `${game} ${String(width)}px ${size}`).toEqual([]);
        // The approved size holds wherever the longest word fits it, and
        // larger text never makes the headline smaller.
        const fontSize = await page
          .locator("#home-title")
          .evaluate((title) => parseFloat(getComputedStyle(title).fontSize));
        const approved = width < 768 ? 36 : 72;
        if (size !== "100%")
          expect(
            fontSize,
            `${game} ${String(width)}px ${size}`,
          ).toBeGreaterThan((normal.get(width) ?? approved) - 0.1);
        else {
          normal.set(width, fontSize);
          if (width >= { en: 320, ar: 320, ru: 375, ja: 390 }[lang])
            expect(fontSize).toBe(approved);
        }
      }
    }
  });

// Card #810: with no game to show, the headline stands outside the portal; a
// game without a short name shows its full name, which wraps.
test("the headline keeps its size without a game and wraps a full game name", async ({
  page,
}) => {
  await isolate(page);
  const title = page.locator("#home-title");
  for (const lang of ["en", "ar", "ru", "ja"]) {
    await page.goto(`${origin}/?lang=${lang}&games=none`);
    for (const [width, size] of [
      [390, 36],
      [1440, 72],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await expect(title).toHaveCSS("font-size", `${String(size)}px`);
    }
    await page.goto(`${origin}/?lang=${lang}&games=new`);
    for (const [width, size] of [
      [320, "100%"],
      [390, "150%"],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      const outside = await title.evaluate((heading, value) => {
        document.documentElement.style.fontSize = value;
        const portal = heading.closest(".home-portal")?.getBoundingClientRect();
        const name = heading.querySelector("bdi")?.getBoundingClientRect();
        if (!portal || !name) return "no portal or name";
        return name.left < portal.left || name.right > portal.right;
      }, size);
      expect(outside, `${lang} ${String(width)}px ${size}`).toBe(false);
    }
  }
});

// The footer horizon picture went with the redesign (R21 footer). What it
// guarded stays: with every picture failing, the footer's links work by
// keyboard. Card #558: the four columns are always open, each a navigation
// named by its heading, with Help in the same place on every page (DESIGN
// §7.3, WCAG 3.2.6); the phone disclosures are gone. Card #639: here, not in
// home.spec.ts, because only this fixture's games have approved art, so only
// here does the homepage ask for pictures that can fail.
test("homepage footer navigation stays usable when pictures fail", async ({
  page,
}) => {
  await isolate(page);
  await page.setViewportSize({ width: 320, height: 720 });
  let failed = false;
  await page.route(/\.(avif|webp|jpe?g|png)(\?.*)?$/, async (route) => {
    if (route.request().resourceType() === "image") {
      failed = true;
      await route.abort();
    } else {
      await route.fallback();
    }
  });
  await page.goto(`${origin}/?footer`);
  const footer = page.getByRole("contentinfo");
  await footer.scrollIntoViewIfNeeded();
  await expect.poll(() => failed).toBe(true);
  for (const name of ["Games", "Buy and sell", "Help", "Policies"]) {
    const column = footer.getByRole("navigation", { name, exact: true });
    await expect(column).toBeVisible();
    await expect(column.getByRole("heading", { level: 2 })).toHaveText(name);
  }
  await expect(
    footer.getByRole("button", { name: "Help", exact: true }),
  ).toHaveCount(0);
  const help = footer.getByRole("navigation", { name: "Help", exact: true });
  await expect(
    help.getByRole("link", { name: "Contact", exact: true }),
  ).toHaveAttribute("href", "/contact");
  await expect(
    help.getByRole("link", { name: "Messages", exact: true }),
  ).toHaveAttribute("href", "/support");
  const link = help.getByRole("link", { name: "How PLAYORA works" });
  await expect(link).toBeVisible();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/how-it-works$/);
});
