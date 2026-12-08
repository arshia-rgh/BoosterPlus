import { useContext, useEffect, type ReactNode } from "react";
import { FieldValidation } from "../ui/form-validation";
import { useI18n } from "../i18n/provider";
import { createTranslator, type Translator } from "../i18n/runtime";
import {
  optionsFor,
  type Answers,
  type Issue,
  type Rule,
  type Configuration,
  type Field,
  type Option,
  type Service,
} from "./model";
import { rankUnitsError, rankUnitsField } from "./rank-units";
import "./rank-goal-fields.css";
import { rankSheet } from "./rank-emblem";
export {
  RankEmblem,
  rankArtwork,
  rankFamilyGroups,
  rankSprite,
  rankSpriteSets,
  rankSpriteOrder,
  type RankFamily,
  type RankFamilyGroup,
} from "./rank-emblem";
// The stage helpers live in rank-stage.tsx, so pages that only draw the
// boosting list's poster never load the ladder; re-exported for callers.
export {
  chooseFamily,
  familyBelow,
  previewClimb,
  RankStage,
  stageDistance,
} from "./rank-stage";
import RankLadder, {
  DivisionStepper,
  endText,
  ladderCheck,
  starRange,
  type LadderEnd,
  type LadderSide,
} from "./rank-ladder";

const english = createTranslator("en", undefined, "catalog");

/** The selected option of a progression's rank field for a units field. */
function unitsRank(
  service: Service,
  config: Configuration,
  field: Field,
  answers: Answers,
): Option | undefined {
  for (const rule of service.rules) {
    if (rule.kind !== "progression") continue;
    const rankKey =
      rule.from_units === field.key
        ? rule.from
        : rule.to_units === field.key
          ? rule.to
          : undefined;
    const rank = service.fields.find((candidate) => candidate.key === rankKey);
    if (!rank) continue;
    const option = optionsFor(rank, config).find(
      (candidate) => candidate.key === answers[rank.key],
    );
    if (option) return option;
  }
}

/**
 * The inline stars error in the spec's words ("Mythic has 0 to 24 stars.",
 * DESIGN §6.3), from the same catalog bounds the server checks.
 */
export function rankUnitsMessage(
  service: Service,
  config: Configuration,
  field: Field,
  answers: Answers,
  t: Translator = english,
): string | undefined {
  const problem = rankUnitsError(service, config, field, answers);
  if (!problem) return;
  const option = unitsRank(service, config, field, answers);
  const bounded = rankUnitsField(service, config, field, answers);
  if (!option) return problem;
  return t("catalog:rankGoalFields.rankBounds", {
    defaultValue: "{{rank}} has {{minimum}} to {{maximum}} {{unit}}.",
    rank: option.label,
    minimum: bounded.min,
    maximum: bounded.max,
    unit:
      field.unit ||
      t("catalog:rankGoalFields.stars", { defaultValue: "stars" }),
  });
}

/** A rule of kind "progression" (the schema keeps `kind` a string). */
type Progression = Rule;

function progressions(service: Service) {
  return service.rules.filter((rule) => rule.kind === "progression");
}

