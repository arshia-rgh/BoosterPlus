import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import { Fragment, type ReactNode } from "react";
import { MobileActionBar } from "../ui/mobile-action-bar";
import { Aperture } from "../ui/primitives/aperture";
import { DiscountedPrice, type PriceView } from "../ui/price";
import {
  matches,
  optionsFor,
  price,
  type Package,
  type Release,
  type Service,
  type Variant,
} from "./model";
import { RankEmblem, rankArtwork } from "./rank-emblem";
import "./package-detail.css";
import { Icon } from "../ui/icon";

/**
 * A package's own art (owner, A-Q6): pictures bundled under /catalog-assets/
 * are generated key art, never package art, so they are ignored.
 */
export function packageArt(pack: Package) {
  return pack.asset && !pack.asset.startsWith("/catalog-assets/")
    ? pack.asset
    : "";
}

export function fixedClimb(
  release: Release,
  service: Service | undefined,
  variant: Variant,
  t?: TFunction,
) {
  const answers = variant.preset_answers;
  if (!service || !answers) return;
  for (const rule of service.rules) {
    if (
      rule.kind !== "progression" ||
      !matches(rule.when, answers, service.fields)
    )
      continue;
    const ends = [
      [rule.from, rule.from_units],
      [rule.to, rule.to_units],
    ].flatMap(([key, unitsKey]) => {
      const field = service.fields.find(
        (f) => f.key === key && f.type === "rank",
      );
      if (!field || !matches(field.visible_when, answers, service.fields))
        return [];
      const selected = optionsFor(field, release.configuration).find(
        (option) => option.key === answers[field.key],
      );
      if (!selected) return [];
      const unitsField = service.fields.find((f) => f.key === unitsKey);
      const value =
        unitsField && matches(unitsField.visible_when, answers, service.fields)
          ? answers[unitsField.key]
          : undefined;
      let units = "";
      if (unitsField && typeof value === "string" && value !== "") {
        const label =
          unitsField.unit === "stars" && value === "1"
            ? "star"
            : unitsField.unit;
        units =
          t && unitsField.unit === "stars"
            ? t("packageOverview.stars", {
                defaultValue: "{{count}} stars",
                defaultValue_one: "{{count}} star",
                count: Number(value),
              })
            : label
              ? `${value} ${label}`
              : `${unitsField.label} · ${value}`;
      }
      return [{ rank: selected.label, units }];
    });
    if (ends.length === 2) return ends;
  }
}

/** Whether a variant can be ordered now, and the plain availability line. */
export function packageAvailability(
  variant: Variant,
  service: Service | undefined,
  active: boolean,
  t?: TFunction,
) {
  const orderable =
    active &&
    !!service &&
    variant.preset_answers !== undefined &&
    variant.capacity !== 0;
  let text = "Availability is checked when you order.";
  if (variant.preset_answers === undefined || !service)
    text = "This offer is being reviewed. New orders are not yet available.";
  else if (!active || variant.capacity === 0) text = "Currently unavailable.";
  else if (variant.capacity === undefined) text = "Available to order.";
  const key =
    variant.preset_answers === undefined || !service
      ? "reviewed"
      : !active || variant.capacity === 0
        ? "unavailable"
        : variant.capacity === undefined
          ? "available"
          : "checked";
  return {
    orderable,
    text: t
      ? t(`packageOverview.availability.${key}`, { defaultValue: text })
      : text,
  };
}

/**
 * The media column's aperture (04 §5.3): the rank emblem pair for a climb,
 * otherwise the package's own artwork and scope line.
 */
