import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
import { z } from "../validation";
import {
  supplierFieldSchema,
  supplierEligibilitySchema,
  supplierQuantitySchema,
} from "./contracts";
import type { RoutingProductReview } from "./routing-review";

// Staff-only contracts. Do not reuse these source/cost projections in shop pages.
export const routingFieldSchema = supplierFieldSchema.extend({
  pattern: z.string().optional(),
});
const fields = z
  .array(routingFieldSchema)
  .nullable()
  .transform((value) => value ?? []);
const strings = z
  .array(z.string())
  .nullable()
  .transform((value) => value ?? []);
export const routingIdentitySchema = z.object({
  game_id: z.string(),
  edition: z.string(),
  benefit: z.string(),
  units: z.string(),
  region: z.string(),
  delivery: z.string(),
  conditions: strings,
});
export const routingReferenceSchema = z.object({
  connection: z.string(),
  connection_version: z.number().int(),
  import_id: z.string(),
  product_id: z.string(),
  offer_id: z.string(),
  link_id: z.string(),
  link_version: z.number().int(),
  preference: z.number().int(),
  reviewed_fields: fields,
  inputs: z
    .array(z.object({ field_id: z.string(), provider_field_id: z.string() }))
    .nullable()
    .transform((value) => value ?? []),
});
export const routingSourceSchema = z.object({
  reference: routingReferenceSchema,
  name: z.string(),
  game: z.string(),
  platform: z.string(),
  description: z.string(),
  region: supplierEligibilitySchema,
  changed: z.boolean(),
  blocked: z.boolean(),
  issues: strings,
  offer: z.object({
    id: z.string(),
    name: z.string(),
    cost: z.string(),
    available: z.boolean(),
    suggested_delivery: z.string(),
    fields,
    quantity: supplierQuantitySchema,
    instruction: z.string(),
    code_request: z.boolean(),
    google_prompt: z.boolean(),
    game_exit: z.boolean(),
    review_issues: strings,
  }),
});
export const routingCatalogSchema = z.object({
  product_id: z.string(),
  version: z.number().int(),
  game_id: z.string(),
  title: z.string(),
  mode: z.string(),
  saved: z.boolean(),
  identity: routingIdentitySchema.nullable(),
  fields,
  sources: z.array(routingSourceSchema),
  pricing: z.object({
    markup_bps: z.number().int(),
    override_minor: z.string(),
  }),
  catalog_quantity: z.string(),
  catalog_amount_minor: z.string(),
  catalog_highest_cost: z.string(),
  issues: strings,
});
export type RoutingSource = z.infer<typeof routingSourceSchema>;
export type RoutingCatalog = z.infer<typeof routingCatalogSchema>;
export type RoutingIdentity = z.infer<typeof routingIdentitySchema>;
export type RoutingField = z.infer<typeof routingFieldSchema>;
export const routingEndpoint = (id: string) =>
  `/admin/shop/products/${encodeURIComponent(id)}/routing`;
export const sourceKey = (source: RoutingSource) =>
  JSON.stringify([
    source.reference.connection,
    source.reference.product_id,
    source.reference.offer_id,
  ]);