/** A whole star count inside the option's catalog range, else undefined. */
function validStars(value: Answers[string] | undefined, option?: Option) {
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
  rule: Progression,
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

/** The progression rules whose goal is at or below the current rank. */
export function climbsBelow(
  service: Service,
  config: Configuration,
  values: Answers,
) {
  return progressions(service).filter(
    (rule) =>
      climbState(service, config, values, rule)?.check.state === "invalid",
  );
}

/**
 * What stops the Goal step (R-042, R-044, PR-3), in field order: no current
 * rank, no goal, an invalid goal, then missing current stars. The paths are
 * the catalog keys, so the form's validation focuses the right place.
 */
export function climbIssues(
  service: Service,
  config: Configuration,
  values: Answers,
  t: Translator = english,
): Issue[] {
  return progressions(service).flatMap((rule) => {
    const climb = climbState(service, config, values, rule, t);
    if (!climb) return [];
    const { check, current, goal } = climb;
    if (check.state === "valid") return [];
    if (current.key === undefined)
      return climb.rank.required
        ? [
            {
              path: rule.from,
              message: t("catalog:rankGoalFields.chooseCurrentRank", {
                defaultValue: "Choose your current rank",
              }),
            },
          ]
        : [];
    if (goal.key === undefined)
      return climb.target.required
        ? [
            {
              path: rule.to,
              message: t("catalog:rankGoalFields.chooseGoalRank", {
                defaultValue: "Choose your goal rank",
              }),
            },
          ]
        : [];
    if (check.state === "invalid")
      return [{ path: rule.to, message: check.message }];
    return [{ path: rule.from_units, message: check.message }];
  });
}

/**
 * The answers the summary may show: an invalid goal and out-of-range stars
 * are left out (R-042, R-055), so "9 stars" is never echoed.
 */
export function climbSummaryValues(
  service: Service,
  config: Configuration,
  values: Answers,
): Answers {
  const drop = new Set<string>();
  for (const rule of progressions(service)) {
    const climb = climbState(service, config, values, rule);
    if (!climb) continue;
    if (climb.check.state === "invalid") drop.add(rule.to).add(rule.to_units);
    if (climb.current.stars === undefined) drop.add(rule.from_units);
    if (climb.goal.stars === undefined) drop.add(rule.to_units);
  }
  return Object.fromEntries(
    Object.entries(values).filter(([key]) => !drop.has(key)),
  );
}

/**
 * "1 star", "2 stars": localized plural star words (R-065). A catalog's own
 * unit is authored text, so it keeps the English singular rule.
 */
const plural = new Intl.PluralRules("en");
export function starCount(
  count: number,
  unit = "stars",
  t: Translator = english,
) {
  if (unit === "stars")
    return t("catalog:rankGoalFields.starCount", {
      defaultValue: "{{count}} stars",
      defaultValue_one: "{{count}} star",
      count,
    });
  const singular = unit.endsWith("s") ? unit.slice(0, -1) : unit;
  return `${String(count)} ${plural.select(count) === "one" ? singular : unit}`;
}

/**
 * The climb as one recap line (R-060, R-065): "Epic V ★0 → Mythic ★2" to
 * see, and "Epic V, 0 stars to Mythic, 2 stars" to hear. Undefined until both
 * ranks are chosen and the goal is above the current rank.
 */
export function climbRecap(
  service: Service,
  config: Configuration,
  values: Answers,
  t: Translator = english,
) {
  for (const rule of progressions(service)) {
    const climb = climbState(service, config, values, rule, t);
    if (!climb || climb.check.state === "invalid") continue;
    const from = climb.options.find(
      (option) => option.key === climb.current.key,
    );
    const to = climb.options.find((option) => option.key === climb.goal.key);
    if (!from || !to) continue;
    const spoken = (label: string, stars: number | undefined) =>
      stars === undefined
        ? label
        : t("catalog:rankGoalFields.spokenEnd", {
            defaultValue: "{{rank}}, {{stars}}",
            rank: label,
            stars: starCount(stars, climb.unit, t),
          });
    return {
      text: t("ui:format.rankRoute", {
        defaultValue: "{{from}} → {{to}}",
        from: endText(from, climb.current.stars),
        to: endText(to, climb.goal.stars),
      }),
      spoken: t("catalog:rankGoalFields.recapSpoken", {
        defaultValue: "{{from}} to {{to}}",
        from: spoken(from.label, climb.current.stars),
        to: spoken(to.label, climb.goal.stars),
      }),
    };
  }
}

/** The id of a progression's ladder message line (Continue's reason, D1). */
export function climbMessageId(rule: { key: string }) {
  return `rank-climb-${rule.key}-message`;
}

/**
 * "From Epic V, 2 stars to Epic I." for the first climb the answers name,
 * or "" when there is none or the goal is invalid. The price summary's one
 * live region reads it before the estimate (04 §5.2).
 */
export function climbWords(
  service: Service,
  config: Configuration,
  values: Answers,
  t: Translator = english,
) {
  for (const rule of progressions(service)) {
    const climb = climbState(service, config, values, rule, t);
    if (!climb || climb.check.state === "invalid") continue;
    const label = (end: LadderEnd) =>
      climb.options.find((option) => option.key === end.key)?.label;
    const stars = (end: LadderEnd) =>
      end.stars === undefined
        ? ""
        : climb.unit === "stars"
          ? t("catalog:rankGoalFields.starSuffix", {
              defaultValue: ", {{count}} stars",
              defaultValue_one: ", {{count}} star",
              count: end.stars,
            })
          : `, ${String(end.stars)} ${climb.unit}`;
    const from = label(climb.current),
      to = label(climb.goal);
    if (from && to)
      return t("catalog:rankGoalFields.climb", {
        defaultValue: "From {{from}}{{fromUnits}} to {{to}}{{toUnits}}.",
        from,
        fromUnits: stars(climb.current),
        to,
        toUnits: stars(climb.goal),
      });
  }
  return "";
}

export { NumberStepper } from "../ui/number-stepper";

/** How RankGoalFields asks for a field to be drawn (04 §5.2 "Rank inputs"). */
export type FieldPresentation =
  /**
   * A stepper. Under the Rank Ladder it gets a unique name (R-054) and the
   * catalog range shown in its label (R-055), which replaces the hint.
   */
  | {
      kind: "stepper";
      label?: string | undefined;
      range?: string | undefined;
    }
  /** A short choice drawn as radio cards (Play mode, 04 §5.2). */
  | { kind: "choice-cards" };

/** A set of answer changes applied together (a rank and its stars). */
export type AnswerPatch = Record<string, Answers[string] | undefined>;

/** Only complete visible progression pairs are grouped; no answers are inferred. */
export default function RankGoalFields({
  fields,
  service,
  config,
  values,
  slug,
  enhanced,
  renderField,
  change,
  issueFor,
}: {
  fields: Field[];
  service: Service;
  config: Configuration;
  values: Answers;
  slug: string;
  enhanced: boolean;
  renderField: (field: Field, presentation?: FieldPresentation) => ReactNode;
  /** Applies a patch to the form's answers; without it the ladder is read-only. */
  change?: ((patch: AnswerPatch) => void) | undefined;
  /** A checked problem for a field key, if any. */
  issueFor?: ((key: string) => string | undefined) | undefined;
}) {
  const used = new Set<string>();
  const pairs = enhanced
    ? progressions(service).flatMap((rule) => {
        const from = fields.find(
          (field) => field.key === rule.from && field.type === "rank",
        );
        const to = fields.find(
          (field) => field.key === rule.to && field.type === "rank",
        );
        if (!from || !to || from === to) return [];
        const units = fields.filter(
          (field) =>
            [rule.from_units, rule.to_units].includes(field.key) &&
            field !== from &&
            field !== to,
        );
        const keys = [from, to, ...units].map((field) => field.key);
        if (
          new Set(keys).size !== keys.length ||
          keys.some((key) => used.has(key))
        )
          return [];
        keys.forEach((key) => used.add(key));
        return [{ rule, units }];
      })
    : [];
  const other = fields.filter((field) => !used.has(field.key));
  // Warm the game's own rank sheet, when it has one (§6.11).
  const sheet = rankSheet(slug);
  return (
    <>
      {pairs.length > 0 && sheet && (
        <link
          rel="preload"
          as="image"
          type="image/avif"
          href={sheet.src(128, "avif")}
          imageSrcSet={`${sheet.src(128, "avif")} 1x, ${sheet.src(256, "avif")} 2x`}
        />
      )}
      {pairs.map((pair) => (
        <RankGoalPair
          key={pair.rule.key}
          rule={pair.rule}
          units={pair.units}
          service={service}
          config={config}
          values={values}
          slug={slug}
          renderField={renderField}
          change={change}
          issueFor={issueFor}
        />
      ))}
      {other.length > 0 && (
        <div className="configuration-fields">
          {other.map((field) => renderField(field))}
        </div>
      )}
    </>
  );
}

/**
 * One progression (plan BT-03): the Rank Ladder as the picker, then each
 * chosen side's division and stars. Changing a rank keeps its stars when
 * they still fit, empties the current stars when they do not (they are
 * required and start empty), and gives the goal the range's first value,
 * a visible 0 for most ranks (plan §9.2 PR-3).
 */
function RankGoalPair({
  rule,
  units,
  service,
  config,
  values,
  slug,
  renderField,
  change,
  issueFor,
}: {
  rule: Progression;
  units: Field[];
  service: Service;
  config: Configuration;
  values: Answers;
  slug: string;
  renderField: (field: Field, presentation?: FieldPresentation) => ReactNode;
  change?: ((patch: AnswerPatch) => void) | undefined;
  issueFor?: ((key: string) => string | undefined) | undefined;
}) {
  const { t } = useI18n("catalog");
  const validation = useContext(FieldValidation);
  const messageId = climbMessageId(rule);
  const climb = climbState(service, config, values, rule, t);
  const register = validation?.register;
  // Continue's checks name the rank fields as the ladder does ("Current
  // rank", "Goal rank"); their focus target is the ladder's message line
  // (R-044, D1).
  useEffect(() => {
    if (!register) return;
    const off = [
      register({
        name: rule.from,
        id: `${messageId}-text`,
        label: t("catalog:rankGoalFields.currentRank", {
          defaultValue: "Current rank",
        }),
      }),
      register({
        name: rule.to,
        id: messageId,
        label: t("catalog:rankGoalFields.goalRank", {
          defaultValue: "Goal rank",
        }),
      }),
    ];
    return () => {
      off.forEach((item) => {
        item();
      });
    };
  }, [register, rule.from, rule.to, messageId, t]);
  if (!climb) return null;
  const { options, current, goal, check } = climb;
  const unitsField = (side: LadderSide) =>
    units.find(
      (field) =>
        field.key === (side === "current" ? rule.from_units : rule.to_units),
    );
  const changeRank = (side: LadderSide, key: string) => {
    if (!change) return;
    const rankKey = side === "current" ? rule.from : rule.to;
    const starsKey = side === "current" ? rule.from_units : rule.to_units;
    const option = options.find((item) => item.key === key);
    const range = starRange(option);
    const field = unitsField(side);
    // eslint-disable-next-line security/detect-object-injection -- a catalog field key from the service's own rule.
    const typed = values[starsKey];
    const fits = validStars(typed, option) !== undefined;
    // A stars-only climb starts one star above the current stars.
    const above =
      key === current.key && current.stars !== undefined
        ? current.stars + 1
        : (range?.low ?? 0);
    const stars: [string, string | undefined][] = !field
      ? []
      : !range
        ? [[starsKey, undefined]]
        : side === "current" && typed !== undefined && !fits
          ? [[starsKey, undefined]]
          : side === "goal" && !fits
            ? [[starsKey, String(Math.min(range.high, above))]]
            : [];
    const patch: AnswerPatch = Object.fromEntries([[rankKey, key], ...stars]);
    for (const name of Object.keys(patch)) validation?.correct(name);
    change(patch);
  };
  const sideControls = (side: LadderSide) => {
    const end = side === "current" ? current : goal;
    if (end.key === undefined) return undefined;
    const field = unitsField(side);
    const range = starRange(options.find((item) => item.key === end.key));
    const name =
      side === "current"
        ? t("catalog:rankGoalFields.currentStars", {
            defaultValue: "Current stars",
          })
        : t("catalog:rankGoalFields.goalStars", { defaultValue: "Goal stars" });
    return (
      <>
        <DivisionStepper
          side={side}
          options={options}
          value={end.key}
          change={(key) => {
            changeRank(side, key);
          }}
        />
        {field &&
          range &&
          renderField(field, {
            kind: "stepper",
            label: name,
            range: `${String(range.low)}–${String(range.high)}`,
          })}
      </>
    );
  };
  return (
    <RankLadder
      // OA-2 (H-BT10b-3): the endpoint coins, Full tier only.
      medallions
      slug={slug}
      options={options}
      current={current}
      goal={goal}
      check={check}
      unit={climb.unit}
      messageId={messageId}
      problem={issueFor?.(rule.from) ?? issueFor?.(rule.to)}
      change={change ? changeRank : undefined}
      controls={{
        current: sideControls("current"),
        goal: sideControls("goal"),
      }}
    />
  );
}
