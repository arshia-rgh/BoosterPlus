import { expect, test, type Page } from "@playwright/test";
import { fixture, signIn } from "./identity-fixtures";

/*
 * #14: each storefront language survives a language switch on a signed-in
 * private page followed by client-side navigation across the storefront.
 * #13 (a redirect loop under every prefix) and Q4-03 (an Arabic 404 after a
 * switch on an order) are the failures this catches.
 */
const languages = [
  ["ar", "/ar", "rtl"],
  ["fr", "/fr", "ltr"],
  ["id", "/id", "ltr"],
  ["ja", "/ja", "ltr"],
  ["zh-Hans", "/zh-hans", "ltr"],
  ["ru", "/ru", "ltr"],
  ["en", "", "ltr"],
] as const;

/** Fails on any page or route-data 404/5xx and on any path redirected twice. */
function watch(page: Page) {
  const problems: string[] = [];
  const redirects = new Map<string, number>();
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (
      url.origin !== "http://127.0.0.1:4173" ||
      url.pathname.startsWith("/api/")
    )
      return;
    const status = response.status();
    if (status === 404 || status >= 500)
      problems.push(`${String(status)} ${url.pathname}`);
    // A `.data` redirect is a 202 carrying the target (single fetch).
    const moved =
      (status >= 300 && status < 400 && status !== 304) ||
      (status === 202 && url.pathname.endsWith(".data"));
    if (!moved) return;
    const count = (redirects.get(url.pathname) ?? 0) + 1;
    redirects.set(url.pathname, count);
    if (count > 1) problems.push(`redirected again: ${url.pathname}`);
  });
  return problems;
}

async function at(page: Page, path: string, lang: string, dir: string) {
  await expect(page).toHaveURL(
    new RegExp(
      `^http://127\\.0\\.0\\.1:4173${path.replace(/\./g, "\\.")}(?:\\?.*)?$`,
    ),
  );
  const root = page.locator("html");
  await expect(root).toHaveAttribute("lang", lang);
  await expect(root).toHaveAttribute("dir", dir);
}

/**
 * Signed in, the header has no language button (DESIGN §7.2). Below 1024 the
 * "Open menu" sheet has the choice on any page. From 1024 account pages have it
 * only in Settings: the footer's button is on public pages alone.
 * Both load the page again, and work once it has hydrated.
 */
async function choose(page: Page, lang: string, prefix: string, dir: string) {
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
  const sheet = page.locator(
    '[popovertarget="site-menu"]:not([popovertargetaction="hide"]):visible',
  );
  if (await sheet.count()) {
    await sheet.click();
    await page.locator('#site-menu select[name="language"]').selectOption(lang);
    return;
  }
  await page.locator('a[href$="/account/settings"]:visible').first().click();
  await page.locator("#settings-language").selectOption(lang);
  await at(page, `${prefix}/account/settings`, lang, dir);
}

/**
 * A client-side move that must stay inside the language. `main` links are the
 * page's own (they may load after the move); other links are site chrome,
 * which phones and the account menu may fold away.
 */
async function follow(
  page: Page,
  href: string,
  lang: string,
  dir: string,
  area: "main" | "chrome" = "chrome",
) {
  const selector = `a[href="${href}"]:visible`;
  if (area === "main") {
    await page.getByRole("main").locator(selector).first().click();
  } else {
    const link = page.locator(selector).first();
    for (const opener of [
      ".avatar-trigger",
      // Below 1024 the account's own pages are in "Account section". It can
      // close by itself when the session answers: a known fault, #869.
      ".section-picker-field",
      '[popovertarget="site-menu"]:not([popovertargetaction="hide"])',
    ]) {
      if (await link.count()) break;
      const button = page.locator(`${opener}:visible`);
      if (await button.count()) {
        // Only this menu: another one on top would cover the page.
        await button.first().click();
        break;
      }
    }
    await link.click({ timeout: 15000 });
  }
  await at(page, href, lang, dir);
}

test("every language survives a switch on an order and client navigation (#14)", async ({
  page,
  request,
}, info) => {
  test.setTimeout(240000);
  const project = info.project.name;
  const order = fixture(project, "work_language");
  const conversation = fixture(project, "language_conversation");
  const slug = fixture(project, "work_slug");
  const shop = fixture(project, "shop_slug");
  await signIn(page, request, fixture(project, "languagebuyer"));
  await expect(page).toHaveURL(/\/account$/);
  const problems = watch(page);
  await page.goto(`/orders/${order}`);
  await at(page, `/orders/${order}`, "en", "ltr");
  for (const [lang, prefix, dir] of languages) {
    await test.step(lang, async () => {
      // Switch from the signed-in order page. A phone stays on the same
      // record in the new language; a wide window comes back from Settings.
      await choose(page, lang, prefix, dir);
      if (new URL(page.url()).pathname.endsWith("/account/settings"))
        await page.goto(`${prefix}/orders/${order}`);
      await at(page, `${prefix}/orders/${order}`, lang, dir);
      await expect(page.getByRole("main")).toContainText(
        "Fulfillment journey game",
      );
      // Then client navigation: home, game hub, custom boost, shop, the
      // account, an order and a conversation, every page in the chosen language.
      await follow(page, prefix || "/", lang, dir);
      await follow(page, `${prefix}/games`, lang, dir);
      await follow(page, `${prefix}/games/${slug}`, lang, dir, "main");
      await follow(page, `${prefix}/games/${slug}/boosting`, lang, dir);
      await follow(
        page,
        `${prefix}/games/${slug}/boosting/custom`,
        lang,
        dir,
        "main",
      );
      await follow(page, `${prefix}/games`, lang, dir);
      await follow(page, `${prefix}/games/${shop}`, lang, dir, "main");
      // The header reads the session again on each public page, and has no
      // account menu until that read answers. Only the shop's own read counts:
      // the page before may still be sending its own.
      const session = page.waitForRequest(
        (sent) =>
          sent.url().endsWith("/auth/portals/customer/session") &&
          new URL(page.url()).pathname.endsWith("/shop"),
      );
      await follow(page, `${prefix}/games/${shop}/shop`, lang, dir);
      await (await session).response();
      await expect(page.locator(".avatar-trigger")).toBeAttached();
      await follow(page, `${prefix}/account`, lang, dir);
      // The account's own frame, there before the session answers.
      await expect(
        page.locator(".account-layout[data-session]"),
      ).toBeAttached();
      await follow(page, `${prefix}/orders`, lang, dir);
      await follow(
        page,
        `${prefix}/orders/${order}/progress`,
        lang,
        dir,
        "main",
      );
      await follow(page, `${prefix}/support`, lang, dir);
      await follow(
        page,
        `${prefix}/support/${conversation}`,
        lang,
        dir,
        "main",
      );
      await expect(page.getByRole("main")).toContainText(
        "Language journey message",
      );
      await page.goto(`${prefix}/orders/${order}`);
      expect(problems).toEqual([]);
    });
  }
});
