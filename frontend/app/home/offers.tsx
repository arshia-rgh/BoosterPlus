import type { ReactNode } from "react";
import { useI18n } from "../i18n/provider";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import type { ServiceKind } from "../catalog/public-discovery";
import {
  discoveryViewSchema,
  type DiscoveryView,
} from "../catalog/public-discovery";
import type { DiscoverySeed } from "../catalog/discovery-loader.server";
import {
  endLabel,
  relativeEnd,
  useFeaturedClock,
} from "../catalog/featured-time";
import { FeaturedPlate } from "../catalog/featured-plate";
import { PackageTilePrice } from "../catalog/package-tile-price";
import { PublishedPrice } from "../shop/published-price";
import type { Package } from "../catalog/model";
import type { PublicProduct } from "../shop/model";
import type { PriceView } from "../ui/price";
import { TitleText } from "../ui/title-text";
import { tabularFigures } from "../ui/tabular-figures";
import { percentLabel } from "../ui/price-line-label";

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

type Offer = DiscoveryView["promotions"][number];

function offerHref(slug: string, offer: Offer) {
  const query = new URLSearchParams();
  if (offer.variant) query.set("variant", offer.variant);
  if (offer.quantity) query.set("quantity", String(offer.quantity));
  if (offer.coupon_code) query.set("coupon", offer.coupon_code);
  const search = query.size ? `?${query.toString()}` : "";
  if (offer.target === "package")
    return `/games/${slug}/packages/${encodeURIComponent(offer.package ?? "")}${search}`;
  if (offer.target === "shop")
    return `/games/${slug}/shop/${encodeURIComponent(offer.product_id ?? "")}${search}`;
  return `/games/${slug}/accounts/${encodeURIComponent(offer.listing_id ?? "")}`;
}

// Card #456: an offer shows only while its service is active.
const offerService = {
  package: "boost",
  account: "accounts",
  shop: "shop",
} as const;

/**
 * Featured offers (card #559; R-035): up to four of the game's published,
 * active offers, read on the server (card #493), else its real catalog
 * items (card #384). Each card is the item's plate on the game's glow, its
 * service and game, its title, its exact price in champagne and what the
 * API says about stock. A card that shows a price never lifts (§10.2).
 */
