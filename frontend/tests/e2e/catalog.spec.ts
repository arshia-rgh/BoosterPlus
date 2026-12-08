import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { listingSchema } from "../../app/catalog/model";
import { activeServices } from "../../app/catalog/game-state";

test("home and game catalog are accessible and navigate correctly", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/PLAYORA/);
  // D4 and owner decision 2 (13 November): the hero carries every service
  // link itself, under the h1. The lead game comes from the catalog, so its
  // name is read from that navigation ("{game} services").
  const services = page.locator("nav.home-hero-links");
  const label = (await services.getAttribute("aria-label")) ?? "";
  expect(label).toMatch(/^.+ services$/);
  const game = label.replace(/ services$/, "");
  // 04 §2.2: the h1 names the live game. Card #372: each game has its own
  // sentence ("diamonds" is Mobile Legends only); others get the neutral one.
  const sentences: Record<string, string> = {
    "Mobile Legends": "Rank boosts, diamonds and accounts for",
    "Dota 2": "MMR boosts and accounts for",
    "League of Legends": "Rank boosts and accounts for",
    VALORANT: "Rank boosts and accounts for",
    "Wild Rift": "Rank boosts and accounts for",
    "World of Warcraft": "Raid, dungeon and leveling boosts for",
  };
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `${sentences[game] ?? "Boosts, in-game items and accounts for"} ${game}.`,
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  // The links are the lead game's active services, in the home page's order
  // (catalog/game-state activeServices), so the expected list comes from the published catalog:
  // a persisted game may have Shop or News off.
  const listing = listingSchema.parse(
    await (await page.request.get("/api/v1/catalog/games")).json(),
  );
  const lead = listing.games.find((item) => item.name === game);
  if (!lead) throw new Error(`The catalog has no game named ${game}`);
  const active = activeServices(lead);
  expect(active).toContain("boost");
  const labels = {
    boost: "Boosting",
    shop: "Shop",
    accounts: "Accounts",
    news: "News",
  } as const;
  await expect(services.getByRole("link")).toHaveText(
    active.map((service) => labels[service]),
  );
  await expect(
    page.getByRole("link", { name: "Choose a service" }),
  ).toHaveCount(0);
  const boosting = services.getByRole("link", { name: "Boosting" });
  const href = (await boosting.getAttribute("href")) ?? "";
  expect(href).toMatch(/^\/games\/[^/]+\/boosting$/);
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
      page.getByRole("button", { name: "Send verification code", exact: true }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    if (path === "/account")
      await page.screenshot({
        path: ".cache/account-" + info.project.name + ".png",
        fullPage: true,
      });
  });
}
