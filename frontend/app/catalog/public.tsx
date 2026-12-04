import { useI18n } from "../i18n/provider";
import { resolveLocalizedText } from "../i18n/message";
// The directory, hub and boosting list live in `game-pages.tsx`; these
// re-exports keep older imports working. Routes import from there directly.
import { variantPrice } from "./game-pages";
export {
  BoostingPage,
  GameCatalog,
  GamePage,
  offeringPath,
  Offerings,
  variantPrice,
} from "./game-pages";
import {
  fixedClimb,
  PackageActionBar,
  packageAvailability,
  PackageBuyDetails,
  PackageHowItWorks,
  packageArt,
  PackageVisual,
} from "./package-overview";
import { PackageLadder } from "./package-ladder";
import { chooseFamily } from "./rank-stage";
import { climbChoiceHandoff } from "./climb-choice";
import { climbHandoff } from "../scenes/ascent-model";
import { draftSnapshot, restoreConfiguration } from "./configuration-draft";
import { Icon } from "../ui/icon";
import { Aperture } from "../ui/primitives/aperture";
import { Disclosure } from "../ui/primitives/disclosure";
import { DetailBreadcrumb } from "./detail-breadcrumb";
import { PackageContents } from "./package-scope";
import "../ui/immersive-card.css";
import "../ui/primitives/aperture.css";
import { boostingPath, customBoostKey, customBoostPath } from "./boost-urls";
import { serviceAvailable } from "./public-discovery";
import { Subscribe } from "../availability/pages";
import { useEffect, useId, useRef, useState } from "react";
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
  const match = /^.*?[.!?](?=\s|$)/s.exec(trimmed);
  const first = (match ? match[0] : trimmed).trim();
  return { first, rest: trimmed.slice(first.length).trim() };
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
  const { t, locale } = useI18n("catalog");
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
  return (
    <section className="game-panel">
      <DetailBreadcrumb slug={release.slug} game={release.configuration.name}>
        <Link preventScrollReset to={boostingPath(release.slug)}>
          {t("public.boosting", { defaultValue: "Boosting" })}
        </Link>
      </DetailBreadcrumb>
      {/* Title and lead read together; Save follows them in DOM and visual
          order (beside them from 768, below them on phones). */}
      <div className="configurator-head">
        <div className="configurator-title">
          <h1 dir="auto" lang="en">
            {service.name}
          </h1>
          {intro.first && (
            <p className="configurator-intro" dir="auto" lang="en">
              {intro.first}
            </p>
          )}
        </div>
        <FavoriteButton
          kind="service"
          slug={release.slug}
          service={service.key}
        />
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
      {handoff && stage === "estimate" && (
        <p role="status" className="configuration-handoff">
          {resolveLocalizedText(handoff.notice, t, locale)}
        </p>
      )}
      {/* Round 31: the form's own notice ("We restored your last choices",
          with Start over, 04 §5.2) is the one restore notice. A page notice
          here repeated it, and claimed a restore when nothing was saved. */}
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
        />
      </RequestJourney>
      {/* R-062: "How pricing works" is a link under the estimate; it leads
          here, after the form, instead of a disclosure above the steps. */}
      {intro.rest && (
        <section
          id="how-pricing-works"
          className="configurator-pricing"
          aria-labelledby="how-pricing-works-title"
        >
          <h2 id="how-pricing-works-title">
            {t("public.howPricingWorks", {
              defaultValue: "How pricing works",
            })}
          </h2>
          <p dir="auto" lang="en">
            {intro.rest}
          </p>
        </section>
      )}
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
          {/* F-04: the title leads the left column, above the climb. */}
          {heading}
          {climb && service && variant.preset_answers ? (
            // R-063: the read-only ladder at the package's two published
            // endpoints, full column width, no frame and no caption.
            <PackageLadder
              release={release}
              service={service}
              variant={variant}
            />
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
        {!variant && heading}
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
            {packageArt(pack) && (
              <Aperture
                className="package-detail-artwork"
                src={packageArt(pack)}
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
            {/* R-064: a climb package's one picture is the rank visual at
                the top; its art is not repeated here. */}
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
