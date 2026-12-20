import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { DiscountedPrice } from "../ui/price";
import { isPlaceholderGame } from "./placeholder";
import { useEffect, type ReactNode } from "react";
import "./featured-row.css";
import { Link } from "../portal-router";
import { useResource, type ResourceSeed } from "../orders/resource";
import { tabularFigures } from "../ui/tabular-figures";
import type { Release } from "./model";
import {
  discoveryViewSchema,
  type DiscoveryView,
  type ServiceKind,
  serviceLabel,
} from "./public-discovery";
import { endLabel, relativeEnd, useFeaturedClock } from "./featured-time";
import { FeaturedPlate } from "./featured-plate";
import { publicTime } from "./public-metrics";

type GameDiscoveryProps = {
  release: Release;
  selected: ServiceKind | null;
  action?: ReactNode;
  refreshRelease?: (() => void) | undefined;
  children?: ReactNode;
  /** Rendered after featured offers (game FAQ, 04 §4 order). */
  after?: ReactNode;
  /** The hub's server-read offers (BT-06), if its loader got them. */
  discoverySeed?:
    (ResourceSeed<DiscoveryView> & { at: number }) | null | undefined;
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
  discoverySeed,
}: GameDiscoveryProps) {
  const { t, i18n, locale, formatNumber, formatMoney, formatDate } =
    useI18n("catalog");
  // On the hub the offers arrive with the page (routes/game loader), so the
  // FAQ below them never moves; elsewhere they are read here.
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(release.slug)}/discovery?metrics=off`,
    discoveryViewSchema,
    discoverySeed,
  );
  // The shell and offers must describe the same immutable release.
  const data = resource.data?.release_id === release.id ? resource.data : null;
  const now = useFeaturedClock(
    data?.promotions.flatMap(
      (item) => item.ends_at ?? item.discount?.ends_at ?? [],
    ) ?? [],
    data,
    discoverySeed?.at,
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
  // The exact end, in the reader's language, as each card's time title.
  const exactEnd = (endsAt: string) =>
    locale === "en"
      ? publicTime(endsAt)
      : formatDate(endsAt, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        }) + " UTC";
  const offers =
    data?.promotions.filter(
      (item) =>
        (!selected || item.service === selected) &&
        Date.parse(item.starts_at) <= now &&
        (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
        item.remaining !== 0,
    ) ?? [];
  // F-09: a service page's "… highlights" repeat items its own list shows,
  // so a single one is left out; the hub's featured row shows any count.
  // News is the exception (card #641): the hub leaves news out, so the News
  // tab is the only place a single featured article is shown.
  const shown = offers.length > (selected && selected !== "news" ? 1 : 0);
  return (
    <>
      <div className="game-post-statistics">
        {action}
        {children}
        {/* P-6: a band only when it holds offers. */}
        <div className={shown ? "game-discovery game-band" : "game-discovery"}>
          {/* A failed featured read shows nothing (§1.3 principle 7): the
              page's task never waits on promotions. */}
          {shown && (
            <section
              className="featured-offers"
              aria-labelledby="featured-offers-title"
            >
              <h2 id="featured-offers-title">
                {selected
                  ? t("gameDiscovery.serviceHighlights", {
                      defaultValue: "{{service}} highlights",
                      service: serviceLabel(selected, t),
                    })
                  : t("gameDiscovery.featuredOffers", {
                      defaultValue: "Featured offers",
                    })}
              </h2>
              {/* R-035: the shared featured row, as on home: whole-card
                  links, no badge, the note once under the row, mono
                  figures, and the money-check hooks on each price. */}
              <ul className="featured-row-grid plate-grid">
                {offers.map((offer) => {
                  const news = offer.target === "news";
                  const query = new URLSearchParams();
                  if (offer.variant) query.set("variant", offer.variant);
                  if (offer.quantity)
                    query.set("quantity", String(offer.quantity));
                  if (offer.coupon_code) query.set("coupon", offer.coupon_code);
                  const search = query.size ? `?${query.toString()}` : "";
                  const target =
                    offer.target === "package"
                      ? `/games/${release.slug}/packages/${encodeURIComponent(offer.package ?? "")}${search}`
                      : news
                        ? `/games/${release.slug}/news/${encodeURIComponent(offer.article_slug ?? "")}`
                        : offer.target === "shop"
                          ? `/games/${release.slug}/shop/${encodeURIComponent(offer.product_id ?? "")}${search}`
                          : `/games/${release.slug}/accounts/${encodeURIComponent(offer.listing_id ?? "")}`;
                  const left = offer.ends_at
                    ? relativeEnd(offer.ends_at, now)
                    : null;
                  return (
                    <li key={offer.key}>
                      <article className="featured-row-card plate-card">
                        <FeaturedPlate offer={offer} slug={release.slug} />
                        <h3>
                          <Link
                            preventScrollReset
                            className="featured-row-link"
                            to={target}
                          >
                            {offer.title}
                          </Link>
                        </h3>
                        {offer.description && (
                          <p className="featured-row-detail">
                            {offer.description}
                          </p>
                        )}
                        {!news &&
                          (expiredPrice(offer) ? (
                            <p
                              className="featured-row-price"
                              data-money-slot
                              data-money-card
                              data-updating
                            >
                              {t("gameDiscovery.updatingPrice", {
                                defaultValue: "Updating price…",
                              })}
                            </p>
                          ) : offer.discount ? (
                            <div
                              className="featured-row-price"
                              data-money-slot
                              data-money-card
                            >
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
                          ) : (
                            <p
                              className="featured-row-price"
                              data-money-slot
                              data-money-card
                            >
                              {formatMoney(offer.amount_minor, offer.currency)}
                              {offer.original_minor && (
                                <>
                                  {" "}
                                  <del>
                                    <span className="sr-only">
                                      {t("gameDiscovery.originalPrice", {
                                        defaultValue: "Original price",
                                      })}{" "}
                                    </span>
                                    {formatMoney(
                                      offer.original_minor,
                                      offer.currency,
                                    )}
                                  </del>
                                </>
                              )}
                            </p>
                          ))}
                        {((!news && offer.remaining != null) || left) && (
                          <p className="featured-row-meta">
                            {!news && offer.remaining != null && (
                              <span>
                                {tabularFigures(
                                  t("gameDiscovery.remaining", {
                                    defaultValue: "{{amount}} remaining",
                                    count: offer.remaining,
                                    amount: formatNumber(offer.remaining),
                                  }),
                                )}
                              </span>
                            )}
                            {left && offer.ends_at && (
                              <time
                                dateTime={new Date(offer.ends_at).toISOString()}
                                title={exactEnd(offer.ends_at)}
                              >
                                {tabularFigures(endLabel(left, news, t))}
                              </time>
                            )}
                          </p>
                        )}
                        {offer.coupon_code && (
                          <p className="featured-row-detail">
                            <Trans
                              i18n={i18n}
                              t={t}
                              i18nKey="gameDiscovery.couponAdded"
                              defaults="Code <code>{{code}}</code> is added when you continue."
                              values={{ code: offer.coupon_code }}
                              components={{
                                code: <strong className="bidi-ltr" />,
                              }}
                            />
                          </p>
                        )}
                      </article>
                    </li>
                  );
                })}
              </ul>
              {offers.some((offer) => offer.target !== "news") && (
                <p className="quiet featured-row-note">
                  {t(
                    "gameDiscovery.notReservedPriceAndAvailabilityAreConfirmed",
                    {
                      defaultValue:
                        "Not reserved. Price and availability are confirmed when you continue.",
                    },
                  )}
                </p>
              )}
            </section>
          )}
        </div>
        {after}
      </div>
    </>
  );
}
