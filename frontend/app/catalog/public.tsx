import { useI18n } from "../i18n/provider";
import { Aperture } from "../ui/primitives/aperture";
import { resolveLocalizedText } from "../i18n/message";
// The directory, hub and boosting list live in `game-pages.tsx`; these
// re-exports keep older imports working. Routes import from there directly.
import { rankTier, variantPrice } from "./game-pages";
import { Dialog } from "../ui/primitives/dialog";
import { rankArtwork, rankFamily, RankEmblem } from "./rank-emblem";
import { MedallionSlot, type MedallionEndpoint } from "./medallion-slot";
export {
  BoostingPage,
  GameCatalog,
  GamePage,
  offeringPath,
  variantPrice,
} from "./game-pages";
import {
  fixedClimb,
  packageArt,
  PackageActionBar,
  packageAvailability,
  PackageVisual,
} from "./package-overview";
import { chooseFamily } from "./rank-stage";
import { climbChoiceHandoff } from "./climb-choice";
import { firstSentence } from "../home/tool-view";
import { climbHandoff } from "../scenes/ascent-model";
import { draftSnapshot, restoreConfiguration } from "./configuration-draft";
import { Icon } from "../ui/icon";
import { PackageContents } from "./package-scope";
import "../ui/immersive-card.css";
import "../ui/primitives/aperture.css";
import { boostingPath, customBoostKey, customBoostPath } from "./boost-urls";
import { serviceAvailable } from "./public-discovery";
import { Subscribe } from "../availability/pages";
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Link,
  useLoaderData,
  useLocation,
  useNavigate,
  useNavigation,
  useParams,
  useRevalidator,
  useSearchParams,
} from "../portal-router";
import { FavoriteButton } from "../orders/favorites";
import DynamicForm from "./dynamic-form";
import { BoostRequestSteps } from "../orders/purchase-steps";
import RequestJourney from "../orders/request-recovery";
import "./discovery.css";
import "./configurator.css";
import { price, type Release, type Package, type Service } from "./model";
import { DiscountedPrice } from "../ui/price";

/**
 * The configurator intro (04 §5.2 review): the first sentence stays in view;
 * the catalog's pricing detail moves into a disclosure so the rank stage is
 * reachable on the first phone screen. Pricing rules are not consent terms.
 */
/** The service description's first sentence leads; the rest is "How pricing
 * works". Split so the head can keep title and lead together (07 review). */
function splitIntro(text: string) {
  const trimmed = text.trim();
  const first = firstSentence(trimmed);
  return { first, rest: trimmed.slice(first.length).trim() };
}

