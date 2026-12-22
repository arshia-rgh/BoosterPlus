import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// #570 review rounds 1–2: a key with a defaultValue renders English in every
// language when no catalog has it, and the catalog checks cannot see that.
// Every literal key on the staff finance pages must exist in all catalogs.
const files = [
  "payments/finance.tsx",
  "payments/finance-payments.tsx",
  "payments/case-queue.tsx",
  "payments/policy-editor.tsx",
  "payments/policy-preview.tsx",
  "payments/policy-workspace.tsx",
  "payments/reconciliation.tsx",
  "wallet/finance.tsx",
  "wallet/finance-withdrawals.tsx",
  "wallet/person.tsx",
  "wallet/staff-history.tsx",
  "earnings/staff-list.tsx",
  "earnings/staff-agreement.tsx",
  "resale/payout-queue.tsx",
];
const locales = ["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"];
const read = (path: string) =>
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed lists above
  readFileSync(path, "utf8");
const catalogs = new Map<string, unknown>();
function has(locale: string, namespace: string, key: string) {
  const path = `app/i18n/locales/${locale}/${namespace}.json`;
  if (!catalogs.has(path)) catalogs.set(path, JSON.parse(read(path)));
  const parts = key.split(".");
  const leaf = parts.pop() ?? "";
  let node = catalogs.get(path);
  for (const part of parts)
    node =
      typeof node === "object" && node !== null
        ? // eslint-disable-next-line security/detect-object-injection -- walks a catalog by a literal key from the source.
          (node as Record<string, unknown>)[part]
        : undefined;
  if (typeof node !== "object" || node === null) return false;
  // A plural message is stored as key_one, key_other, …
  return Object.entries(node).some(
    ([name, value]) =>
      typeof value === "string" &&
      (name === leaf || name.startsWith(leaf + "_")),
  );
}

it.each(files)("resolves every message key in %s", (file) => {
  const source = read(`app/${file}`);
  const namespaces = [...source.matchAll(/useI18n\(\s*"([\w-]+)"/g)].map(
    (match) => match[1] ?? "",
  );
  const keys = new Set<string>();
  for (const match of source.matchAll(
    /\bt\(\s*"([^"]+)"|i18nKey="([^"]+)"|localizedText\(\s*"([^"]+)"/g,
  ))
    keys.add(match[1] ?? match[2] ?? match[3] ?? "");
  for (const match of source.matchAll(/i18nKey=\{([^}]*)\}/g))
    // Only dotted literals are keys; others are compared values.
    for (const literal of (match[1] ?? "").matchAll(/"([\w:-]+\.[\w.]+)"/g))
      keys.add(literal[1] ?? "");
  const missing: string[] = [];
  for (const raw of keys) {
    const [namespace, key] = raw.includes(":")
      ? (raw.split(":") as [string, string])
      : [undefined, raw];
    for (const locale of locales) {
      const found = namespace
        ? has(locale, namespace, key)
        : namespaces.some((name) => has(locale, name, key));
      if (!found) missing.push(`${locale}:${raw}`);
    }
  }
  expect(missing).toEqual([]);
});
