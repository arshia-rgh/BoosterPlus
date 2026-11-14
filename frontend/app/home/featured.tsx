import type { ReactNode } from "react";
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
import { formatMoney } from "../ui/format";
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
 * offer is active (§1.3 principle 7). The home page passes no `fallback`
 * (08 unslop review): the header, hero rows and story already link every
 * service, so an absent offer leaves no section behind.
 */
export function HomeFeatured({
  slug,
  game,
  fallback = null,
}: {
  slug: string;
  game: string;
  fallback?: ReactNode;
}) {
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
  if (!offers.length) return resource.loading ? null : fallback;
  return (
    <section className="home-section" aria-labelledby="home-featured">
      <div className="wrap">
        <div className="home-section-head">
          <h2 id="home-featured">Featured offers</h2>
          <Link className="standalone-link" to={`/games/${slug}`}>
            All {game} offers <Icon name="arrow-right" size="sm" />
          </Link>
        </div>
        <ul className="home-offer-grid">
          {offers.map((offer) => {
            const left = offer.ends_at ? relativeEnd(offer.ends_at, now) : null;
            return (
              <li key={offer.key}>
                <article className="home-offer">
                  <span className="badge">Featured</span>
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
                          <span className="sr-only">Original price </span>
                          {formatMoney(offer.original_minor, offer.currency)}
                        </del>
                      </>
                    )}
                  </p>
                  {(offer.remaining != null || left) && (
                    <p className="home-offer-meta">
                      {offer.remaining != null && (
                        <span>{offer.remaining} remaining</span>
                      )}
                      {left && offer.ends_at && (
                        <time dateTime={offer.ends_at}>
                          {endLabel(left, false)}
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
          Not reserved. Price and availability are confirmed when you continue.
        </p>
      </div>
    </section>
  );
}