const noSubscription = () => () => undefined;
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
  const { t, locale, formatNumber } = useI18n("catalog");
  const [query, setQuery] = useSearchParams();
  const navigate = useNavigate();
  const [reviewed, setReviewed] = useState(false);
  // R-044: `?step=` names the step on screen. No param is Goal, `details` is
  // Details, and `review` is the review dialog over Details (also the older
  // links and the sign-in return, which then show Details or Goal). A step
  // the page can't show yet (a reload, or Forward after the goal changed)
  // shows Goal and drops the param, so the address never names another step.
  const step = query.get("step");
  const later = step === "details" || step === "review";
  const stage = later && reviewed ? "order" : "estimate";
  useEffect(() => {
    if (!later || reviewed) return;
    const params = new URLSearchParams(query);
    params.delete("step");
    setQuery(params, { replace: true, preventScrollReset: true });
  }, [later, reviewed, query, setQuery]);
  function setStage(next: "estimate" | "order") {
    const params = new URLSearchParams(query);
    if (next === "order") {
      setReviewed(true);
      params.set("step", "details");
    } else params.delete("step");
    setQuery(params, { preventScrollReset: true });
  }
  // Round 33 (D15 race): the review's own updates (closing it, or a late
  // Forward check) may land after the buyer chose to leave, e.g. "Sign in
  // to continue" while /login is loading. Writing the step then would
  // replace that navigation and lose its returnTo, so the review only
  // writes the address while this page is still where the router is going.
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const live = useRef({ navigation, mounted: true, path: "" });
  useEffect(() => {
    live.current.navigation = navigation;
    // The browser's own path for this page, taken while nothing is pending.
    // After a navigation lands the URL changes before React has swapped the
    // page out, so a stale write is caught by comparing it too.
    if (navigation.state === "idle")
      live.current.path = window.location.pathname;
  });
  useEffect(() => {
    const state = live.current;
    state.mounted = true;
    return () => {
      state.mounted = false;
    };
  }, []);
  const staying = () => {
    const { navigation: next, mounted, path } = live.current;
    return (
      mounted &&
      (next.state === "idle" || next.location.pathname === pathname) &&
      (!path || window.location.pathname === path)
    );
  };
  // The review dialog adds `step=review` on top of Details, so Back closes
  // it; closing it in the page goes back to that same Details entry.
  const reviewPushed = useRef(false);
  const reviewRoute = {
    open: stage === "order" && step === "review",
    set: (open: boolean) => {
      if (!staying()) return;
      const params = new URLSearchParams(query);
      if (open) {
        // Already at the review entry (Forward, then Review order): keep
        // one entry rather than pushing a second.
        if (step === "review") return;
        params.set("step", "review");
        reviewPushed.current = true;
        setQuery(params, { preventScrollReset: true });
        return;
      }
      if (reviewPushed.current) {
        reviewPushed.current = false;
        void navigate(-1);
        return;
      }
      params.set("step", "details");
      setQuery(params, { replace: true, preventScrollReset: true });
    },
    // Forward into the review entry with answers that no longer pass: the
    // entry becomes Details, so the address names what is on screen.
    decline: () => {
      if (!staying()) return;
      const params = new URLSearchParams(query);
      params.set("step", "details");
      reviewPushed.current = false;
      setQuery(params, { replace: true, preventScrollReset: true });
    },
  };
  // §6.6: the home Climb demo's choice arrives as navigation state. It
  // applies only without a saved draft, as unsaved initial choices, and is
  // cleared at once so refresh and Back never re-apply it.
  const location = useLocation();
  const [handoff] = useState(() => {
    if (typeof window === "undefined") return undefined;
    const hasDraft = !!restoreConfiguration(
      draftSnapshot(),
      release.id,
      service,
      release.configuration,
      "",
      "",
    );
    return (
      climbChoiceHandoff({
        state: location.state,
        hasDraft,
        service,
        config: release.configuration,
      }) ??
      climbHandoff({
        state: location.state,
        hasDraft,
        slug: release.slug,
        service,
        config: release.configuration,
        choose: chooseFamily,
      })
    );
  });
  const carriesClimb =
    !!location.state &&
    typeof location.state === "object" &&
    ("climbPreview" in location.state || "climbChoice" in location.state);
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
  const stepNumber = stage === "estimate" ? 1 : 2;
  // Canvas Configurator: crumbs, the title with the steps beside it, then
  // the step's card beside the sticky "Your boost" card (from 1440) and
  // "How pricing works" under the step's card.
  return (
    <section className="wrap game-detail configurator">
      <div className="configurator-crumbs">
        <nav
          className="game-crumbs"
          aria-label={t("band.breadcrumb", { defaultValue: "Breadcrumb" })}
        >
          <Link to="/games">
            {t("public.games", { defaultValue: "Games" })}
          </Link>
          <span aria-hidden="true">/</span>
          <Link to={`/games/${release.slug}`}>
            {release.configuration.name}
          </Link>
          <span aria-hidden="true">/</span>
          <Link preventScrollReset to={boostingPath(release.slug)}>
            {t("public.boosting", { defaultValue: "Boosting" })}
          </Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" dir="auto" lang="en">
            {service.name}
          </span>
        </nav>
        <FavoriteButton
          kind="service"
          slug={release.slug}
          service={service.key}
          text
        />
      </div>
      <div className="configurator-head">
        <div className="configurator-title">
          {/* Catalog text is isolated inline, so the block keeps the
              page's direction and alignment in Arabic. */}
          <h1 className="game-h1">
            <span dir="auto" lang="en">
              {service.name}
            </span>
          </h1>
          {intro.first && (
            <p className="game-muted configurator-intro">
              <span dir="auto" lang="en">
                {intro.first}
              </span>
            </p>
          )}
        </div>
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
      </div>
      {handoff && stage === "estimate" && (
        <p role="status" className="configuration-handoff">
          {resolveLocalizedText(handoff.notice, t, locale)}
        </p>
      )}
      {/* Round 31: the form's own notice ("We restored your last choices",
          with Start over, 04 §5.2) is the one restore notice. A page notice
          here repeated it, and claimed a restore when nothing was saved. */}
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
          pricingHref={intro.rest ? "#how-pricing-works" : undefined}
          reviewRoute={reviewRoute}
          heading={
            <div className="configurator-card-head">
              <h2
                ref={stepTitle}
                tabIndex={-1}
                className="game-h3 configuration-step-title"
              >
                {stage === "estimate"
                  ? t("public.yourGoalAndEstimate", {
                      defaultValue: "Your goal and estimate",
                    })
                  : t("public.yourBoostDetails", {
                      defaultValue: "Your boost details",
                    })}
              </h2>
              <span className="game-subtle">
                {t("configurator.stepOf", {
                  defaultValue: "Step {{step}} of {{total}}",
                  step: formatNumber(stepNumber),
                  total: formatNumber(4),
                })}
              </span>
            </div>
          }
        />
      </RequestJourney>
      {/* R-062: "How pricing works" is a link under the estimate; it leads
          here, after the form, instead of a disclosure above the steps. */}
      {intro.rest && (
        <section
          id="how-pricing-works"
          className="game-box configurator-pricing"
          aria-labelledby="how-pricing-works-title"
        >
          <h2 id="how-pricing-works-title" className="game-h3">
            {t("public.howPricingWorks", {
              defaultValue: "How pricing works",
            })}
          </h2>
          <p className="game-muted">
            <span dir="auto" lang="en">
              {intro.rest}
            </span>
          </p>
        </section>
      )}
    </section>
  );
}
/** A climb endpoint: the 2D emblem, with the 3D coin over it where it ships
 * (DESIGN §15.17 item 1: the coins stay until the owner decides). */
