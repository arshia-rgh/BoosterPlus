import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { cookieName, orderID } from "./fixtures.mjs";

const languages = ["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"];
const names = [
  "English",
  "العربية",
  "Français",
  "Bahasa Indonesia",
  "日本語",
  "简体中文",
  "Русский",
];
const portalTitles = {
  customer: "signInToPLAYORA",
  admin: "signInToPLAYORAAdmin",
  booster: "signInToPLAYORAPro",
};

function usesStorefrontSheet(page) {
  return page.viewportSize().width < 1024;
}

// Below 1024 the "Open menu" sheet keeps a language select (DESIGN §7.2).
// Choosing there loads the page in the new language, which closes the sheet.
async function inStorefrontSheet(page, check) {
  const trigger = page.locator(".menu-button");
  await trigger.click();
  const sheet = page.locator("#site-menu");
  await expect(sheet).toBeVisible();
  const selector = sheet.getByRole("combobox");
  const bounds = await selector.boundingBox();
  assert.ok(
    bounds && bounds.height >= 44,
    "The open menu's language selector needs a 44px touch target",
  );
  await check(selector);
  await expect(sheet).toBeHidden();
}

// Sign-in pages have no header (card #558, DESIGN §7.4): every portal's
// language control there is the select in the card's footer row.
function signInLanguage(page) {
  return page.locator(".sign-in-language").getByRole("combobox");
}

async function languageNames(page) {
  return signInLanguage(page).locator("option").allTextContents();
}

async function currentLanguage(page, locale) {
  await expect(signInLanguage(page)).toHaveValue(locale);
}

/** Choose a language on the sign-in page and return the control used. */
async function chooseLanguage(page, locale) {
  // The storefront's select navigates from a handler: wait for hydration.
  await hydrated(page);
  const selector = signInLanguage(page);
  await selector.selectOption(locale);
  return selector;
}

// The footer's language button opens a list of language links (crawlable,
// working before hydration) with the current language focused.
async function openFooterLanguage(page) {
  const trigger = page.getByRole("contentinfo").locator(".footer-language");
  await trigger.click();
  const menu = page.locator("#footer-language-menu");
  await expect(menu).toBeVisible();
  return { trigger, menu };
}

// From 1024 the storefront header opens the same list from its globe.
async function chooseFromHeader(page, locale) {
  await page.getByRole("banner").locator(".header-language").click();
  const menu = page.locator("#language-menu");
  await expect(menu).toBeVisible();
  await expect(menu.locator('[aria-current="true"]')).toBeFocused();
  await menu.locator(`a[hreflang="${locale}"]`).click();
}

// A storefront language change loads a new document; its selects work once
// the page has hydrated.
async function hydrated(page) {
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
}

/** Storefront language prefix (English has none). */
function prefix(locale) {
  return locale === "en" ? "" : `/${locale.toLowerCase()}`;
}

async function fits(page, locator) {
  const box = await locator.boundingBox();
  assert.ok(
    box &&
      box.width > 0 &&
      box.x >= -1 &&
      box.x + box.width <= page.viewportSize().width + 1,
    `Control outside viewport: ${JSON.stringify(box)}`,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
    "Document has horizontal overflow",
  );
}

