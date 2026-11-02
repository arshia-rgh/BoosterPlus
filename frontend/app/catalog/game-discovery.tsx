import { DiscountedPrice } from "../ui/price";
import { isPlaceholderGame } from "./placeholder";
import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Link, useLocation } from "../portal-router";
import { useResource } from "../orders/resource";
import { minorDisplay } from "./dynamic-form";
import type { Release } from "./model";
import {
  capabilitiesFor,
  discoveryViewSchema,
  type ServiceKind,
  serviceNames,
  serviceLabel,
} from "./public-discovery";
import { publicTime } from "./public-metrics";
import { CatalogSnapshot } from "./catalog-snapshot";
import { gameFiguresSchema } from "./catalog-figures";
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
};

export function GameDiscovery(props: GameDiscoveryProps) {
  if (isPlaceholderGame(props.release)) {
    return (
      <div className="game-post-statistics">
        {props.selected && (
          <Link
            className="context-back service-return"
            to={`/games/${props.release.slug}`}
          >
            ← Back to game
          </Link>
        )}
        {props.children}
      </div>
    );
  }
  return <AvailableGameDiscovery {...props} />;
}

function GameSnapshot({
  release,
  refreshRelease,
}: Pick<GameDiscoveryProps, "release" | "refreshRelease">) {
  const figures = useResource(
    `/catalog/games/${encodeURIComponent(release.slug)}/figures`,
    gameFiguresSchema,
  );
  const snapshot =
    figures.data?.game_id === release.game_id &&
    figures.data.release_id === release.id
      ? figures.data
      : null;
  return (
    <div className="game-discovery">
      <CatalogSnapshot
        snapshot={snapshot}
        gameName={release.configuration.name}
        loading={figures.loading}
        failed={!!figures.error || (!!figures.data && !snapshot)}
        retry={() => {
          if (figures.data && !snapshot) refreshRelease?.();
          figures.reload();
        }}
      />
    </div>
  );
}

function AvailableGameDiscovery({
  release,
  selected,
  action,
  refreshRelease,
  children,
}: GameDiscoveryProps) {
  const { pathname } = useLocation();
  const overview =
    !selected &&
    pathname.replace(/\/$/, "") === `/games/${release.slug}` &&
    capabilitiesFor(release).some((item) => item.state === "active");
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
      {overview && (
        <GameSnapshot
          key={release.id}
          release={release}
          refreshRelease={refreshRelease}
        />
      )}
      <div className="game-post-statistics">
        {action}
        <div className="game-discovery">
          {selected && (
            <Link
              preventScrollReset
              className="context-back service-return"
              to={`/games/${release.slug}`}
            >
              ← Back to choose a service
            </Link>
          )}
          {resource.loading && (
            <p className="quiet" role="status">
              Checking featured offers…
            </p>
          )}
          {!resource.loading &&
            (!!resource.error || (!!resource.data && !data)) && (
              <div>
                <p className="quiet">
                  Featured offers are temporarily unavailable.
                </p>
                <button
                  type="button"
                  className="button compact"
                  onClick={() => {
                    if (resource.data && !data) refreshRelease?.();
                    reload();
                  }}
                >
                  Retry featured offers
                </button>
              </div>
            )}
          {offers.length > 0 && (
            <section
              className="featured-offers"
              aria-labelledby="featured-offers-title"
            >
              <p className="eyebrow">WORTH A LOOK</p>
              <h2 id="featured-offers-title">
                {selected
                  ? `${serviceLabel(selected)} highlights`
                  : "Featured for your game"}
              </h2>
              <div className="featured-offer-grid">
                {offers.map((offer, index) => {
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
                      style={{ "--featured-index": index } as CSSProperties}
                      key={offer.key}
                    >
                      <h3>{offer.title}</h3>
                      <div className="featured-offer-head">
                        <span className="featured-offer-eyebrow">
                          <span aria-hidden="true">✦</span>{" "}
                          {serviceNames[offer.service]} ·{" "}
                          {news ? "Featured reading" : "Limited offer"}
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
                        className="button compact featured-offer-action"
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
        {children}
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
