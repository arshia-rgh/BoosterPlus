import type { TFunction } from "i18next";
import {
  matches,
  optionsFor,
  type Package,
  type Release,
  type Service,
  type Variant,
} from "./model";

// Card #565: a module without styles, so account pages can draw a package's
// rank pair without loading the package page's stylesheet.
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
  variant: Pick<Variant, "preset_answers">,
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
