import { DiscountedPrice } from "../ui/price";
import { isPlaceholderGame } from "./placeholder";
import { useEffect, type ReactNode } from "react";
import "../ui/primitives/badge.css";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import { minorDisplay } from "./dynamic-form";
import type { Release } from "./model";
import {
  discoveryViewSchema,
  type ServiceKind,
  serviceLabel,
} from "./public-discovery";
import { publicTime } from "./public-metrics";
import {
  endLabel,
  endsWithinDay,
  relativeEnd,
  useFeaturedClock,
} from "./featured-time";

type GameDiscoveryProps = {
  release: Release;
  selected: ServiceKind | null;
  action?: ReactNode;
  refreshRelease?: (() => void) | undefined;
  children?: ReactNode;
  /** Rendered after featured offers (game FAQ, 04 §4 order). */
  after?: ReactNode;
};

export function GameDiscovery(props: GameDiscoveryProps) {
  if (isPlaceholderGame(props.release)) {
    return (
      <div className="game-post-statistics">
        {props.children}
        {props.after}
      </div>
    );
  }
  return <AvailableGameDiscovery {...props} />;
}

function AvailableGameDiscovery({
  release,
  selected,
  action,
  children,
  after,
}: GameDiscoveryProps) {
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(release.slug)}/discovery?metrics=off`,
    discoveryViewSchema,
  );
  // The shell and offers must describe the same immutable release.
  const data = resource.data?.release_id === release.id ? resource.data : null;
  const now = useFeaturedClock(
    data?.promotions.flatMap(
      (item) => item.ends_at ?? item.discount?.ends_at ?? [],
    ) ?? [],
    data,
  );
  // Only a timed sale can expire on an open-ended card. Re-read the price
  // once at that boundary without treating the offer itself as expired.
  const expiredPrice = (item: NonNullable<typeof data>["promotions"][number]) =>
    !item.ends_at &&
    !!item.discount?.ends_at &&
    Date.parse(item.discount.ends_at) <= now;
  const refreshPrice = data?.promotions.some(expiredPrice) ?? false;
  const reload = resource.reload;
  useEffect(() => {
    if (refreshPrice) reload();
  }, [refreshPrice, reload]);
  const offers =
    data?.promotions.filter(
      (item) =>
        (!selected || item.service === selected) &&
        Date.parse(item.starts_at) <= now &&
        (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
        item.remaining !== 0,
    ) ?? [];
  return (
    <>
      <div className="game-post-statistics">
        {action}
        {children}
        <div className="game-discovery">
          {/* A failed featured read shows nothing (§1.3 principle 7): the
              page's task never waits on promotions. */}
          {offers.length > 0 && (
            <section
              className="featured-offers"
              aria-labelledby="featured-offers-title"
            >
              <h2 id="featured-offers-title">
                {selected
                  ? `${serviceLabel(selected)} highlights`
                  : "Featured offers"}
              </h2>
              <div className="featured-offer-grid">
                {offers.map((offer) => {
                  const news = offer.target === "news";
                  const query = new URLSearchParams();
                  if (offer.variant) query.set("variant", offer.variant);
                  if (offer.quantity)
                    query.set("quantity", String(offer.quantity));
                  if (offer.coupon_code) query.set("coupon", offer.coupon_code);
                  const target =
                    offer.target === "package"
                      ? `/games/${release.slug}/packages/${encodeURIComponent(offer.package ?? "")}?${query.toString()}`
                      : news
                        ? `/games/${release.slug}/news/${encodeURIComponent(offer.article_slug ?? "")}`
                        : offer.target === "shop"
                          ? `/games/${release.slug}/shop/${encodeURIComponent(offer.product_id ?? "")}?${query.toString()}`
                          : `/games/${release.slug}/accounts/${encodeURIComponent(offer.listing_id ?? "")}`;
                  return (
                    <article
                      className={
                        news
                          ? "featured-offer featured-offer-news"
                          : "featured-offer"
                      }
                      key={offer.key}
                    >
                      <h3>{offer.title}</h3>
                      <div className="featured-offer-head">
                        <span className="badge">
                          {news ? "Featured reading" : "Featured"}
                        </span>
                        <span className="featured-offer-chips">
                          {offer.ends_at && (
                            <EndChip
                              endsAt={offer.ends_at}
                              now={now}
                              news={news}
                            />
                          )}
                          {!news && offer.remaining != null && (
                            <span
                              className={
                                offer.remaining <= 3
                                  ? "featured-chip featured-chip-urgent"
                                  : "featured-chip"
                              }
                            >
                              {offer.remaining} remaining
                            </span>
                          )}
                        </span>
                      </div>
                      {offer.description && <p>{offer.description}</p>}
                      {expiredPrice(offer) && (
                        <p className="featured-price">Updating price…</p>
                      )}
                      {!news && offer.discount && !expiredPrice(offer) && (
                        <div className="featured-price">
                          <DiscountedPrice
                            size="card"
                            showEnds={!offer.ends_at}
                            price={{
                              currency: offer.currency,
                              amount_minor: offer.amount_minor,
                              original_minor: offer.original_minor,
                              discount: offer.discount,
                            }}
                          />
                        </div>
                      )}
                      {!news && !offer.discount && (
                        <p className="featured-price">
                          {offer.currency} {minorDisplay(offer.amount_minor)}
                          {offer.original_minor && (
                            <>
                              {" "}
                              <del>
                                <span className="sr-only">Original price </span>
                                {offer.currency}{" "}
                                {minorDisplay(offer.original_minor)}
                              </del>
                            </>
                          )}
                        </p>
                      )}
                      {offer.target === "shop" && (
                        <p>
                          For {offer.quantity} item
                          {offer.quantity === 1 ? "" : "s"} · Staff delivery
                        </p>
                      )}
                      {offer.coupon_code && (
                        <p>
                          Code{" "}
                          <strong className="featured-code">
                            {offer.coupon_code}
                          </strong>{" "}
                          is added when you continue.
                        </p>
                      )}
                      {!news && (
                        <p className="quiet featured-footnote">
                          Not reserved. Price and availability are confirmed
                          when you continue.
                        </p>
                      )}
                      <Link
                        preventScrollReset
                        className="standalone-link featured-offer-action"
                        to={target}
                      >
                        {news ? "Read" : "Review"}{" "}
                        {news
                          ? "article"
                          : offer.target === "shop"
                            ? "shop item"
                            : offer.target === "package"
                              ? "package"
                              : "account"}
                      </Link>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
        {after}
      </div>
    </>
  );
}

function EndChip({
  endsAt,
  now,
  news,
}: {
  endsAt: string;
  now: number;
  news: boolean;
}) {
  const left = relativeEnd(endsAt, now);
  if (!left) return null;
  const exact = publicTime(endsAt);
  return (
    <time
      className={
        !news && endsWithinDay(endsAt, now)
          ? "featured-chip featured-chip-urgent"
          : "featured-chip"
      }
      dateTime={new Date(endsAt).toISOString()}
      title={exact}
    >
      {endLabel(left, news)}
      <span className="sr-only">, until {exact}</span>
    </time>
  );
}
