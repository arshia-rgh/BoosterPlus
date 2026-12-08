import type {
  Answers,
  Configuration,
  Field,
  Option,
  Release,
  Rule,
  Service,
} from "../catalog/model";
import { optionsFor, stageIndex } from "../catalog/model";

/**
 * The home hero's climb (BT-05, R-032): the slice of the lead game's custom
 * boost that the hero ladder needs, cut on the server so the page carries a
 * few kilobytes instead of the whole catalog.
 *
 * - `service` keeps the progression rule and its four fields only.
 * - `config.references` keeps the option lists those fields use.
 * - `priced`: the hero may ask for an estimate only when every other input
 *   the estimate requires has a catalog default (the configurator's validity
 *   rule, R-044 / PR-3). When one has no default the hero shows no price at
 *   all (D5), and the configurator prices the climb.
 * - `example`: the illustrative climb (taste C-1), Epic V → Legend V, when the
 *   catalog has both options.
 */
export type HeroClimb = {
  slug: string;
  releaseID: string;
  service: Service;
  config: Pick<Configuration, "references">;
  rule: Rule;
  priced: boolean;
  /** The defaults sent with the climb when `priced`. */
  defaults: Answers;
  example?: { from: string; to: string } | undefined;
};

const exampleLabels = { from: "Epic V", to: "Legend V" };

function isRank(field: Field | undefined): field is Field {
  return field?.type === "rank";
}

export function heroClimbFor(release: Release): HeroClimb | undefined {
  const config = release.configuration;
  for (const service of config.services) {
    const rule = service.rules.find((item) => item.kind === "progression");
    if (!rule) continue;
    const from = service.fields.find((field) => field.key === rule.from);
    const to = service.fields.find((field) => field.key === rule.to);
    if (!isRank(from) || !isRank(to) || from.stage !== "estimate") continue;
    const keys = new Set([rule.from, rule.to, rule.from_units, rule.to_units]);
    const fields = service.fields.filter((field) => keys.has(field.key));
    const others = service.fields.filter(
      (field) =>
        !keys.has(field.key) &&
        stageIndex(field.stage) === 0 &&
        // `required_when` depends on other answers; the hero cannot show
        // them, so it counts as required.
        (field.required || !!field.required_when),
    );
    const priced = others.every((field) => field.default !== undefined);
    const defaults: Answers = priced
      ? Object.fromEntries(
          others.flatMap((field) =>
            field.default === undefined ? [] : [[field.key, field.default]],
          ),
        )
      : {};
    const references = new Set(fields.map((field) => field.reference));
    const options = optionsFor(from, config);
    const find = (label: string) =>
      options.find(
        (option: Option) =>
          option.label.trim().toLowerCase() === label.toLowerCase(),
      )?.key;
    const exampleFrom = find(exampleLabels.from);
    const exampleTo = find(exampleLabels.to);
    return {
      slug: release.slug,
      releaseID: release.id,
      service: {
        key: service.key,
        name: service.name,
        description: "",
        evaluator: service.evaluator,
        fields,
        rules: [rule],
      },
      config: {
        references: config.references.filter((ref) => references.has(ref.key)),
      },
      rule,
      priced,
      defaults,
      example:
        exampleFrom && exampleTo
          ? { from: exampleFrom, to: exampleTo }
          : undefined,
    };
  }
}

/**
 * The navigation state a homepage tool carries to the configurator (card
 * #456, the generic hand-off): the service, the visitor's answers to its
 * estimate-stage fields (MLBB: the exact rank pair, with any stars), and
 * whether it is still the untouched example, so the notice can say so.
 */
export type ClimbChoice = {
  service: string;
  answers: Record<string, string | string[]>;
  example: boolean;
};

export function isClimbChoice(value: unknown): value is ClimbChoice {
  if (!value || typeof value !== "object") return false;
  const { service, answers, example } = value as Partial<ClimbChoice>;
  return (
    typeof service === "string" &&
    typeof example === "boolean" &&
    !!answers &&
    typeof answers === "object" &&
    !Array.isArray(answers) &&
    Object.values(answers).every(
      (item) =>
        typeof item === "string" ||
        (Array.isArray(item) &&
          item.every((entry) => typeof entry === "string")),
    )
  );
}
