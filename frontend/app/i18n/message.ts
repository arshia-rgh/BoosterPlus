import type { Translator } from "./runtime";
import type { Locale } from "./locale";
import { createFormatters } from "./format";

/** Keep application copy separate from authored text until it is displayed. */
export type LocalizedMessage = {
  key: `${string}:${string}`;
  defaultValue: string;
  values?: Record<string, unknown>;
};
export type LocalizedText = string | LocalizedMessage;
/** A validator can return a descriptor for a form or translated copy for an immediate caller. */
export type ValidationCopy = (
  key: LocalizedMessage["key"],
  options: { defaultValue: string } & Record<string, unknown>,
) => LocalizedText;

export function localizedText(
  key: `${string}:${string}`,
  {
    defaultValue,
    ...values
  }: { defaultValue: string } & Record<string, unknown>,
): LocalizedMessage {
  return { key, defaultValue, values };
}
/** Money interpolation keeps the exact minor units until the active locale is known. */
export function moneyValue(minor: string, currency = "USD") {
  return { kind: "money" as const, minor, currency };
}
function isMoney(value: unknown): value is ReturnType<typeof moneyValue> {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    value.kind === "money" &&
    "minor" in value &&
    typeof value.minor === "string" &&
    /^-?[0-9]+$/.test(value.minor) &&
    "currency" in value &&
    typeof value.currency === "string" &&
    /^[A-Z]{3}$/.test(value.currency)
  );
}
function isMessage(value: unknown): value is LocalizedMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "key" in value &&
    typeof value.key === "string" &&
    value.key.includes(":") &&
    "defaultValue" in value &&
    typeof value.defaultValue === "string"
  );
}
export function resolveLocalizedText(
  value: LocalizedText,
  t: Translator,
  locale: Locale = "en",
): string {
  if (typeof value === "string") return value;
  const formatted = new Set(
    [...value.defaultValue.matchAll(/\{\{\s*([^,}]+)\s*,/g)].map((match) =>
      match[1]?.trim(),
    ),
  );
  const { formatNumber, formatMoney } = createFormatters(locale);
  const values = Object.fromEntries(
    Object.entries(value.values ?? {}).map(([key, item]) => [
      key,
      isMessage(item)
        ? resolveLocalizedText(item, t, locale)
        : isMoney(item)
          ? formatMoney(item.minor, item.currency)
          : (typeof item === "number" || typeof item === "bigint") &&
              key !== "count" &&
              !formatted.has(key)
            ? formatNumber(item)
            : item,
    ]),
  );
  // Plural selection keeps a numeric count; interpolated display numbers use this locale.
  return t(value.key, { ...values, defaultValue: value.defaultValue });
}

/** Validate compatible text restored from local route state. */
export function isLocalizedText(value: unknown): value is LocalizedText {
  return typeof value === "string" || isMessage(value);
}
