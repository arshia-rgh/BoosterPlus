import { useEffect, useState, type ReactNode } from "react";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { Link, useRevalidator } from "../portal-router";
import { Icon } from "../ui/icon";
import { tabularFigures } from "../ui/tabular-figures";
import { TitleText } from "../ui/title-text";
import { percentLabel } from "../ui/price-line-label";
import { CurrencyAmount } from "../ui/price";
import { useResource } from "../orders/resource";
import { serviceHref } from "../experience/navigation";
import { PublishedPrice } from "../shop/published-price";
import { countOf, useLiveFigures, type LiveFigures } from "./live-figures";
import { useCatalogFigures } from "./use-catalog-figures";
import { FeaturedPlate } from "./featured-plate";
import { PackageTilePrice } from "./package-tile-price";
import { endLabel, relativeEnd, useFeaturedClock } from "./featured-time";
import { servicePicture } from "./page-pictures";
import { publicTime } from "./public-metrics";
import { LocalTime } from "../ui/local-time";
import { BoardPicture } from "./board-picture";
import {
  capabilitiesFor,
  discoveryViewSchema,
  type DiscoveryView,
  type ServiceKind,
} from "./public-discovery";
import type { DiscoverySeed } from "./discovery-loader.server";
import type { PricedItems } from "../home/offers";
import type { Release } from "./model";

type Offered = ReturnType<typeof capabilitiesFor>;

/** The services with the game's live counts. Figures exist only for a game
 * with an active service; others never ask (render HubServices). */
export function LiveHubServices(props: { release: Release; offered: Offered }) {
  const { revalidate } = useRevalidator();
  const figures = useLiveFigures(
    useCatalogFigures(props.release, () => {
      void revalidate();
    }),
  );
  return <HubServices {...props} figures={figures} />;
}

const countNouns = { boost: "options", shop: "items", accounts: "accounts" };

/**
 * "Choose a service" (canvas GameHub): one card per offered service, its
 * picture on the start 42 % and the words beside it. A paused service is a
 * plain card with its reason and no link.
 */