/** Convert exact imported decimal notation to the review's bounded plain form. */
export function plainDecimal(raw: string): string | null {
  const exponentParts = raw.split(/[eE]/);
  if (exponentParts.length > 2) return null;
  const [mantissa = "", exponentText] = exponentParts;
  if (exponentText !== undefined) {
    const unsigned = /^[+-]/.test(exponentText)
      ? exponentText.slice(1)
      : exponentText;
    if (!/^\d{1,2}$/.test(unsigned)) return null;
  }
  const parts = mantissa.split(".");
  const [integerPart = "", fractionPart = ""] = parts;
  if (
    parts.length > 2 ||
    !/^\d{1,12}$/.test(integerPart) ||
    (parts.length === 2 && !/^\d{1,18}$/.test(fractionPart))
  )
    return null;
  const exponent = Number(exponentText ?? 0);
  if (Math.abs(exponent) > 18) return null;
  const digits = integerPart + fractionPart;
  const point = integerPart.length + exponent;
  const decimal =
    point <= 0
      ? "0." + "0".repeat(-point) + digits
      : point >= digits.length
        ? digits + "0".repeat(point - digits.length)
        : digits.slice(0, point) + "." + digits.slice(point);
  const [whole = "0", fraction = ""] = decimal.split(".");
  const integer = whole.replace(/^0+(?=\d)/, "");
  const tail = fraction.replace(/0+$/, "");
  if (integer.length > 12 || tail.length > 18) return null;
  return integer + (tail ? "." + tail : "");
}
function scaled(raw: string) {
  const plain = plainDecimal(raw);
  if (!plain) return null;
  const [whole = "0", fraction = ""] = plain.split(".");
  return BigInt(whole + fraction.padEnd(18, "0"));
}
export function quantityText(source: RoutingSource, t?: Translator) {
  const value = source.offer.quantity;
  return value.kind === "one"
    ? copy(t, "suppliers:routingApi.onePack", "One pack")
    : t
      ? t("suppliers:routingApi.step", {
          defaultValue: "{{min}}–{{value}}; step {{step}}",
          min: value.min,
          value:
            value.max === "0"
              ? t("suppliers:routingApi.unlimited", {
                  defaultValue: "unlimited",
                })
              : value.max,
          step: value.step,
        })
      : `${value.min}–${value.max === "0" ? "unlimited" : value.max}; step ${value.step}`;
}
function sameQuantity(left: RoutingSource, right: RoutingSource) {
  const a = left.offer.quantity,
    b = right.offer.quantity;
  return (
    a.kind === b.kind &&
    (a.kind === "one" ||
      (a.kind === "multiple" &&
        [
          [a.min, b.min],
          [a.max, b.max],
          [a.step, b.step],
        ].every(([leftValue = "", rightValue = ""]) => {
          const value = scaled(leftValue);
          return value !== null && value === scaled(rightValue);
        })))
  );
}
function minimumQuantity(source: RoutingSource) {
  if (source.offer.quantity.kind === "one") return "1";
  const rules = source.offer.quantity;
  let minimum = scaled(rules.min);
  const maximum = scaled(rules.max),
    step = scaled(rules.step);
  if (
    rules.kind !== "multiple" ||
    minimum === null ||
    maximum === null ||
    step === null
  )
    return null;
  if (step > 0n) {
    const count = (minimum + step - 1n) / step;
    minimum = (count === 0n ? 1n : count) * step;
  }
  if (minimum <= 0n || (maximum > 0n && minimum > maximum)) return null;
  const digits = minimum.toString().padStart(19, "0");
  return plainDecimal(digits.slice(0, -18) + "." + digits.slice(-18));
}
export function routingPriceEvidence(sources: readonly RoutingSource[]) {
  const first = sources[0];
  if (!first || sources.some((source) => !sameQuantity(source, first)))
    return null;
  const quantity = minimumQuantity(first);
  if (!quantity || (scaled(quantity) ?? 0n) <= 0n) return null;
  let highest = 0n,
    cost: string | null = null;
  for (const source of sources) {
    if (!source.offer.available || source.blocked) continue;
    const amount = scaled(source.offer.cost);
    if (amount === null) return null;
    if (amount > highest) {
      highest = amount;
      cost = plainDecimal(source.offer.cost);
    }
  }
  return { quantity, cost };
}
export function routingComparison(
  identity: RoutingIdentity,
  game: string,
  source: RoutingSource,
  first: RoutingSource,
  t?: Translator,
): RoutingProductReview["comparison"] {
  const review = (product: string, offer: string) => ({
    product,
    offer,
    state: "review" as const,
    explanation: copy(
      t,
      "suppliers:routingApi.confirmUsingTheSourceRequirementsASimilar",
      "Confirm using the source requirements. A similar name is not proof of equivalence.",
    ),
  });
  const region = source.region;
  const regionText = [
    region.global ? copy(t, "suppliers:routingApi.global", "Global") : "",
    ...(region.regions ?? []),
    ...(region.countries ?? []),
    region.policy_kind,
    ...(region.policy_countries ?? []),
    ...(region.excluded_countries ?? []).map((country) =>
      t
        ? t("suppliers:routingApi.excludes", {
            defaultValue: "Excludes {{country}}",
            country: country,
          })
        : `Excludes ${country}`,
    ),
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    game: review(game, source.game),
    edition: review(identity.edition, source.platform || source.name),
    benefit: review(identity.benefit, source.name),
    units: review(identity.units, source.offer.name || source.name),
    region: review(
      identity.region,
      regionText ||
        copy(
          t,
          "suppliers:routingApi.checkTheSourceInstructions",
          "Check the source instructions",
        ),
    ),
    delivery: review(
      deliveryLabel(identity.delivery, t),
      deliveryLabel(source.offer.suggested_delivery, t),
    ),
    conditions: review(
      identity.conditions.join("\n"),
      [source.description, source.offer.instruction]
        .filter(Boolean)
        .join("\n") ||
        copy(
          t,
          "suppliers:routingApi.checkTheSupplierSCurrentPurchaseConditions",
          "Check the supplier's current purchase conditions",
        ),
    ),
    quantity: {
      product: quantityText(first, t),
      offer: quantityText(source, t),
      state: sameQuantity(source, first) ? "matches" : "different",
      explanation: copy(
        t,
        "suppliers:routingApi.thisEditorLinksMatchingQuantityRulesDifferent",
        "This editor links matching quantity rules. Different packs or quantity ranges need a separate product review.",
      ),
    },
  };
}

function deliveryLabel(value: string, t?: Translator): string {
  if (value === "id")
    return copy(t, "suppliers:routingApi.instantTopUp", "Instant top-up");
  if (value === "code")
    return copy(t, "suppliers:routingApi.digitalCode", "Digital code");
  if (value === "account")
    return copy(t, "suppliers:routingApi.accountSignIn", "Account sign-in");
  return value;
}
