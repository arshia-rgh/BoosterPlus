import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("workspace loading stays readable and fills its panel at every width", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/v1/auth/portals/admin/session", async () => {
    // Leave the session pending to inspect the real Identity/PanelState integration.
  });
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/admin/catalog");
    // LOADING151 and DESIGN §15.6 item 31: the workspace frame and h1 are
    // real while content loads behind skeleton rows, with no loading heading.
    await expect(
      page.getByRole("heading", { name: "Checking your sign-in" }),
    ).toHaveCount(0);
    const panel = page.locator(".list-skeleton");
    await expect(panel).toHaveCount(1);
    await expect(panel).toHaveRole("status");
    await expect(panel).toContainText("Loading your workspace…");
    const geometry = await panel.evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      // The content box: the frame's own padding is not panel space.
      available: (() => {
        const parent = element.parentElement;
        if (!parent) return 0;
        const style = getComputedStyle(parent);
        return (
          parent.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight)
        );
      })(),
      line:
        element.querySelector(":scope > div > span")?.getBoundingClientRect()
          .width ?? 0,
      animation: [element, ...element.querySelectorAll("*")].every(
        (node) => getComputedStyle(node).animationName === "none",
      ),
      overflow: document.documentElement.scrollWidth > window.innerWidth,
    }));
    expect(geometry.width).toBeCloseTo(geometry.available, 0);
    expect(geometry.line).toBeGreaterThan(70);
    expect(geometry.animation).toBe(true);
    expect(geometry.overflow).toBe(false);
    for (const row of await panel.locator(":scope > div").all())
      await expect(row).toHaveAttribute("aria-hidden", "true");
  }
});

test("missing-page recovery preserves workspace and responds to connection changes", async ({
  page,
  context,
}) => {
  for (const [path, label, destination] of [
    ["/missing", "Go to homepage", "/"],
    ["/booster/missing", "Return to Booster workspace", "/booster"],
    ["/admin/missing", "Return to Administration", "/admin"],
  ] as const) {
    const response = await page.goto(`${path}?detail=private-fixture-marker`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "We can’t find that page",
    );
    await expect(
      page.getByRole("link", { name: label, exact: true }),
    ).toHaveAttribute("href", destination);
    await expect(page.getByText("private-fixture-marker")).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await context.setOffline(true);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "You’re offline",
    );
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "We can’t find that page",
    );
  }
});

test("session recovery respects server cooldown and keeps a retry busy until it finishes", async ({
  page,
}) => {
  let reads = 0;
  let release: (() => void) | undefined;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/auth/portals/customer/session", async (route) => {
    reads++;
    if (reads === 1) {
      await route.fulfill({
        status: 429,
        headers: { "Retry-After": "3" },
        json: { code: "rate_limited" },
      });
      return;
    }
    await pending;
    await route.fulfill({
      json: {
        portal: "customer",
        user: null,
        csrf_token: "fixture".repeat(10),
        google_enabled: false,
        google_linked: false,
        mfa_required: false,
        capabilities: [],
        terms_version: "fixture",
        terms_url: "/terms",
      },
    });
  });
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Please wait before trying again" }),
  ).toBeVisible();
  // The page also has an empty global assertive live region (DESIGN §9,
  // 4.1.3), so the cooldown is the alert that carries the time.
  await expect(
    page.getByRole("alert").filter({ hasText: "UTC" }),
  ).toBeVisible();
  const retry = page.getByRole("button", { name: "Retry connection" });
  await expect(retry).toBeDisabled();
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(reads).toBe(1);
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect(
    page.getByRole("button", { name: "Checking connection…" }),
  ).toBeDisabled();
  await page.evaluate(() => {
    window.dispatchEvent(new Event("focus"));
  });
  expect(reads).toBe(2);
  release?.();
  await expect(
    page.getByRole("button", { name: "Send verification code" }),
  ).toBeVisible();
});
