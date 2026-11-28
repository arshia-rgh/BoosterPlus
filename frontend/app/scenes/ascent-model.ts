import {
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
  type Option,
  type Service,
} from "../catalog/model";
// Direct modules, not rank-goal-fields, so the scene chunk does not pull in
// the Rank Ladder (BT-03).
import {
  rankArtwork,
  rankFamilyGroups,
  type RankFamilyGroup,
} from "../catalog/rank-emblem";
import { familyBelow, stageDistance } from "../catalog/rank-stage";
import { rankUnitsField } from "../catalog/rank-units";
import type { AscentModel, AscentSide, RankFamily } from "./types";

/**
 * The Rank Ascent's read-only view model (threejs-experience-spec §8.1): a
 * projection of the custom boost form's real, catalog-backed answers. It
 * never writes form state, never prices anything and returns null whenever
 * the projection cannot be built (unknown game, no rank art), so the CSS
 * RankStage renders instead.
 */

/** Above this many unit positions a rank counts as open-ended (§8.2). */
const openEnded = 999;

type FamilyEntry = {
  family: RankFamily;
  group: RankFamilyGroup;
};

/** Families present in the options, in catalog order, keeping those with art. */
export function ascentFamilies(slug: string, options: readonly Option[]) {
  const seen = new Set<RankFamily>();
  const list: FamilyEntry[] = [];
  for (const group of rankFamilyGroups(options)) {
    const family = rankArtwork(slug, group.entries[0]?.option.label ?? "");
    if (!family || seen.has(family)) continue;
    seen.add(family);
    list.push({ family, group });
  }
  return list;
}

function progression(service: Service) {
  for (const rule of service.rules) {
    if (rule.kind !== "progression") continue;
    const from = service.fields.find(
      (field) => field.key === rule.from && field.type === "rank",
    );
    const to = service.fields.find(
      (field) => field.key === rule.to && field.type === "rank",
    );
    if (from && to && from !== to) return { rule, from, to };
  }
}

function side(
  families: FamilyEntry[],
  service: Service,
  config: Configuration,
  rank: Field,
  unitsKey: string,
  answers: Answers,
): (AscentSide & { index: number; label: string }) | undefined {
  const options = optionsFor(rank, config);
  const index = options.findIndex((option) => option.key === answers[rank.key]);
  const option = index >= 0 ? options.at(index) : undefined;
  if (!option) return;
  const entry = families.find((item) =>
    item.group.entries.some((candidate) => candidate.option.key === option.key),
  );
  if (!entry) return;
  const division = entry.group.entries.findIndex(
    (candidate) => candidate.option.key === option.key,
  );
  const result: AscentSide & { index: number; label: string } = {
    family: entry.family,
    division: Math.max(0, division),
    divisions: entry.group.entries.length,
    index,
    label: option.label,
  };
  const unitsField = service.fields.find((field) => field.key === unitsKey);
  const value = unitsField ? answers[unitsField.key] : undefined;
  if (unitsField && typeof value === "string" && /^\d+$/.test(value)) {
    const bounded = rankUnitsField(service, config, unitsField, answers);
    if (bounded !== unitsField) {
      const min = Number(bounded.min);
      const max = Number(bounded.max);
      const span = max - min;
      result.units = Math.max(0, Number(value) - min);
      result.unitsMax = span > openEnded ? undefined : span;
    }
  }
  return result;
}

function loadout(service: Service, answers: Answers) {
  const result: AscentModel["loadout"] = {};
  // Heroes: the reviewed lane/hero linked pair (boost-preferences.tsx).
  const pair = service.rules.find(
    (rule) =>
      rule.kind === "linked_choices" &&
      service.fields.some(
        (field) => field.key === rule.to && /hero/i.test(field.label),
      ),
  );
  const heroes = pair ? answers[pair.to] : undefined;
  if (Array.isArray(heroes) && heroes.length > 0)
    result.heroes = Math.min(5, heroes.length);
  const policy = service.fulfillment;
  if (
    policy &&
    policy.mode === "selection" &&
    answers[policy.field] === policy.together_value
  )
    result.together = true;
  return result;
}

