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
  chooseFamily,
  previewClimb,
  RankEmblem,
  rankArtwork,
  RankStage,
} from "./rank-goal-fields";
import { AscentStage, stageEnds } from "./ascent-stage";
import { climbHandoff } from "../scenes/ascent-model";
import { tokenAtlas } from "../scenes/assets";
import { draftSnapshot, restoreConfiguration } from "./configuration-draft";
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
  serviceNames,
  serviceLabel,
} from "./public-discovery";
import { AccountMarket } from "../resale/market";
import { Subscribe } from "../availability/pages";
import { useContext, useEffect, useId, useRef, useState } from "react";
import {
  Link,
  useLoaderData,
  useLocation,
  useNavigate,
  useParams,
  useRevalidator,
  useSearchParams,
} from "../portal-router";
import { FavoriteButton } from "../orders/favorites";
import DynamicForm from "./dynamic-form";
import { BoostRequestSteps } from "../orders/purchase-steps";
import { ServiceViewContext } from "../scenes/models";
import RequestJourney from "../orders/request-recovery";
import "./discovery.css";
import "./boosting-list.css";
import "./configurator.css";
import {
  optionsFor,
  price,
  type Answers,
  type Listing,
  type Release,
  type Package,
  type Service,
  type Variant,
} from "./model";
import {
  DiscountedPrice,
  OfferTag,
  offLabel,
  type PriceView,
} from "../ui/price";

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
  const listing = useLoaderData<Listing>();
  const [params] = useSearchParams();
  const path = offeringPath(params);
  // No search box until the API searches every game (04 §3): filtering one
  // cursor page while claiming a count was misleading.
  return (
    <main id="main" className="games-directory wrap" data-register="world">
      <h1>Games</h1>
      {listing.games.length ? (
        <GameCards
          games={listing.games}
          intent={pathQuery(path)}
          headingLevel={2}
        />
      ) : (
        <section className="games-directory-empty">
          <h2>The lineup is being prepared</h2>
          <p>Published games and their available services will appear here.</p>
        </section>
      )}
      <CursorPagination
        next={listing.next}
        label="Game pages"
        nextLabel="Next games"
      />
    </main>
  );
}
export function GamePage() {
  const release = useLoaderData<Release>();
  const [params] = useSearchParams();
  const location = useLocation();
  const selected = selectedService(location.pathname, params);
  const capabilities = capabilitiesFor(release);
  const policy = capabilities.find((item) => item.service === selected);
  if (selected)
    return (
      <section className="game-panel">
        {policy?.state !== "active" ? (
          <section className="game-service-unavailable">
            <h2>{serviceLabel(selected)} is currently unavailable</h2>
            <p>
              {policy?.reason ||
                "This service is not accepting new requests. Your existing orders remain available in My account."}
            </p>
          </section>
        ) : selected === "accounts" ? (
          <AccountMarket gameSlug={release.slug} />
        ) : selected === "shop" ? (
          <GameShop />
        ) : selected === "news" ? (
          <Link className="button" to={`/games/${release.slug}/news`}>
            Read news & guides
          </Link>
        ) : (
          // The loader answers ?service=boost with a 301 (D8); this only
          // renders if a client navigation skipped it.
          <Link
            className="btn"
            data-variant="primary"
            to={boostingPath(release.slug)}
          >
            Open boosting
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
        <h2 id="game-services-coming">Services are not available yet</h2>

        <Link className="button secondary" to="/games">
          Browse all games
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
  const bindView = useContext(ServiceViewContext);
  return (
    <section
      className="game-panel game-services"
      aria-labelledby="choose-game-service"
    >
      <div className="game-services-head">
        <h2 id="choose-game-service">Choose a service</h2>
        <div className="game-services-support">
          {figures?.support_24_7 && (
            <Link to="/support">
              24/7 support <span aria-hidden="true">→</span>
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
                  <h3>{serviceNames[item.service]}</h3>
                  {count != null && item.service !== "news" && (
                    <span className="game-service-count">
                      <span className="sr-only">
                        At least {count.toLocaleString("en-US")}{" "}
                        {countNouns[item.service]}
                      </span>
                      <span aria-hidden="true">
                        {count.toLocaleString("en-US")}+{" "}
                        {countNouns[item.service]}
                      </span>
                    </span>
                  )}
                </div>
                <p>
                  {item.description ||
                    (item.service === "boost"
                      ? "Explore fixed packages and custom goals with clear scope and private updates."
                      : item.service === "news"
                        ? "Read staff-written updates, patch notes and guides."
                        : item.service === "shop"
                          ? "Choose diamonds, passes and more for your next game."
                          : "Browse reviewed accounts or submit your own for review.")}
                </p>
                {item.state === "paused" ? (
                  <p className="status">
                    {item.reason || "Temporarily unavailable"}
                  </p>
                ) : (
                  <span className="service-card-action">
                    Explore {serviceNames[item.service].toLowerCase()}{" "}
                    <span className="service-card-arrow" aria-hidden="true">
                      →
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
              {...(bindView?.(item.service) ?? {})}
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
      {!offered.length && <p>No services are published for this game yet.</p>}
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
  const sale = release.service_sales?.[service.key];
  if (!sale) return null;
  return (
    <p>
      <OfferTag>
        {offLabel(sale.percent_off)} {service.pricing ? "estimates" : "quotes"}
      </OfferTag>
    </p>
  );
}
/**
 * The configurator intro (04 §5.2 review): the first sentence stays in view;
 * the catalog's pricing detail moves into a disclosure so the rank stage is
 * reachable on the first phone screen. Pricing rules are not consent terms.
 */
/** The service description's first sentence leads; the rest is "How pricing
 * works". Split so the head can keep title and lead together (07 review). */
function splitIntro(text: string) {
  const trimmed = text.trim();
  const match = /^.*?[.!?](?=\s|$)/s.exec(trimmed);
  const first = (match ? match[0] : trimmed).trim();
  return { first, rest: trimmed.slice(first.length).trim() };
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
  const config = release.configuration;
  const service = config.services.find((item) => item.key === pack.service);
  const variant = pack.variants[0];
  const climb = variant && fixedClimb(release, service, variant);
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
          <Icon name="arrow-right" size="lg" />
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
  const release = useLoaderData<Release>();
  const policy = capabilitiesFor(release).find(
    (item) => item.service === "boost",
  );
  const services = release.configuration.services;
  const preview = useClimbPreview(release);
  if (policy?.state !== "active")
    return (
      <section className="game-panel game-service-unavailable">
        <h2>Boosting is currently unavailable</h2>
        <p>
          {policy?.reason ||
            "This service is not accepting new requests. Your existing orders remain available in My account."}
        </p>
      </section>
    );
  return (
    <section className="game-panel boosting-list">
      <div className="boosting-main">
        {services.length > 0 && (
          <section
            className="boost-custom-panel"
            aria-labelledby="boost-custom-title"
          >
            <h2 id="boost-custom-title">Custom boost</h2>
            {/* Below 1024 the panel keeps its still CSS preview; from 1024
                the sticky Climb preview stage replaces it (§9.1). */}
            {preview.still && (
              <RankStage
                slug={release.slug}
                from={preview.still.from}
                to={preview.still.to}
                preview
              />
            )}
            <p>
              Pick your current and target rank. See an estimate as you choose.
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
                      ? "Build a custom boost"
                      : `Build a ${service.name}`}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Offerings release={release} path="packages" cardProps={preview.bind} />
      </div>
      {preview.shown && (
        // §9.1: a sticky Climb preview beside the list from 1024 only; its
        // visible line is the text equivalent. A 2D emblem pair, never a
        // live scene (skill decisions, 13 November 2026).
        <aside className="boost-preview" aria-label="Climb preview">
          <div className="stage ascent-stage" data-kind="preview">
            <div className="stage-poster" aria-hidden="true">
              <RankStage
                slug={release.slug}
                from={preview.shown.ends.from}
                to={preview.shown.ends.to}
                preview
              />
            </div>
          </div>
          <p className="boost-preview-line">
            Preview: {preview.shown.ends.from?.label} to{" "}
            {preview.shown.ends.to?.label}
          </p>
        </aside>
      )}
    </section>
  );
}

/**
 * §9.1 Climb preview state: the representative custom climb by default; a
 * PackageCard's published endpoints while it is hovered (120 ms intent) or
 * focused, returning to the default 600 ms after it is left.
 */
function useClimbPreview(release: Release) {
  const config = release.configuration;
  const [pack, setPack] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  const later = (next: string | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setPack(next);
    }, delay);
  };
  const bind = (item: Package) => ({
    onPointerEnter: (event: { pointerType: string }) => {
      if (event.pointerType === "mouse") later(item.key, 120);
    },
    onPointerLeave: () => {
      later(null, 600);
    },
    onFocus: () => {
      window.clearTimeout(timer.current);
      setPack(item.key);
    },
    onBlur: () => {
      later(null, 600);
    },
  });
  const chosen = pack
    ? config.packages.find((item) => item.key === pack)
    : undefined;
  const packService = chosen
    ? config.services.find((item) => item.key === chosen.service)
    : undefined;
  const packAnswers = chosen?.variants[0]?.preset_answers;
  let shown:
    | {
        service: Service;
        answers: Answers;
        ends: ReturnType<typeof stageEnds>;
      }
    | undefined;
  if (packService && packAnswers) {
    const ends = stageEnds(packService, config, packAnswers);
    if (ends.from && ends.to)
      shown = { service: packService, answers: packAnswers, ends };
  }
  const first = config.services[0];
  if (!shown && first) {
    const climb = previewClimb(first, config);
    const rule = first.rules.find((item) => item.kind === "progression");
    const field = first.fields.find((item) => item.key === rule?.from);
    const options = field ? optionsFor(field, config) : [];
    const from = options.at(climb?.from.index ?? -1);
    const to = options.at(climb?.to.index ?? -1);
    if (rule && from && to) {
      const answers = { [rule.from]: from.key, [rule.to]: to.key };
      shown = {
        service: first,
        answers,
        ends: stageEnds(first, config, answers),
      };
    }
  }
  const still = first ? previewClimb(first, config) : undefined;
  return { shown, bind, still };
}

export function Offerings({
  release,
  path = "all",
  cardProps,
}: {
  release: Release;
  path?: string;
  /** Hover/focus handlers for the boosting list's Climb preview (§9.1). */
  cardProps?: ((pack: Package) => Record<string, unknown>) | undefined;
}) {
  const config = release.configuration;
  return (
    <>
      {path !== "custom" && (
        <section aria-labelledby="boost-packages-title">
          <h2 id="boost-packages-title">Packages</h2>
          {config.packages.length === 0 && (
            <p>
              No packages right now.
              {config.services.length > 0 && " Build a custom boost instead."}
            </p>
          )}
          <div className="catalog-cards service-tiles package-tiles">
            {config.packages.map((pack) => (
              <article
                className="package-card immersive-card"
                key={pack.key}
                {...cardProps?.(pack)}
              >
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
                    aria-label={`View ${pack.name}`}
                    to={`/games/${release.slug}/packages/${pack.key}`}
                  >
                    View package{" "}
                    <span className="immersive-arrow" aria-hidden="true">
                      →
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
          <h2>Custom boosting</h2>
          {config.services.length === 0 && (
            <p>No custom boosting services are published yet.</p>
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
                  Choose {service.name}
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
  // §6.6: the home Climb demo's choice arrives as navigation state. It
  // applies only without a saved draft, as unsaved initial choices, and is
  // cleared at once so refresh and Back never re-apply it.
  const location = useLocation();
  const navigate = useNavigate();
  const [handoff] = useState(() =>
    typeof window === "undefined"
      ? undefined
      : climbHandoff({
          state: location.state,
          hasDraft: !!restoreConfiguration(
            draftSnapshot(),
            release.id,
            service,
            release.configuration,
            "",
            "",
          ),
          slug: release.slug,
          service,
          config: release.configuration,
          choose: chooseFamily,
        }),
  );
  const carriesClimb =
    !!location.state &&
    typeof location.state === "object" &&
    "climbPreview" in location.state;
  useEffect(() => {
    if (!carriesClimb) return;
    void navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: null,
      preventScrollReset: true,
    });
  }, [
    carriesClimb,
    navigate,
    location.pathname,
    location.search,
    location.hash,
  ]);
  const intro = splitIntro(service.description);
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
          Boosting
        </Link>
      </DetailBreadcrumb>
      {/* Title and lead read together; Save follows them in DOM and visual
          order (beside them from 768, below them on phones). */}
      <div className="configurator-head">
        <div className="configurator-title">
          <h1>{service.name}</h1>
          {intro.first && <p className="configurator-intro">{intro.first}</p>}
        </div>
        <FavoriteButton
          kind="service"
          slug={release.slug}
          service={service.key}
        />
      </div>
      {intro.rest && (
        <Disclosure
          className="configurator-pricing"
          summary="How pricing works"
          headingLevel={2}
        >
          <p>{intro.rest}</p>
        </Disclosure>
      )}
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
      {handoff && stage === "estimate" && (
        <p role="status" className="configuration-handoff">
          {handoff.notice}
        </p>
      )}
      {query.get("step") === "review" && !reviewed && (
        <p role="status">
          Check your restored choices. Private details and consent need to be
          entered again.
        </p>
      )}
      <h2
        ref={stepTitle}
        tabIndex={-1}
        className="configuration-step-title sr-only"
      >
        {stage === "estimate" ? "Your goal and estimate" : "Your boost details"}
      </h2>
      <RequestJourney>
        <DynamicForm
          key={release.id + service.key}
          config={release.configuration}
          service={service}
          slug={release.slug}
          releaseID={release.id}
          stage={stage}
          {...(handoff ? { initialAnswers: handoff.answers } : {})}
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
  const climb = variant && fixedClimb(release, service, variant);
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
      <legend>Package variant</legend>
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
                  price(v)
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
      <p className="package-kind">Fixed package</p>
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
          {climb && service && variant.preset_answers ? (
            // §9.2: the package stage shows exactly the published endpoints,
            // frames once and is then still. The rank pair is its poster;
            // the line under it keeps the endpoints in text once the scene
            // covers the poster.
            <>
              <AscentStage
                slug={release.slug}
                service={service}
                config={release.configuration}
                values={variant.preset_answers}
                mode="fixed"
                atlas={tokenAtlas()}
                className="package-stage"
                poster={
                  <PackageVisual
                    release={release}
                    pack={pack}
                    variant={variant}
                    climb={climb}
                  />
                }
              />
              <p className="package-stage-line">
                {climb
                  .map(
                    (end, index) =>
                      `${index === 0 ? "Starting rank" : "Target rank"} ${end.rank}${end.units ? `, ${end.units}` : ""}`,
                  )
                  .join(" · ")}
              </p>
            </>
          ) : (
            <PackageVisual
              release={release}
              pack={pack}
              variant={variant}
              climb={climb}
            />
          )}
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
              This package variant is unavailable. Choose a current variant and
              review its price before continuing.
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
            summary="What’s included"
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
          <Disclosure className="package-how-it-works" summary="How it works">
            <PackageHowItWorks variant={variant} details={needsDetails} />
          </Disclosure>
          {needsDetails && deliveryForm && (
            <section
              className="package-delivery-section"
              aria-labelledby="package-delivery-details"
            >
              <h2 id="package-delivery-details" tabIndex={-1}>
                Your delivery details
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
          Boosting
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
