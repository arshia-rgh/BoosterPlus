import { expect, test, type Page, type Route } from "@playwright/test";

// The sign-in page (DESIGN §7.4, card #558): the customer scene and the
// staff column. Synthetic sessions only: no backend account, message or
// code is used.
const portals = [
  { portal: "customer", path: "/login", email: "Email address" },
  { portal: "admin", path: "/admin/login", email: "Work email address" },
  { portal: "booster", path: "/booster/login", email: "Work email address" },
] as const;
type Portal = (typeof portals)[number]["portal"];

const user = (portal: Portal) => ({
  portal,
  email_verified: true,
  deleted: false,
  id: "split-fixture",
  email: "split@example.test",
  display_name: "Split",
  role:
    portal === "customer"
      ? "customer"
      : portal === "admin"
        ? "administrator"
        : "booster",
  staff_alias: "",
  suspended: false,
  mfa_enabled: true,
  notify_updates: false,
});

// Sessions answer signed out until the email code is verified; staff then
// need their authenticator. `delay` holds the first session read.
async function mockAuth(page: Page, portal: Portal, delay = 0) {
  let verified = false;
  let first = true;
  await page.route(
    `**/api/v1/auth/portals/${portal}/**`,
    async (route: Route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/session")) {
        if (first && delay)
          await new Promise((done) => setTimeout(done, delay));
        first = false;
        const staffPending = verified && portal !== "customer";
        await route.fulfill({
          json: {
            portal,
            user: staffPending ? user(portal) : null,
            csrf_token: "fixture".repeat(10),
            google_enabled: true,
            google_linked: false,
            mfa_required: staffPending,
            capabilities: [],
            terms_version: "fixture",
            terms_url: "/terms",
          },
        });
      } else if (path.endsWith("/email/request"))
        await route.fulfill({
          json: {
            challenge_id: "split-challenge",
            retry_after_seconds: 30,
            expires_in_seconds: 600,
          },
        });
      else if (path.endsWith("/email/verify")) {
        verified = true;
        await route.fulfill({ json: { purpose: "login" } });
      } else await route.fulfill({ status: 404, json: { code: "not_found" } });
    },
  );
}

const stage = (page: Page) => page.locator(".sign-in-brand");
// The customer stage leaves "wait" when the card replaces its loader; staff
// pages have no stage (DESIGN §7.4).
const ready = (page: Page) =>
  expect(page.locator('.sign-in-brand[data-brand="wait"]')).toHaveCount(0);

async function open(page: Page, path: string, width: number, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await ready(page);
}

// Animations on the stage's paths.
const pathAnimations = (page: Page) =>
  stage(page).evaluate(
    (element) =>
      [...element.querySelectorAll("path")].flatMap((path) =>
        path.getAnimations(),
      ).length,
  );

const noOverflow = async (page: Page) => {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
};

test.describe.configure({ mode: "parallel" });