/** Exercise the built applications against the same read-only loopback fixture as the English journeys. */
export async function localizationJourney(
  browser,
  origins,
  viewport,
  evidenceDirectory,
) {
  const context = await browser.newContext({
    viewport,
    locale: "fr-CA",
    reducedMotion: "reduce",
  });
  try {
    await context.route("**/*", (route) =>
      Object.values(origins).includes(new URL(route.request().url()).origin)
        ? route.continue()
        : route.abort(),
    );
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        /hydrat(?:ion|ing)|Minified React error #41[89]/i.test(message.text())
      )
        errors.push(message.text());
    });
    for (const [portal, origin] of Object.entries(origins)) {
      const response = await page.goto(`${origin}/login?return=account#main`);
      assert.equal(response.status(), 200);
      // The storefront takes its language from the path alone; staff hosts
      // still negotiate from the browser.
      const negotiated = portal === "customer" ? "en" : "fr";
      assert.match(
        await response.text(),
        new RegExp(`<html[^>]+lang="${negotiated}"[^>]+dir="ltr"`),
      );
      await currentLanguage(page, negotiated);
      assert.deepEqual(await languageNames(page), names);
      const input = page
        .locator('.sign-in-panel input[name="email"]:visible')
        .first();
      // A storefront language change loads another URL, so the typed email
      // stays only on staff hosts, where the language is a query change.
      const keepsInput = portal !== "customer";
      await input.fill("bilingual@example.test");
      for (const locale of languages) {
        const direction = locale === "ar" ? "rtl" : "ltr";
        const catalog = JSON.parse(
          await readFile(
            new URL(
              `../../app/i18n/locales/${locale}/identity.json`,
              import.meta.url,
            ),
            "utf8",
          ),
        );
        const control = await chooseLanguage(page, locale);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await fits(page, control);
        if (portal === "customer")
          assert.equal(new URL(page.url()).pathname, `${prefix(locale)}/login`);
        await expect(page.locator("html")).toHaveAttribute("dir", direction);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          catalog.identity[portalTitles[portal]],
        );
        if (keepsInput)
          await expect(input).toHaveValue("bilingual@example.test");
        else await input.fill("bilingual@example.test");
        assert.equal(new URL(page.url()).searchParams.get("return"), "account");
        assert.equal(new URL(page.url()).hash, "#main");
        assert.equal(
          (await context.cookies(origin)).find(
            (cookie) =>
              cookie.name === "playora_locale" &&
              cookie.domain === new URL(origin).hostname,
          )?.value,
          locale,
        );
        await fits(page, input);
        if (
          portal === "customer" &&
          ["ar", "fr", "ru", "ja", "zh-Hans"].includes(locale)
        ) {
          await page
            .getByRole("button", {
              name: catalog.emailRecoveryDialog.cantSignIn,
            })
            .click();
          const dialog = page.getByRole("dialog", {
            name: catalog.emailRecoveryDialog.recoverYourAccount,
          });
          await expect(dialog).toBeVisible();
          await fits(page, dialog);
          const currentEmail = dialog.getByLabel(
            catalog.identity.currentAccountEmail,
          );
          await expect(currentEmail).toBeFocused();
          await currentEmail.click({ trial: true });
          // WebKit can acknowledge dialog focus a frame before compositing
          // the native top layer into the viewport screenshot.
          await dialog.evaluate(
            () =>
              new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              ),
          );
          await page.screenshot({
            animations: "disabled",
            path: `${evidenceDirectory}/i18n-${viewport.width}-${locale}.png`,
          });
          await page.keyboard.press("Escape");
        }
      }
      // A saved choice sends an unprefixed storefront page to its language.
      const persisted = await page.goto(`${origin}/login`);
      assert.match(await persisted.text(), /<html[^>]+lang="ru"[^>]+dir="ltr"/);
      if (portal === "customer")
        assert.equal(new URL(page.url()).pathname, "/ru/login");
      await currentLanguage(page, "ru");
      if (portal !== "customer") {
        // Only the source host has the saved Russian preference.
        await context.addCookies([
          { name: "playora_locale", value: "en", url: origins.customer },
        ]);
        const terms = page
          .locator(`a[href^="${origins.customer}/ru/terms"]`)
          .first();
        await expect(terms).toHaveAttribute(
          "href",
          origins.customer + "/ru/terms",
        );
        const [termsPage] = await Promise.all([
          context.waitForEvent("page"),
          terms.click(),
        ]);
        await expect(termsPage).toHaveURL(origins.customer + "/ru/terms");
        await expect(termsPage.locator("html")).toHaveAttribute("lang", "ru");
        await termsPage.close();
        await expect(page).toHaveURL(origin + "/login");
      }
      if (portal === "customer" && !usesStorefrontSheet(page)) {
        // Signed out, the header's globe opens the language list.
        await page.goto(`${origin}/contact`);
        await hydrated(page);
        await chooseFromHeader(page, "fr");
        await expect(page.locator("html")).toHaveAttribute("lang", "fr");
        assert.equal(new URL(page.url()).pathname, "/fr/contact");
      }
      await context.addCookies([
        {
          name: cookieName(portal),
          value: `verified-${portal}`,
          url: origin,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
      if (portal !== "customer") {
        await page.goto(`${origin}/orders/${orderID}?lang=ar`);
        await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
        // The admin h1 carries the order ID; the Pro page (card #567) has it
        // in the record's region name.
        await expect(
          page
            .getByRole(portal === "admin" ? "heading" : "region", {
              name: new RegExp(orderID),
            })
            .first(),
        ).toBeVisible();
        // The staff shells keep the language at the foot of the side menu
        // (from 1024) or of the "Open navigation" sheet (DESIGN §7.3).
        const wide = viewport.width >= 1024;
        if (!wide)
          await page.locator("header.staff-top").locator(".staff-open").click();
        const selector = page
          .locator(wide ? "aside.staff-aside" : "dialog.staff-sheet")
          .locator(".staff-foot")
          .getByRole("combobox");
        await expect(selector).toHaveValue("ar");
        await fits(page, selector);
        await selector.selectOption("fr");
        await expect(page.locator("html")).toHaveAttribute("lang", "fr");
        assert.equal(new URL(page.url()).pathname, `/orders/${orderID}`);
        // A query change keeps the page, and the sheet, open.
        if (!wide)
          await page.locator(".staff-sheet .staff-sheet-head button").click();
        if (portal === "admin" && viewport.width < 768) {
          await page.setViewportSize({ width: 736, height: 320 });
          const accountMenu = page.locator(".admin-avatar-panel");
          if (!(await accountMenu.isVisible())) {
            await page.locator(".admin-avatar-button").click();
          }
          const lastAction = accountMenu.locator("a, button").last();
          await lastAction.click({ trial: true });
          await expect(lastAction).toBeInViewport({ ratio: 1 });
          assert.ok(
            await accountMenu.evaluate((element) => element.scrollTop > 0),
          );
          await page.setViewportSize(viewport);
        }
      }
      // Old `?lang=` links still work: the storefront moves them to the path.
      // The account language picker is on Profile for customers and on
      // Preferences for staff (card #564).
      const tab = portal === "customer" ? "settings" : "preferences";
      await page.goto(`${origin}/account/${tab}?lang=ar`);
      if (portal === "customer")
        assert.equal(new URL(page.url()).pathname, `/ar/account/${tab}`);
      const preference = page.locator("#settings-language");
      await expect(preference).toHaveValue("ar");
      await fits(page, preference);
      await hydrated(page);
      await preference.selectOption("ru");
      await expect(page.locator("html")).toHaveAttribute("lang", "ru");
      assert.equal(
        new URL(page.url()).pathname,
        `${portal === "customer" ? "/ru" : ""}/account/${tab}`,
      );
      if (portal === "customer") {
        // Workspace pages have no footer (card #558): the page's own
        // setting from 1024, the "Open menu" sheet's select below.
        await hydrated(page);
        if (usesStorefrontSheet(page))
          await inStorefrontSheet(page, async (selector) => {
            await expect(selector).toHaveValue("ru");
            await selector.selectOption("fr");
          });
        else {
          // Signed in, the header has no globe (DESIGN §7.2).
          await expect(
            page.getByRole("banner").locator(".header-language"),
          ).toBeHidden();
          await preference.selectOption("fr");
        }
        await expect(page.locator("html")).toHaveAttribute("lang", "fr");
        await expect(preference).toHaveValue("fr");
      }
    }
    const contact = await page.goto(
      origins.customer +
        "/%63ONTACT?ticket=a%2fb~c&ref=order%20history&lang=fr#main",
    );
    assert.equal(contact.status(), 200);
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toHaveText("Contacter PLAYORA");
    await hydrated(page);
    const selectJapanese = async (selector) => {
      await selector.selectOption("ja");
      await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    };
    // The footer's language list names every language natively and opens
    // on the current one.
    const footer = await openFooterLanguage(page);
    assert.deepEqual(
      await footer.menu.locator(".language-menu-row").allTextContents(),
      names,
    );
    const current = footer.menu.locator('[aria-current="true"]');
    await expect(current).toHaveAttribute("hreflang", "fr");
    await expect(current).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(footer.menu).toBeHidden();
    if (usesStorefrontSheet(page))
      await inStorefrontSheet(page, selectJapanese);
    else {
      await footer.trigger.click();
      await footer.menu.locator('a[hreflang="ja"]').click();
      await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    }
    await expect(heading).toHaveText("PLAYORAに問い合わせる");
    assert.match(new URL(page.url()).pathname, /^\/ja\//);
    assert.equal(
      new URL(page.url()).search,
      "?ticket=a%2fb~c&ref=order%20history",
    );
    assert.equal(new URL(page.url()).hash, "#main");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
