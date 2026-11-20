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

export function localizedText(
  key: `${string}:${string}`,
  {
    defaultValue,
    ...values
  }: { defaultValue: string } & Record<string, unknown>,
): LocalizedMessage {
  return { key, defaultValue, values };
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
  const { formatNumber } = createFormatters(locale);
  const values = Object.fromEntries(
    Object.entries(value.values ?? {}).map(([key, item]) => [
      key,
      isMessage(item)
        ? resolveLocalizedText(item, t, locale)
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