export function HomeOffers({
  slug,
  game,
  services,
  seed,
  priced,
}: {
  slug: string;
  game: string;
  services: readonly ServiceKind[];
  seed: DiscoverySeed | null;
  priced: PricedItems | null;
}) {
  const { t, formatMoney, locale } = useI18n("home");
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(slug)}/discovery?metrics=off`,
    discoveryViewSchema,
    seed,
  );
  const data = resource.data;
  const now = useFeaturedClock(
    data?.promotions.flatMap(
      (item) => item.ends_at ?? item.discount?.ends_at ?? [],
    ) ?? [],
    data,
    seed?.at,
  );
  const kind = {
    boost: t("offers.boosting", { defaultValue: "Boosting" }),
    shop: t("offers.shop", { defaultValue: "Shop" }),
    accounts: t("offers.accounts", { defaultValue: "Accounts" }),
  };
  const kicker = (service: keyof typeof kind) =>
    t("offers.kicker", {
      defaultValue: "{{service}} · {{game}}",
      // eslint-disable-next-line security/detect-object-injection -- service is a closed key.
      service: kind[service],
      game,
    });
  const offers = (data?.promotions ?? [])
    .filter(
      (item): item is typeof item & { target: keyof typeof offerService } =>
        item.target !== "news" &&
        services.includes(offerService[item.target]) &&
        Date.parse(item.starts_at) <= now &&
        (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
        // A sale that ended behind an open-ended offer would show a stale
        // price; the game page re-reads it, the home leaves it out.
        !(item.discount?.ends_at && Date.parse(item.discount.ends_at) <= now) &&
        item.remaining !== 0,
    )
    .slice(0, 4);
  const cards: ReactNode[] = offers.length
    ? offers.map((offer) => (
        <OfferCard
          key={offer.key}
          to={offerHref(slug, offer)}
          plate={<FeaturedPlate offer={offer} slug={slug} />}
          kicker={kicker(offerService[offer.target])}
          title={<bdi dir="auto">{offer.title}</bdi>}
          badge={
            offer.discount
              ? t("offers.off", {
                  defaultValue: "{{percent}} off",
                  percent: percentLabel(offer.discount.percent_off, locale),
                })
              : undefined
          }
          price={
            <>
              {formatMoney(offer.amount_minor, offer.currency)}
              {offer.original_minor && (
                <>
                  {" "}
                  <del>
                    <span className="visually-hidden">
                      {t("offers.originalPrice", {
                        defaultValue: "Original price",
                      })}{" "}
                    </span>
                    {formatMoney(offer.original_minor, offer.currency)}
                  </del>
                </>
              )}
            </>
          }
          meta={
            <>
              {offer.remaining != null && (
                <span>
                  {tabularFigures(
                    t("offers.remaining", {
                      count: offer.remaining,
                      defaultValue: "{{count}} remaining",
                    }),
                  )}
                </span>
              )}
              {offer.ends_at && <EndsIn at={offer.ends_at} now={now} />}
            </>
          }
        />
      ))
    : [
        ...(priced?.packages ?? []).map(({ pack, prices, route }) => (
          <OfferCard
            key={`package-${pack.key}`}
            to={`/games/${slug}/packages/${encodeURIComponent(pack.key)}`}
            plate={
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
            }
            kicker={kicker("boost")}
            title={<bdi dir="auto">{pack.name}</bdi>}
            price={<PackageTilePrice pack={pack} prices={prices} />}
          />
        )),
        ...(priced?.shop ?? []).map((product) => (
          <OfferCard
            key={`shop-${product.id}`}
            to={`/games/${slug}/shop/${encodeURIComponent(product.id)}`}
            plate={
              <FeaturedPlate
                slug={slug}
                offer={{ target: "shop", title: product.definition.title }}
              />
            }
            kicker={kicker("shop")}
            title={
              <bdi dir="auto">
                <TitleText text={product.definition.title} />
              </bdi>
            }
            price={<PublishedPrice product={product} />}
          />
        )),
      ];
  if (!cards.length) return null;
  return (
    <section className="home-section" aria-labelledby="home-offers">
      <div className="wrap home-stack">
        <div className="home-head-row">
          <h2 id="home-offers">
            {t("offers.title", { defaultValue: "Featured offers" })}
          </h2>
          <Link className="home-link" to={`/games/${slug}`}>
            {t("offers.all", {
              defaultValue: "All {{game}} offers",
              game,
            })}
          </Link>
        </div>
        <ul className="home-offers" data-game={slug}>
          {cards}
        </ul>
        <p className="home-subtle home-small">
          {t("climb.notReserved", {
            defaultValue:
              "Not reserved. Price and availability are confirmed when you continue.",
          })}
        </p>
      </div>
    </section>
  );
}

function OfferCard({
  to,
  plate,
  kicker,
  title,
  badge,
  price,
  meta,
}: {
  to: string;
  plate: ReactNode;
  kicker: string;
  title: ReactNode;
  badge?: string | undefined;
  price: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <li className="home-offer">
      <div className="home-offer-media">
        {plate}
        {badge && (
          <span className="badge" data-kind="discount">
            {badge}
          </span>
        )}
      </div>
      <div className="home-offer-body">
        <span className="home-subtle home-small">{kicker}</span>
        <h3>
          <Link className="home-offer-link" to={to}>
            {title}
          </Link>
        </h3>
        {/* OA-1: the money check watches each price for stillness. */}
        <div className="home-offer-money">
          <div className="home-money" data-money-slot data-money-card>
            {price}
          </div>
          {meta && (
            <span className="home-offer-meta home-subtle home-small">
              {meta}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/** "Ends in 3 days": the offer's own end, while it is ahead. */
function EndsIn({ at, now }: { at: string; now: number }) {
  const { t } = useI18n("catalog");
  const left = relativeEnd(at, now);
  return left ? (
    <time dateTime={at}>{tabularFigures(endLabel(left, false, t))}</time>
  ) : null;
}
