import { createTranslator, type Translator } from "../i18n/runtime";
import {
  optionsFor,
  type Answers,
  type Configuration,
  type Option,
  type Rule,
  type Service,
} from "./model";
import { ladderCheck, starRange, type LadderEnd } from "./rank-ladder";

// Kept apart from rank-goal-fields so the order page, which only reads a
// climb, does not load the Goal step's fields (first-load budget, card #458).

const english = createTranslator("en", undefined, "catalog");

/** A whole star count inside the option's catalog range, else undefined. */
export function validStars(
  value: Answers[string] | undefined,
  option?: Option,
) {
  const range = starRange(option);
  if (!range || typeof value !== "string" || !/^\d+$/.test(value)) return;
  const stars = Number(value);
  return stars >= range.low && stars <= range.high ? stars : undefined;
}

/**
 * One progression's climb as the Rank Ladder reads it (plan BT-03): the
 * rank options, both ends with only valid stars, and whether it is a climb.
 */
export function climbState(
  service: Service,
  config: Configuration,
  values: Answers,
  rule: Rule,
  t: Translator = english,
) {
  const rank = service.fields.find(
    (item) => item.key === rule.from && item.type === "rank",
  );
  const target = service.fields.find(
    (item) => item.key === rule.to && item.type === "rank",
  );
  if (!rank || !target) return;
  const options = optionsFor(rank, config);
  const end = (key: string, units: string): LadderEnd => {
    // eslint-disable-next-line security/detect-object-injection -- catalog field keys from the service's own rule.
    const chosen = values[key];
    const option =
      typeof chosen === "string"
        ? options.find((item) => item.key === chosen)
        : undefined;
    // eslint-disable-next-line security/detect-object-injection -- catalog field keys from the service's own rule.
    return { key: option?.key, stars: validStars(values[units], option) };
  };
  const current = end(rule.from, rule.from_units),
    goal = end(rule.to, rule.to_units);
  const starsField = service.fields.find(
    (item) => item.key === rule.from_units,
  );
  const unit = starsField?.unit || "stars";
  return {
    rank,
    target,
    options,
    current,
    goal,
    unit,
    check: ladderCheck(options, current, goal, !!starsField?.required, unit, t),
  };
}
