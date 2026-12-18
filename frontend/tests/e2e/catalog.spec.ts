import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { listingSchema } from "../../app/catalog/model";
import { activeServices } from "../../app/catalog/game-state";

test("home and game catalog are accessible and navigate correctly", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/PLAYORA/);
  // Card #559: the hero names the selected game, the lead game on "/", in
  // its own isolated direction; the lead comes from the catalog.
  const hero = page.locator("section.home-hero");
  const slug = (await hero.getAttribute("data-game")) ?? "";
  const listing = listingSchema.parse(
    await (await page.request.get("/api/v1/catalog/games")).json(),
  );
  const lead = listing.games.find((item) => item.slug === slug);
  if (!lead) throw new Error(`The catalog has no game ${slug}`);
  const title = page.getByRole("heading", { level: 1 });
  await expect(title).toContainText(
    "Boosts, in\u2011game items and accounts for",
  );
  // The canvas's short name ("MLBB") where the kit has one, else the name.
  await expect(title.locator("bdi")).toHaveText(/\S/);
  await expect(
    hero.getByRole("navigation", { name: "Choose a game", exact: true }),
  ).toContainText(lead.name);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  // One card per active service of the lead game, in the home page's order
  // (catalog/game-state activeServices), so the expected list comes from the
  // published catalog: a persisted game may have Shop or News off.
  const active = activeServices(lead);
  expect(active).toContain("boost");
  const labels = {
    boost: "Boosting",
    shop: "Shop",
    accounts: "Accounts",
    news: "News",
  } as const;
  const services = page.locator(
    'section[aria-labelledby="home-services"] a.home-service',
  );
  await expect(services.locator(".home-h3")).toHaveText(
    active.map((service) => labels[service]),
  );
  await expect(
    page.getByRole("link", { name: "Choose a service" }),
  ).toHaveCount(0);
  const boosting = services.filter({ hasText: "Boosting" });
  const href = (await boosting.getAttribute("href")) ?? "";
  expect(href).toBe(`/games/${slug}/boosting`);
  await boosting.focus();
  await expect(boosting).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(href);
  await page.goto("/games");
  await expect(
    page.getByRole("heading", { level: 1, name: "Games", exact: true }),
  ).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("missing pages return 404 without reflecting malicious input", async ({
  page,
}) => {
  const response = await page.goto(
    "/missing?message=%3Cscript%3Ealert(1)%3C/script%3E",
  );
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: "We can’t find that page" }),
  ).toBeVisible();
  await expect(page.getByText("alert(1)")).toHaveCount(0);
  // The header's Games menu also has "All games" (D2); this is the page's.
  await page.getByRole("main").getByRole("link", { name: "All games" }).click();
  await expect(page).toHaveURL("/games");
});

test("keyboard users can skip navigation", async ({ page }, info) => {
  await page.goto("/");
  // Safari's default keyboard policy uses Option-Tab to include links.
  await page.keyboard.press(
    info.project.use.browserName === "webkit" ? "Alt+Tab" : "Tab",
  );
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

for (const [path, title] of [
  ["/account", "Sign in to PLAYORA"],
  ["/admin", "Sign in to PLAYORA Admin"],
  ["/admin/coupons", "Sign in to PLAYORA Admin"],
  ["/booster", "Sign in to PLAYORA Pro"],
] as const) {
  test(`${path} shell is accessible and exposes no account data`, async ({
    page,
  }, info) => {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    const login = path.startsWith("/admin")
      ? "/admin/login"
      : path.startsWith("/booster")
        ? "/booster/login"
        : "/login";
    expect(new URL(page.url()).pathname).toBe(login);
    expect(new URL(page.url()).searchParams.get("returnTo")).toBe(path);
    await expect(
      page.getByRole("button", { name: "Continue with email", exact: true }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    if (path === "/account")
      await page.screenshot({
        path: ".cache/account-" + info.project.name + ".png",
        fullPage: true,
      });
  });
}
