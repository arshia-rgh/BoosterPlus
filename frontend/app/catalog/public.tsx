import { useI18n } from "../i18n/provider";
import { isPlaceholderGame } from "./placeholder";
import {
  fixedClimb,
  PackageActionBar,
  packageAvailability,
  PackageBuyDetails,
  PackageHowItWorks,
  PackageVisual,
} from "./package-overview";
import {
  previewClimb,
  RankEmblem,
  rankArtwork,
  RankStage,
} from "./rank-goal-fields";
import { Icon } from "../ui/icon";
import { Aperture } from "../ui/primitives/aperture";
import { Disclosure } from "../ui/primitives/disclosure";
import { DetailBreadcrumb } from "./detail-breadcrumb";
import { PackageContents } from "./package-scope";
import ShopArtwork from "../shop/artwork";
import { ServiceScene } from "./service-scene";
import { countOf, useLiveFigures, type LiveFigures } from "./live-figures";
import { useCatalogFigures } from "./use-catalog-figures";
import { PackageTilePrice } from "./package-tile-price";
import "../ui/immersive-card.css";
import "../ui/primitives/aperture.css";
import { GameShop } from "../shop/public";
import { CursorPagination } from "../ui/list-navigation";
import GameCards from "./game-cards";
import { serviceHref } from "../experience/navigation";
import { boostingPath, customBoostKey, customBoostPath } from "./boost-urls";
import {
  capabilitiesFor,
  selectedService,
  serviceAvailable,
  serviceLabel,
} from "./public-discovery";
import { AccountMarket } from "../resale/market";
import { Subscribe } from "../availability/pages";
import { useEffect, useId, useRef, useState } from "react";
import {
  Link,
  useLoaderData,
  useLocation,
  useParams,
  useRevalidator,
  useSearchParams,
} from "../portal-router";
import { FavoriteButton } from "../orders/favorites";
import DynamicForm from "./dynamic-form";
import { BoostRequestSteps } from "../orders/purchase-steps";
import RequestJourney from "../orders/request-recovery";
import "./discovery.css";
import "./boosting-list.css";
import "./configurator.css";
import {
  price,
  type Listing,
  type Release,
  type Package,
  type Service,
  type Variant,
} from "./model";
import { DiscountedPrice, OfferTag, type PriceView } from "../ui/price";

/** The server price of one variant, falling back to the release amount. */
export function variantPrice(
  release: Release,
  pack: string,
  variant: Pick<Variant, "key" | "amount_minor" | "currency">,
): PriceView | undefined {
  const server = release.prices?.[`${pack}/${variant.key}`];
  if (server) return server;
  return /^[1-9][0-9]{0,11}$/.test(variant.amount_minor)
    ? { currency: variant.currency, amount_minor: variant.amount_minor }
    : undefined;
}

export function offeringPath(params: URLSearchParams) {
  const value = params.get("path");
  return value === "custom" || value === "packages" ? value : "all";
}
function pathQuery(path: string) {
  return path === "all" ? "" : `?path=${path}`;
}

