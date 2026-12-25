import { useContext, useEffect, useState } from "react";
import { Trans } from "react-i18next";
import { FeaturedShop } from "../catalog/featured-shop";
import { endLabel, relativeEnd } from "../catalog/featured-time";
import { promotionHref, serviceLabel } from "../catalog/public-discovery";
import { useI18n } from "../i18n/provider";
import { get } from "../identity/api";
import { Link } from "../portal-router";
import { LocalTime } from "../ui/local-time";
import { CurrencyAmount } from "../ui/price";
import { percentLabel } from "../ui/price-line-label";
import { tabularFigures } from "../ui/tabular-figures";
import { TitleText } from "../ui/title-text";
import { ShopItemArt } from "./artwork";
import { publicProductSchema } from "./model";

/**
 * The product's own picture; an offer carries none, so the product is read.
 * The area stays empty until that read ends, so no picture is ever swapped;
 * one that fails gets the title's.
 */
function HighlightArt({
  slug,
  id,
  title,
}: {
  slug: string;
  id: string;
  title: string;
}) {
  const [source, setSource] = useState<string | null>(null);
  useEffect(() => {
    let shown = true;
    const settle = (asset: string) => {
      if (shown) setSource(asset);
    };
    // No signal of its own: `get` then ends a slow read after 15 seconds.
    get(
      `/games/${slug}/shop/${encodeURIComponent(id)}`,
      publicProductSchema,
      "customer",
    ).then(
      (product) => {
        settle(product.definition.asset);
      },
      () => {
        settle("");
      },
    );
    return () => {
      shown = false;
    };
  }, [slug, id]);
  return (
    source !== null && (
      <ShopItemArt title={title} source={source} alt="" placement="tile" lazy />
    )
  );
}

/**
 * "Shop highlights" (card #1044): the featured shop offers as the Shop
 * board's cards, with the hub's price row (#1038). While an ended sale's
 * price is read again, "Updating price…" takes the price's place, without
 * badge, old price or end date.
 */
export function ShopHighlights({ slug, game }: { slug: string; game: string }) {
  const { t, i18n, locale, formatNumber } = useI18n("catalog");
  const featured = useContext(FeaturedShop);
  if (!featured) return null;
  const { offers, now, expiredPrice, exactEnd } = featured;
  return (
    <section className="shop-highlights" aria-labelledby="shop-highlights">
      <h2 id="shop-highlights" className="game-h2">
        {t("gameDiscovery.serviceHighlights", {
          defaultValue: "{{service}} highlights",
          service: serviceLabel("shop", t),
        })}
      </h2>
      {/* The columns and the money row are the hub's (#1038, §6.7, §12). */}
      <ul className="game-offers">
        {offers.map((offer) => {
          const updating = expiredPrice(offer);
          const discount = updating ? undefined : offer.discount;
          const left = offer.ends_at ? relativeEnd(offer.ends_at, now) : null;
          return (
            <li key={offer.key} className="shop-tile">
              <div className="shop-tile-media">
                <HighlightArt
                  key={offer.product_id}
                  slug={slug}
                  id={offer.product_id ?? ""}
                  title={offer.title}
                />
                {discount && (
                  <span
                    className="badge"
                    data-kind="discount"
                    data-on="picture"
                  >
                    {t("hub.off", {
                      defaultValue: "{{percent}} off",
                      percent: percentLabel(discount.percent_off, locale),
                    })}
                  </span>
                )}
              </div>
              <div className="shop-tile-body">
                <p className="game-subtle">
                  {t("hub.kicker", {
                    defaultValue: "{{service}} · {{game}}",
                    service: t("hub.shop.title", { defaultValue: "Shop" }),
                    game,
                  })}
                </p>
                <h3 className="shop-tile-title">
                  <Link
                    className="shop-tile-link"
                    to={promotionHref(slug, offer)}
                  >
                    <bdi>
                      <TitleText text={offer.title} />
                    </bdi>
                  </Link>
                </h3>
                {offer.coupon_code && (
                  <p className="game-subtle">
                    <Trans
                      i18n={i18n}
                      t={t}
                      i18nKey="gameDiscovery.couponAdded"
                      defaults="Code <code>{{code}}</code> is added when you continue."
                      values={{ code: offer.coupon_code }}
                      components={{ code: <strong className="bidi-ltr" /> }}
                    />
                  </p>
                )}
                <div className="game-offer-money" data-picked="">
                  {/* OA-1: the money check watches each price for stillness. */}
                  <div
                    className="game-money"
                    data-money-slot
                    data-money-card
                    data-updating={updating || undefined}
                  >
                    {updating ? (
                      <span>
                        {t("gameDiscovery.updatingPrice", {
                          defaultValue: "Updating price…",
                        })}
                      </span>
                    ) : (
                      <>
                        <span className="game-amount">
                          <CurrencyAmount
                            currency={offer.currency}
                            amount={offer.amount_minor}
                          />
                        </span>
                        {offer.original_minor && (
                          <>
                            {" "}
                            <del className="game-amount">
                              <span className="ui-visually-hidden">
                                {t("gameDiscovery.originalPrice", {
                                  defaultValue: "Original price",
                                })}{" "}
                              </span>
                              <CurrencyAmount
                                currency={offer.currency}
                                amount={offer.original_minor}
                              />
                            </del>
                          </>
                        )}
                      </>
                    )}
                  </div>
                  {(offer.remaining != null || left || discount?.ends_at) && (
                    <span className="game-offer-meta game-subtle">
                      {offer.remaining != null && (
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
                      {offer.ends_at
                        ? left && (
                            <time
                              dateTime={new Date(offer.ends_at).toISOString()}
                              title={exactEnd(offer.ends_at)}
                            >
                              {tabularFigures(endLabel(left, false, t))}
                            </time>
                          )
                        : discount?.ends_at && (
                            <span>
                              {t("hub.discountEnds", {
                                defaultValue: "Discount ends",
                              })}{" "}
                              <LocalTime
                                value={discount.ends_at}
                                style="date-time"
                              />
                            </span>
                          )}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="game-subtle">
        {t("gameDiscovery.notReservedPriceAndAvailabilityAreConfirmed", {
          defaultValue:
            "Not reserved. Price and availability are confirmed when you continue.",
        })}
      </p>
    </section>
  );
}
