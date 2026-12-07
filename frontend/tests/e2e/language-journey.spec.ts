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

/** The header menu where it shows; the footer select on phones. */
async function choose(page: Page, lang: string) {
  const trigger = page.locator('[popovertarget="language-menu"]:visible');
  if (await trigger.count()) {
    await trigger.click();
    await page.locator(`#language-menu a[hreflang="${lang}"]`).click();
  } else {
    await page.locator('select[name="language"]:visible').selectOption(lang);
  }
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
      '[popovertarget="site-menu"]:not([popovertargetaction="hide"])',
    ]) {
      if (await link.count()) break;
      const button = page.locator(`${opener}:visible`);
      if (await button.count()) await button.first().click();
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
      // Switch on the signed-in order page: the same record, new language.
      await choose(page, lang);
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
      await follow(page, `${prefix}/games/${shop}/shop`, lang, dir);
      await follow(page, `${prefix}/account`, lang, dir);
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
