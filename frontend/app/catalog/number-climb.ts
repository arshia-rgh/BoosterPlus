import { createTranslator, type Translator } from "../i18n/runtime";
import {
  matches,
  type Answers,
  type Configuration,
  type Issue,
  type Service,
} from "./model";
import { climbIssues, climbSummaryValues } from "./rank-goal-fields";

// Number climbs (card #458) live apart from rank-goal-fields so the order
// page, which only reads rank climbs, does not load them (first-load budget).

const english = createTranslator("en", undefined, "catalog");

/** Rank and number climb issues for the Goal step. */
export function goalIssues(
  service: Service,
  config: Configuration,
  values: Answers,
  t: Translator = english,
): Issue[] {
  return [
    ...climbIssues(service, config, values, t),
    ...numberClimbIssues(service, values, t),
  ];
}

/**
 * The estimate card's waiting line: the first Goal issue, except an empty
 * number end, which its own field names, so the card keeps its general
 * prompt (DESIGN §8.1).
 */
export function goalWaiting(
  issues: readonly Issue[],
  service: Service,
  values: Answers,
): string | undefined {
  return issues.find(
    (issue) =>
      (values[issue.path] !== undefined && values[issue.path] !== "") ||
      !service.rules.some(
        (rule) =>
          rule.kind === "numeric_progression" &&
          (rule.from === issue.path || rule.to === issue.path),
      ),
  )?.message;
}

/**
 * The answers the summary may show: no invalid rank goal or stars (R-042,
 * R-055), and no number that is out of bounds, off step or not higher.
 */
export function goalSummaryValues(
  service: Service,
  config: Configuration,
  values: Answers,
): Answers {
  const drop = new Set<string>();
  for (const rule of service.rules) {
    if (targetNotHigher(rule, service, values)) drop.add(rule.to);
    for (const field of numberClimbEnds(rule, service, values) ?? [])
      if (offBounds(field, values[field.key])) drop.add(field.key);
  }
  return Object.fromEntries(
    Object.entries(climbSummaryValues(service, config, values)).filter(
      ([key]) => !drop.has(key),
    ),
  );
}

/**
 * A number climb (card #458) stops the Goal step on an empty required number
 * or a target at or below the current number; the server checks both again.
 */
function numberClimbIssues(
  service: Service,
  values: Answers,
  t: Translator,
): Issue[] {
  return service.rules.flatMap((rule) => {
    const ends = numberClimbEnds(rule, service, values);
    if (!ends) return [];
    const empty = ends.filter(
      (field) =>
        (field.required ||
          (!!field.required_when &&
            matches(field.required_when, values, service.fields))) &&
        (values[field.key] === undefined || values[field.key] === ""),
    );
    const missing = empty.map((field) => ({
      path: field.key,
      message: t("catalog:dynamicForm.enterAValue", {
        defaultValue: "Enter a value.",
      }),
    }));
    // Named on the stepper with the allowed numbers (DESIGN.md §8.1).
    const off = ends.flatMap((field) => {
      const problem = numberProblem(field, values[field.key]);
      if (!problem) return [];
      const step = Number(field.step);
      const [lower, upper] = [
        Number(problem.kind === "step" ? problem.lower : 0),
        Number(problem.kind === "step" ? problem.lower : 0) + step,
      ];
      const message =
        problem.kind === "bounds"
          ? t("catalog:rankGoalFields.numberRange", {
              defaultValue:
                "Enter a number from {{min, number}} to {{max, number}}.",
              min: Number(field.min),
              max: Number(field.max),
            })
          : upper <= Number(field.max)
            ? t("catalog:rankGoalFields.numberStep", {
                defaultValue:
                  "Use steps of {{step, number}}, such as {{lower, number}} or {{upper, number}}.",
                step,
                lower,
                upper,
              })
            : t("catalog:rankGoalFields.numberStepOne", {
                defaultValue:
                  "Use steps of {{step, number}}, such as {{lower, number}}.",
                step,
                lower,
              });
      return [{ path: field.key, message }];
    });
    // Like the server, name every bad end at once; compare only clean ends.
    if (missing.length > 0 || off.length > 0)
      return ends.flatMap((field) =>
        [...missing, ...off].filter((issue) => issue.path === field.key),
      );
    return targetNotHigher(rule, service, values)
      ? [{ path: rule.to, message: rule.message }]
      : [];
  });
}

/**
 * The ends of a number climb that the customer answers now: later-stage or
 * hidden ends are pending, as on the server. Undefined for any other rule.
 */
function numberClimbEnds(
  rule: Service["rules"][number],
  service: Service,
  values: Answers,
) {
  if (rule.kind !== "numeric_progression" || rule.from === rule.to)
    return undefined;
  return [rule.from, rule.to].flatMap((key) =>
    service.fields.filter(
      (field) =>
        field.key === key &&
        field.stage === "estimate" &&
        matches(field.visible_when, values, service.fields),
    ),
  );
}

/**
 * A whole number outside its field's bounds or step, mirroring the server's
 * check, so the summary never echoes it (DESIGN.md, number stepper).
 */
function numberProblem(
  field: Service["fields"][number],
  value: unknown,
): { kind: "bounds" } | { kind: "step"; lower: bigint } | undefined {
  if (typeof value !== "string" || value === "") return undefined;
  // The server decides for bounds that are not whole numbers.
  if (![field.min, field.max, field.step].every((v) => /^-?\d+$/.test(v)))
    return undefined;
  if (!answerNumber.test(value)) return { kind: "bounds" };
  const [n, low, step] = [BigInt(value), BigInt(field.min), BigInt(field.step)];
  if (n < low || n > BigInt(field.max) || step <= 0n) return { kind: "bounds" };
  const over = (n - low) % step;
  return over !== 0n ? { kind: "step", lower: n - over } : undefined;
}

const offBounds = (field: Service["fields"][number], value: unknown) =>
  numberProblem(field, value) !== undefined;

/** A whole number the server accepts: no leading zeros, at most 12 digits. */
const answerNumber = /^-?(0|[1-9]\d{0,11})$/;

function targetNotHigher(
  rule: Service["rules"][number],
  service: Service,
  values: Answers,
) {
  const ends = numberClimbEnds(rule, service, values);
  const [from, to] = [values[rule.from], values[rule.to]];
  return (
    // As on the server, only a rule whose condition matches compares, and
    // only answers within their own bounds. shortcut: `when` reads raw
    // values, not validated ones; upgrade if a condition reads a climb end.
    !(rule.when && !matches(rule.when, values, service.fields)) &&
    ends?.length === 2 &&
    !ends.some((field) => offBounds(field, values[field.key])) &&
    typeof from === "string" &&
    typeof to === "string" &&
    answerNumber.test(from) &&
    answerNumber.test(to) &&
    Number(to) <= Number(from)
  );
}
