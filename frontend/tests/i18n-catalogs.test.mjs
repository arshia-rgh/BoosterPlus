import test from "node:test";
import assert from "node:assert/strict";
import { locales, validateCatalogs } from "../scripts/check-i18n.mjs";

const complete = () =>
  Object.fromEntries(
    locales.map((locale) => [
      locale,
      {
        welcome: "Hello {{name}}",
        ...Object.fromEntries(
          new Intl.PluralRules(locale)
            .resolvedOptions()
            .pluralCategories.map((category) => [
              `items_${category}`,
              "{{count}} items",
            ]),
        ),
      },
    ]),
  );

test("accepts each locale's plural categories and named placeholders", () => {
  assert.deepEqual(validateCatalogs(complete()), []);
});

test("detects missing, extra and incompatible interpolation keys", () => {
  const catalogs = complete();
  delete catalogs.ar.items_two;
  catalogs.ru.extra = "Unexpected";
  catalogs.fr.welcome = "Bonjour {{wrongName}}";
  const errors = validateCatalogs(catalogs);
  assert.ok(errors.some((error) => error.includes("ar:items_two: missing")));
  assert.ok(errors.some((error) => error.includes("ru:extra: extra")));
  assert.ok(errors.some((error) => error.includes("fr:welcome: incompatible")));
});

test("rejects HTML entities, which render literally (#633)", () => {
  const catalogs = complete();
  catalogs.en.welcome = "Hello {{name}}, you can&apos;t";
  catalogs.fr.welcome = "Bonjour {{name}} &#39;";
  catalogs.ja.welcome = "{{name}} &#x27;";
  catalogs.ru.welcome = "{{name}} & co; R&D";
  const errors = validateCatalogs(catalogs).filter((error) =>
    error.includes("HTML entity"),
  );
  assert.deepEqual(errors.sort(), [
    "en:welcome: HTML entity; write the character",
    "fr:welcome: HTML entity; write the character",
    "ja:welcome: HTML entity; write the character",
  ]);
});

test("rejects broken interpolation and markup, retaining named link placeholders", () => {
  const catalogs = complete();
  catalogs.fr.welcome = "Bonjour {{name}";
  for (const locale of locales)
    catalogs[locale].link = "Read <terms>terms</terms>";
  catalogs.ja.link = "<terms>利用規約";
  catalogs.ar.link = "<wrong>الشروط</wrong>";
  const errors = validateCatalogs(catalogs);
  assert.ok(
    errors.some((error) => error.includes("Invalid named interpolation")),
  );
  assert.ok(
    errors.some((error) => error.includes("Unclosed translated markup")),
  );
  assert.ok(errors.some((error) => error.includes("incompatible rich-text")));
});
