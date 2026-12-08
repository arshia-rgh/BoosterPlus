import { useI18n } from "../i18n/provider";
import { isPlaceholderGame } from "./placeholder";
import { fixedClimb } from "./package-overview";
import { rankArtwork, RankEmblem } from "./rank-emblem";
import RankLadder from "./rank-ladder";
import { packageFacts } from "./package-facts";
import { ServiceRows, serviceLine } from "./service-rows";
import { Icon } from "../ui/icon";
import { PlateName, TilePlate } from "../ui/tile-plate";
import { countOf, useLiveFigures, type LiveFigures } from "./live-figures";
import { useCatalogFigures } from "./use-catalog-figures";
import type { GameFigures } from "./catalog-figures";
import type { ResourceSeed } from "../orders/resource";
import { PackageTilePrice } from "./package-tile-price";
import "../ui/immersive-card.css";
import "../ui/primitives/aperture.css";
import { CursorPagination } from "../ui/list-navigation";
import GameCards from "./game-cards";
import { serviceHref } from "../experience/navigation";
import { boostingPath, customBoostPath } from "./boost-urls";
import {
  capabilitiesFor,
  selectedService,
  serviceLabel,
} from "./public-discovery";
import { AccountMarket } from "../resale/market";
import { lazy, Suspense, useId } from "react";
import {
  Link,
  useLoaderData,
  useLocation,
  useRevalidator,
  useSearchParams,
} from "../portal-router";
import "./discovery.css";
import "./boosting-list.css";
import {
  optionsFor,
  type Listing,
  type Release,
  type Package,
  type Service,
  type Variant,
} from "./model";
import { OfferTag, offLabel, type PriceView } from "../ui/price";

// The hub's legacy ?service=shop view loads the shop on demand, so the games
// pages never carry the shop item stage (and its scene code) themselves
// (BT-06, lifecycle "no 3D" on these routes).
const GameShop = lazy(() =>
  import("../shop/public").then((module) => ({ default: module.GameShop })),
);

