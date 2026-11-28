import { selectedLabel } from "../experience/selection-summary";
import { optionsFor, type Release, type Service, type Variant } from "./model";
import { fixedClimb } from "./package-overview";
import { formatWinRate, isWinRateField } from "./win-rate";

/**
 * A package card's scope as three short facts (R-040): the climb with its
 * stars, then up to two other preset answers (play mode, win rate…), each
 * from the published catalog. The full scope stays on the package page.
 */
export function packageFacts(
  release: Release,
  service: Service | undefined,
  variant: Variant | undefined,
): string[] {
  if (!service || !variant?.preset_answers) return [];
  const answers = variant.preset_answers;
  const facts: string[] = [];
  const climb = fixedClimb(release, service, variant);
  const climbKeys = new Set<string>();
  if (climb) {
    const [from, to] = climb;
    if (from && to)
      facts.push(
        `${from.rank}${from.units ? `, ${from.units}` : ""} → ${to.rank}${to.units ? `, ${to.units}` : ""}`,
      );
    for (const rule of service.rules)
      if (rule.kind === "progression")
        [rule.from, rule.to, rule.from_units, rule.to_units].forEach((key) =>
          climbKeys.add(key),
        );
  }
  for (const field of service.fields) {
    if (facts.length >= 3) break;
    if (climbKeys.has(field.key) || !Object.hasOwn(answers, field.key))
      continue;
    const value = answers[field.key];
    if (isWinRateField(field) && typeof value === "string") {
      facts.push(formatWinRate(value));
      continue;
    }
    if (!["select", "radio", "boolean"].includes(field.type)) continue;
    const label = selectedLabel(
      value,
      optionsFor(field, release.configuration),
    );
    if (label !== "Not selected") facts.push(label);
  }
  return facts.slice(0, 3);
}
