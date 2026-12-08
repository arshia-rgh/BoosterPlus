import { useI18n } from "../i18n/provider";
import type { ReactNode } from "react";
import type { ServiceKind } from "../catalog/public-discovery";
import { monoFigures } from "../ui/mono-figures";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import {
  discoveryViewSchema,
  type DiscoveryView,
} from "../catalog/public-discovery";
import {
  endLabel,
  relativeEnd,
  useFeaturedClock,
} from "../catalog/featured-time";
import { Icon } from "../ui/icon";
import "../catalog/featured-row.css";
import { FeaturedPlate } from "../catalog/featured-plate";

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
 * Featured offers (04 §2.3, R-035): up to four of the live game's
 * published, active offers. No badge (the section names them), champagne
 * only on the price, "N remaining" and "Ends in …" in mono from the API, the
 * "Not reserved" note once under the row, no shine. While loading, on
 * failure or when no offer is active, the `fallback` renders: on the home,
 * the game's real catalog items (card #384), or nothing (§1.3 principle 7).
 */
export function HomeFeatured({
  slug,
  game,
  services,
  fallback = null,
}: {
  slug: string;
  game: string;
  /** The game's active services; offers of any other service are left out. */
  services?: readonly ServiceKind[];
  fallback?: ReactNode;
}) {
  const { t, formatMoney } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(slug)}/discovery?metrics=off`,
    discoveryViewSchema,
  );
  const data = resource.data;
  const now = useFeaturedClock(
    data?.promotions.flatMap(
      (item) => item.ends_at ?? item.discount?.ends_at ?? [],
    ) ?? [],
    data,
  );
  const offers = (data?.promotions ?? [])
    .filter(
      (item) =>
        item.target !== "news" &&
        (!services || services.includes(offerService[item.target])) &&
        Date.parse(item.starts_at) <= now &&
        (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
        // A sale that ended behind an open-ended offer would show a stale
        // price; the game page re-reads it, the home leaves it out.
        !(item.discount?.ends_at && Date.parse(item.discount.ends_at) <= now) &&
        item.remaining !== 0,
    )
    .slice(0, 4);
  // Card #384: the fallback (the game's real catalog items) also stands
  // while the offers load, so the first HTML has prices in it.
  if (!offers.length) return fallback;
  return (
    <section className="home-section" aria-labelledby="home-featured">
      <div className="wrap">
        <div className="home-section-head">
          <h2 id="home-featured">
            {t("featured.featuredOffers", { defaultValue: "Featured offers" })}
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
          {offers.map((offer) => {
            const left = offer.ends_at ? relativeEnd(offer.ends_at, now) : null;
            return (
              <li key={offer.key}>
                <article className="home-offer plate-card">
                  <FeaturedPlate offer={offer} slug={slug} />
                  <h3>
                    <Link
                      className="home-offer-link"
                      to={offerHref(slug, offer)}
                    >
                      {offer.title}
                    </Link>
                  </h3>
                  {/* OA-1 hooks (threejs round 5 §4.2): the money check
                      watches the price itself, not the card, whose border
                      colour transitions on hover. */}
                  <p
                    className="home-offer-price"
                    data-money-slot
                    data-money-card
                  >
                    {formatMoney(offer.amount_minor, offer.currency)}
                    {offer.original_minor && (
                      <>
                        {" "}
                        <del>
                          <span className="sr-only">
                            {t("featured.originalPrice", {
                              defaultValue: "Original price",
                            })}{" "}
                          </span>
                          {formatMoney(offer.original_minor, offer.currency)}
                        </del>
                      </>
                    )}
                  </p>
                  {(offer.remaining != null || left) && (
                    <p className="home-offer-meta">
                      {offer.remaining != null && (
                        <span>
                          {monoFigures(
                            t("featured.remaining", {
                              count: offer.remaining,
                              defaultValue: "{{count}} remaining",
                            }),
                          )}
                        </span>
                      )}
                      {left && offer.ends_at && (
                        <time dateTime={offer.ends_at}>
                          {monoFigures(endLabel(left, false, catalogT))}
                        </time>
                      )}
                    </p>
                  )}
                </article>
              </li>
            );
          })}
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