/*
 * The games directory, the game hub and the boosting list (BT-06). They live
 * apart from the configurator and the package page (`public.tsx`), so these
 * routes load no configurator or scene code.
 */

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
  const listing = useLoaderData<
    Listing & {
      figures?: Record<string, ResourceSeed<GameFigures> & { at: number }>;
    }
  >();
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
          figures={listing.figures}
        />
      ) : (
        <section className="games-directory-empty">
          <h2>
            {t("public.theLineupIsBeingPrepared", {
              defaultValue: "No games yet",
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
              {policy?.authored ? (
                <span lang="en" dir="auto">
                  {policy.reason}
                </span>
              ) : (
                policy?.reason ||
                t("public.thisServiceIsNotAcceptingNewRequests", {
                  defaultValue:
                    "This service isn’t taking new requests. Your existing orders are still in My account.",
                })
              )}
            </p>
          </section>
        ) : selected === "accounts" ? (
          <AccountMarket gameSlug={release.slug} />
        ) : selected === "shop" ? (
          <Suspense fallback={null}>
            <GameShop />
          </Suspense>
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

/**
 * The hub's services (R-039): the shared whole-card rows, text-led, with no
 * painting, no "Explore" link and no hover picture swap. A paused service is
 * a plain row with its reason.
 */
function ServiceChooser({
  release,
  offered,
  figures,
}: ChooserProps & { figures: LiveFigures | null }) {
  const { t } = useI18n("catalog");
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
              <Icon name="arrow-right" size="sm" directional />
            </Link>
          )}
        </div>
      </div>
      <ServiceRows
        rows={offered.map((item) => {
          const count =
            item.state === "active" && item.service !== "news"
              ? countOf(figures?.service_floors?.[item.service])
              : undefined;
          return {
            service: item.service,
            label: serviceLabel(item.service, t),
            line: item.description || serviceLine(item.service, t),
            href:
              item.state === "active"
                ? serviceHref(release.slug, item.service)
                : undefined,
            count:
              count != null && item.service !== "news"
                ? { value: count, noun: countNouns[item.service] }
                : undefined,
            paused:
              item.state === "paused" ? (
                item.authored ? (
                  <span lang="en" dir="auto">
                    {item.reason}
                  </span>
                ) : (
                  item.reason ||
                  t("public.temporarilyUnavailable", {
                    defaultValue: "Temporarily unavailable",
                  })
                )
              ) : undefined,
          };
        })}
      />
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
/** "−15% on estimates" (or quotes) while a custom-service discount runs. */
export function ServiceSale({
  release,
  service,
}: {
  release: Release;
  service: Service;
}) {
  const { t, locale } = useI18n("catalog");
  const sale = release.service_sales?.[service.key];
  if (!sale) return null;
  const off = offLabel(sale.percent_off, t, locale);
  return (
    <p>
      <OfferTag>
        {service.pricing
          ? t("public.saleOnEstimates", {
              defaultValue: "{{off}} on estimates",
              off,
            })
          : t("public.saleOnQuotes", {
              defaultValue: "{{off}} on quotes",
              off,
            })}
      </OfferTag>
    </p>
  );
}

/**
 * P-2: a package's card plate is its 2D rank pair (64 px, 48 px on phones)
 * with the arrow between and "Epic II → Mythic" under it. A package without
 * a fixed climb shows its name instead (the emblem falls back to the name).
 */
function PackagePlate({ release, pack }: { release: Release; pack: Package }) {
  const { t } = useI18n("catalog");
  const service = release.configuration.services.find(
    (item) => item.key === pack.service,
  );
  const variant = pack.variants[0];
  const climb = variant && fixedClimb(release, service, variant, t);
  const [from, to] = climb ?? [];
  // Every plate on the list shares one ring size: the game's whole rank set.
  const fit = release.configuration.references
    .filter((reference) => reference.kind === "rank")
    .flatMap((reference) => reference.options.map((option) => option.label));
  return from && to ? (
    <TilePlate>
      <span className="plate-ranks">
        <RankEmblem
          slug={release.slug}
          source={rankArtwork(release.slug, from.rank)}
          name={from.rank}
          fit={fit}
        />
        <Icon name="arrow-right" directional />
        <RankEmblem
          slug={release.slug}
          source={rankArtwork(release.slug, to.rank)}
          name={to.rank}
          fit={fit}
        />
      </span>
      <span className="plate-ranks-label">
        {t("public.rankPair", {
          defaultValue: "{{from}} → {{to}}",
          from: from.rank,
          to: to.rank,
        })}
      </span>
    </TilePlate>
  ) : (
    <TilePlate glyph="package" align="end">
      <PlateName name={pack.name} />
    </TilePlate>
  );
}

/**
 * Boosting list `/games/:slug/boosting` (D8; R-040). A full-width "Custom
 * boost" band leads, with a static, read-only ladder of the ten ranks (no
 * endpoints, no default climb) and "Build a custom boost"; the packages
 * follow as whole-card links. No floating preview aside.
 */
export function BoostingPage() {
  const { t } = useI18n("catalog");
  const release = useLoaderData<Release>();
  const policy = capabilitiesFor(release, t).find(
    (item) => item.service === "boost",
  );
  const services = release.configuration.services;
  const ladderId = useId();
  if (policy?.state !== "active")
    return (
      <section className="game-panel game-service-unavailable">
        <h2>
          {t("public.boostingIsCurrentlyUnavailable", {
            defaultValue: "Boosting is currently unavailable",
          })}
        </h2>
        <p>
          {policy?.authored ? (
            <span lang="en" dir="auto">
              {policy.reason}
            </span>
          ) : (
            policy?.reason ||
            t("public.thisServiceIsNotAcceptingNewRequests", {
              defaultValue:
                "This service isn’t taking new requests. Your existing orders are still in My account.",
            })
          )}
        </p>
      </section>
    );
  const ladder = services
    .map((service) => {
      const rule = service.rules.find((item) => item.kind === "progression");
      const field = service.fields.find(
        (item) => item.key === rule?.from && item.type === "rank",
      );
      return field ? optionsFor(field, release.configuration) : [];
    })
    .find((options) => options.length > 0);
  return (
    <section className="game-panel boosting-list">
      {services.length > 0 && (
        <section
          className="boost-custom-band"
          aria-labelledby="boost-custom-title"
        >
          <div className="boost-custom-text">
            <h2 id="boost-custom-title">
              {t("public.customBoost", { defaultValue: "Custom boost" })}
            </h2>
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
          </div>
          {ladder && (
            <RankLadder
              slug={release.slug}
              options={ladder}
              current={{ key: undefined, stars: undefined }}
              goal={{ key: undefined, stars: undefined }}
              check={{ state: "empty", message: "" }}
              messageId={ladderId}
            />
          )}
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
  const { t, locale } = useI18n("catalog");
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
          <div className="catalog-cards service-tiles package-tiles plate-grid">
            {config.packages.map((pack) => {
              const service = config.services.find(
                (item) => item.key === pack.service,
              );
              const facts = packageFacts(
                release,
                service,
                pack.variants[0],
                t,
                locale,
              );
              return (
                // R-040: the whole card is the link, with the rank pair,
                // three short scope facts and the catalog price.
                <Link
                  preventScrollReset
                  className="package-card immersive-card plate-card"
                  key={pack.key}
                  to={`/games/${release.slug}/packages/${pack.key}`}
                >
                  <PackagePlate release={release} pack={pack} />
                  <span className="immersive-copy">
                    <span className="immersive-title">{pack.name}</span>
                    {facts.length > 0 && (
                      <span className="package-card-facts">
                        {facts.map((fact) => (
                          <span key={fact}>{fact}</span>
                        ))}
                      </span>
                    )}
                    <PackageTilePrice pack={pack} prices={release.prices} />
                  </span>
                </Link>
              );
            })}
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
                defaultValue: "No custom boosts are available yet.",
              })}
            </p>
          )}
          <div className="catalog-cards">
            {config.services.map((service) => (
              <article className="game-card" key={service.key}>
                <h3>{service.name}</h3>
                <ServiceSale release={release} service={service} />
                <p dir="auto" lang="en">
                  {service.description}
                </p>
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
