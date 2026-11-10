import { Fragment, type ReactNode } from "react";
import { ArtworkImage } from "../artwork/image";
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
import { RankEmblem, rankArtwork } from "./rank-goal-fields";
import "./package-detail.css";

export function fixedClimb(
  release: Release,
  service: Service | undefined,
  variant: Variant,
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
        units = label ? `${value} ${label}` : `${unitsField.label} · ${value}`;
      }
      return [{ rank: selected.label, units }];
    });
    if (ends.length === 2) return ends;
  }
}

export function PackageOverview({
  release,
  pack,
  variant,
  service,
  shown,
  active,
  climb,
  checkout,
}: {
  release: Release;
  pack: Package;
  variant: Variant;
  service: Service | undefined;
  shown: PriceView | undefined;
  active: boolean;
  climb: ReturnType<typeof fixedClimb>;
  checkout?: ReactNode;
}) {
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
  const orderable =
    active &&
    !!service &&
    variant.preset_answers !== undefined &&
    variant.capacity !== 0;
  let availability = "Availability is checked when you order.";
  if (variant.preset_answers === undefined || !service)
    availability =
      "This offer is being reviewed. New orders are not yet available.";
  else if (!active || variant.capacity === 0)
    availability = "Currently unavailable.";
  else if (variant.capacity === undefined) availability = "Available to order.";
  return (
    <div className="fixed-intro">
      <div className="fixed-visual">
        {climb ? (
          <>
            <p className="eyebrow">THE CLIMB</p>
            <div className="fixed-ranks">
              {climb.map((end, index) => {
                const source = rankArtwork(release.slug, end.rank);
                return (
                  <Fragment key={index}>
                    {index === 1 && (
                      <span className="fixed-arrow" aria-hidden="true">
                        →
                      </span>
                    )}
                    <div className="fixed-rank">
                      <RankEmblem key={source ?? end.rank} source={source} />
                      <small>
                        {index === 0 ? "Starting rank" : "Target rank"}
                      </small>
                      <strong>{end.rank}</strong>
                      {end.units && <small>{end.units}</small>}
                    </div>
                  </Fragment>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {pack.asset && (
              <ArtworkImage
                className="package-detail-artwork"
                source={pack.asset}
                alt={pack.asset_alt ?? ""}
              />
            )}
            <p className="eyebrow">PACKAGE SCOPE</p>
            <strong>{variant.name}</strong>
            {pack.description && <p>{pack.description}</p>}
          </>
        )}
      </div>
      <div className="fixed-receipt">
        <h2 className="eyebrow">FIXED PACKAGE PRICE</h2>
        {variant.name !== pack.name && <p>{variant.name}</p>}
        <div className="package-price">
          {shown ? (
            <DiscountedPrice price={shown} size="hero" showSaving showEnds />
          ) : (
            price(variant)
          )}
        </div>
        {shown?.discount && <small>Price is confirmed at checkout.</small>}
        {mode && <p>{mode}</p>}
        <div className="fixed-delivery">
          <strong>
            {variant.delivery_min_hours}–{variant.delivery_max_hours} hours
          </strong>
          <small>
            Elapsed calendar hours from verified payment and ready delivery
            information and access.
          </small>
        </div>
        {checkout ||
          (orderable && (
            <a className="button fixed-jump" href="#package-delivery-details">
              Add delivery details <span aria-hidden="true">↓</span>
            </a>
          ))}
        <small>{availability} Availability is not a reservation.</small>
      </div>
    </div>
  );
}