// Card #558: the split page is gone. The customer card stands on the game
// pictures beside the steel stage; admin and Pro are a plain column.
test.describe("customer scene", () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page, "customer");
  });

  test("puts the stage at the inline start and the card at the end, with no header", async ({
    page,
  }) => {
    // Side by side from 1120; below that they stack (next test).
    for (const width of [1440, 1280, 1120]) {
      await open(page, "/login", width);
      const layout = page.locator(".sign-in-layout");
      await expect(layout).toHaveAttribute("data-layout", "scene");
      await expect(page.locator(".sign-in-split")).toHaveCount(0);
      // Sign-in pages draw no header or footer (DESIGN §7.1).
      await expect(page.getByRole("banner")).toHaveCount(0);
      await expect(page.getByRole("contentinfo")).toHaveCount(0);
      await expect(layout.locator(".sign-in-art")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      await expect(stage(page)).toBeVisible();
      await expect(page.locator(".sign-in-mark")).toHaveCount(0);
      const brand = await stage(page).boundingBox();
      const form = await page.locator(".sign-in-form").boundingBox();
      const panel = await page.locator(".sign-in-panel").boundingBox();
      const logo = await stage(page).locator("svg").boundingBox();
      expect(brand && form && panel && logo).toBeTruthy();
      if (!brand || !form || !panel || !logo) return;
      expect(brand.x).toBeCloseTo(0, 0);
      // The stage ends where the card's column begins.
      expect(brand.x + brand.width).toBeCloseTo(form.x, 0);
      expect(panel.x).toBeGreaterThanOrEqual(brand.x + brand.width);
      expect(panel.width).toBeLessThanOrEqual(440);
      // The logo sits in the middle of its stage and of the screen's height.
      expect(
        Math.abs(logo.x + logo.width / 2 - (brand.x + brand.width / 2)),
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs(logo.y + logo.height / 2 - (brand.y + brand.height / 2)),
      ).toBeLessThanOrEqual(2);
      await noOverflow(page);
    }
  });

  test("puts the stage above the card below 1120 (canvas SignIn 768)", async ({
    page,
  }) => {
    for (const width of [768, 1024, 1119]) {
      await open(page, "/login", width);
      const brand = await stage(page).boundingBox();
      const panel = await page.locator(".sign-in-panel").boundingBox();
      expect(brand && panel).toBeTruthy();
      if (!brand || !panel) return;
      expect(brand.y + brand.height).toBeLessThanOrEqual(panel.y);
      expect(panel.width).toBeLessThanOrEqual(440);
      await noOverflow(page);
    }
  });

  // Card #1126: the way back, in the top start corner.
  for (const language of ["", "/ar", "/fr", "/id", "/ja", "/zh-hans", "/ru"])
    test(`${language || "/en"}: the way back stands clear of the wordmark and the card`, async ({
      page,
    }) => {
      const back = page.locator(".sign-in-back a");
      await open(page, `${language}/login`, 390, 844);
      for (const text of ["100%", "200%"]) {
        await page.evaluate((size) => {
          document.documentElement.style.fontSize = size;
        }, text);
        for (const [width, height] of [
          [320, 568],
          [390, 667],
          [390, 844],
          [768, 900],
          [1024, 768],
          [1120, 800],
          [1440, 900],
        ] as const) {
          await page.setViewportSize({ width, height });
          const at = `${text} ${String(width)}x${String(height)}`;
          const box = await back.boundingBox();
          const logo = await stage(page).locator("svg").boundingBox();
          const panel = await page.locator(".sign-in-panel").boundingBox();
          expect(box && logo && panel, at).toBeTruthy();
          if (!box || !logo || !panel) return;
          const edge = width < 768 ? 16 : 24;
          expect(box.y, at).toBeCloseTo(edge, 0);
          expect(
            language === "/ar" ? width - box.x - box.width : box.x,
            at,
          ).toBeCloseTo(edge, 0);
          expect(box.width, at).toBeLessThanOrEqual(width - 2 * edge);
          expect(box.height, at).toBeGreaterThanOrEqual(44);
          if (text === "100%") expect(box.height, at).toBeLessThan(46);
          expect(logo.y - box.y - box.height, at).toBeGreaterThanOrEqual(15.5);
          expect(panel.y, at).toBeGreaterThan(box.y + box.height);
          await noOverflow(page);
        }
      }
    });

  test("the way back is the first stop after the skip link and scrolls with the page", async ({
    page,
  }) => {
    await open(page, "/login", 390, 500);
    const back = page.getByRole("link", { name: "Back to PLAYORA" });
    await expect(back).toHaveAttribute("href", "/");
    await page.locator(".skip-link").focus();
    await page.keyboard.press("Tab");
    await expect(back).toBeFocused();
    const top = (await back.boundingBox())?.y ?? 0;
    await page.evaluate(() => {
      scrollTo(0, 100);
    });
    expect((await back.boundingBox())?.y).toBeCloseTo(top - 100, 0);
  });

  test("the way back returns to the page the visitor came from", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Two pages, so a step too many would show.
    await page.goto("/ru/terms");
    await page.locator('a[href="/ru/contact"]').first().click();
    await expect(page).toHaveURL(/\/ru\/contact$/);
    await page.locator('header a[href="/ru/login"]').first().click();
    await expect(page).toHaveURL(/\/ru\/login$/);
    const back = page.locator(".sign-in-back a");
    await expect(back).toHaveAttribute("href", "/ru/contact");
    // An impatient double click goes back once.
    await back.dblclick();
    await expect(page).toHaveURL(/\/ru\/contact$/);
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/ru\/contact$/);
    // A page behind sign-in keeps its own entry in between: it is skipped.
    await page.locator('header a[href="/ru/login"]').first().click();
    await expect(back).toHaveAttribute("href", "/ru/contact");
    await page.evaluate(() =>
      (
        window as unknown as {
          __reactRouterDataRouter: { navigate(to: string): Promise<void> };
        }
      ).__reactRouterDataRouter.navigate("/account"),
    );
    await expect(page).toHaveURL(/\/ru\/login\?returnTo=/);
    await expect(back).toHaveAttribute("href", "/ru/contact");
    await page.locator(".skip-link").focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
    await expect(back).toHaveAttribute("href", "/ru/contact");
    await page.goBack();
    await back.click();
    await expect(page).toHaveURL(/\/ru\/contact$/);
    // A direct visit has no page before it: the homepage, in its language.
    await page.goto("/ru/login");
    await expect(back).toHaveAttribute("href", "/ru");
  });

  test("puts the stage above the centred card on phones", async ({ page }) => {
    for (const width of [390, 320]) {
      await open(page, "/login", width);
      await expect(stage(page)).toBeVisible();
      const brand = await stage(page).boundingBox();
      const panel = await page.locator(".sign-in-panel").boundingBox();
      expect(brand && panel).toBeTruthy();
      if (!brand || !panel) return;
      expect(brand.y + brand.height).toBeLessThanOrEqual(panel.y);
      expect(
        Math.abs(panel.x + panel.width / 2 - width / 2),
      ).toBeLessThanOrEqual(1);
      expect(panel.width).toBeLessThanOrEqual(440);
      await noOverflow(page);
    }
  });

  test("the crossfade runs, with no motion button on the page", async ({
    page,
  }) => {
    await open(page, "/login", 1440);
    const frame = page.locator(".sign-in-frame").first();
    await expect(frame).not.toHaveCSS("animation-name", "none");
    await expect(frame).toHaveCSS("animation-play-state", "running");
    // The owner removed the Pause (25 December 2026, #1125).
    await expect(
      page.getByRole("button", { name: /background motion/ }),
    ).toHaveCount(0);
  });

  test('"Animated scenes: Off" shows one still picture', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("playora.scenes", "off");
    });
    await open(page, "/login", 1440);
    await expect(page.locator(".sign-in-art")).toHaveAttribute(
      "data-still",
      "true",
    );
    await expect(page.locator(".sign-in-frame:visible")).toHaveCount(1);
  });

  test("assembles once after the loader and never replays", async ({
    page,
  }) => {
    await page.unrouteAll();
    await mockAuth(page, "customer", 1500);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await expect(stage(page)).toHaveAttribute("data-brand", "wait");
    expect(await pathAnimations(page)).toBe(0);
    await expect(stage(page)).toHaveAttribute("data-brand", "play", {
      timeout: 5000,
    });
    const settled = await stage(page).evaluate(async (element) => {
      const started = performance.now();
      const animations = [...element.querySelectorAll("path")].flatMap((part) =>
        part.getAnimations(),
      );
      await Promise.all(animations.map((animation) => animation.finished));
      return { count: animations.length, ms: performance.now() - started };
    });
    expect(settled.count).toBe(4);
    expect(settled.ms).toBeLessThanOrEqual(1300);
    // Settled, the stage is still: showing it again never replays.
    await expect(stage(page)).toHaveAttribute("data-brand", "still");
    expect(await pathAnimations(page)).toBe(0);
    const node = await stage(page).elementHandle();
    const unchanged = async () => {
      const state = await page.evaluate((previous) => {
        const current = document.querySelector(".sign-in-brand");
        return current === previous
          ? "same"
          : (current?.getAttribute("data-brand") ?? "");
      }, node);
      expect(state).toMatch(/^(same|still)$/);
      await expect(stage(page)).toHaveAttribute("data-brand", "still");
      expect(await pathAnimations(page)).toBe(0);
    };
    await page
      .getByLabel("Email address", { exact: true })
      .fill("split@example.test");
    await page.getByRole("checkbox", { name: /I accept/ }).check();
    await page.getByRole("button", { name: "Continue with email" }).click();
    await expect(page.getByLabel("Email verification code")).toBeVisible();
    await expect(stage(page)).not.toHaveAttribute("data-brand", "wait");
    await unchanged();
    await page.getByLabel("Email verification code").fill("123456");
    await page
      .getByRole("button", { name: "Verify email", exact: true })
      .click();
    await unchanged();
  });

  test("opens recovery without replaying", async ({ page }) => {
    await open(page, "/login", 1440);
    await stage(page).evaluate(async (element) => {
      await Promise.all(
        [...element.querySelectorAll("path")].flatMap((part) =>
          part.getAnimations().map((animation) => animation.finished),
        ),
      );
    });
    await expect(stage(page)).toHaveAttribute("data-brand", "still");
    await page.getByRole("button", { name: "Can’t sign in?" }).click();
    await expect(
      page.getByRole("dialog", { name: "Recover your account" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(stage(page)).toHaveAttribute("data-brand", "still");
    expect(await pathAnimations(page)).toBe(0);
  });

  test("a session check over 4 s shows the still logo, never a rebuild", async ({
    page,
  }) => {
    await page.unrouteAll();
    await mockAuth(page, "customer", 5000);
    // Lowest opacity any mint part reaches after the 4 s reveal.
    await page.addInitScript(() => {
      const state = window as unknown as { lowest: number };
      state.lowest = 1;
      const sample = () => {
        if (performance.now() > 4100)
          for (const part of document.querySelectorAll(
            ".sign-in-brand .brand-mint path",
          ))
            state.lowest = Math.min(
              state.lowest,
              Number(getComputedStyle(part).opacity),
            );
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");
    await expect(stage(page)).toHaveAttribute("data-brand", "still", {
      timeout: 8000,
    });
    await page.waitForTimeout(1500);
    expect(await pathAnimations(page)).toBe(0);
    await expect(stage(page).locator("svg")).toHaveCSS("opacity", "1");
    expect(
      await page.evaluate(
        () => (window as unknown as { lowest: number }).lowest,
      ),
    ).toBe(1);
  });
});

test.describe("staff column", () => {
  for (const { portal, path } of portals.filter(
    (entry) => entry.portal !== "customer",
  )) {
    test(`${portal}: the logo and pill above a centred card, with no art or stage`, async ({
      page,
    }) => {
      await mockAuth(page, portal);
      for (const width of [1440, 768, 390]) {
        await open(page, path, width);
        const layout = page.locator(".sign-in-layout");
        await expect(layout).toHaveAttribute("data-layout", "column");
        await expect(
          layout.locator(".sign-in-art, .sign-in-brand"),
        ).toHaveCount(0);
        await expect(page.locator(".sign-in-split")).toHaveCount(0);
        const mark = layout.locator("p.sign-in-mark");
        await expect(mark).toBeVisible();
        await expect(mark.locator(".brand-logo")).toBeVisible();
        await expect(mark.locator(".staff-pill")).toHaveText(
          portal === "admin" ? "Admin" : "Pro",
        );
        // The language stays reachable in the card's footer row.
        await expect(
          layout.locator(".sign-in-language").getByRole("combobox"),
        ).toBeVisible();
        const markBox = await mark.boundingBox();
        const panel = await layout.locator(".sign-in-panel").boundingBox();
        expect(markBox && panel).toBeTruthy();
        if (!markBox || !panel) return;
        expect(markBox.y + markBox.height).toBeLessThanOrEqual(panel.y);
        for (const box of [markBox, panel])
          expect(
            Math.abs(box.x + box.width / 2 - width / 2),
          ).toBeLessThanOrEqual(1);
        expect(panel.width).toBeLessThanOrEqual(480);
        await noOverflow(page);
      }
    });
  }
});

for (const { portal, path } of portals) {
  test.describe(portal, () => {
    test.beforeEach(async ({ page }) => {
      await mockAuth(page, portal);
    });

    test("never puts the stage in the tab order", async ({ page }) => {
      for (const width of [1440, 390]) {
        await open(page, path, width);
        const stops: string[] = [];
        for (let step = 0; step < 5; step += 1) {
          await page.keyboard.press("Tab");
          stops.push(
            await page.evaluate(() => {
              const active = document.activeElement;
              if (!active) return "";
              if (active.closest(".sign-in-brand, .sign-in-art"))
                return "STAGE";
              return `${active.tagName}:${active.getAttribute("aria-label") ?? active.textContent.trim().slice(0, 24)}`;
            }),
          );
        }
        expect(stops).not.toContain("STAGE");
        test.info().annotations.push({
          type: `tab stops ${String(width)}`,
          description: stops.join(" | "),
        });
      }
    });

    test("does not scroll further than the page needs", async ({ page }) => {
      for (const [width, height] of [
        [1440, 900],
        [1024, 768],
      ] as const) {
        await open(page, path, width, height);
        const fit = await page.evaluate(() => {
          const layout = document.querySelector(".sign-in-layout");
          // The customer page ends with the card's column; staff pages
          // end with the card (the language is in its footer row).
          const last = document.querySelector(
            '[data-layout="scene"] .sign-in-form, [data-layout="column"] .sign-in-panel',
          );
          if (!layout || !last) return { scroll: 0, needed: 0 };
          const end = parseFloat(getComputedStyle(layout).paddingBlockEnd);
          return {
            scroll: document.documentElement.scrollHeight,
            needed: Math.max(
              innerHeight,
              Math.ceil(
                last.getBoundingClientRect().bottom +
                  scrollY +
                  (layout.getAttribute("data-layout") === "column" ? end : 0),
              ),
            ),
          };
        });
        expect(fit.scroll).toBeLessThanOrEqual(fit.needed);
      }
    });
  });
}

test.describe("motion off", () => {
  test("device reduced motion shows the still logo and picture", async ({
    page,
  }) => {
    await mockAuth(page, "customer");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/login", 1440);
    expect(await pathAnimations(page)).toBe(0);
    await expect(stage(page).locator("svg")).toHaveCSS("opacity", "1");
    await expect(page.locator(".sign-in-frame:visible")).toHaveCount(1);
  });

  test("forced colours draws the logo in the system colour", async ({
    page,
  }) => {
    await mockAuth(page, "customer");
    await page.emulateMedia({ forcedColors: "active" });
    await open(page, "/login", 1440);
    expect(await pathAnimations(page)).toBe(0);
    const fills = await stage(page).evaluate((element) =>
      [...element.querySelectorAll("path")].map(
        (part) => getComputedStyle(part).fill,
      ),
    );
    expect(new Set(fills).size).toBe(1);
    expect(fills[0]).not.toBe("rgb(238, 234, 224)");
  });

  test("the account's Reduce motion keeps it still", async ({ page }) => {
    await mockAuth(page, "customer");
    await page.addInitScript(() => {
      window.localStorage.setItem("playora.motion", "reduce");
    });
    await open(page, "/login", 1440);
    await expect(stage(page)).toHaveAttribute("data-brand", "still");
    expect(await pathAnimations(page)).toBe(0);
  });
});

test("Arabic swaps the sides and never mirrors the wordmark", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  await open(page, "/ar/login", 1440);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const brand = await stage(page).boundingBox();
  const panel = await page.locator(".sign-in-panel").boundingBox();
  expect(brand && panel).toBeTruthy();
  if (!brand || !panel) return;
  // The stage is at the inline start, now the right; the card left of it.
  expect(brand.x + brand.width).toBeCloseTo(1440, 0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(brand.x);
  const svg = stage(page).locator("svg");
  await expect(svg).toHaveCSS("direction", "ltr");
  await expect(svg).toHaveCSS("transform", "none");
  if (process.env.SPLIT_SHOTS)
    await page.screenshot({
      path: `${process.env.SPLIT_SHOTS}/customer-ar-1440.png`,
    });
});

test("200% text and a 720 px window keep the card whole and in view", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  await open(page, "/login", 1440);
  // CSSOM, as the site's text-size setting does; inline <style> is CSP-blocked.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await noOverflow(page);
  const panel = await page.locator(".sign-in-panel").boundingBox();
  expect(panel).toBeTruthy();
  if (!panel) return;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(1440);
  await expect(page.getByLabel("Email address", { exact: true })).toBeVisible();
  if (process.env.SPLIT_SHOTS)
    await page.screenshot({
      path: `${process.env.SPLIT_SHOTS}/customer-text200-1440.png`,
    });
  // At 200% zoom (720 CSS px) the stage sits above the card.
  await open(page, "/login", 720);
  const brand = await stage(page).boundingBox();
  const narrow = await page.locator(".sign-in-panel").boundingBox();
  expect(brand && narrow).toBeTruthy();
  if (!brand || !narrow) return;
  expect(brand.y + brand.height).toBeLessThanOrEqual(narrow.y);
  await noOverflow(page);
});

test("no layout shift on a cold load, including the assembly", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => {
      (window as unknown as { cls: number }).cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[])
          if (!entry.hadRecentInput)
            (window as unknown as { cls: number }).cls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto("/login");
    await ready(page);
    await page.waitForTimeout(1500);
    expect(
      await page.evaluate(() => (window as unknown as { cls: number }).cls),
    ).toBe(0);
  }
});

test("the logo stays in view on a short window", async ({ page }) => {
  await mockAuth(page, "customer");
  await open(page, "/login", 1440, 800);
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
  });
  const logo = await stage(page).locator("svg").boundingBox();
  expect(logo).toBeTruthy();
  if (!logo) return;
  expect(logo.y).toBeGreaterThanOrEqual(0);
  expect(logo.y + logo.height).toBeLessThanOrEqual(800);
});