export function GameCatalog() {
  const { t } = useI18n("catalog");
  const listing = useLoaderData<Listing>();
  const [params] = useSearchParams();
  const path = offeringPath(params);
  // No search box until the API searches every game (04 §3): filtering one
  // cursor page while claiming a count was misleading.
  return (
    <main id="main" className="games-directory wrap" data-register="world">
      <h1>{t("public.games", { defaultValue: "Games" })}</h1>
      {listing.games.length ? (
        <GameCards
          games={listing.games}
          intent={pathQuery(path)}
          headingLevel={2}
        />
      ) : (
        <section className="games-directory-empty">
          <h2>
            {t("public.theLineupIsBeingPrepared", {
              defaultValue: "The lineup is being prepared",
            })}
          </h2>
          <p>
            {t("public.publishedGamesAndTheirAvailableServicesWill", {
              defaultValue:
                "Published games and their available services will appear here.",
            })}
          </p>
        </section>
      )}
      <CursorPagination
        next={listing.next}
        label={t("public.gamePages", { defaultValue: "Game pages" })}
        nextLabel={t("public.nextGames", { defaultValue: "Next games" })}
      />
    </main>
  );
}
export function GamePage() {
  const { t } = useI18n("catalog");
  const release = useLoaderData<Release>();
  const [params] = useSearchParams();
  const location = useLocation();
  const selected = selectedService(location.pathname, params);
  const capabilities = capabilitiesFor(release, t);
  const policy = capabilities.find((item) => item.service === selected);
  if (selected)
    return (
      <section className="game-panel">
        {policy?.state !== "active" ? (
          <section className="game-service-unavailable">
            <h2>
              {t("public.serviceUnavailable", {
                defaultValue: "{{service}} is currently unavailable",
                service: serviceLabel(selected, t),
              })}
            </h2>
            <p>
              {policy?.reason ||
                t("public.thisServiceIsNotAcceptingNewRequests", {
                  defaultValue:
                    "This service is not accepting new requests. Your existing orders remain available in My account.",
                })}
            </p>
          </section>
        ) : selected === "accounts" ? (
          <AccountMarket gameSlug={release.slug} />
        ) : selected === "shop" ? (
          <GameShop />
        ) : selected === "news" ? (
          <Link className="button" to={`/games/${release.slug}/news`}>
            {t("public.readNewsGuides", { defaultValue: "Read news & guides" })}
          </Link>
        ) : (
          // The loader answers ?service=boost with a 301 (D8); this only
          // renders if a client navigation skipped it.
          <Link
            className="btn"
            data-variant="primary"
            to={boostingPath(release.slug)}
          >
            {t("public.openBoosting", { defaultValue: "Open boosting" })}
          </Link>
        )}
      </section>
    );
  const offered = capabilities.filter((item) => item.state !== "off");
  if (isPlaceholderGame(release)) {
    return (
      <section
        className="game-panel game-services"
        aria-labelledby="game-services-coming"
      >
        <h2 id="game-services-coming">
          {t("public.servicesAreNotAvailableYet", {
            defaultValue: "Services are not available yet",
          })}
        </h2>

        <Link className="button secondary" to="/games">
          {t("public.browseAllGames", { defaultValue: "Browse all games" })}
        </Link>
      </section>
    );
  }
  // Figures exist only for a game with an active service; others never ask.
  return offered.some((item) => item.state === "active") ? (
    <LiveServiceChooser release={release} offered={offered} />
  ) : (
    <ServiceChooser release={release} offered={offered} figures={null} />
  );
}

type ChooserProps = {
  release: Release;
  offered: ReturnType<typeof capabilitiesFor>;
};

function LiveServiceChooser(props: ChooserProps) {
  const { revalidate } = useRevalidator();
  const figures = useLiveFigures(
    useCatalogFigures(props.release, () => {
      void revalidate();
    }),
  );
  return <ServiceChooser {...props} figures={figures} />;
}

/** What a count on a service card is a count of. News has no count. */
const countNouns = { boost: "options", shop: "items", accounts: "accounts" };