export function HubServices({
  release,
  offered,
  figures,
}: {
  release: Release;
  offered: Offered;
  figures: LiveFigures | null;
}) {
  const { t, formatNumber, locale } = useI18n("catalog");
  const copy: Record<
    ServiceKind,
    { title: string; body: string; cta: string }
  > = {
    boost: {
      title: t("hub.boost.title", { defaultValue: "Boosting" }),
      body: t("hub.boost.body", {
        defaultValue: "Fixed packages, or a custom climb to the rank you want.",
      }),
      cta: t("hub.boost.cta", { defaultValue: "Browse boosts" }),
    },
    shop: {
      title: t("hub.shop.title", { defaultValue: "Shop" }),
      body: t("hub.shop.body", {
        defaultValue: "Top-ups, passes and bundles for your game account.",
      }),
      cta: t("hub.shop.cta", { defaultValue: "Open the shop" }),
    },
    accounts: {
      title: t("hub.accounts.title", { defaultValue: "Accounts" }),
      body: t("hub.accounts.body", {
        defaultValue:
          "Ready accounts, with what each one includes listed before you buy.",
      }),
      cta: t("hub.accounts.cta", { defaultValue: "Browse accounts" }),
    },
    news: {
      title: t("hub.news.title", { defaultValue: "News" }),
      body: t("hub.news.body", {
        defaultValue: "Patch notes, news and guides for the games we serve.",
      }),
      cta: t("hub.news.cta", { defaultValue: "Read the news" }),
    },
  };
  return (
    <section
      className="wrap game-section"
      aria-labelledby="choose-game-service"
    >
      <div className="game-between">
        <h2 id="choose-game-service" className="game-h2">
          {t("public.chooseAService", { defaultValue: "Choose a service" })}
        </h2>
        {figures?.support_24_7 && (
          <Link className="game-link" to="/support">
            {t("public.alwaysSupport", { defaultValue: "24/7 support" })}
          </Link>
        )}
      </div>
      {offered.length ? (
        <ul className="game-services">
          {offered.map((item, index) => {
            const words = copy[item.service];
            const count =
              item.state === "active" && item.service !== "news"
                ? countOf(figures?.service_floors?.[item.service])
                : undefined;
            const picture = servicePicture(
              release.slug,
              release.art_approved,
              item.service,
            );
            const body = (
              <>
                <span className="game-service-art" aria-hidden="true">
                  {picture && (
                    <BoardPicture
                      sources={picture}
                      sizes="(min-width: 1024px) 260px, 42vw"
                      width={480}
                      height={240}
                      // The first row is above the fold on desktop.
                      eager={index < 2}
                    />
                  )}
                </span>
                <span className="game-service-body">
                  <span className="game-h3">{words.title}</span>
                  {/* Staff write each service's line in admin, in English,
                      so it shows on English pages; other languages keep the
                      translated line on every card (A3, impeccable r2). */}
                  {item.description && locale === "en" ? (
                    <span
                      className="game-muted game-service-line"
                      dir="auto"
                      lang="en"
                    >
                      {item.description}
                    </span>
                  ) : (
                    <span className="game-muted game-service-line">
                      {words.body}
                    </span>
                  )}
                  {/* The line is reserved before the figures arrive, so the
                      card does not grow when they do (B8, CLS 0). */}
                  {item.state === "active" && item.service !== "news" && (
                    <span
                      className="game-subtle game-service-count"
                      aria-hidden={count == null || undefined}
                    >
                      {count != null &&
                        tabularFigures(
                          t(`public.countMinimum.${item.service}`, {
                            defaultValue: `At least {{amount}} ${countNouns[item.service]}`,
                            amount: formatNumber(count),
                          }),
                        )}
                    </span>
                  )}
                  {item.state === "active" ? (
                    <span className="game-service-cta">
                      <ArrowOnLastWord text={words.cta} />
                    </span>
                  ) : (
                    <span className="game-subtle">
                      {item.authored ? (
                        <span lang="en" dir="auto">
                          {item.reason}
                        </span>
                      ) : (
                        item.reason ||
                        t("public.temporarilyUnavailable", {
                          defaultValue: "Temporarily unavailable",
                        })
                      )}
                    </span>
                  )}
                </span>
              </>
            );
            return (
              <li key={item.service}>
                {item.state === "active" ? (
                  <Link
                    className="game-box game-service game-lift"
                    to={serviceHref(release.slug, item.service)}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="game-box game-service" data-paused="">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="game-muted">
          {t("public.noServicesArePublishedForThisGame", {
            defaultValue: "No services are published for this game yet.",
          })}
        </p>
      )}
    </section>
  );
}

type Offer = DiscoveryView["promotions"][number];
type Filter = "all" | "boost" | "shop" | "accounts";

// Card #456: an offer shows only while its service is active.
const offerService = {
  package: "boost",
  account: "accounts",
  shop: "shop",
} as const;

/**
 * The curated offers the hub can show now. The loader uses the same rule to
 * decide whether the priced fallback needs the shop's items.
 */
export function liveOffers(
  promotions: readonly Offer[],
  active: readonly string[],
  now: number,
) {
  return promotions.filter(
    (item): item is Offer & { target: keyof typeof offerService } =>
      item.target !== "news" &&
      active.includes(offerService[item.target]) &&
      Date.parse(item.starts_at) <= now &&
      // Only the offer's own end hides it; a sale that ends behind an
      // open-ended offer re-reads the price instead (N2, as main).
      (item.ends_at === undefined || Date.parse(item.ends_at) > now) &&
      item.remaining !== 0,
  );
}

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

/** The hub's real items per filter when staff curated no offers (card #384). */
export type HubPriced = Partial<Record<Filter, PricedItems | null>>;

/**
 * "Featured offers" (canvas GameHub): staff-curated offers, else the game's
 * real priced packages and shop items; the segmented control narrows them
 * to one kind. Up to four cards, each the item's plate on the game's glow,
 * its kind and game, its title, its exact price and the API's stock.
 */
export function HubOffers({
  release,
  seed,
  priced,
}: {
  release: Release;
  seed: DiscoverySeed | null | undefined;
  priced: HubPriced | null | undefined;
}) {
  const { t, formatNumber, locale } = useI18n("catalog");
  const [filter, setFilter] = useState<Filter>("all");
  const slug = release.slug;
  const game = release.configuration.name;
  const resource = useResource(
    `/catalog/games/${encodeURIComponent(slug)}/discovery?metrics=off`,
    discoveryViewSchema,
    seed,
  );
  // The shell and offers must describe the same immutable release.
  const data = resource.data?.release_id === release.id ? resource.data : null;
  const now = useFeaturedClock(
    data?.promotions.flatMap(
      (item) => item.ends_at ?? item.discount?.ends_at ?? [],
    ) ?? [],
    data,
    seed?.at,
  );
  const active = capabilitiesFor(release)
    .filter((item) => item.state === "active")
    .map((item) => item.service);
  const kind = {
    boost: t("hub.boost.title", { defaultValue: "Boosting" }),
    shop: t("hub.shop.title", { defaultValue: "Shop" }),
    accounts: t("hub.accounts.title", { defaultValue: "Accounts" }),
  };
  const kicker = (service: keyof typeof kind) =>
    t("hub.kicker", {
      defaultValue: "{{service}} · {{game}}",
      // eslint-disable-next-line security/detect-object-injection -- service is a closed key.
      service: kind[service],
      game,
    });
  const promotions = liveOffers(data?.promotions ?? [], active, now);
  // Only a timed sale can expire on an open-ended card. Re-read the price
  // once at that boundary without treating the offer itself as ended.
  const refreshPrice = promotions.some(
    (item) =>
      !item.ends_at &&
      !!item.discount?.ends_at &&
      Date.parse(item.discount.ends_at) <= now,
  );
  const reload = resource.reload;
  useEffect(() => {
    if (refreshPrice) reload();
  }, [refreshPrice, reload]);
  const curated = (only: Filter) =>
    promotions.filter(
      (item) => only === "all" || offerService[item.target] === only,
    );
  // A kind is offered when it has curated offers, or real items when none
  // are curated at all.
  const cardsFor = (only: Filter): ReactNode[] => {
    if (promotions.length)
      return curated(only)
        .slice(0, 4)
        .map((offer) => (
          <OfferCard
            key={offer.key}
            to={offerHref(slug, offer)}
            plate={<FeaturedPlate offer={offer} slug={slug} />}
            kicker={kicker(offerService[offer.target])}
            title={<bdi dir="auto">{offer.title}</bdi>}
            badge={
              offer.discount
                ? t("hub.off", {
                    defaultValue: "{{percent}} off",
                    percent: percentLabel(offer.discount.percent_off, locale),
                  })
                : undefined
            }
            price={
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
                      <span className="visually-hidden">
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
            }
            meta={
              <>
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
                {offer.ends_at && <EndsIn at={offer.ends_at} now={now} />}
                {!offer.ends_at && offer.discount?.ends_at && (
                  <span>
                    {t("hub.discountEnds", { defaultValue: "Discount ends" })}{" "}
                    <LocalTime
                      value={offer.discount.ends_at}
                      style="date-time"
                    />
                  </span>
                )}
              </>
            }
            coupon={offer.coupon_code}
            picked
          />
        ));
    // eslint-disable-next-line security/detect-object-injection -- only is the closed Filter union.
    const items = priced?.[only];
    return [
      ...(items?.packages ?? []).map(({ pack, prices, route }) => (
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
      ...(items?.shop ?? []).map((product) => (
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
  };
  const filters = (["all", "boost", "shop", "accounts"] as const).filter(
    (only) => only === "all" || cardsFor(only).length > 0,
  );
  // A kind that disappears falls back to "All", which then shows pressed.
  const current = filters.includes(filter) ? filter : "all";
  const cards = cardsFor(current);
  if (!cardsFor("all").length) return null;
  const labels: Record<Filter, string> = {
    all: t("hub.filterAll", { defaultValue: "All" }),
    ...kind,
  };
  return (
    <section
      className="wrap game-section"
      data-wide=""
      aria-labelledby="featured-offers-title"
    >
      <div className="game-between">
        <h2 id="featured-offers-title" className="game-h2">
          {t("gameDiscovery.featuredOffers", {
            defaultValue: "Featured offers",
          })}
        </h2>
        {filters.length > 2 && (
          <div
            className="segmented-control"
            role="group"
            aria-label={t("hub.offerType", { defaultValue: "Offer type" })}
          >
            {filters.map((only) => (
              <button
                key={only}
                type="button"
                aria-pressed={current === only}
                onClick={() => {
                  setFilter(only);
                }}
              >
                {/* eslint-disable-next-line security/detect-object-injection -- only is the closed Filter union. */}
                {labels[only]}
              </button>
            ))}
          </div>
        )}
      </div>
      <ul className="game-offers" data-game={slug}>
        {cards}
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

function OfferCard({
  to,
  plate,
  kicker,
  title,
  badge,
  price,
  meta,
  coupon,
  picked = false,
}: {
  to: string;
  plate: ReactNode;
  kicker: string;
  title: ReactNode;
  badge?: string | undefined;
  price: ReactNode;
  meta?: ReactNode;
  coupon?: string | undefined;
  /** An offer staff picked: its prices keep the card's last line (#1038). */
  picked?: boolean;
}) {
  const { t, i18n } = useI18n("catalog");
  return (
    <li className="game-offer">
      <div className="game-offer-media">
        {plate}
        {badge && (
          <span className="badge" data-kind="discount" data-on="picture">
            {badge}
          </span>
        )}
      </div>
      <div className="game-offer-body">
        <span className="game-subtle">{kicker}</span>
        <h3>
          <Link className="game-offer-link" to={to}>
            {title}
          </Link>
        </h3>
        {coupon && (
          <span className="game-subtle">
            {/* The code keeps its own left-to-right order in Arabic (B1). */}
            <Trans
              i18n={i18n}
              t={t}
              i18nKey="gameDiscovery.couponAdded"
              defaults="Code <code>{{code}}</code> is added when you continue."
              values={{ code: coupon }}
              components={{ code: <strong className="bidi-ltr" /> }}
            />
          </span>
        )}
        {/* OA-1: the money check watches each price for stillness. */}
        <div className="game-offer-money" data-picked={picked ? "" : undefined}>
          <div className="game-money" data-money-slot data-money-card>
            {price}
          </div>
          {meta && <span className="game-offer-meta game-subtle">{meta}</span>}
        </div>
      </div>
    </li>
  );
}

/**
 * A link label that may wrap, with its arrow kept on the last word (or the
 * last character where a language writes no spaces), never alone (C1).
 */
function ArrowOnLastWord({ text }: { text: string }) {
  const cut = /\s(?=\S+$)/u.exec(text);
  const head = cut
    ? text.slice(0, cut.index + 1)
    : Array.from(text).slice(0, -1).join("");
  const tail = text.slice(head.length);
  return (
    <>
      {head}
      <span className="game-nowrap">
        {tail}
        <Icon name="arrow-right" directional />
      </span>
    </>
  );
}

/** "Ends in 3 days": the offer's own end, while it is ahead. */
function EndsIn({ at, now }: { at: string; now: number }) {
  const { t, locale, formatDate } = useI18n("catalog");
  const left = relativeEnd(at, now);
  // The exact end on hover, as the hub's offers always had.
  const exact =
    locale === "en"
      ? publicTime(at)
      : formatDate(at, {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "UTC",
        }) + " UTC";
  return left ? (
    <time dateTime={new Date(at).toISOString()} title={exact}>
      {tabularFigures(endLabel(left, false, t))}
    </time>
  ) : null;
}
