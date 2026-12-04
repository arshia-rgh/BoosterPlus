import { isClimbChoice } from "../home/hero-climb";
import { starRange } from "./rank-ladder";
import { localizedText, type LocalizedText } from "../i18n/message";
import {
  optionsFor,
  type Answers,
  type Configuration,
  type Service,
} from "./model";

/**
 * The home hero's "Build this climb" (BT-05, taste C-1): the visitor's exact
 * rank pair arrives as navigation state. Like the older family hand-off, a
 * saved draft always wins, nothing is written as a draft, and the pair
 * applies only when both keys are this service's rank options with the goal
 * above the current rank. The notice says when it is still the example.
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
  if (!isClimbChoice(choice)) return;
  const rule = service.rules.find((item) => item.kind === "progression");
  if (!rule) return;
  const field = service.fields.find((item) => item.key === rule.from);
  if (field?.type !== "rank") return;
  const options = optionsFor(field, config);
  const from = options.findIndex((o) => o.key === choice.answers[rule.from]);
  const to = options.findIndex((o) => o.key === choice.answers[rule.to]);
  if (from < 0 || to <= from) return;
  const fromLabel = options.at(from)?.label ?? "";
  const toLabel = options.at(to)?.label ?? "";
  // Stars come along as whole numbers only; the form checks their range.
  const stars = Object.fromEntries(
    [rule.from_units, rule.to_units].flatMap((key) => {
      // eslint-disable-next-line security/detect-object-injection -- the service's own rule keys.
      const value = choice.answers[key];
      return key && typeof value === "string" && /^\d{1,4}$/.test(value)
        ? [[key, value]]
        : [];
    }),
  );
  // PR-3: the goal stars show a visible 0 (the goal rank's minimum), as a
  // fresh pick does; the current stars stay empty for the visitor to add.
  const goalLow = starRange(options.at(to))?.low;
  const goalStars =
    rule.to_units && !(rule.to_units in stars) && goalLow !== undefined
      ? { [rule.to_units]: String(goalLow) }
      : {};
  return {
    answers: {
      [rule.from]: options.at(from)?.key ?? "",
      [rule.to]: options.at(to)?.key ?? "",
      ...stars,
      ...goalStars,
    },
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