function ServiceChooser({
  release,
  offered,
  figures,
}: ChooserProps & { figures: LiveFigures | null }) {
  const { t, formatNumber } = useI18n("catalog");
  return (
    <section
      className="game-panel game-services"
      aria-labelledby="choose-game-service"
    >
      <div className="game-services-head">
        <h2 id="choose-game-service">
          {t("public.chooseAService", { defaultValue: "Choose a service" })}
        </h2>
        <div className="game-services-support">
          {figures?.support_24_7 && (
            <Link to="/support">
              {t("public.alwaysSupport", { defaultValue: "24/7 support" })}{" "}
              <Icon name="arrow-right" directional />
            </Link>
          )}
        </div>
      </div>
      <div className="game-service-grid">
        {offered.map((item) => {
          const count =
            item.state === "active" && item.service !== "news"
              ? countOf(figures?.service_floors?.[item.service])
              : undefined;
          const body = (
            <>
              <ServiceScene release={release} kind={item.service} />
              <div className="game-service-copy">
                <div className="game-service-title">
                  <h3>{serviceLabel(item.service, t)}</h3>
                  {count != null && item.service !== "news" && (
                    <span className="game-service-count">
                      <span className="sr-only">
                        {t(`public.countMinimum.${item.service}`, {
                          defaultValue: `At least {{amount}} ${countNouns[item.service]}`,
                          amount: formatNumber(count),
                        })}
                      </span>
                      <span aria-hidden="true">
                        {t(`public.countFloor.${item.service}`, {
                          defaultValue: `{{amount}}+ ${countNouns[item.service]}`,
                          amount: formatNumber(count),
                        })}
                      </span>
                    </span>
                  )}
                </div>
                <p>
                  {item.description ||
                    (item.service === "boost"
                      ? t("public.exploreFixedPackagesAndCustomGoalsWith", {
                          defaultValue:
                            "Explore fixed packages and custom goals with clear scope and private updates.",
                        })
                      : item.service === "news"
                        ? t(
                            "public.readStaffWrittenUpdatesPatchNotesAndGuides",
                            {
                              defaultValue:
                                "Read staff-written updates, patch notes and guides.",
                            },
                          )
                        : item.service === "shop"
                          ? t("public.chooseDiamondsPassesAndMoreForYour", {
                              defaultValue:
                                "Choose diamonds, passes and more for your next game.",
                            })
                          : t("public.browseReviewedAccountsOrSubmitYourOwn", {
                              defaultValue:
                                "Browse reviewed accounts or submit your own for review.",
                            }))}
                </p>
                {item.state === "paused" ? (
                  <p className="status">
                    {item.reason ||
                      t("public.temporarilyUnavailable", {
                        defaultValue: "Temporarily unavailable",
                      })}
                  </p>
                ) : (
                  <span className="service-card-action">
                    {t(`public.explore.${item.service}`, {
                      defaultValue: `Explore ${serviceLabel(item.service).toLowerCase()}`,
                    })}{" "}
                    <span className="service-card-arrow" aria-hidden="true">
                      <Icon name="arrow-right" directional />
                    </span>
                  </span>
                )}
              </div>
            </>
          );
          return item.state === "active" ? (
            <Link
              preventScrollReset
              className="game-service-card"
              key={item.service}
              to={serviceHref(release.slug, item.service)}
            >
              {body}
            </Link>
          ) : (
            <article className="game-service-card is-paused" key={item.service}>
              {body}
            </article>
          );
        })}
      </div>
      {!offered.length && (
        <p>
          {t("public.noServicesArePublishedForThisGame", {
            defaultValue: "No services are published for this game yet.",
          })}
        </p>
      )}
    </section>
  );
}
/** "15% off estimates" (or quotes) while a custom-service discount runs. */
function ServiceSale({
  release,
  service,
}: {
  release: Release;
  service: Service;
}) {
  const { t, formatNumber } = useI18n("catalog");
  const sale = release.service_sales?.[service.key];
  if (!sale) return null;
  return (
    <p>
      <OfferTag>
        {service.pricing
          ? t("public.saleEstimates", {
              defaultValue: "{{percent}} off estimates",
              percent: formatNumber(sale.percent_off / 100, {
                style: "percent",
                maximumFractionDigits: 2,
              }),
            })
          : t("public.saleQuotes", {
              defaultValue: "{{percent}} off quotes",
              percent: formatNumber(sale.percent_off / 100, {
                style: "percent",
                maximumFractionDigits: 2,
              }),
            })}
      </OfferTag>
    </p>
  );
}
/**
 * The configurator intro (04 §5.2 review): the first sentence stays in view;
 * the catalog's pricing detail moves into a disclosure so the rank stage is
 * reachable on the first phone screen. Pricing rules are not consent terms.
 */
function ServiceIntro({ text }: { text: string }) {
  const { t } = useI18n("catalog");
  const trimmed = text.trim();
  const match = /^.*?[.!?](?=\s|$)/s.exec(trimmed);
  const first = (match ? match[0] : trimmed).trim();
  const rest = trimmed.slice(first.length).trim();
  if (!first) return null;
  return (
    <>
      <p className="configurator-intro">{first}</p>
      {rest && (
        <Disclosure
          summary={t("public.howPricingWorks", {
            defaultValue: "How pricing works",
          })}
          headingLevel={2}
        >
          <p>{rest}</p>
        </Disclosure>
      )}
    </>
  );
}

