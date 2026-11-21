import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("home and game catalog are accessible and navigate correctly", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/PLAYORA/);
  const heading = page.getByRole("heading", { level: 1 });
  const services = page.locator("#home-services");
  const name = await heading.locator("bdi").innerText();
  await expect(services).toHaveAccessibleName(`${name} services`);
  const paths = await services
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  const allMobileLegendsServices = ["boosting", "shop", "accounts"].every(
    (service) => paths.includes(`/games/mobile-legends/${service}`),
  );
  await expect(heading).toHaveText(
    allMobileLegendsServices
      ? `Rank boosts, diamonds and accounts for ${name}.`
      : `Services for ${name}`,
  );
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: "Choose a service" }).click();
  await expect(page.locator("#home-services")).toBeFocused();
  await page.goto("/games");
  await expect(
    page.getByRole("heading", { name: "Find your game." }),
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
  await page.getByRole("link", { name: "All games" }).click();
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
  ["/account", "Sign in"],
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
