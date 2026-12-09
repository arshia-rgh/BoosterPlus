import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { Icon } from "../ui/icon";
import { TitleText } from "../ui/title-text";
import type { Package } from "../catalog/model";
import type { PublicProduct } from "../shop/model";
import type { PriceView } from "../ui/price";
import { FeaturedPlate } from "../catalog/featured-plate";
import { PackageTilePrice } from "../catalog/package-tile-price";
import { PublishedPrice } from "../shop/published-price";
import "../catalog/featured-row.css";

export type PricedItems = {
  /** Orderable packages, cut to their orderable variants and those prices. */
  packages: {
    pack: Package;
    prices: Record<string, PriceView>;
    route?: { from: string; to: string } | undefined;
  }[];
  /** Available shop items from the shop's first page. */
  shop: PublicProduct[];
};

/**
 * The priced band (card #384, FINAL-r2 §2.3): with no curated offer, the
 * selected game's real catalog items, as featured-offer cards: the item's
 * own plate (P-2), its title and its exact published price in champagne,
 * with no motion. The loader fills it only for active services, so a game
 * with none has no band.
 */
export function HomePrices({
  slug,
  game,
  items,
}: {
  slug: string;
  game: string;
  items: PricedItems;
}) {
  const { t } = useI18n("home");
  return (
    <section className="home-section" aria-labelledby="home-prices">
      <div className="wrap">
        <div className="home-section-head">
          <h2 id="home-prices">
            {t("prices.title", { game, defaultValue: "{{game}} prices" })}
          </h2>
          <Link className="standalone-link" to={`/games/${slug}`}>
            {t("featured.allGameOffers", {
              game,
              defaultValue: "All {{game}} offers",
            })}{" "}
            <Icon name="arrow-right" directional size="sm" />
          </Link>
        </div>
        <ul className="home-offer-grid plate-grid home-prices-grid">
          {items.packages.map(({ pack, prices, route }) => (
            <li key={`package-${pack.key}`}>
              <article className="home-offer plate-card">
                <FeaturedPlate
                  slug={slug}
                  offer={{
                    target: "package",
                    title: pack.name,
                    rank_route: route && {
                      from: { rank: route.from, label: route.from },
                      to: { rank: route.to, label: route.to },
                    },
                  }}
                />
                <h3>
                  <Link
                    className="home-offer-link"
                    to={`/games/${slug}/packages/${encodeURIComponent(pack.key)}`}
                  >
                    {/* Catalog names are authored text: isolated in RTL. */}
                    <bdi dir="auto">{pack.name}</bdi>
                  </Link>
                </h3>
                {/* OA-1: the money check watches each price for stillness. */}
                <div
                  className="home-offer-money"
                  data-money-slot
                  data-money-card
                >
                  <PackageTilePrice pack={pack} prices={prices} />
                </div>
              </article>
            </li>
          ))}
          {items.shop.map((product) => (
            <li key={`shop-${product.id}`}>
              <article className="home-offer plate-card">
                <FeaturedPlate
                  slug={slug}
                  offer={{ target: "shop", title: product.definition.title }}
                />
                <h3>
                  <Link
                    className="home-offer-link"
                    to={`/games/${slug}/shop/${encodeURIComponent(product.id)}`}
                  >
                    <bdi dir="auto">
                      <TitleText text={product.definition.title} />
                    </bdi>
                  </Link>
                </h3>
                <div
                  className="home-offer-money"
                  data-money-slot
                  data-money-card
                >
                  <PublishedPrice product={product} />
                </div>
              </article>
            </li>
          ))}
        </ul>
        <p className="home-muted home-offer-note">
          {t("featured.notReservedPriceAndAvailabilityAreConfirmed", {
            defaultValue:
              "Not reserved. Price and availability are confirmed when you continue.",
          })}
        </p>
      </div>
    </section>
  );
}
