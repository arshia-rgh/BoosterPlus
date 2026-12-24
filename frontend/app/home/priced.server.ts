import type { Release } from "../catalog/model";
import type { PublicProduct } from "../shop/model";
import { fixedClimb, packageAvailability } from "../catalog/package-overview";
import { loadShopPage } from "../shop/loaders.server";
import type { PricedItems } from "./offers";

/** At most one row of four plates, shared between the two kinds. */
const shown = 4;

/**
 * The home's priced band (card #384): the selected game's real catalog items
 * when nothing is curated. Packages only while boosting is active and shop
 * items only while the shop is, each with its exact published price; nothing
 * is invented, and a game with neither gets no band.
 */
export function pricedItems(
  slug: string,
  release: Release | null,
  products: readonly PublicProduct[],
  open: { boost: boolean; shop: boolean },
): PricedItems | null {
  const packages =
    release?.slug === slug && open.boost
      ? release.configuration.packages.flatMap((pack) => {
          const service = release.configuration.services.find(
            (item) => item.key === pack.service,
          );
          // Only what can be ordered now, as the boosting list counts it.
          const variants = pack.variants.filter(
            (variant) =>
              packageAvailability(variant, service, true).orderable &&
              (release.prices?.[`${pack.key}/${variant.key}`] ??
                /^[1-9][0-9]{0,11}$/.test(variant.amount_minor)),
          );
          const first = variants[0];
          if (!first) return [];
          const [from, to] = fixedClimb(release, service, first) ?? [];
          return [
            {
              pack: { ...pack, description: "", variants },
              prices: Object.fromEntries(
                variants.flatMap((variant) => {
                  const key = `${pack.key}/${variant.key}`;
                  // eslint-disable-next-line security/detect-object-injection -- key is the package/variant pair the release itself publishes.
                  const price = release.prices?.[key];
                  return price ? [[key, price]] : [];
                }),
              ),
              route: from && to ? { from: from.rank, to: to.rank } : undefined,
            },
          ];
        })
      : [];
  const shop = open.shop
    ? products.filter(
        (product) =>
          product.game_slug === slug &&
          (product.definition.supplier
            ? product.supplier_available
            : Object.values(product.available).some((count) => count > 0)) &&
          product.definition.variants.some((variant) => variant.enabled),
      )
    : [];
  const packageCount = Math.min(
    packages.length,
    Math.max(shown - shop.length, shown / 2),
  );
  const shopCount = Math.min(shop.length, shown - packageCount);
  if (!packageCount && !shopCount) return null;
  return {
    packages: packages.slice(0, packageCount),
    shop: spread(shop, shopCount),
  };
}

/** `count` items spread evenly over the list (the shop's own order, smallest
 * amount first), so the band shows the range of top-ups, not only the
 * smallest. */
export function spread<T>(items: readonly T[], count: number): T[] {
  if (count >= items.length) return [...items];
  if (count <= 1) return items.slice(0, count);
  return Array.from(
    { length: count },
    (_, index) =>
      items[Math.round((index * (items.length - 1)) / (count - 1))] as T,
  );
}

/** The shop's first page in its default order, or nothing after 1.5 s: the
 * band is left out rather than holding up the home's first HTML, and the
 * read is aborted (loadShopPage returns null on abort). */
export async function firstShopPage(
  request: Request,
  slug: string,
): Promise<PublicProduct[]> {
  // Only the slug: the home's own query (`?game=`) is not a shop filter.
  const page = await loadShopPage(
    new Request(new URL("/", request.url), {
      headers: request.headers,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(1500)]),
    }),
    slug,
  );
  return page?.data.items ?? [];
}
