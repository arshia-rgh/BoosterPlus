import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import { isPlaceholderGame } from "./placeholder";
import { fixedClimb } from "./package-overview";
import { rankArtwork, RankEmblem, rankFamily } from "./rank-emblem";
import { catalogFamilies, familyTier } from "../home/climb-families";
import { Icon } from "../ui/icon";
import type { GameFigures } from "./catalog-figures";
import type { ResourceSeed } from "../orders/resource";
import "../ui/immersive-card.css";
import "../ui/primitives/aperture.css";
import { CursorPagination } from "../ui/list-navigation";
import GameCards from "./game-cards";
import { boostingPath, customBoostPath } from "./boost-urls";
import {
  capabilitiesFor,
  selectedService,
  serviceLabel,
} from "./public-discovery";
import { AccountMarket } from "../resale/market";
import { Note } from "../ui/note";
import {
  HubOffers,
  HubServices,
  LiveHubServices,
  type HubPriced,
} from "./game-hub";
import type { DiscoverySeed } from "./discovery-loader.server";
import { lazy, Suspense, useState } from "react";
import {
  Link,
  useLoaderData,
  useLocation,
  useSearchParams,
} from "../portal-router";
import "./discovery.css";
import "./boosting-list.css";
import { type Listing, type Release, type Variant } from "./model";
import { offLabel, type PriceView } from "../ui/price";
import { PriceRange } from "../ui/price-range";
import { percentLabel } from "../ui/price-line-label";
import { Dialog } from "../ui/primitives/dialog";
import { BoardPicture } from "./game-band";
import { collageTile, servicePicture } from "./page-pictures";
import { byDisplayOrder } from "./game-state";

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
  const { t, locale } = useI18n("catalog");
  const listing = useLoaderData<
    Listing & {
      figures?: Record<string, ResourceSeed<GameFigures> & { at: number }>;
    }
  >();
  const [params] = useSearchParams();
  const path = offeringPath(params);
  const tiles = listing.games.toSorted(byDisplayOrder).flatMap((game) => {
    const tile = collageTile(game.slug, game.art_approved);
    return tile ? [{ game, ...tile }] : [];
  });
  const drawn = tiles.filter((tile) => tile.sources);
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  // No search box until the API searches every game (04 §3): filtering one
  // cursor page while claiming a count was misleading.
  return (
    <main
      id="main"
      className="games-directory game-shell"
      data-register="world"
    >
      <section className="game-directory-band">
        <div className="wrap game-directory-head">
          <div className="game-directory-copy">
            <h1 className="game-h1">
              {t("public.games", { defaultValue: "Games" })}
            </h1>
            <p className="game-lead">
              {t("games.lead", {
                defaultValue:
                  "Choose a game to see its boosts, shop and accounts.",
              })}
            </p>
          </div>
          {tiles.length > 0 && (
            <div
              className="game-collage"
              {...(drawn.length > 0
                ? {
                    role: "img",
                    "aria-label": t("games.collage", {
                      defaultValue: "Artwork from {{games}}",
                      games: list.format(drawn.map((tile) => tile.game.name)),
                    }),
                  }
                : { "aria-hidden": true })}
            >
              {tiles.map(({ game, short, sources }) => (
                <div
                  key={game.slug}
                  className="game-tile"
                  data-game={game.slug}
                >
                  {sources && (
                    <BoardPicture
                      sources={sources}
                      sizes="(min-width: 1024px) 210px, 33vw"
                      width={480}
                      height={270}
                      eager
                    />
                  )}
                  <span className="game-tile-label" aria-hidden="true">
                    <span className="game-square" />
                    {short}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      <div className="wrap game-directory-list">
        {listing.games.length ? (
          <GameCards
            games={listing.games}
            intent={pathQuery(path)}
            headingLevel={2}
            figures={listing.figures}
          />
        ) : (
          <section>
            <h2 className="game-h3">
              {t("public.theLineupIsBeingPrepared", {
                defaultValue: "No games yet",
              })}
            </h2>
            <p className="game-muted">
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
      </div>
    </main>
  );
}
export function GamePage() {
  const { t } = useI18n("catalog");
  const release = useLoaderData<
    Release & {
      initialDiscovery?: DiscoverySeed | null;
      priced?: HubPriced | null;
    }
  >();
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
        className="wrap game-section"
        aria-labelledby="game-services-coming"
      >
        <h2 id="game-services-coming" className="game-h2">
          {t("public.servicesAreNotAvailableYet", {
            defaultValue: "Services are not available yet",
          })}
        </h2>
        <Link className="game-link" to="/games">
          {t("public.browseAllGames", { defaultValue: "Browse all games" })}
        </Link>
      </section>
    );
  }
  // Canvas GameHub: services, featured offers, then the paused note (the
  // shell adds the FAQ).
  // Only a game with an active service reads figures or offers.
  const live = offered.some((item) => item.state === "active");
  return (
    <>
      {live ? (
        <LiveHubServices release={release} offered={offered} />
      ) : (
        <HubServices release={release} offered={offered} figures={null} />
      )}
      {live && (
        <HubOffers
          release={release}
          seed={release.initialDiscovery}
          priced={release.priced}
        />
      )}
      {release.paused && (
        <div className="wrap game-section">
          <Note
            tone="warning"
            title={t("band.pausedTitle", {
              defaultValue: "{{game}} is paused",
              game: release.configuration.name,
            })}
          >
            {t("band.pausedBody", {
              defaultValue:
                "Ordering is paused for this game. Your existing orders are still in My account.",
            })}
          </Note>
        </div>
      )}
    </>
  );
}

/** A rank's tint step (1–6): the game's rank families in six steps, as
 * home's ladder; a rank outside them keeps the first tint. */
export function rankTier(release: Release) {
  const families = catalogFamilies(release);
  return (rank: string) => familyTier(rankFamily(release.slug, rank), families);
}

/**
 * Boosting list `/games/:slug/boosting` (canvas GameBoosting): the custom
 * boost card on its picture, then the packages as whole-card links with
 * their rank pair on the tiers' tints, price and delivery, and the note.
 */
export function BoostingPage() {
  const { t, i18n, locale, formatNumber } = useI18n("catalog");
  const release = useLoaderData<Release>();
  const [picker, setPicker] = useState(false);
  const policy = capabilitiesFor(release, t).find(
    (item) => item.service === "boost",
  );
  const config = release.configuration;
  const services = config.services;
  const groups = services.filter((service) =>
    config.packages.some((pack) => pack.service === service.key),
  );
  const [group, setGroup] = useState(groups[0]?.key ?? "");
  if (policy?.state !== "active")
    return (
      <section className="wrap game-section">
        <h2 className="game-h2">
          {t("public.boostingIsCurrentlyUnavailable", {
            defaultValue: "Boosting is currently unavailable",
          })}
        </h2>
        <p className="game-muted">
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
  const picture = servicePicture(release.slug, release.art_approved, "boost");
  const sales = services.flatMap((service) => {
    const sale = release.service_sales?.[service.key];
    return sale ? [{ service, sale }] : [];
  });
  // A revalidation can drop the chosen service; a package whose service is
  // not a listed group is shown under every group (B4).
  const chosen = groups.some((item) => item.key === group)
    ? group
    : groups[0]?.key;
  const packages = config.packages.filter(
    (pack) =>
      groups.length < 2 ||
      pack.service === chosen ||
      !groups.some((item) => item.key === pack.service),
  );
  // Every emblem on the list shares one ring size: the game's whole rank
  // set, from every rank reference (B6).
  const ranks = config.references
    .filter((reference) => reference.kind === "rank")
    .flatMap((reference) => reference.options.map((option) => option.label));
  const tier = rankTier(release);
  const build = t("public.buildACustomBoost", {
    defaultValue: "Build a custom boost",
  });
  return (
    <section className="wrap game-section">
      {services.length > 0 && (
        <section className="game-portal" aria-labelledby="custom-boost-title">
          {picture && (
            <span className="game-portal-art" aria-hidden="true">
              <BoardPicture
                sources={picture}
                sizes="(min-width: 1312px) 1248px, 100vw"
                width={960}
                height={480}
                eager
              />
              <span className="game-band-shade-start" />
            </span>
          )}
          <div className="game-portal-copy">
            {sales.map(({ service, sale }) => (
              <span key={service.key} className="game-pill" data-tone="act">
                {sales.length > 1 ? (
                  // Several sales: each pill names its service (B5).
                  <Trans
                    i18n={i18n}
                    t={t}
                    i18nKey={
                      service.pricing
                        ? "public.saleOnServiceEstimates"
                        : "public.saleOnServiceQuotes"
                    }
                    defaults={
                      service.pricing
                        ? "<service>{{service}}</service>: {{off}} on estimates"
                        : "<service>{{service}}</service>: {{off}} on quotes"
                    }
                    values={{
                      service: service.name,
                      off: offLabel(sale.percent_off, t, locale),
                    }}
                    components={{ service: <bdi dir="auto" lang="en" /> }}
                  />
                ) : service.pricing ? (
                  t("public.saleOnEstimates", {
                    defaultValue: "{{off}} on estimates",
                    off: offLabel(sale.percent_off, t, locale),
                  })
                ) : (
                  t("public.saleOnQuotes", {
                    defaultValue: "{{off}} on quotes",
                    off: offLabel(sale.percent_off, t, locale),
                  })
                )}
              </span>
            ))}
            <h2 id="custom-boost-title" className="game-h2">
              {t("public.customBoost", { defaultValue: "Custom boost" })}
            </h2>
            <p className="game-lead">
              {t("public.pickYourCurrentAndTargetRankSee", {
                defaultValue:
                  "Pick your current and target rank. See an estimate as you choose.",
              })}
            </p>
            <p>
              {services.length === 1 && services[0] ? (
                <Link
                  className="btn"
                  data-variant="primary"
                  data-size="lg"
                  to={customBoostPath(release.slug, services[0].key, services)}
                >
                  {build}
                </Link>
              ) : (
                <button
                  type="button"
                  className="btn"
                  data-variant="primary"
                  data-size="lg"
                  onClick={() => {
                    setPicker(true);
                  }}
                >
                  {build}
                </button>
              )}
            </p>
          </div>
        </section>
      )}
      {picker && (
        <Dialog
          returnFocus
          className="game-picker"
          size="sm"
          title={t("boosting.chooseCustom", {
            defaultValue: "Choose a custom boost",
          })}
          closeLabel={t("boosting.close", { defaultValue: "Close" })}
          onCancel={() => {
            setPicker(false);
          }}
        >
          <ul className="game-picker-list">
            {services.map((service) => (
              <li key={service.key}>
                <Link
                  className="game-picker-item"
                  to={customBoostPath(release.slug, service.key, services)}
                >
                  <Icon name="arrow-right" directional />
                  <span>
                    <strong dir="auto" lang="en">
                      {service.name}
                    </strong>
                    {service.description && (
                      <span className="game-subtle" dir="auto" lang="en">
                        {service.description}
                      </span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="game-picker-end">
            <button
              type="button"
              className="btn"
              data-variant="quiet"
              onClick={() => {
                setPicker(false);
              }}
            >
              {t("boosting.cancel", { defaultValue: "Cancel" })}
            </button>
          </p>
        </Dialog>
      )}
      <div className="game-between game-packages-head">
        <h2 id="boost-packages-title" className="game-h2">
          {t("public.packages", { defaultValue: "Packages" })}
        </h2>
        {groups.length > 1 && (
          <div
            className="segmented-control"
            role="group"
            aria-label={t("boosting.group", { defaultValue: "Package group" })}
          >
            {groups.map((service) => (
              <button
                key={service.key}
                type="button"
                aria-pressed={chosen === service.key}
                onClick={() => {
                  setGroup(service.key);
                }}
              >
                <bdi dir="auto" lang="en">
                  {service.name}
                </bdi>
              </button>
            ))}
          </div>
        )}
      </div>
      {packages.length ? (
        <ul className="game-packages" aria-labelledby="boost-packages-title">
          {packages.map((pack) => {
            const service = services.find((item) => item.key === pack.service);
            const ready = pack.variants.filter(
              (variant) =>
                variant.preset_answers !== undefined && variant.capacity !== 0,
            );
            const first = ready[0] ?? pack.variants[0];
            const climb = first && fixedClimb(release, service, first, t);
            const [from, to] = climb ?? [];
            const prices = (ready.length ? ready : pack.variants).flatMap(
              (variant) => variantPrice(release, pack.key, variant) ?? [],
            );
            const off = Math.max(
              0,
              ...prices.map((price) => price.discount?.percent_off ?? 0),
            );
            const hours = [
              Math.min(...ready.map((variant) => variant.delivery_min_hours)),
              Math.max(...ready.map((variant) => variant.delivery_max_hours)),
            ];
            return (
              <li key={pack.key}>
                <Link
                  preventScrollReset
                  className="game-box game-package"
                  to={`/games/${release.slug}/packages/${pack.key}`}
                >
                  {/* Decorative: the package's name says the climb. */}
                  <span
                    className="game-package-ranks"
                    aria-hidden="true"
                    data-from={from ? tier(from.rank) : undefined}
                    data-to={to ? tier(to.rank) : undefined}
                  >
                    {from && to ? (
                      <>
                        <RankEmblem
                          slug={release.slug}
                          source={rankArtwork(release.slug, from.rank)}
                          name={from.rank}
                          fit={ranks}
                        />
                        <Icon name="arrow-right" directional />
                        <RankEmblem
                          slug={release.slug}
                          source={rankArtwork(release.slug, to.rank)}
                          name={to.rank}
                          fit={ranks}
                        />
                      </>
                    ) : (
                      <Icon name="package" />
                    )}
                  </span>
                  <span className="game-between">
                    <span className="game-package-name" dir="auto" lang="en">
                      {pack.name}
                    </span>
                    {off > 0 && (
                      <span className="game-pill" data-tone="act">
                        {t("hub.off", {
                          defaultValue: "{{percent}} off",
                          percent: percentLabel(off, locale),
                        })}
                      </span>
                    )}
                  </span>
                  <span className="game-between">
                    <span className="game-money" data-money-slot>
                      {prices.length ? (
                        <PriceRange prices={prices} />
                      ) : (
                        t("packageTilePrice.priceAwaitingReview", {
                          defaultValue: "Price awaiting review",
                        })
                      )}
                    </span>
                    <span className="game-subtle">
                      {ready.length
                        ? t("boosting.hours", {
                            defaultValue: "{{minimum}}–{{maximum}} hours",
                            minimum: formatNumber(hours[0] ?? 0),
                            maximum: formatNumber(hours[1] ?? 0),
                          })
                        : t("packageTilePrice.currentlyUnavailable", {
                            defaultValue: "Currently unavailable",
                          })}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="game-muted">
          {services.length > 0
            ? t("public.noPackagesCustom", {
                defaultValue:
                  "No packages right now. Build a custom boost instead.",
              })
            : t("public.noPackages", {
                defaultValue: "No packages right now.",
              })}
        </p>
      )}
      <p className="game-subtle">
        {t("boosting.note", {
          defaultValue:
            "Prices are confirmed at checkout. Packages are fixed in scope; choose a custom boost for anything else.",
        })}
      </p>
    </section>
  );
}