test("the pointer over the stage moves the light, and leaving returns it", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  await open(page, "/login", 1440);
  const pose = () =>
    stage(page).evaluate((element) => ({
      x: Number(element.querySelector(".brand-key")?.getAttribute("x")),
      transform: getComputedStyle(element.querySelector("svg") as Element)
        .transform,
    }));
  const brand = await stage(page).boundingBox();
  const logo = await stage(page).locator("svg").boundingBox();
  const panel = await page.locator(".sign-in-panel").boundingBox();
  expect(brand && logo && panel).toBeTruthy();
  if (!brand || !logo || !panel) return;
  const onCard = [
    panel.x + panel.width / 2,
    panel.y + panel.height / 2,
  ] as const;
  // The intro pass ends at the rest pose.
  await expect.poll(async () => (await pose()).x, { timeout: 5000 }).toBe(190);
  // Over the card: nothing moves.
  await page.mouse.move(...onCard);
  await page.waitForTimeout(300);
  expect(await pose()).toEqual({ x: 190, transform: "none" });
  // Over the last letters, low on the stage: the light follows and the
  // plate leans.
  await page.mouse.move(
    logo.x + logo.width * 0.9,
    brand.y + brand.height * 0.8,
    { steps: 5 },
  );
  await expect.poll(async () => (await pose()).x).toBeGreaterThan(450);
  expect((await pose()).transform).not.toBe("none");
  // Onto the card: back to the server-rendered rest pose, then still.
  await page.mouse.move(...onCard, { steps: 5 });
  await expect
    .poll(pose, { timeout: 5000 })
    .toEqual({ x: 190, transform: "none" });
  expect(await pathAnimations(page)).toBe(0);
});