/**
 * A package card's aperture (DESIGN §5.5, §6.7 PackageCard): the real rank
 * pair from → to is the visual, so packages that share key art stay
 * distinct; a package without a known climb shows its own artwork.
 */
function PackageCardMedia({
  release,
  pack,
}: {
  release: Release;
  pack: Package;
}) {
  const { t } = useI18n("catalog");
  const config = release.configuration;
  const service = config.services.find((item) => item.key === pack.service);
  const variant = pack.variants[0];
  const climb = variant && fixedClimb(release, service, variant, t);
  const [from, to] = climb ?? [];
  return (
    <div
      className="immersive-media aperture package-card-media"
      data-size="card"
      data-visual={from && to ? "ranks" : "art"}
    >
      {from && to ? (
        <span className="package-climb" aria-hidden="true">
          <span className="package-climb-end">
            <RankEmblem source={rankArtwork(release.slug, from.rank)} />
            <span>{from.rank}</span>
          </span>
          <Icon name="arrow-right" size="lg" directional />
          <span className="package-climb-end">
            <RankEmblem source={rankArtwork(release.slug, to.rank)} />
            <span>{to.rank}</span>
          </span>
        </span>
      ) : (
        <ShopArtwork
          className="package-card-artwork"
          source={pack.asset || config.asset}
          alt={pack.asset ? (pack.asset_alt ?? "") : config.asset_alt}
          placement="card"
          lazy
        />
      )}
    </div>
  );
}

/**
 * Boosting list `/games/:slug/boosting` (D8; 04 §5.1). The custom boost is
 * the most flexible product, so it leads; fixed packages follow.
 */
