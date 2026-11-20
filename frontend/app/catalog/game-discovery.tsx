import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { DiscountedPrice } from "../ui/price";
import { isPlaceholderGame } from "./placeholder";
import { useEffect, type ReactNode } from "react";
import "../ui/primitives/badge.css";
import { Link } from "../portal-router";
import { useResource } from "../orders/resource";
import type { Release } from "./model";
import {
  discoveryViewSchema,
  type ServiceKind,
  serviceLabel,
} from "./public-discovery";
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
  const { t, i18n, formatNumber, formatMoney } = useI18n("catalog");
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
                  ? t("gameDiscovery.serviceHighlights", {
                      defaultValue: "{{service}} highlights",
                      service: serviceLabel(selected, t),
                    })
                  : t("gameDiscovery.featuredOffers", {
                      defaultValue: "Featured offers",
                    })}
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
                          {news
                            ? t("gameDiscovery.featuredReading", {
                                defaultValue: "Featured reading",
                              })
                            : t("gameDiscovery.featured", {
                                defaultValue: "Featured",
                              })}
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
                              {t("gameDiscovery.remaining", {
                                defaultValue: "{{amount}} remaining",
                                count: offer.remaining,
                                amount: formatNumber(offer.remaining),
                              })}
                            </span>
                          )}
                        </span>
                      </div>
                      {offer.description && <p>{offer.description}</p>}
                      {expiredPrice(offer) && (
                        <p className="featured-price">
                          {t("gameDiscovery.updatingPrice", {
                            defaultValue: "Updating price…",
                          })}
                        </p>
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
                          {formatMoney(offer.amount_minor, offer.currency)}
                          {offer.original_minor && (
                            <>
                              {" "}
                              <del>
                                <span className="sr-only">
                                  {t("gameDiscovery.originalPrice", {
                                    defaultValue: "Original price",
                                  })}
                                </span>{" "}
                                {formatMoney(
                                  offer.original_minor,
                                  offer.currency,
                                )}
                              </del>
                            </>
                          )}
                        </p>
                      )}
                      {offer.target === "shop" && (
                        <p>
                          {t("gameDiscovery.staffDelivery", {
                            defaultValue:
                              "For {{amount}} items · Staff delivery",
                            defaultValue_one:
                              "For {{amount}} item · Staff delivery",
                            count: offer.quantity,
                            amount: formatNumber(offer.quantity ?? 1),
                          })}
                        </p>
                      )}
                      {offer.coupon_code && (
                        <p>
                          <Trans
                            i18n={i18n}
                            t={t}
                            i18nKey="gameDiscovery.couponAdded"
                            defaults="Code <code>{{code}}</code> is added when you continue."
                            values={{ code: offer.coupon_code }}
                            components={{
                              code: (
                                <strong className="featured-code bidi-ltr" />
                              ),
                            }}
                          />
                        </p>
                      )}
                      {!news && (
                        <p className="quiet featured-footnote">
                          {t(
                            "gameDiscovery.notReservedPriceAndAvailabilityAreConfirmed",
                            {
                              defaultValue:
                                "Not reserved. Price and availability are confirmed when you continue.",
                            },
                          )}
                        </p>
                      )}
                      <Link
                        preventScrollReset
                        className="standalone-link featured-offer-action"
                        to={target}
                      >
                        {news
                          ? t("gameDiscovery.readArticle", {
                              defaultValue: "Read article",
                            })
                          : offer.target === "shop"
                            ? t("gameDiscovery.reviewShopItem", {
                                defaultValue: "Review shop item",
                              })
                            : offer.target === "package"
                              ? t("gameDiscovery.reviewPackage", {
                                  defaultValue: "Review package",
                                })
                              : t("gameDiscovery.reviewAccount", {
                                  defaultValue: "Review account",
                                })}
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
  const { t, locale, formatDate } = useI18n("catalog");
  const left = relativeEnd(endsAt, now);
  if (!left) return null;
  const exact =
    (locale === "en"
      ? new Intl.DateTimeFormat("en-GB", {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        }).format(new Date(endsAt))
      : formatDate(endsAt, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        })) + " UTC";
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
      {endLabel(left, news, t)}
      <span className="sr-only">
        {t("gameDiscovery.until", {
          defaultValue: ", until {{date}}",
          date: exact,
        })}
      </span>
    </time>
  );
}