export function PackageVisual({
  release,
  pack,
  variant,
  climb,
}: {
  release: Release;
  pack: Package;
  variant: Variant;
  climb: ReturnType<typeof fixedClimb>;
}) {
  const { t } = useI18n("catalog");
  return (
    <div className="fixed-visual">
      {climb ? (
        // The rank pair is the package's picture, in the card aperture (§5.5).
        <div className="aperture fixed-aperture" data-size="card">
          <div className="fixed-ranks">
            {climb.map((end, index) => {
              const source = rankArtwork(release.slug, end.rank);
              return (
                <Fragment key={index}>
                  {index === 1 && (
                    <span className="fixed-arrow" aria-hidden="true">
                      <Icon name="arrow-right" size="lg" directional />
                    </span>
                  )}
                  <div className="fixed-rank">
                    <RankEmblem
                      key={source ?? end.rank}
                      slug={release.slug}
                      source={source}
                      name={end.rank}
                      fit={climb.map((item) => item.rank)}
                    />
                    <small>
                      {index === 0
                        ? t("packageOverview.startingRank", {
                            defaultValue: "Starting rank",
                          })
                        : t("packageOverview.targetRank", {
                            defaultValue: "Target rank",
                          })}
                    </small>
                    <strong>{end.rank}</strong>
                    {end.units && <small>{end.units}</small>}
                  </div>
                </Fragment>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {packageArt(pack) && (
            <Aperture
              className="fixed-aperture"
              src={packageArt(pack)}
              alt={pack.asset_alt ?? ""}
              size="card"
              width={1536}
              height={864}
            />
          )}
          <p className="package-kind">
            {t("packageOverview.packageScope", {
              defaultValue: "Package scope",
            })}
          </p>
          <strong dir="auto" lang="en">
            {variant.name}
          </strong>
          {pack.description && (
            <p dir="auto" lang="en">
              {pack.description}
            </p>
          )}
        </>
      )}
    </div>
  );
}

/**
 * The buy panel's body (04 §5.3), after its name and variants: price block,
 * time, the step's action, then favourite and availability alerts.
 */
export function PackageBuyDetails({
  release,
  pack,
  variant,
  service,
  shown,
  active,
  checkout,
  after,
}: {
  release: Release;
  pack: Package;
  variant: Variant;
  service: Service | undefined;
  shown: PriceView | undefined;
  active: boolean;
  /** The order form when it needs no delivery details. */
  checkout?: ReactNode;
  /** Favourite and "Notify me when available". */
  after?: ReactNode;
}) {
  const { t, formatNumber, locale } = useI18n("catalog");
  const modeField = service?.fields.find(
    (field) => field.key === service.fulfillment?.field,
  );
  const mode =
    modeField &&
    matches(
      modeField.visible_when,
      variant.preset_answers ?? {},
      service?.fields ?? [],
    )
      ? optionsFor(modeField, release.configuration).find(
          (option) => option.key === variant.preset_answers?.[modeField.key],
        )?.label
      : undefined;
  const availability = packageAvailability(variant, service, active, t);
  return (
    <>
      <h2 className="fixed-receipt-title">
        {t("packageOverview.price", { defaultValue: "Price" })}
      </h2>
      {variant.name !== pack.name && (
        <p dir="auto" lang="en">
          {variant.name}
        </p>
      )}
      <div className="package-price">
        {shown ? (
          <DiscountedPrice price={shown} size="hero" showSaving showEnds />
        ) : (
          price(variant, t, locale)
        )}
      </div>
      {shown?.discount && (
        <small>
          {t("packageOverview.priceIsConfirmedAtCheckout", {
            defaultValue: "Price is confirmed at checkout.",
          })}
        </small>
      )}
      {mode && <p dir="auto">{mode}</p>}
      <div className="fixed-delivery">
        <strong>
          {t("packageOverview.deliveryHours", {
            defaultValue: "{{minimum}}–{{maximum}} hours",
            minimum: formatNumber(variant.delivery_min_hours),
            maximum: formatNumber(variant.delivery_max_hours),
          })}
        </strong>
        <small>
          {t("packageOverview.elapsedCalendarHoursFromVerifiedPaymentAnd", {
            defaultValue:
              "Calendar hours, counted from verified payment once your delivery details and access are ready.",
          })}
        </small>
      </div>
      <div className="package-buy-action" id="package-buy-action">
        {checkout ||
          (availability.orderable && (
            <a
              className="btn fixed-jump"
              // F-04: the delivery form's own submit is the page's one
              // primary; this link only jumps to it.
              data-variant="secondary"
              href="#package-delivery-details"
            >
              {t("packageOverview.continue", { defaultValue: "Continue" })}
            </a>
          ))}
      </div>
      <small>
        {t("packageOverview.availabilityNote", {
          defaultValue: "{{availability}} This does not reserve a place.",
          availability: availability.text,
        })}
      </small>
      {after}
    </>
  );
}

/** "How it works" (04 §5.3): the steps of buying this package. */
export function PackageHowItWorks({
  variant,
  details,
}: {
  variant: Variant;
  details: boolean;
}) {
  const { t } = useI18n("catalog");
  return (
    <ol className="package-how">
      <li>
        {t("packageOverview.chooseYourPackageAndContinue", {
          defaultValue: "Choose your package and continue.",
        })}
      </li>
      {details && (
        <li>
          {t("packageOverview.addTheDetailsYourBoosterNeeds", {
            defaultValue: "Add the details your booster needs.",
          })}
        </li>
      )}
      <li>
        {t("packageOverview.reviewYourOrderAndPayFromYour", {
          defaultValue: "Review your order and pay from your PLAYORA wallet.",
        })}
      </li>
      <li>
        {t("packageOverview.assignmentDelivery", {
          defaultValue:
            "PLAYORA assigns a booster. Delivery takes {{minimum}}–{{maximum}} hours, counted from verified payment and ready access.",
          minimum: variant.delivery_min_hours,
          maximum: variant.delivery_max_hours,
        })}
      </li>
      <li>
        {t("packageOverview.followProgressAndMessagePLAYORAOnYour", {
          defaultValue: "Follow progress and message PLAYORA on your order.",
        })}
      </li>
    </ol>
  );
}

/**
 * Phones and tablets (DESIGN §7.5): a fixed bar with the price and the
 * step's "Continue", which goes to the in-page action. It steps aside while
 * that action is on screen and while the on-screen keyboard is open.
 */
export function PackageActionBar({
  variant,
  shown,
  target,
}: {
  variant: Variant;
  shown: PriceView | undefined;
  /** The element "Continue" goes to: delivery details or the buy action. */
  target: string;
}) {
  const { t, locale, formatMoney } = useI18n("catalog");
  return (
    <MobileActionBar
      className="package-action-bar"
      price={
        shown
          ? formatMoney(shown.amount_minor, shown.currency)
          : price(variant, t, locale)
      }
      label={t("packageOverview.continue", { defaultValue: "Continue" })}
      target={target}
      // AE4: the form's own "Review order" row counts too, so one primary
      // is on screen at a time.
      watch={["package-buy-action", target, ".configuration-actions"]}
    />
  );
}
