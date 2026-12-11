import { isClimbChoice } from "../home/hero-climb";
import { endText, starRange } from "./rank-ladder";
import { validStars } from "./climb-state";
import { localizedText, type LocalizedText } from "../i18n/message";
import {
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
  type Service,
} from "./model";

/**
 * A homepage tool's hand-off (card #456; BT-05, taste C-1): the visitor's
 * choices arrive as navigation state, `{ service, answers }`. Like the older
 * family hand-off, a saved draft always wins and nothing is written as a
 * draft. It applies only when the service is this one and every key is one
 * of its estimate-stage fields with a value the release allows; an unknown
 * key or value rejects the whole hand-off. A rank pair must climb (the goal
 * above the current rank). The notice says when it is still the example.
 */
export function climbChoiceHandoff({
  state,
  hasDraft,
  service,
  config,
}: {
  state: unknown;
  hasDraft: boolean;
  service: Service;
  config: Configuration;
}): { answers: Answers; notice: LocalizedText } | undefined {
  if (hasDraft || !state || typeof state !== "object") return;
  const choice = (state as { climbChoice?: unknown }).climbChoice;
  if (!isClimbChoice(choice) || choice.service !== service.key) return;
  const fields = new Map(
    service.fields
      .filter((field) => field.stage === "estimate")
      .map((field) => [field.key, field]),
  );
  const answers: Answers = {};
  for (const [key, value] of Object.entries(choice.answers)) {
    const field = fields.get(key);
    if (!field || !allowed(field, value, config)) return;
    // The form keeps a yes/no answer as a boolean, not its text.
    // eslint-disable-next-line security/detect-object-injection -- key is one of the service's own field keys.
    answers[key] = field.type === "boolean" ? value === "true" : value;
  }
  const rule = service.rules.find((item) => item.kind === "progression");
  const ranked = rule && (rule.from in answers || rule.to in answers);
  if (!rule || !ranked) {
    return Object.keys(answers).length
      ? {
          answers,
          notice: localizedText("catalog:climbChoice.filledChoices", {
            defaultValue:
              "We filled in your choices from the homepage. Change anything below.",
          }),
        }
      : undefined;
  }
  const field = fields.get(rule.from);
  if (field?.type !== "rank") return;
  const options = optionsFor(field, config);
  const from = options.findIndex((o) => o.key === answers[rule.from]);
  const to = options.findIndex((o) => o.key === answers[rule.to]);
  // A climb within one rank (its stars, R-043) is a climb too, with both
  // ends' stars inside the rank's range, as `climbState` reads them.
  const rank = options.at(from);
  const answer = (key: string | undefined) =>
    // eslint-disable-next-line security/detect-object-injection -- key is one of the rule's own field keys.
    key ? answers[key] : undefined;
  const fromStars = validStars(answer(rule.from_units), rank);
  const toStars = validStars(answer(rule.to_units), rank);
  // Missing current stars count as the rank's lowest, as `ladderCheck` does.
  const floor =
    answer(rule.from_units) === undefined ? starRange(rank)?.low : fromStars;
  const within =
    to === from &&
    toStars !== undefined &&
    floor !== undefined &&
    toStars > floor;
  if (from < 0 || to < from || (to === from && !within)) return;
  // Within one rank the stars tell the ends apart ("Legend ★1 to Legend
  // ★4"), as the ladder's short form; only stars the visitor chose.
  const fromLabel = within
    ? endText(rank, fromStars)
    : (options.at(from)?.label ?? "");
  const toLabel = within
    ? endText(options.at(to), toStars)
    : (options.at(to)?.label ?? "");
  // PR-3: the goal stars show a visible 0 (the goal rank's minimum), as a
  // fresh pick does; the current stars stay empty for the visitor to add.
  const goalLow = starRange(options.at(to))?.low;
  const goalStars =
    rule.to_units && !(rule.to_units in answers) && goalLow !== undefined
      ? { [rule.to_units]: String(goalLow) }
      : {};
  return {
    answers: { ...answers, ...goalStars },
    notice: choice.example
      ? localizedText("catalog:climbChoice.filledExample", {
          defaultValue:
            "We filled in the example climb, {{from}} to {{to}}. Change anything below.",
          from: fromLabel,
          to: toLabel,
        })
      : localizedText("catalog:climbChoice.filled", {
          defaultValue:
            "We filled in {{from}} to {{to}}. Change anything below.",
          from: fromLabel,
          to: toLabel,
        }),
  };
}

/** A handed value the release allows for this field (also used by the
 * homepage tools, so they hand off only what this accepts). */
export function allowed(
  field: Field,
  value: string | string[],
  config: Pick<Configuration, "references">,
): boolean {
  const keys = new Set(optionsFor(field, config).map((option) => option.key));
  switch (field.type) {
    case "select":
    case "radio":
    case "rank":
      return typeof value === "string" && keys.has(value);
    case "multiselect":
      return Array.isArray(value) && value.every((item) => keys.has(item));
    case "boolean":
      return value === "true" || value === "false";
    case "integer":
    case "decimal":
    case "win_rate": {
      // Whole numbers, or up to two decimals where the field allows them,
      // inside the field's own range.
      if (typeof value !== "string") return false;
      const [whole = "", fraction, ...rest] = value.split(".");
      const shaped =
        field.type === "integer"
          ? /^\d{1,4}$/.test(value)
          : /^\d{1,6}$/.test(whole) &&
            (fraction === undefined || /^\d{1,2}$/.test(fraction)) &&
            rest.length === 0;
      if (!shaped) return false;
      const number = Number(value);
      return (
        (field.min === "" || number >= Number(field.min)) &&
        (field.max === "" || number <= Number(field.max))
      );
    }
    default:
      return false;
  }
}