function PackageCoin({
  slug,
  rank,
  fit,
  endpoint,
}: {
  slug: string;
  rank: string;
  fit: string[];
  endpoint: MedallionEndpoint;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const family = rankFamily(slug, rank);
  return (
    <span ref={box} className="game-package-coin">
      <RankEmblem
        slug={slug}
        source={rankArtwork(slug, rank)}
        name={rank}
        fit={fit}
      />
      {family && (
        <MedallionSlot endpoint={endpoint} family={family} box={box} />
      )}
    </span>
  );
}

function PackageDetails({
  release,
  pack,
}: {
  release: Release;
  pack: Package;
}) {
  const { t, locale, formatNumber } = useI18n("catalog");
  const [params, setParams] = useSearchParams();
  const { revalidate } = useRevalidator();
  const [details, setDetails] = useState(false);
  // Once opened, the details form stays mounted so closing the dialog keeps
  // what the customer typed (N1); it is not in the first HTML.
  const [detailsOpened, setDetailsOpened] = useState(false);
  const openDetails = () => {
    setDetails(true);
    setDetailsOpened(true);
  };
  // Continue only opens a dialog, so it waits for React like other
  // server-rendered controls (B3).
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const selected = params.get("variant");
  const key =
    (selected === null
      ? pack.variants[0]?.key
      : pack.variants.find((v) => v.key === selected)?.key) ?? "";
  function setKey(value: string) {
    setParams(
      (next) => {
        next.set("variant", value);
        return next;
      },
      { preventScrollReset: true },
    );
  }
  const variant = pack.variants.find((v) => v.key === key),
    service = release.configuration.services.find(
      (s) => s.key === pack.service,
    ),
    shown = variant ? variantPrice(release, pack.key, variant) : undefined;
  const active = serviceAvailable(release, "boost");
  const climb = variant && fixedClimb(release, service, variant, t);
  const tier = rankTier(release);
  const variantId = useId();
  const priceId = useId();
  // Live from the field's first focus: hydration also swaps the discount's
  // end time to the local zone, which must not be read out on load.
  const [live, setLive] = useState(false);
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
  const availability =
    variant && packageAvailability(variant, service, active, t);
  const [from, to] = climb ?? [];
  // Canvas Package: the title, then the climb and its scope beside a sticky
  // price panel (first below 1024); the delivery details open in a dialog.
  return (
    <div className="game-detail-body">
      <span className="game-pill">
        {t("public.fixedPackage", { defaultValue: "Fixed package" })}
      </span>
      <h1 className="game-h1">
        <span dir="auto" lang="en">
          {pack.name}
        </span>
      </h1>
      <div className="game-package-layout">
        <div className="game-package-main">
          <section className="game-box game-package-card">
            {from && to ? (
              <div
                className="game-package-ranks game-package-climb"
                data-from={tier(from.rank)}
                data-to={tier(to.rank)}
              >
                {[from, to].map((end, index) => (
                  <Fragment key={index}>
                    {index === 1 && <Icon name="arrow-right" directional />}
                    <span
                      className="game-package-end"
                      data-end={index === 0 ? "current" : "goal"}
                    >
                      <PackageCoin
                        slug={release.slug}
                        rank={end.rank}
                        fit={[from.rank, to.rank]}
                        endpoint={index === 0 ? "current" : "goal"}
                      />
                      <span className="game-subtle">
                        {index === 0
                          ? t("packageOverview.startingRank", {
                              defaultValue: "Starting rank",
                            })
                          : t("packageOverview.targetRank", {
                              defaultValue: "Target rank",
                            })}
                      </span>
                      <strong>{end.rank}</strong>
                      {end.units && (
                        <span className="game-subtle">{end.units}</span>
                      )}
                    </span>
                  </Fragment>
                ))}
              </div>
            ) : variant ? (
              <PackageVisual
                release={release}
                pack={pack}
                variant={variant}
                climb={climb}
              />
            ) : (
              // No orderable option: the package's own art (N3, as main).
              packageArt(pack) && (
                <Aperture
                  src={packageArt(pack)}
                  alt={pack.asset_alt ?? ""}
                  size="card"
                  width={1536}
                  height={864}
                />
              )
            )}
            {(climb || !variant) && pack.description && (
              <p className="game-muted" dir="auto" lang="en">
                {pack.description}
              </p>
            )}
            {service && variant?.preset_answers !== undefined && (
              <PackageContents
                config={release.configuration}
                service={service}
                variant={variant}
                title={t("public.whatSIncluded", {
                  defaultValue: "What’s included",
                })}
                customHref={customBoostPath(
                  release.slug,
                  service.key,
                  release.configuration.services,
                )}
              />
            )}
          </section>
          <section className="game-box" aria-labelledby="package-how">
            <h2 id="package-how" className="game-h3">
              {t("public.howItWorks", { defaultValue: "How it works" })}
            </h2>
            <ol className="game-steps-vert">
              {[
                t("package.stepChoose", { defaultValue: "Choose" }),
                ...(needsDetails
                  ? [t("package.stepDetails", { defaultValue: "Add details" })]
                  : []),
                t("package.stepPay", { defaultValue: "Review and pay" }),
                t("package.stepBooster", { defaultValue: "Booster assigned" }),
                t("package.stepFollow", { defaultValue: "Follow progress" }),
              ].map((label, index) => (
                <li key={label} aria-current={index === 0 ? "step" : undefined}>
                  <span className="game-step-dot">
                    {formatNumber(index + 1)}
                  </span>
                  {label}
                </li>
              ))}
            </ol>
          </section>
          {/* Subscribe brings its own heading and promise (only a reopening
              is mailed), as on main (D1). */}
          {variant?.capacity !== undefined && (
            <Subscribe
              key={variant.key}
              slug={release.slug}
              pack={pack.key}
              variant={variant.key}
            />
          )}
        </div>
        <div className="game-package-buy">
          <aside
            className="game-box game-buy"
            aria-label={t("packageOverview.price", { defaultValue: "Price" })}
          >
            <span className="game-subtle">
              {t("packageOverview.price", { defaultValue: "Price" })}
            </span>
            <div
              id={priceId}
              className="game-money game-buy-price"
              data-money-slot
              // The options carry names only (#1043): a chosen variant's
              // price is announced from here once the field has had focus.
              aria-live={live ? "polite" : undefined}
              aria-atomic="true"
            >
              {variant && shown ? (
                <DiscountedPrice
                  price={shown}
                  size="hero"
                  showSaving
                  showEnds
                />
              ) : variant ? (
                price(variant, t, locale)
              ) : (
                // A stale ?variant= has no price of its own, so ask for a
                // choice rather than imply a review.
                <span className="game-buy-prompt">
                  {t("packageOverview.chooseYourPackageAndContinue", {
                    defaultValue: "Choose your package and continue.",
                  })}
                </span>
              )}
            </div>
            {variant && (
              <p className="game-muted game-small">
                {t("package.confirmed", {
                  defaultValue:
                    // The range never splits across lines (word joiners, P3-11).
                    "Price is confirmed at checkout. Delivery {{minimum}}\u2060–\u2060{{maximum}} hours.",
                  minimum: formatNumber(variant.delivery_min_hours),
                  maximum: formatNumber(variant.delivery_max_hours),
                })}{" "}
                {/* The delivery clock's published rule stays with the hours
                    (security review note; it was on main's package page). */}
                {t(
                  "packageOverview.elapsedCalendarHoursFromVerifiedPaymentAnd",
                  {
                    defaultValue:
                      "Calendar hours, counted from verified payment once your delivery details and access are ready.",
                  },
                )}
              </p>
            )}
            {pack.variants.length > 1 || !variant ? (
              <div className="field">
                <label htmlFor={variantId}>
                  {t("public.packageVariant", {
                    defaultValue: "Package variant",
                  })}
                </label>
                <select
                  id={variantId}
                  aria-describedby={priceId}
                  onFocus={() => {
                    setLive(true);
                  }}
                  value={key}
                  onChange={(event) => {
                    setKey(event.currentTarget.value);
                  }}
                >
                  {!variant && <option value="" />}
                  {/* Names only, as on the board; the price panel follows
                      the choice and describes the field (#1043). */}
                  {pack.variants.map((v) => (
                    <option key={v.key} value={v.key}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              variant.name !== pack.name && (
                <p dir="auto" lang="en">
                  {variant.name}
                </p>
              )
            )}
            {!variant && (
              <p role="status">
                {t("public.thisPackageVariantIsUnavailableChooseA", {
                  defaultValue:
                    "This package variant is unavailable. Choose a current variant and review its price before continuing.",
                })}
              </p>
            )}
            {variant &&
              availability &&
              (needsDetails ? (
                availability.orderable && (
                  <button
                    type="button"
                    className="btn"
                    data-variant="primary"
                    data-size="lg"
                    id="package-buy-action"
                    disabled={!hydrated}
                    onClick={openDetails}
                  >
                    {t("packageOverview.continue", {
                      defaultValue: "Continue",
                    })}
                  </button>
                )
              ) : (
                <div id="package-buy-action">{deliveryForm}</div>
              ))}
            {/* A limited package says its place is not held, open or not. */}
            {availability &&
              (!availability.orderable || variant.capacity !== undefined) && (
                <p className="game-subtle">
                  {t("packageOverview.availabilityNote", {
                    defaultValue:
                      "{{availability}} This does not reserve a place.",
                    availability: availability.text,
                  })}
                </p>
              )}
            <FavoriteButton
              kind="package"
              slug={release.slug}
              pack={pack.key}
            />
          </aside>
        </div>
      </div>
      {/* Phones and tablets (DESIGN §7.5): price and Continue stay in reach;
          Continue goes to the price panel's action. */}
      {variant && availability?.orderable && (
        <PackageActionBar
          variant={variant}
          shown={shown}
          target="package-buy-action"
          // Before React loads it stays a link to the panel (N4).
          onClick={needsDetails && hydrated ? openDetails : undefined}
        />
      )}
      {detailsOpened && needsDetails && deliveryForm && (
        <Dialog
          open={details}
          returnFocus
          className="game-details-dialog"
          size="md"
          title={t("public.yourDeliveryDetails", {
            defaultValue: "Your delivery details",
          })}
          closeLabel={t("boosting.close", { defaultValue: "Close" })}
          onCancel={() => {
            setDetails(false);
          }}
        >
          {deliveryForm}
        </Dialog>
      )}
    </div>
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
    <section className="wrap game-detail fixed-package">
      <nav
        className="game-crumbs"
        aria-label={t("band.breadcrumb", { defaultValue: "Breadcrumb" })}
      >
        <Link to={`/games/${release.slug}`}>{release.configuration.name}</Link>
        <span aria-hidden="true">/</span>
        <Link preventScrollReset to={boostingPath(release.slug)}>
          {t("public.boosting", { defaultValue: "Boosting" })}
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page" dir="auto" lang="en">
          {pack.name}
        </span>
      </nav>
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