export function buildAscentModel({
  slug,
  service,
  config,
  answers,
  mode,
  step = "goal",
  atlas,
}: {
  slug: string;
  service: Service;
  config: Configuration;
  answers: Answers;
  mode: AscentModel["mode"];
  step?: AscentModel["step"];
  atlas: string;
}): AscentModel | null {
  const pair = progression(service);
  if (!pair) return null;
  const families = ascentFamilies(slug, optionsFor(pair.to, config));
  if (families.length < 2) return null;
  const current = side(
    families,
    service,
    config,
    pair.from,
    pair.rule.from_units,
    answers,
  );
  const target = side(
    families,
    service,
    config,
    pair.to,
    pair.rule.to_units,
    answers,
  );
  const floor = current?.index;
  const valid =
    !!current &&
    !!target &&
    (target.index > current.index ||
      (target.index === current.index &&
        (target.units ?? 0) > (current.units ?? 0)));
  const strip = (value: typeof current): AscentSide | undefined =>
    value && {
      family: value.family,
      division: value.division,
      divisions: value.divisions,
      ...(value.units !== undefined ? { units: value.units } : {}),
      ...(value.unitsMax !== undefined ? { unitsMax: value.unitsMax } : {}),
    };
  return {
    type: "ascent",
    mode,
    families: families.map(({ family, group }) => ({
      family,
      divisions: group.entries.length,
      // Clickable exactly when the target rank card is enabled (§8.5).
      clickable:
        mode === "configure" &&
        (group.entries.some(
          (entry) => entry.option.key === answers[pair.to.key],
        ) ||
          !familyBelow(group, floor)),
    })),
    current: strip(current),
    target: strip(target),
    levels:
      current && target
        ? stageDistance(
            slug,
            { label: current.label, index: current.index },
            { label: target.label, index: target.index },
          )
        : 0,
    valid,
    loadout: mode === "configure" ? loadout(service, answers) : {},
    step,
    atlas,
  };
}

/**
 * §6.6 handoff: resolve `{ from, to }` family ids from the home Climb demo to
 * catalog option keys through the rank cards' own family-choosing rule.
 * Anything that does not resolve returns undefined (ignored silently).
 */
export function resolveClimbPreview(
  slug: string,
  service: Service,
  config: Configuration,
  preview: unknown,
  choose: (
    group: RankFamilyGroup,
    floor: number | undefined,
  ) => string | undefined,
) {
  if (!preview || typeof preview !== "object") return;
  const { from, to } = preview as { from?: unknown; to?: unknown };
  if (typeof from !== "string" || typeof to !== "string") return;
  const pair = progression(service);
  if (!pair) return;
  const fromOptions = optionsFor(pair.from, config);
  const toOptions = optionsFor(pair.to, config);
  const start = ascentFamilies(slug, fromOptions).find(
    (item) => item.family === from,
  );
  const end = ascentFamilies(slug, toOptions).find(
    (item) => item.family === to,
  );
  if (!start || !end) return;
  const fromKey = choose(start.group, undefined);
  const fromIndex = fromOptions.findIndex((option) => option.key === fromKey);
  if (fromIndex < 0 || familyBelow(end.group, fromIndex)) return;
  const toKey = choose(end.group, fromIndex);
  const toIndex = toOptions.findIndex((option) => option.key === toKey);
  if (toIndex <= fromIndex) return;
  const fromLabel = fromOptions.at(fromIndex)?.label;
  const toLabel = toOptions.at(toIndex)?.label;
  if (!fromKey || !toKey || !fromLabel || !toLabel) return;
  return {
    answers: { [pair.from.key]: fromKey, [pair.to.key]: toKey } as Answers,
    notice: `We filled in ${fromLabel} to ${toLabel}. Change anything below.`,
  };
}

/**
 * §6.6 handoff rules: a saved draft always wins (the state is ignored); the
 * state applies only when it resolves to a valid catalog climb. The caller
 * passes the answers as unsaved initial choices (no draft is written) and
 * clears the navigation state with a replace navigation.
 */
export function climbHandoff({
  state,
  hasDraft,
  slug,
  service,
  config,
  choose,
}: {
  state: unknown;
  hasDraft: boolean;
  slug: string;
  service: Service;
  config: Configuration;
  choose: (
    group: RankFamilyGroup,
    floor: number | undefined,
  ) => string | undefined;
}) {
  if (hasDraft || !state || typeof state !== "object") return;
  return resolveClimbPreview(
    slug,
    service,
    config,
    (state as { climbPreview?: unknown }).climbPreview,
    choose,
  );
}
