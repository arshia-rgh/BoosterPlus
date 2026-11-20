import type { Translator } from "../i18n/runtime";
import type { Cosmetics } from "../catalog/model";
import type { Product } from "./model";

// Preserve the textarea draft while staff type. Only nonblank, trimmed lines
// describe skins in the count, preview and submitted listing.
export function listingSkinCollection(collection: Cosmetics): Cosmetics {
  return {
    groups: collection.groups.map((group) => ({
      ...group,
      count: group.count
        .trim()
        .replace(/[۰-۹٠-٩]/g, (digit) =>
          String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)),
        ),
      names: group.names.map((name) => name.trim()).filter(Boolean),
    })),
  };
}

/** How many skins the groups name. This is a partial breakdown of the account, never its total. */
export function namedSkins(
  collection: Cosmetics | undefined,
): number | undefined {
  if (!collection) return undefined;
  let named = 0;
  for (const g of collection.groups) {
    if (
      !/^[1-9]\d{0,2}$/.test(g.count) ||
      Number(g.count) > 500 ||
      Number(g.count) !== g.names.length
    )
      return undefined;
    named += Number(g.count);
  }
  return named <= 1000 ? named : undefined;
}

/**
 * The reviewed account-wide skin total. An explicitly empty collection means
 * no skins. Only an accepted record may use its group sum, because that sum is
 * what the buyer saw before listings had their own total.
 */
function skinCount(product: Product, accepted: boolean): number | undefined {
  if (product.skin_count !== undefined) return product.skin_count;
  if (accepted) return namedSkins(product.skin_collection);
  return product.skin_collection?.groups.length === 0 ? 0 : undefined;
}

export function accountCount(
  product: Product,
  kind: "heroes" | "skins",
  accepted = false,
): number | string | undefined {
  const count =
    kind === "heroes" ? product.hero_count : skinCount(product, accepted);
  if (count !== undefined) return count;
  const labels =
    kind === "heroes" ? ["heroes", "hero count"] : ["skins", "skin count"];
  return product.attributes.find((a) =>
    labels.includes(a.label.trim().toLowerCase()),
  )?.value;
}
export function isCountAttribute(label: string): boolean {
  return ["heroes", "hero count", "skins", "skin count"].includes(
    label.trim().toLowerCase(),
  );
}

export function supersededCount(
  product: Product,
  label: string,
  accepted = false,
): boolean {
  const key = label.trim().toLowerCase();
  if (["heroes", "hero count"].includes(key))
    return product.hero_count !== undefined;
  if (["skins", "skin count"].includes(key))
    return skinCount(product, accepted) !== undefined;
  return false;
}

/** The muted note beside the public “Skin collection” heading. */
export function listedSkinsNote(
  product: Product,
  t?: Translator,
): string | undefined {
  const named = namedSkins(product.skin_collection);
  if (!named) return undefined;
  return product.skin_count === undefined
    ? t
      ? t("resale:accountSummary.listed", {
          defaultValue: "{{value}} listed",
          value: String(named),
        })
      : `${String(named)} listed`
    : t
      ? t("resale:accountSummary.ofListed", {
          defaultValue: "{{value}} of {{value1}} listed",
          value: String(named),
          value1: String(product.skin_count),
        })
      : `${String(named)} of ${String(product.skin_count)} listed`;
}
