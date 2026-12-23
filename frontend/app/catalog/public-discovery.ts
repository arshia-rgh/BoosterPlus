import { z } from "../validation";
import { publicDiscountSchema } from "../discounts/price-model";
import { rankRouteSchema } from "../fulfillment/model";
import { capabilitySchema } from "./discovery-model";
import type { Release } from "./model";
import type { TFunction } from "i18next";

/**
 * Game names joined for a "Paused:" or "Not open yet:" line (card #372).
 * A name never splits, and Latin names keep their order in RTL.
 */
export function gameNameList(names: readonly string[], locale: string) {
  return new Intl.ListFormat(locale, {
    // Unit lists join Chinese names with no separator at all.
    type: locale === "en" ? "unit" : "conjunction",
  }).format(
    names.map((name) =>
      locale === "en" ? name : `\u2068${name.replaceAll(" ", "\u00a0")}\u2069`,
    ),
  );
}

export const serviceNames = {
  boost: "Boosting",
  shop: "Shop",
  accounts: "Accounts",
  news: "News",
} as const;
export type ServiceKind = keyof typeof serviceNames;
export function serviceLabel(kind: ServiceKind, t?: TFunction) {
  // eslint-disable-next-line security/detect-object-injection -- Only the closed ServiceKind union can index this static label map.
  const label = serviceNames[kind];
  return t
    ? t(`services.${kind}`, { ns: "catalog", defaultValue: label })
    : label;
}
export const promotionViewSchema = z.object({
  key: z.string(),
  title: z.string(),
  description: z.string(),
  service: z.enum(["boost", "accounts", "shop", "news"]),
  target: z.enum(["package", "account", "shop", "news"]),
  package: z.string().optional(),
  variant: z.string().optional(),
  listing_id: z.string().optional(),
  article_id: z.string().optional(),
  article_slug: z.string().optional(),
  article_image: z.string().optional(),
  article_image_alt: z.string().optional(),
  product_id: z.string().optional(),
  quantity: z.number().int().min(1).max(100).optional(),
  release_id: z.string(),
  currency: z.string(),
  amount_minor: z.string(),
  original_minor: z.string().optional(),
  /** Automatic discount behind original_minor; absent for coupon offers. */
  discount: publicDiscountSchema.optional(),
  coupon_code: z.string().optional(),
  coupon_version: z.number().int().optional(),
  starts_at: z.string(),
  ends_at: z.string().optional(),
  priority: z.number().int(),
  remaining: z.number().int().nonnegative().optional(),
  indicative: z.boolean(),
  /** AF2 plate facts (backend-fields.md "Featured offer plate fields"). */
  rank_route: rankRouteSchema.optional().catch(undefined),
  account_rank: z.string().max(80).optional().catch(undefined),
  skin_count: z.number().int().min(0).max(10000).optional().catch(undefined),
});
export const discoveryViewSchema = z.object({
  game_id: z.string(),
  release_id: z.string(),
  capabilities: z.array(capabilitySchema).length(4),
  promotions: z.array(promotionViewSchema).max(12),
});
export type DiscoveryView = z.infer<typeof discoveryViewSchema>;
/** Where a featured offer leads, with its variant, amount and coupon. */
export function promotionHref(
  slug: string,
  offer: DiscoveryView["promotions"][number],
) {
  const query = new URLSearchParams();
  if (offer.variant) query.set("variant", offer.variant);
  if (offer.quantity) query.set("quantity", String(offer.quantity));
  if (offer.coupon_code) query.set("coupon", offer.coupon_code);
  const search = query.size ? `?${query.toString()}` : "";
  switch (offer.target) {
    case "package":
      return `/games/${slug}/packages/${encodeURIComponent(offer.package ?? "")}${search}`;
    case "news":
      return `/games/${slug}/news/${encodeURIComponent(offer.article_slug ?? "")}`;
    case "shop":
      return `/games/${slug}/shop/${encodeURIComponent(offer.product_id ?? "")}${search}`;
    case "account":
      return `/games/${slug}/accounts/${encodeURIComponent(offer.listing_id ?? "")}`;
  }
}
export function capabilitiesFor(release: Release, t?: TFunction) {
  return (Object.keys(serviceNames) as ServiceKind[]).map((service) => {
    const policy = release.configuration.discovery?.capabilities.find(
      (p) => p.service === service,
    ) ?? {
      service,
      state:
        !release.configuration.discovery &&
        ((service === "boost" &&
          (release.configuration.services.length > 0 ||
            release.configuration.packages.length > 0)) ||
          service === "accounts")
          ? ("active" as const)
          : ("off" as const),
      description: "",
      reason: "",
    };
    return release.paused && policy.state !== "off"
      ? {
          ...policy,
          authored: false,
          state: "paused" as const,
          reason: t
            ? t("services.temporarilyUnavailable", {
                defaultValue:
                  "Services for this game are temporarily unavailable.",
              })
            : "Services for this game are temporarily unavailable.",
        }
      : // Staff write reasons in English; mark them so (card #372).
        { ...policy, authored: policy.reason !== "" };
  });
}
export function serviceAvailable(release: Release, kind: ServiceKind) {
  return capabilitiesFor(release).some(
    (policy) => policy.service === kind && policy.state === "active",
  );
}
export function selectedService(
  pathname: string,
  params: URLSearchParams,
): ServiceKind | null {
  if (/^\/games\/[^/]+\/(boosting|services|packages)(\/|$)/.test(pathname))
    return "boost";
  if (/\/games\/[^/]+\/accounts(?:\/|$)/.test(pathname)) return "accounts";
  if (/\/games\/[^/]+\/shop(?:\/|$)/.test(pathname)) return "shop";
  if (/\/games\/[^/]+\/news(?:\/|$)/.test(pathname)) return "news";
  const value = params.get("service");
  if (
    value === "boost" ||
    value === "accounts" ||
    value === "shop" ||
    value === "news"
  )
    return value;
  return params.get("path") === "custom" || params.get("path") === "packages"
    ? "boost"
    : null;
}