export function BoostingPage() {
  const { t } = useI18n("catalog");
  const release = useLoaderData<Release>();
  const policy = capabilitiesFor(release, t).find(
    (item) => item.service === "boost",
  );
  const services = release.configuration.services;
  // A still rank stage: the catalog's lowest and highest ranks (04 §5.1).
  const climb = services[0]
    ? previewClimb(services[0], release.configuration)
    : undefined;
  if (policy?.state !== "active")
    return (
      <section className="game-panel game-service-unavailable">
        <h2>
          {t("public.boostingIsCurrentlyUnavailable", {
            defaultValue: "Boosting is currently unavailable",
          })}
        </h2>
        <p>
          {policy?.reason ||
            t("public.thisServiceIsNotAcceptingNewRequests", {
              defaultValue:
                "This service is not accepting new requests. Your existing orders remain available in My account.",
            })}
        </p>
      </section>
    );
  return (
    <section className="game-panel boosting-list">
      {services.length > 0 && (
        <section
          className="boost-custom-panel"
          aria-labelledby="boost-custom-title"
        >
          <h2 id="boost-custom-title">
            {t("public.customBoost", { defaultValue: "Custom boost" })}
          </h2>
          {climb && (
            <RankStage
              slug={release.slug}
              from={climb.from}
              to={climb.to}
              preview
            />
          )}
          <p>
            {t("public.pickYourCurrentAndTargetRankSee", {
              defaultValue:
                "Pick your current and target rank. See an estimate as you choose.",
            })}
          </p>
          {services.map((service) => (
            <ServiceSale
              key={service.key}
              release={release}
              service={service}
            />
          ))}
          <ul className="boost-custom-actions">
            {services.map((service) => (
              <li key={service.key}>
                {/* One primary per region (§6.1): the first service leads. */}
                <Link
                  className="btn"
                  data-variant={
                    service === services[0] ? "primary" : "secondary"
                  }
                  data-size="lg"
                  to={customBoostPath(release.slug, service.key, services)}
                >
                  {services.length === 1
                    ? t("public.buildACustomBoost", {
                        defaultValue: "Build a custom boost",
                      })
                    : t("public.buildService", {
                        defaultValue: "Build a {{service}}",
                        service: service.name,
                      })}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Offerings release={release} path="packages" />
    </section>
  );
}
export function Offerings({
  release,
  path = "all",
}: {
  release: Release;
  path?: string;
}) {
  const { t } = useI18n("catalog");
  const config = release.configuration;
  return (
    <>
      {path !== "custom" && (
        <section aria-labelledby="boost-packages-title">
          <h2 id="boost-packages-title">
            {t("public.packages", { defaultValue: "Packages" })}
          </h2>
          {config.packages.length === 0 && (
            <p>
              {config.services.length > 0
                ? t("public.noPackagesCustom", {
                    defaultValue:
                      "No packages right now. Build a custom boost instead.",
                  })
                : t("public.noPackages", {
                    defaultValue: "No packages right now.",
                  })}
            </p>
          )}
          <div className="catalog-cards service-tiles package-tiles">
            {config.packages.map((pack) => (
              <article className="package-card immersive-card" key={pack.key}>
                <PackageCardMedia release={release} pack={pack} />
                <div className="immersive-copy">
                  <h3 className="immersive-title">{pack.name}</h3>
                  {pack.description && (
                    <p className="package-card-included">{pack.description}</p>
                  )}
                  <PackageTilePrice pack={pack} prices={release.prices} />
                  <Link
                    preventScrollReset
                    className="immersive-link"
                    aria-label={t("public.viewNamedPackage", {
                      defaultValue: "View {{package}}",
                      package: pack.name,
                    })}
                    to={`/games/${release.slug}/packages/${pack.key}`}
                  >
                    {t("public.viewPackage", { defaultValue: "View package" })}{" "}
                    <span className="immersive-arrow" aria-hidden="true">
                      <Icon name="arrow-right" directional />
                    </span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      {path !== "packages" && (
        <section>
          <h2>
            {t("public.customBoosting", { defaultValue: "Custom boosting" })}
          </h2>
          {config.services.length === 0 && (
            <p>
              {t("public.noCustomBoostingServicesArePublishedYet", {
                defaultValue: "No custom boosting services are published yet.",
              })}
            </p>
          )}
          <div className="catalog-cards">
            {config.services.map((service) => (
              <article className="game-card" key={service.key}>
                <h3>{service.name}</h3>
                <ServiceSale release={release} service={service} />
                <p>{service.description}</p>
                <Link
                  preventScrollReset
                  className="button"
                  to={customBoostPath(
                    release.slug,
                    service.key,
                    config.services,
                  )}
                >
                  {t("public.chooseService", {
                    defaultValue: "Choose {{service}}",
                    service: service.name,
                  })}
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
export function ServicePage() {
  const release = useLoaderData<Release>(),
    params = useParams();
  const key = customBoostKey(params.service, release.configuration.services);
  const service = release.configuration.services.find((s) => s.key === key);
  if (!service) throw new Error("Catalog offering is unavailable");
  return (
    <ServiceDetails
      key={release.id + ":" + service.key}
      release={release}
      service={service}
    />
  );
}
function ServiceDetails({
  release,
  service,
}: {
  release: Release;
  service: Service;
}) {
  const { t } = useI18n("catalog");
  const [query, setQuery] = useSearchParams();
  const [reviewed, setReviewed] = useState(false);
  const stage =
    query.get("step") === "review" && reviewed ? "order" : "estimate";
  function setStage(next: "estimate" | "order") {
    const params = new URLSearchParams(query);
    if (next === "order") {
      setReviewed(true);
      params.set("step", "review");
    } else params.delete("step");
    setQuery(params, { preventScrollReset: true });
  }
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const previousStage = useRef(stage);
  useEffect(() => {
    if (previousStage.current !== stage) {
      previousStage.current = stage;
      stepTitle.current?.focus();
    }
  }, [stage]);
  return (
    <section className="game-panel">
      <DetailBreadcrumb slug={release.slug} game={release.configuration.name}>
        <Link preventScrollReset to={boostingPath(release.slug)}>
          {t("public.boosting", { defaultValue: "Boosting" })}
        </Link>
      </DetailBreadcrumb>
      <div className="configurator-head">
        <h1>{service.name}</h1>
        <FavoriteButton
          kind="service"
          slug={release.slug}
          service={service.key}
        />
      </div>
      <ServiceIntro text={service.description} />
      <BoostRequestSteps
        current={stage === "estimate" ? "Goal" : "Details"}
        back={{
          // Back to the goal keeps every answer; the draft is the form's.
          Goal: {
            onClick: () => {
              setStage("estimate");
            },
          },
        }}
      />
      {query.get("step") === "review" && !reviewed && (
        <p role="status">
          {t("public.checkYourRestoredChoicesPrivateDetailsAnd", {
            defaultValue:
              "Check your restored choices. Private details and consent need to be entered again.",
          })}
        </p>
      )}
      <h2
        ref={stepTitle}
        tabIndex={-1}
        className="configuration-step-title sr-only"
      >
        {stage === "estimate"
          ? t("public.yourGoalAndEstimate", {
              defaultValue: "Your goal and estimate",
            })
          : t("public.yourBoostDetails", {
              defaultValue: "Your boost details",
            })}
      </h2>
      <RequestJourney>
        <DynamicForm
          key={release.id + service.key}
          config={release.configuration}
          service={service}
          slug={release.slug}
          releaseID={release.id}
          stage={stage}
          initialCoupon={query.get("coupon")?.slice(0, 40) ?? ""}
          salePercent={release.service_sales?.[service.key]?.percent_off}
          journey={{
            review: () => {
              setStage("order");
            },
            invalidate: () => {
              setReviewed(false);
            },
            edit: () => {
              setStage("estimate");
            },
          }}
          paused={!serviceAvailable(release, "boost")}
        />
      </RequestJourney>
    </section>
  );
}
function PackageDetails({
  release,
  pack,
}: {
  release: Release;
  pack: Package;
}) {
  const { t, locale } = useI18n("catalog");
  const [params, setParams] = useSearchParams();
  const { revalidate } = useRevalidator();
  const selected = params.get("variant");
  const key =
    (selected === null
      ? pack.variants[0]?.key
      : pack.variants.find((v) => v.key === selected)?.key) ?? "";
  function setKey(value: string) {
    const next = new URLSearchParams(params);
    next.set("variant", value);
    setParams(next, { preventScrollReset: true });
  }
  const variant = pack.variants.find((v) => v.key === key),
    service = release.configuration.services.find(
      (s) => s.key === pack.service,
    ),
    shown = variant ? variantPrice(release, pack.key, variant) : undefined;
  const active = serviceAvailable(release, "boost");
  const climb = variant && fixedClimb(release, service, variant, t);
  const deliveryForm = service && variant?.preset_answers !== undefined && (
    <DynamicForm
      key={release.id + pack.key + variant.key}
      config={release.configuration}
      service={service}
      slug={release.slug}
      releaseID={release.id}
      stage="order"
      initialCoupon={params.get("coupon")?.slice(0, 40) ?? ""}
      pack={pack.key}
      variant={variant}
      refreshPackage={revalidate}
      variantPrice={shown}
      salePercent={shown?.discount?.percent_off}
      paused={!active}
    />
  );
  const needsDetails = !!variant?.required_fields.length;
  // Variant radio cards (04 §5.3; DESIGN §6.3): name and price block,
  // a 2 px jade border and a check icon when chosen.
  const variantName = useId();
  const variantSelect = (
    <fieldset className="variant-cards">
      <legend>
        {t("public.packageVariant", { defaultValue: "Package variant" })}
      </legend>
      <div className="variant-card-list">
        {pack.variants.map((v) => {
          const shown = variantPrice(release, pack.key, v);
          const checked = v.key === key;
          return (
            <label
              key={v.key}
              className="variant-card"
              data-checked={checked || undefined}
            >
              <input
                className="variant-card-input"
                type="radio"
                name={variantName}
                value={v.key}
                checked={checked}
                onChange={() => {
                  setKey(v.key);
                }}
              />
              <span className="variant-card-name">{v.name}</span>{" "}
              <span className="variant-card-price">
                {shown ? (
                  <DiscountedPrice price={shown} size="inline" />
                ) : (
                  price(v, t, locale)
                )}
              </span>
              {checked && (
                <Icon className="variant-card-check" name="check-circle" />
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
  const heading = (
    <>
      <p className="package-kind">
        {t("public.fixedPackage", { defaultValue: "Fixed package" })}
      </p>
      <h1>{pack.name}</h1>
    </>
  );
  // One tree for both states, so the variant cards keep their place (and
  // focus) when a choice makes the variant current (04 §5.3): media 7 cols
  // (aperture, then the disclosures) beside a sticky buy panel 5 cols; one
  // column below 1024, aperture first.
  return (
    <section
      className={variant ? "package-summary package-detail" : "package-detail"}
    >
      {variant && (
        <div className="package-media">
          <PackageVisual
            release={release}
            pack={pack}
            variant={variant}
            climb={climb}
          />
        </div>
      )}
      <div className="fixed-receipt package-buy">
        {heading}
        {(!variant || pack.variants.length > 1) && variantSelect}
        {variant ? (
          <PackageBuyDetails
            release={release}
            pack={pack}
            service={service}
            variant={variant}
            shown={shown}
            active={active}
            checkout={needsDetails ? undefined : deliveryForm}
            after={
              <>
                <FavoriteButton
                  kind="package"
                  slug={release.slug}
                  pack={pack.key}
                />
                {variant.capacity !== undefined && (
                  <Subscribe
                    key={variant.key}
                    slug={release.slug}
                    pack={pack.key}
                    variant={variant.key}
                  />
                )}
              </>
            }
          />
        ) : (
          <>
            <p role="status">
              {t("public.thisPackageVariantIsUnavailableChooseA", {
                defaultValue:
                  "This package variant is unavailable. Choose a current variant and review its price before continuing.",
              })}
            </p>
            <FavoriteButton
              kind="package"
              slug={release.slug}
              pack={pack.key}
            />
            <p>{pack.description}</p>
            {pack.asset && (
              <Aperture
                className="package-detail-artwork"
                src={pack.asset}
                alt={pack.asset_alt ?? ""}
                size="card"
                width={1536}
                height={864}
              />
            )}
          </>
        )}
      </div>
      {variant && (
        <div className="package-info">
          <Disclosure
            className="package-included"
            summary={t("public.whatSIncluded", {
              defaultValue: "What’s included",
            })}
            defaultOpen
          >
            {service && variant.preset_answers !== undefined && (
              <PackageContents
                config={release.configuration}
                service={service}
                variant={variant}
                customHref={customBoostPath(
                  release.slug,
                  service.key,
                  release.configuration.services,
                )}
              />
            )}
            {climb && pack.description && <p>{pack.description}</p>}
            {climb && pack.asset && (
              <Aperture
                className="package-detail-artwork"
                src={pack.asset}
                alt={pack.asset_alt ?? ""}
                size="card"
                width={1536}
                height={864}
              />
            )}
          </Disclosure>
          <Disclosure
            className="package-how-it-works"
            summary={t("public.howItWorks", { defaultValue: "How it works" })}
          >
            <PackageHowItWorks variant={variant} details={needsDetails} />
          </Disclosure>
          {needsDetails && deliveryForm && (
            <section
              className="package-delivery-section"
              aria-labelledby="package-delivery-details"
            >
              <h2 id="package-delivery-details" tabIndex={-1}>
                {t("public.yourDeliveryDetails", {
                  defaultValue: "Your delivery details",
                })}
              </h2>
              {deliveryForm}
            </section>
          )}
        </div>
      )}
      {variant && packageAvailability(variant, service, active).orderable && (
        <PackageActionBar
          variant={variant}
          shown={shown}
          target={
            needsDetails && deliveryForm
              ? "package-delivery-details"
              : "package-buy-action"
          }
        />
      )}
    </section>
  );
}
export function PackagePage() {
  const { t } = useI18n("catalog");
  const release = useLoaderData<Release>(),
    params = useParams();
  const pack = release.configuration.packages.find(
    (p) => p.key === params.pack,
  );
  if (!pack) throw new Error("Catalog offering is unavailable");
  return (
    <section className="game-panel fixed-package">
      <DetailBreadcrumb slug={release.slug} game={release.configuration.name}>
        <Link preventScrollReset to={boostingPath(release.slug)}>
          {t("public.boosting", { defaultValue: "Boosting" })}
        </Link>
      </DetailBreadcrumb>
      <RequestJourney>
        <PackageDetails
          key={release.id + pack.key}
          release={release}
          pack={pack}
        />
      </RequestJourney>
    </section>
  );
}
