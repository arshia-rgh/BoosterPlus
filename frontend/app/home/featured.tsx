import { useI18n } from "../i18n/provider";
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
import "../ui/primitives/badge.css";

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

/**
 * Featured offers (04 §2.3, DESIGN §15.1 item 1): up to four of the live
 * game's published, active offers. Standard card with a neutral "Featured"
 * badge, champagne only on the price, "N remaining" and "Ends in …" as muted
 * metadata, no shine. Nothing renders while loading, on failure or when no
 * offer is active (§1.3 principle 7).
 */
export function HomeFeatured({ slug, game }: { slug: string; game: string }) {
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
        Date.parse(item.starts_at) <= now &&
        (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
        // A sale that ended behind an open-ended offer would show a stale
        // price; the game page re-reads it, the home leaves it out.
        !(item.discount?.ends_at && Date.parse(item.discount.ends_at) <= now) &&
        item.remaining !== 0,
    )
    .slice(0, 4);
  if (!offers.length) return null;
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
        <ul className="home-offer-grid">
          {offers.map((offer) => {
            const left = offer.ends_at ? relativeEnd(offer.ends_at, now) : null;
            return (
              <li key={offer.key}>
                <article className="home-offer">
                  <span className="badge">
                    {t("featured.featured", { defaultValue: "Featured" })}
                  </span>
                  <h3>
                    <Link
                      className="home-offer-link"
                      to={offerHref(slug, offer)}
                    >
                      {offer.title}
                    </Link>
                  </h3>
                  <p className="home-offer-price">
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
                          {t("featured.remaining", {
                            count: offer.remaining,
                            defaultValue: "{{count}} remaining",
                          })}
                        </span>
                      )}
                      {left && offer.ends_at && (
                        <time dateTime={offer.ends_at}>
                          {endLabel(left, false, catalogT)}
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
