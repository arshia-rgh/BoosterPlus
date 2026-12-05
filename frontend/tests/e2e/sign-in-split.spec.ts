import { expect, test, type Page, type Route } from "@playwright/test";

// The split sign-in page (DESIGN §6.9, R-010 as amended 4 December 2026;
// signin-2026-12-04/SPEC.md §8.2). Synthetic sessions only: no backend
// account, message or code is used.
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
const ready = (page: Page) =>
  expect(stage(page)).not.toHaveAttribute("data-brand", "wait");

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

test.describe.configure({ mode: "parallel" });

for (const { portal, path, email } of portals) {
  test.describe(portal, () => {
    test.beforeEach(async ({ page }) => {
      await mockAuth(page, portal);
    });

    test("splits from 1024 with the stage first and centred below the header", async ({
      page,
    }) => {
      for (const width of [1440, 1280, 1024]) {
        await open(page, path, width);
        const brand = await stage(page).boundingBox();
        const panel = await page.locator(".sign-in-panel").boundingBox();
        const header = await page.getByRole("banner").boundingBox();
        const logo = await stage(page).locator("svg").boundingBox();
        expect(brand && panel && header && logo).toBeTruthy();
        if (!brand || !panel || !header || !logo) return;
        expect(brand.x).toBeCloseTo(0, 0);
        // The stage ends where the card's half begins.
        expect(brand.x + brand.width).toBeCloseTo(width / 2, 0);
        expect(panel.x).toBeGreaterThan(width / 2);
        const below = header.y + header.height;
        expect(
          Math.abs(logo.y + logo.height / 2 - (below + 900) / 2),
        ).toBeLessThanOrEqual(2);
        expect(
          Math.abs(logo.x + logo.width / 2 - width / 4),
        ).toBeLessThanOrEqual(2);
        await expect(page.locator(".sign-in-mark")).toBeHidden();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
    });

    test("keeps today's single card below 1024", async ({ page }) => {
      for (const width of [1023, 768, 390]) {
        await open(page, path, width);
        await expect(stage(page)).toBeHidden();
        expect(
          await stage(page).evaluate(
            (element) => getComputedStyle(element).display,
          ),
        ).toBe("none");
        await expect(page.locator(".sign-in-mark")).toBeVisible();
        const panel = await page.locator(".sign-in-panel").boundingBox();
        expect(panel).toBeTruthy();
        if (!panel) return;
        expect(
          Math.abs(panel.x + panel.width / 2 - width / 2),
        ).toBeLessThanOrEqual(1);
        expect(panel.width).toBeLessThanOrEqual(400);
      }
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
              if (active.closest(".sign-in-brand")) return "STAGE";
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

    test("assembles once after the loader and never replays", async ({
      page,
    }) => {
      await page.unrouteAll();
      await mockAuth(page, portal, 1500);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(path);
      await expect(stage(page)).toHaveAttribute("data-brand", "wait");
      expect(await pathAnimations(page)).toBe(0);
      await expect(stage(page)).toHaveAttribute("data-brand", "play", {
        timeout: 5000,
      });
      const settled = await stage(page).evaluate(async (element) => {
        const started = performance.now();
        const animations = [...element.querySelectorAll("path")].flatMap(
          (part) => part.getAnimations(),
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
      await page.getByLabel(email, { exact: true }).fill("split@example.test");
      await page.getByRole("checkbox", { name: /I accept/ }).check();
      await page
        .getByRole("button", { name: "Send verification code" })
        .click();
      await expect(page.getByLabel("Email verification code")).toBeVisible();
      await expect(stage(page)).not.toHaveAttribute("data-brand", "wait");
      await unchanged();
      await page.getByLabel("Email verification code").fill("123456");
      await page.getByRole("button", { name: "Verify email code" }).click();
      if (portal !== "customer") {
        await expect(
          page.getByText("Enter your authenticator code to finish signing in."),
        ).toBeVisible();
        if (process.env.SPLIT_SHOTS)
          await page.screenshot({
            path: `${process.env.SPLIT_SHOTS}/${portal}-authenticator-1440.png`,
          });
      }
      await unchanged();
    });

    test("opens recovery without replaying", async ({ page }) => {
      await open(page, path, 1440);
      await stage(page).evaluate(async (element) => {
        await Promise.all(
          [...element.querySelectorAll("path")].flatMap((part) =>
            part.getAnimations().map((animation) => animation.finished),
          ),
        );
      });
      await expect(stage(page)).toHaveAttribute("data-brand", "still");
      await page
        .getByRole("button", { name: "Lost access to your email?" })
        .click();
      await expect(
        page.getByRole("dialog", { name: "Recover your account" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(stage(page)).toHaveAttribute("data-brand", "still");
      expect(await pathAnimations(page)).toBe(0);
    });

    test("does not scroll further than the card needs", async ({ page }) => {
      for (const [width, height] of [
        [1440, 900],
        [1024, 768],
      ] as const) {
        await open(page, path, width, height);
        const fit = await page.evaluate(() => {
          const panel = document.querySelector(".sign-in-panel");
          if (!panel) return { scroll: 0, needed: 0 };
          const end = parseFloat(getComputedStyle(panel).marginBlockEnd);
          return {
            scroll: document.documentElement.scrollHeight,
            needed: Math.max(
              innerHeight,
              Math.ceil(panel.getBoundingClientRect().bottom + scrollY + end),
            ),
          };
        });
        expect(fit.scroll).toBeLessThanOrEqual(fit.needed);
      }
    });

    test("a session check over 4 s shows the still logo, never a rebuild", async ({
      page,
    }) => {
      await page.unrouteAll();
      await mockAuth(page, portal, 5000);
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
      await page.goto(path);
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
}

test.describe("motion off", () => {
  test("device reduced motion shows the still logo", async ({ page }) => {
    await mockAuth(page, "customer");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page, "/login", 1440);
    expect(await pathAnimations(page)).toBe(0);
    await expect(stage(page).locator("svg")).toHaveCSS("opacity", "1");
  });

  test("forced colours draws the logo in the system colour", async ({
    page,
  }) => {
    await mockAuth(page, "admin");
    await page.emulateMedia({ forcedColors: "active" });
    await open(page, "/admin/login", 1440);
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
    await mockAuth(page, "booster");
    await page.addInitScript(() => {
      window.localStorage.setItem("playora.motion", "reduce");
    });
    await open(page, "/booster/login", 1440);
    await expect(stage(page)).toHaveAttribute("data-brand", "still");
    expect(await pathAnimations(page)).toBe(0);
  });
});

test("Arabic swaps the halves and never mirrors the wordmark", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  await open(page, "/ar/login", 1440);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const brand = await stage(page).boundingBox();
  const panel = await page.locator(".sign-in-panel").boundingBox();
  expect(brand && panel && brand.x >= 720 && panel.x < 720).toBe(true);
  const svg = stage(page).locator("svg");
  await expect(svg).toHaveCSS("direction", "ltr");
  await expect(svg).toHaveCSS("transform", "none");
  if (process.env.SPLIT_SHOTS)
    await page.screenshot({
      path: `${process.env.SPLIT_SHOTS}/customer-ar-1440.png`,
    });
});

test("200% text and 200% zoom collapse to the single card", async ({
  page,
}) => {
  await mockAuth(page, "customer");
  await open(page, "/login", 1440);
  // CSSOM, as the site's text-size setting does; inline <style> is CSP-blocked.
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
  await expect(stage(page)).toBeHidden();
  await expect(page.locator(".sign-in-mark")).toBeVisible();
  if (process.env.SPLIT_SHOTS)
    await page.screenshot({
      path: `${process.env.SPLIT_SHOTS}/customer-text200-1440.png`,
    });
  await open(page, "/login", 720);
  await expect(stage(page)).toBeHidden();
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

test("the logo stays in view below the header on the tall admin card", async ({
  page,
}) => {
  await mockAuth(page, "admin");
  await open(page, "/admin/login", 1440, 800);
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
  });
  const header = await page.getByRole("banner").boundingBox();
  const logo = await stage(page).locator("svg").boundingBox();
  expect(header && logo).toBeTruthy();
  if (!header || !logo) return;
  expect(logo.y).toBeGreaterThanOrEqual(Math.max(0, header.y + header.height));
  expect(logo.y + logo.height).toBeLessThanOrEqual(800);
});

test("the pointer over the logo half moves the light, and leaving returns it", async ({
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
  // The intro pass ends at the rest pose.
  await expect.poll(async () => (await pose()).x, { timeout: 5000 }).toBe(190);
  // Over the card half: nothing moves.
  await page.mouse.move(1100, 500);
  await page.waitForTimeout(300);
  expect(await pose()).toEqual({ x: 190, transform: "none" });
  // Over the last letters, low on the stage: the light follows and the
  // plate leans.
  await page.mouse.move(560, 700, { steps: 5 });
  await expect.poll(async () => (await pose()).x).toBeGreaterThan(450);
  expect((await pose()).transform).not.toBe("none");
  // Onto the card: back to the server-rendered rest pose, then still.
  await page.mouse.move(1100, 500, { steps: 5 });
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
  await page.mouse.move(560, 700, { steps: 5 });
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
