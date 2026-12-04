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

// Below 1024 the Menu sheet keeps a language select beside the header globe.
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

// Admin keeps its entry select; the storefront and pro headers open a list of
// language links from the globe button.
async function openHeaderLanguage(page) {
  const trigger = page.getByRole("banner").locator(".header-language");
  await trigger.click();
  const menu = page.locator("#language-menu");
  await expect(menu).toBeVisible();
  return { trigger, menu };
}

async function languageNames(page, portal) {
  if (portal === "admin")
    return page
      .getByRole("banner")
      .getByRole("combobox")
      .locator("option")
      .allTextContents();
  const { menu } = await openHeaderLanguage(page);
  const rows = await menu.locator(".language-menu-row").allTextContents();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  return rows;
}

async function currentLanguage(page, portal, locale) {
  if (portal === "admin") {
    await expect(page.getByRole("banner").getByRole("combobox")).toHaveValue(
      locale,
    );
    return;
  }
  const { menu } = await openHeaderLanguage(page);
  const current = menu.locator('[aria-current="true"]');
  await expect(current).toHaveAttribute("hreflang", locale);
  await expect(current).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
}

/** Choose a language from the header and return the control that was used. */
async function chooseLanguage(page, portal, locale) {
  if (portal === "admin") {
    const selector = page.getByRole("banner").getByRole("combobox");
    await selector.selectOption(locale);
    return selector;
  }
  const { trigger, menu } = await openHeaderLanguage(page);
  await menu.locator(`a[hreflang="${locale}"]`).click();
  return trigger;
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
      await currentLanguage(page, portal, negotiated);
      assert.deepEqual(await languageNames(page, portal), names);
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
        const control = await chooseLanguage(page, portal, locale);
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
              name: catalog.emailRecoveryDialog.lostAccessToYourEmail,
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
      await currentLanguage(page, portal, "ru");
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
        await expect(
          page.getByRole("heading", { name: new RegExp(orderID) }).first(),
        ).toBeVisible();
        if (portal === "admin") {
          await page.locator(".admin-avatar-button").click();
        }
        const selector = (
          portal === "admin"
            ? page.locator(".admin-avatar-panel")
            : page.getByRole("contentinfo")
        ).getByRole("combobox");
        await fits(page, selector);
        await selector.selectOption("fr");
        await expect(page.locator("html")).toHaveAttribute("lang", "fr");
        assert.equal(new URL(page.url()).pathname, `/orders/${orderID}`);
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
      await page.goto(`${origin}/account/preferences?lang=ar`);
      if (portal === "customer")
        assert.equal(new URL(page.url()).pathname, "/ar/account/preferences");
      const preference = page
        .locator('[aria-labelledby="display-preferences-title"]')
        .getByRole("combobox");
      await expect(preference).toHaveValue("ar");
      await fits(page, preference);
      await hydrated(page);
      await preference.selectOption("ru");
      await expect(page.locator("html")).toHaveAttribute("lang", "ru");
      assert.equal(
        new URL(page.url()).pathname,
        `${portal === "customer" ? "/ru" : ""}/account/preferences`,
      );
      if (portal === "customer") {
        const workspaceFooter = page
          .getByRole("contentinfo")
          .getByRole("combobox");
        await expect(workspaceFooter).toHaveValue("ru");
        await hydrated(page);
        await workspaceFooter.selectOption("fr");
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
    if (usesStorefrontSheet(page))
      await inStorefrontSheet(page, selectJapanese);
    else
      await selectJapanese(page.getByRole("contentinfo").getByRole("combobox"));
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