test("the pointer does not move the light with motion reduced", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/login", 1440);
  const logo = await stage(page).locator("svg").boundingBox();
  expect(logo).toBeTruthy();
  if (!logo) return;
  await page.mouse.move(logo.x + logo.width * 0.9, logo.y + logo.height, {
    steps: 5,
  });
  await page.waitForTimeout(400);
  await expect(stage(page).locator(".brand-key").first()).toHaveAttribute(
    "x",
    "190",
  );
  await expect(stage(page).locator("svg")).toHaveCSS("transform", "none");
});

test("the plate's silhouette matches playora-dark.svg at 460 px", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  await open(page, "/login", 1440);
  const result = await stage(page).evaluate(async (element) => {
    const svg = element.querySelector("svg");
    if (!svg) throw new Error("Missing logo");
    const parts = [...svg.querySelectorAll("path")];
    await Promise.all(
      parts.flatMap((part) =>
        part.getAnimations().map((animation) => animation.finished),
      ),
    );
    const asset = await (await fetch("/brand/playora-dark.svg")).text();
    // Raster: both drawn at 460 px; the settled state of every part applied.
    const width = 460;
    const height = Math.round((460 * 104) / 551);
    const draw = async (src: string) => {
      const image = new Image(width, height);
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Missing canvas");
      context.drawImage(image, 0, 0, width, height);
      return context.getImageData(0, 0, width, height).data;
    };
    // The plate without its filter, in the asset's flat colours: the lit
    // picture adds only light and the side wall to this silhouette.
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.removeAttribute("style");
    clone.querySelector(".brand-metal")?.removeAttribute("filter");
    clone.querySelector(".brand-letters")?.setAttribute("fill", "#eeeae0");
    clone.querySelector(".brand-mint")?.setAttribute("fill", "#b4e8cb");
    [...clone.querySelectorAll("path")].forEach((part, index) => {
      const style = getComputedStyle(parts[index] as Element);
      part.setAttribute("opacity", style.opacity);
      if (style.transform !== "none")
        part.setAttribute("style", `transform:${style.transform}`);
    });
    const url = (text: string) =>
      "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
    const mine = await draw(url(new XMLSerializer().serializeToString(clone)));
    const theirs = await draw(url(asset));
    let differing = 0;
    let alpha = 0;
    let colour = 0;
    for (let index = 0; index < mine.length; index += 4) {
      const delta = [0, 1, 2, 3].map((channel) =>
        // Premultiplied, so a colour under zero alpha does not count.
        Math.abs(
          ((mine[index + channel] ?? 0) * (mine[index + 3] ?? 0)) / 255 -
            ((theirs[index + channel] ?? 0) * (theirs[index + 3] ?? 0)) / 255,
        ),
      );
      if (delta.some((value) => value > 0)) differing += 1;
      colour = Math.max(colour, ...delta.slice(0, 3));
      alpha = Math.max(
        alpha,
        Math.abs((mine[index + 3] ?? 0) - (theirs[index + 3] ?? 0)),
      );
    }
    return { differing, alpha, colour };
  });
  test.info().annotations.push({
    type: "overlay at 460 px",
    description: `${String(result.differing)} edge pixels differ, alpha within ${String(result.alpha)}/255, colour within ${String(Math.round(result.colour))}/255`,
  });
  // Splitting a path into parts changes anti-aliasing on edge pixels only.
  expect(result.alpha).toBeLessThanOrEqual(10);
  expect(result.colour).toBeLessThanOrEqual(10);
});
