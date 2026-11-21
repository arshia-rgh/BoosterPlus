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

// The storefront sheet is the only header language control below 1024.
// Exercise the same trigger and dismiss action a visitor uses.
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
  await sheet.locator(".site-menu-close").click();
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
}

async function entryLanguage(page, portal, check) {
  if (portal === "customer" && usesStorefrontSheet(page)) {
    await expect(page.locator(".header-entry-language")).toBeHidden();
    await inStorefrontSheet(page, check);
  } else {
    await check(page.getByRole("banner").getByRole("combobox"));
  }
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
      assert.match(await response.text(), /<html[^>]+lang="fr"[^>]+dir="ltr"/);
      await entryLanguage(page, portal, async (selector) => {
        await expect(selector).toHaveValue("fr");
        assert.deepEqual(
          await selector.locator("option").allTextContents(),
          names,
        );
      });
      const input = page
        .locator('.sign-in-panel input[name="email"]:visible')
        .first();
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
        await entryLanguage(page, portal, async (selector) => {
          await selector.selectOption(locale);
          await expect(page.locator("html")).toHaveAttribute("lang", locale);
          await fits(page, selector);
        });
        await expect(page.locator("html")).toHaveAttribute("dir", direction);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          catalog.identity[portalTitles[portal]],
        );
        await expect(input).toHaveValue("bilingual@example.test");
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
      const persisted = await page.goto(`${origin}/login`);
      assert.match(await persisted.text(), /<html[^>]+lang="ru"[^>]+dir="ltr"/);
      await entryLanguage(page, portal, (selector) =>
        expect(selector).toHaveValue("ru"),
      );
      if (portal !== "customer") {
        // Only the source host has the saved Russian preference.
        await context.addCookies([
          { name: "playora_locale", value: "en", url: origins.customer },
        ]);
        const terms = page
          .locator(`a[href^="${origins.customer}/terms"]`)
          .first();
        await expect(terms).toHaveAttribute(
          "href",
          origins.customer + "/terms?lang=ru",
        );
        const [termsPage] = await Promise.all([
          context.waitForEvent("page"),
          terms.click(),
        ]);
        await expect(termsPage).toHaveURL(origins.customer + "/terms?lang=ru");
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
      await page.goto(`${origin}/account/preferences?lang=ar`);
      const preference = page
        .locator('[aria-labelledby="display-preferences-title"]')
        .getByRole("combobox");
      await expect(preference).toHaveValue("ar");
      await fits(page, preference);
      await preference.selectOption("ru");
      await expect(page.locator("html")).toHaveAttribute("lang", "ru");
      assert.equal(new URL(page.url()).pathname, "/account/preferences");
      if (portal === "customer") {
        const workspaceFooter = page
          .getByRole("contentinfo")
          .getByRole("combobox");
        await expect(workspaceFooter).toHaveValue("ru");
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
    const selectJapanese = async (selector) => {
      await selector.selectOption("ja");
      await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    };
    if (usesStorefrontSheet(page))
      await inStorefrontSheet(page, selectJapanese);
    else
      await selectJapanese(page.getByRole("contentinfo").getByRole("combobox"));
    await expect(heading).toHaveText("PLAYORAに問い合わせる");
    assert.equal(
      new URL(page.url()).search,
      "?ticket=a%2fb~c&ref=order%20history&lang=ja",
    );
    assert.equal(new URL(page.url()).hash, "#main");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
