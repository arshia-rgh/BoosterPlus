import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const locales = ["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"];
const plural = /_(zero|one|two|few|many|other)$/;

export function flatten(value, prefix = "", result = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`Catalog object required: ${prefix || "root"}`);
  for (const [key, item] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof item === "string") {
      if (!item.trim()) throw new Error(`Empty translation: ${path}`);
      result[path] = item;
    } else flatten(item, path, result);
  }
  return result;
}

export function placeholders(text) {
  const tokens = [
    ...text.matchAll(
      /\{\{\s*([A-Za-z][A-Za-z0-9_]*)(?:\s*,\s*[^{}]+)?\s*\}\}/g,
    ),
  ];
  const rest = text.replace(
    /\{\{\s*([A-Za-z][A-Za-z0-9_]*)(?:\s*,\s*[^{}]+)?\s*\}\}/g,
    "",
  );
  if (rest.includes("{{") || rest.includes("}}"))
    throw new Error("Invalid named interpolation syntax");
  return [...new Set(tokens.map((token) => token[1]))].sort();
}

function markup(text) {
  const stack = [];
  const names = new Set();
  for (const match of text.matchAll(/<(\/?)([A-Za-z][\w-]*|\d+)(\s*\/?)>/g)) {
    const [, close, name, self] = match;
    names.add(name);
    if (close) {
      if (stack.pop() !== name) throw new Error("Unbalanced translated markup");
    } else if (!self.trim()) stack.push(name);
  }
  if (stack.length) throw new Error("Unclosed translated markup");
  return [...names].sort();
}

export function validateCatalogs(catalogs) {
  const issues = [];
  const source = flatten(catalogs.en);
  const bases = new Set(
    Object.keys(source).map((key) => key.replace(plural, "")),
  );
  for (const locale of locales) {
    if (!catalogs[locale]) {
      issues.push(`${locale}: missing catalog`);
      continue;
    }
    const entries = flatten(catalogs[locale]);
    for (const base of bases) {
      const isPlural = Object.keys(source).some(
        (key) => key.startsWith(`${base}_`) && plural.test(key),
      );
      const expected = isPlural
        ? new Intl.PluralRules(locale)
            .resolvedOptions()
            .pluralCategories.map((category) => `${base}_${category}`)
        : [base];
      // Explicit zero/exact-one wording may be supplied even in one-form locales.
      for (const key of expected) {
        if (!(key in entries)) issues.push(`${locale}:${key}: missing key`);
      }
    }
    for (const [key, value] of Object.entries(entries)) {
      // Catalog text is rendered as text, so an entity shows literally (#633).
      if (/&(?:[a-z][a-z0-9]*|#\d+|#x[\da-f]+);/i.test(value))
        issues.push(`${locale}:${key}: HTML entity; write the character`);
      const base = key.replace(plural, "");
      const original = source[key] ?? source[`${base}_other`];
      if (!bases.has(base) || original === undefined) {
        issues.push(`${locale}:${key}: extra key`);
        continue;
      }
      try {
        const expected = placeholders(original);
        const actual = placeholders(value);
        // A zero, singular or dual noun can express the count without a digit
        // (notably Arabic). All other named values must remain interpolated.
        const mayOmitCount =
          /_(zero|one|two)$/.test(key) && !actual.includes("count");
        const compatible = mayOmitCount
          ? expected.filter((name) => name !== "count")
          : expected;
        if (JSON.stringify(actual) !== JSON.stringify(compatible))
          issues.push(
            `${locale}:${key}: incompatible interpolation placeholders`,
          );
        if (JSON.stringify(markup(value)) !== JSON.stringify(markup(original)))
          issues.push(`${locale}:${key}: incompatible rich-text placeholders`);
      } catch (error) {
        issues.push(`${locale}:${key}: ${error.message}`);
      }
    }
  }
  return issues;
}

export async function checkCatalogDirectory(directory) {
  const namespaces = (await readdir(resolve(directory, "en"))).filter((name) =>
    name.endsWith(".json"),
  );
  const errors = [];
  let messages = 0;
  for (const namespace of namespaces) {
    const catalogs = {};
    for (const locale of locales) {
      try {
        catalogs[locale] = JSON.parse(
          await readFile(resolve(directory, locale, namespace), "utf8"),
        );
      } catch (error) {
        errors.push(`${locale}/${namespace}: ${error.code ?? error.message}`);
      }
    }
    if (catalogs.en) {
      messages += Object.keys(flatten(catalogs.en)).length;
      errors.push(
        ...validateCatalogs(catalogs).map((error) => `${namespace}: ${error}`),
      );
    }
  }
  for (const locale of locales.slice(1)) {
    for (const file of await readdir(resolve(directory, locale))) {
      if (file.endsWith(".json") && !namespaces.includes(file))
        errors.push(`${locale}/${file}: extra namespace`);
    }
  }
  return { errors, namespaces: namespaces.length, messages };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const result = await checkCatalogDirectory(
    fileURLToPath(new URL("../app/i18n/locales", import.meta.url)),
  );
  for (const error of result.errors) console.error(error);
  if (result.errors.length) process.exitCode = 1;
  else
    console.log(
      `Localization catalogs: ${result.namespaces} namespaces, ${result.messages} English messages, ${locales.length} locales; keys, plural categories, syntax and placeholders match.`,
    );
}
