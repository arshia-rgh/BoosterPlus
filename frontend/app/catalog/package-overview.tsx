import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import { Fragment } from "react";
import { MobileActionBar } from "../ui/mobile-action-bar";
import { Aperture } from "../ui/primitives/aperture";
import { type PriceView } from "../ui/price";
import {
  price,
  type Package,
  type Release,
  type Service,
  type Variant,
} from "./model";
import { fixedClimb, packageArt } from "./package-climb";
export { fixedClimb, packageArt };
import { RankEmblem, rankArtwork } from "./rank-emblem";
import "./package-detail.css";
import { Icon } from "../ui/icon";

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
 * Phones and tablets (DESIGN §7.5): a fixed bar with the price and the
 * step's "Continue", which goes to the in-page action. It steps aside while
 * that action is on screen and while the on-screen keyboard is open.
 */
export function PackageActionBar({
  variant,
  shown,
  target,
  onClick,
}: {
  variant: Variant;
  shown: PriceView | undefined;
  /** The element "Continue" goes to: delivery details or the buy action. */
  target: string;
  /** Opens the delivery details itself when the package needs them. */
  onClick?: (() => void) | undefined;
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
      {...(onClick ? { onClick } : {})}
      // AE4: the form's own "Review order" row counts too, so one primary
      // is on screen at a time.
      watch={["package-buy-action", target, ".configuration-actions"]}
    />
  );
}
