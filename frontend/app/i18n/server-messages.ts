import extra from "./locales/en/server-extra.json";
import type { Translator } from "./runtime";
import type { Locale } from "./locale";
import { createFormatters } from "./format";

// The wire contract stays English. Only repository-owned, exact source copy is
// translated at presentation; custom rejection rules and provider text survive.
const extraFixed = new Map([
  ...Object.entries(extra.values).map(
    ([key, text]) => [text, `server-extra:values.${key}`] as const,
  ),
  [extra.dynamic.integer, "server-extra:dynamic.integer"] as const,
]);
// The English field messages come from the `server` catalog the page already
// loaded with its language (#344: the bundle no longer carries a second
// copy). Where it is not loaded, its translation is not either, and the
// message stays exact, as before.
const fieldKeys = new WeakMap<Translator, Map<string, string>>();
function fixedKey(message: string, t: Translator) {
  let keys = fieldKeys.get(t);
  if (!keys) {
    const english: unknown = t("server:fields", {
      lng: "en",
      returnObjects: true,
      defaultValue: {},
    });
    keys = new Map(
      Object.entries(english && typeof english === "object" ? english : {})
        .filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        )
        .map(([key, text]) => [text, `server:fields.${key}`]),
    );
    // A later navigation may still add the catalog to this translator.
    if (keys.size) fieldKeys.set(t, keys);
  }
  return extraFixed.get(message) ?? keys.get(message);
}
const newsLabels = new Map<string, string>(
  Object.entries(extra.labels).map(([key, text]) => [text, key]),
);
const dynamicDefaults = new Map(Object.entries(extra.dynamic));
const counts: readonly [RegExp, keyof typeof extra.dynamic][] = [
  [/^Choose up to ([0-9]{1,19}) items\.$/, "chooseItems"],
  [/^Exclude up to ([0-9]{1,19}) items\.$/, "excludeItems"],
  [/^Choose up to ([0-9]{1,19}) games\.$/, "chooseGames"],
];

/** Localize known field messages without changing their source, path or code. */
export function localizeServerMessage(
  message: string,
  t: Translator,
  locale: Locale = "en",
): string {
  if (locale === "en") return message;
  const key = fixedKey(message, t);
  if (key) return t(key, { defaultValue: message });
  const { formatNumber, formatMoney } = createFormatters(locale);
  const number = (value: string) => formatNumber(BigInt(value));
  const dynamic = (
    key: keyof typeof extra.dynamic,
    values: Record<string, unknown>,
  ) =>
    t(`server-extra:dynamic.${key}`, {
      ...values,
      defaultValue: dynamicDefaults.get(key) ?? message,
    });
  for (const [pattern, key] of counts) {
    const match = pattern.exec(message);
    if (match?.[1]) return dynamic(key, { maximum: number(match[1]) });
  }
  const discount =
    /^Discounts above ([0-9]{1,3})% need the owner\. Enter \1 or less\.$/.exec(
      message,
    );
  if (discount?.[1])
    return dynamic("discountOwner", { maximum: number(discount[1]) });
  const discountMaximum =
    /^Discounts above ([0-9]{1,3})% are not allowed\. Enter \1 or less\.$/.exec(
      message,
    );
  if (discountMaximum?.[1])
    return dynamic("discountMaximum", { maximum: number(discountMaximum[1]) });
  const fixedShare =
    /^A fixed coupon can be at most ([0-9]{1,3})% of the minimum subtotal\. Raise the minimum subtotal or lower the amount\.$/.exec(
      message,
    );
  if (fixedShare?.[1])
    return dynamic("couponFixedShare", { maximum: number(fixedShare[1]) });
  const skins =
    /^Total can’t be lower than the ([0-9]{1,19}) skins named below\.$/.exec(
      message,
    );
  if (skins?.[1]) return dynamic("skinTotal", { count: number(skins[1]) });
  const pay =
    /^Enter at most USD ([0-9]{1,19})\.([0-9]{2}), the agreed pay\.$/.exec(
      message,
    );
  if (pay?.[1] && pay[2])
    return dynamic("payMaximum", {
      amount: formatMoney(BigInt(pay[1]) * 100n + BigInt(pay[2]), "USD"),
    });
  for (const [label, key] of newsLabels) {
    const translated = () =>
      t(`server-extra:labels.${key}`, { defaultValue: label });
    if (
      message ===
      `${label} contains unsupported characters. Remove hidden control characters and try again.`
    )
      return dynamic("newsControls", { label: translated() });
    if (message === `Enter ${label.toLowerCase()} before publication.`)
      return dynamic("newsRequired", { label: translated() });
    if (message.startsWith(`${label} must be `)) {
      const length =
        /^([0-9]{1,19}) characters or fewer \(currently ([0-9]{1,19})\)\.$/.exec(
          message.slice(`${label} must be `.length),
        );
      if (length?.[1] && length[2])
        return dynamic("newsLength", {
          label: translated(),
          maximum: number(length[1]),
          current: number(length[2]),
        });
    }
  }
  return message;
}
