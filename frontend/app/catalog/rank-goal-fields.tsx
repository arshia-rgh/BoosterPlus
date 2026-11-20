import { useI18n } from "../i18n/provider";
import type { TFunction } from "i18next";
import { Fragment, useState, type ReactNode } from "react";
import { ServiceIcon } from "../ui/service-icon";
import { Icon } from "../ui/icon";
import {
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
  type Option,
  type Service,
} from "./model";
import { rankUnitsError, rankUnitsField } from "./rank-units";
import "./rank-goal-fields.css";
import "./rank-stage.css";

// One decoded sheet keeps switching ranks independent of the network.
export const rankSprite = "/artwork/mlbb-ranks/ranks-176-v1.webp";
const rankFamilies = [
  "warrior",
  "elite",
  "master",
  "grandmaster",
  "epic",
  "legend",
  "mythic",
  "honor",
  "glory",
  "immortal",
] as const;
type RankFamily = (typeof rankFamilies)[number];

/** Labels, not opaque catalog keys, identify art. Unknown games/ranks stay neutral. */
export function rankArtwork(
  slug: string,
  label: string,
): RankFamily | undefined {
  if (slug !== "mobile-legends") return;
  const normalized = label.trim().toLowerCase().replace(/\s+/g, " ");
  const parts = normalized.split(" ");
  const first = parts[0] ?? "";
  const lower =
    ["warrior", "elite", "master", "grandmaster", "epic", "legend"].includes(
      first,
    ) &&
    (parts.length === 1 ||
      (parts.length === 2 &&
        ["i", "ii", "iii", "iv", "v"].includes(parts[1] ?? "")))
      ? first
      : undefined;
  const family =
    lower ??
    new Map([
      ["mythic", "mythic"],
      ["mythical honor", "honor"],
      ["mythical glory", "glory"],
      ["mythical immortal", "immortal"],
    ]).get(normalized);
  return rankFamilies.find((rank) => rank === family);
}

export function RankEmblem({ source }: { source: RankFamily | undefined }) {
  const [failedSource, setFailedSource] = useState<RankFamily>();
  // A new selection may retry a failed request without remounting healthy images.
  if (failedSource && failedSource !== source) setFailedSource(undefined);
  return (
    <span className="rank-goal-emblem" aria-hidden="true">
      {source && source !== failedSource ? (
        <img
          src={rankSprite}
          alt=""
          width={1760}
          height={176}
          decoding="async"
          data-rank={source}
          onError={() => {
            setFailedSource(source);
          }}
        />
      ) : (
        <ServiceIcon kind="boost" />
      )}
    </span>
  );
}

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
  t?: TFunction,
): string | undefined {
  const problem = rankUnitsError(service, config, field, answers, t);
  if (!problem) return;
  const option = unitsRank(service, config, field, answers);
  const bounded = rankUnitsField(service, config, field, answers);
  if (!option) return problem;
  return t
    ? t("rankGoalFields.rankBounds", {
        defaultValue: "{{rank}} has {{minimum}} to {{maximum}} {{unit}}.",
        rank: option.label,
        minimum: bounded.min,
        maximum: bounded.max,
        unit:
          !field.unit || field.unit === "stars"
            ? t("rankGoalFields.stars", { defaultValue: "stars" })
            : field.unit,
      })
    : `${option.label} has ${bounded.min} to ${bounded.max} ${field.unit || "stars"}.`;
}

function unitsWords(field: Field | undefined, answers: Answers, t?: TFunction) {
  const value = field ? answers[field.key] : undefined;
  if (!field || typeof value !== "string" || !/^\d+$/.test(value)) return "";
  const unit =
    field.unit === "stars" && value === "1" ? "star" : field.unit || "";
  if (t && field.unit === "stars")
    return t("rankGoalFields.starSuffix", {
      defaultValue: ", {{count}} stars",
      defaultValue_one: ", {{count}} star",
      count: Number(value),
    });
  return unit ? `, ${value} ${unit}` : "";
}

/**
 * "From X, 2 stars to Y." for the first complete progression the answers
 * name, or "" when none is chosen yet. The price summary's one live region
 * reads it before the estimate (04 §5.2).
 */
export function climbWords(
  service: Service,
  config: Configuration,
  values: Answers,
  t?: TFunction,
) {
  for (const rule of service.rules) {
    if (rule.kind !== "progression") continue;
    const label = (key: string) => {
      const field = service.fields.find(
        (item) => item.key === key && item.type === "rank",
      );
      return field
        ? optionsFor(field, config).find(
            (option) => option.key === values[field.key],
          )?.label
        : undefined;
    };
    const units = (key: string) =>
      unitsWords(
        service.fields.find((item) => item.key === key),
        values,
        t,
      );
    const from = label(rule.from),
      to = label(rule.to);
    if (from && to)
      return t
        ? t("rankGoalFields.climb", {
            defaultValue: "From {{from}}{{fromUnits}} to {{to}}{{toUnits}}.",
            from,
            to,
            fromUnits: units(rule.from_units),
            toUnits: units(rule.to_units),
          })
        : `From ${from}${units(rule.from_units)} to ${to}${units(rule.to_units)}.`;
  }
  return "";
}

const divisionPattern = /^(.*\S)\s+(I|II|III|IV|V|VI|VII|VIII|IX|X)$/;

export type RankFamilyGroup = {
  name: string;
  entries: { option: Option; index: number; division: string }[];
};

/**
 * Presentation only (audit §5 item 18): catalog rank options are
 * per-division keys. Consecutive "Name IV", "Name III"… options become one
 * family card with a division stepper; anything else is its own card, so
 * every option stays selectable and its exact key is what is submitted.
 */
export function rankFamilyGroups(options: readonly Option[]) {
  const groups: RankFamilyGroup[] = [];
  const seen = new Set<string>();
  options.forEach((option, index) => {
    const label = option.label.trim();
    const match = divisionPattern.exec(label);
    const name = match?.[1] ?? label;
    const last = groups.at(-1);
    if (match && last?.name === name && last.entries[0]?.division)
      last.entries.push({ option, index, division: match[2] ?? "" });
    else if (match && !seen.has(name)) {
      seen.add(name);
      groups.push({
        name,
        entries: [{ option, index, division: match[2] ?? "" }],
      });
    } else {
      seen.add(label);
      groups.push({ name: label, entries: [{ option, index, division: "" }] });
    }
  });
  return groups;
}

/**
 * Number stepper (DESIGN §6.3): [−] value [+] with direct entry. Bounds come
 * from the catalog; the field's own error says when a value is outside them.
 */
export function NumberStepper({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  change,
  disabled,
  invalid,
  describedBy,
  onFocus,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  min: number;
  max: number;
  step?: number;
  change: (value: string) => void;
  disabled?: boolean | undefined;
  invalid?: boolean | undefined;
  describedBy?: string | undefined;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const { t } = useI18n("catalog");
  const parsed = /^\d+$/.test(value) ? Number(value) : undefined;
  const inside = parsed !== undefined && parsed >= min && parsed <= max;
  const move = (direction: 1 | -1) => {
    const next =
      parsed === undefined
        ? min
        : Math.min(max, Math.max(min, parsed + direction * step));
    change(String(next));
  };
  return (
    <div className="number-stepper">
      <button
        type="button"
        className="number-stepper-button"
        aria-label={t("rankGoalFields.decrease", {
          defaultValue: "Decrease {{label}}",
          label,
        })}
        aria-controls={id}
        disabled={disabled || (inside && parsed <= min)}
        onClick={() => {
          move(-1);
        }}
      >
        <Icon name="minus" />
      </button>
      <input
        id={id}
        type="text"
        role="spinbutton"
        inputMode="numeric"
        autoComplete="off"
        maxLength={24}
        value={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={parsed}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          move(event.key === "ArrowUp" ? 1 : -1);
        }}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
      <button
        type="button"
        className="number-stepper-button"
        aria-label={t("rankGoalFields.increase", {
          defaultValue: "Increase {{label}}",
          label,
        })}
        aria-controls={id}
        disabled={disabled || (inside && parsed >= max)}
        onClick={() => {
          move(1);
        }}
      >
        <Icon name="plus" />
      </button>
    </div>
  );
}

/** How RankGoalFields asks for a field to be drawn (04 §5.2 "Rank inputs"). */
export type FieldPresentation =
  | {
      kind: "rank-cards";
      slug: string;
      /** Catalog index of the current rank: targets below it are unavailable. */
      floor?: number | undefined;
    }
  | { kind: "stepper" }
  /** A short choice drawn as radio cards (Play mode, 04 §5.2). */
  | { kind: "choice-cards" };

/**
 * Rank picker (04 §5.2 "Rank inputs"; DESIGN §6.3 radio card): one native
 * radio card per rank family with its emblem, then a division stepper when
 * the family has divisions. Arrow keys move between cards; the answer is
 * always the catalog's exact option key.
 */
export function RankPicker({
  id,
  legend,
  options,
  value,
  change,
  describedBy,
  invalid,
  disabled,
  slug,
  floor,
}: {
  id: string;
  legend: ReactNode;
  options: readonly Option[];
  value: string;
  change: (value: string | undefined) => void;
  describedBy?: string | undefined;
  invalid?: boolean | undefined;
  disabled?: boolean | undefined;
  slug: string;
  floor?: number | undefined;
}) {
  const { t } = useI18n("catalog");
  const groups = rankFamilyGroups(options);
  const isBelow = (item: RankFamilyGroup) => {
    const last = item.entries.at(-1);
    return floor !== undefined && !!last && last.index < floor;
  };
  const selectedGroup = groups.findIndex((group) =>
    group.entries.some((entry) => entry.option.key === value),
  );
  const group = selectedGroup >= 0 ? groups.at(selectedGroup) : undefined;
  const position = group
    ? group.entries.findIndex((entry) => entry.option.key === value)
    : -1;
  const entry = position >= 0 ? group?.entries.at(position) : undefined;
  const lowest =
    group?.entries.findIndex(
      (candidate) => floor === undefined || candidate.index >= floor,
    ) ?? -1;
  const [draft, setDraft] = useState<string>();
  const [divisionProblem, setDivisionProblem] = useState("");
  const [shownValue, setShownValue] = useState(value);
  if (shownValue !== value) {
    setShownValue(value);
    setDraft(undefined);
    setDivisionProblem("");
  }
  // The label and error summary target the chosen card, else the first one
  // that can be chosen.
  const focusCard =
    selectedGroup >= 0
      ? selectedGroup
      : groups.findIndex((item) => !isBelow(item));
  const divisionId = id + "-division",
    divisionError = id + "-division-error";
  const divisions =
    group && group.entries.length > 1 && entry ? group.entries : undefined;
  const choose = (next: number) => {
    const chosen = divisions?.at(next);
    if (chosen && next >= Math.max(0, lowest)) change(chosen.option.key);
  };
  const commit = (text: string) => {
    if (!divisions || !group) return;
    const wanted = text.trim().toUpperCase();
    const next = divisions.findIndex((item) => item.division === wanted);
    if (next >= Math.max(0, lowest)) {
      change(divisions.at(next)?.option.key);
      setDraft(undefined);
      setDivisionProblem("");
      return;
    }
    const allowed = divisions
      .slice(Math.max(0, lowest))
      .map((item) => item.division);
    setDraft(undefined);
    setDivisionProblem(
      t("rankGoalFields.allowedDivisions", {
        defaultValue:
          "{{rank}} divisions here are {{divisions}}. We kept {{selected}}.",
        rank: group.name,
        divisions: allowed.join(", "),
        selected: entry?.option.label ?? group.name,
      }),
    );
  };
  return (
    <fieldset
      className="rank-picker"
      aria-describedby={describedBy}
      disabled={disabled}
      // Radios take no aria-invalid; the error is in the description and
      // this marks the cards (§6.3 invalid border).
      data-invalid={invalid || undefined}
    >
      <legend>{legend}</legend>
      <div className="rank-picker-cards">
        {groups.map((item, index) => {
          const checked = index === selectedGroup;
          const below = !checked && isBelow(item);
          return (
            <label
              key={item.entries[0]?.option.key ?? item.name}
              className="rank-card"
              data-checked={checked || undefined}
              data-disabled={below || undefined}
            >
              <input
                className="rank-card-input"
                type="radio"
                name={id}
                id={index === focusCard ? id : undefined}
                value={String(index)}
                checked={checked}
                disabled={below}
                aria-describedby={describedBy}
                onChange={() => {
                  if (checked) return;
                  const pick =
                    item.entries.find(
                      (candidate) =>
                        floor === undefined || candidate.index >= floor,
                    ) ?? item.entries[0];
                  change(pick?.option.key);
                }}
              />
              <RankEmblem
                source={rankArtwork(slug, item.entries[0]?.option.label ?? "")}
              />
              <span className="rank-card-name">{item.name}</span>
              {checked && (
                <Icon className="rank-card-check" name="check-circle" />
              )}
              {below && (
                <>
                  {" "}
                  <span className="rank-card-reason">
                    {t("rankGoalFields.pickHigherRank", {
                      defaultValue: "Pick a rank above your current one",
                    })}
                  </span>
                </>
              )}
            </label>
          );
        })}
      </div>
      {divisions && entry && (
        <div className="rank-division">
          <label htmlFor={divisionId}>
            {t("rankGoalFields.division", { defaultValue: "Division" })}
          </label>
          <div className="number-stepper">
            <button
              type="button"
              className="number-stepper-button"
              aria-label={t("rankGoalFields.lowerDivision", {
                defaultValue: "Lower division",
              })}
              aria-controls={divisionId}
              disabled={position <= Math.max(0, lowest)}
              onClick={() => {
                choose(position - 1);
              }}
            >
              <Icon name="minus" />
            </button>
            <input
              id={divisionId}
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={4}
              value={draft ?? entry.division}
              aria-invalid={divisionProblem ? true : undefined}
              aria-describedby={divisionProblem ? divisionError : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                  event.preventDefault();
                  choose(position + (event.key === "ArrowUp" ? 1 : -1));
                } else if (event.key === "Enter" && draft !== undefined) {
                  event.preventDefault();
                  commit(draft);
                }
              }}
              onBlur={() => {
                if (draft !== undefined) commit(draft);
              }}
            />
            <button
              type="button"
              className="number-stepper-button"
              aria-label={t("rankGoalFields.higherDivision", {
                defaultValue: "Higher division",
              })}
              aria-controls={divisionId}
              disabled={position >= divisions.length - 1}
              onClick={() => {
                choose(position + 1);
              }}
            >
              <Icon name="plus" />
            </button>
          </div>
          {divisionProblem && (
            <p id={divisionError} className="field-error">
              {divisionProblem}
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}

/** Steps the stage draws at most; longer climbs keep the same path length. */
const stageSteps = 10;

/**
 * How far a climb goes, in dashes (§11.2): one per rank level crossed, so
 * Warrior → Immortal (9) and Epic → Mythic (2) look different; a climb
 * within one level is one dash. Ranks without known art fall back to their
 * option distance, capped at the ten slots.
 */
export function stageDistance(
  slug: string,
  from: { label: string; index: number },
  to: { label: string; index: number },
) {
  const options = Math.max(0, Math.min(stageSteps, to.index - from.index));
  const start = rankArtwork(slug, from.label),
    end = rankArtwork(slug, to.label);
  if (!start || !end) return options;
  const levels = rankFamilies.indexOf(end) - rankFamilies.indexOf(start);
  return Math.max(Math.min(options, 1), Math.min(stageSteps, levels));
}

/**
 * Rank stage (DESIGN §11.2, 04 §5.2): the one dealt effect of the custom
 * boost. Two emblem plates on a CSS 3D stage joined by a jade path drawn as
 * one dash per rank level crossed (never a gradient, §15.1 item 2). It is
 * decorative: the rank cards and the estimate's live region carry the climb.
 */
export function RankStage({
  slug,
  from,
  to,
  preview = false,
}: {
  slug: string;
  from: { label: string; index: number } | undefined;
  to: { label: string; index: number } | undefined;
  /** A still example on the boosting list (04 §5.1); no hidden summary. */
  preview?: boolean;
}) {
  const { t } = useI18n("catalog");
  const steps = from && to ? stageDistance(slug, from, to) : 0;
  return (
    <>
      <div
        className="rank-stage"
        aria-hidden="true"
        data-steps={steps}
        data-preview={preview || undefined}
      >
        <span className="rank-stage-plate" data-side="current">
          <RankEmblem source={rankArtwork(slug, from?.label ?? "")} />
          <span className="rank-stage-name">
            {from?.label ??
              t("rankGoalFields.current", { defaultValue: "Current" })}
          </span>
        </span>
        {/* Ten fixed slots: steps light up by opacity and the target plate
            rides the path end by translate (§10.2: transform and opacity
            only, no layout animation). */}
        <span className="rank-stage-path">
          {Array.from({ length: stageSteps }, (_, step) => (
            <i
              key={step}
              data-on={step < steps || undefined}
              data-ghost={(steps === 0 && step < 3) || undefined}
            />
          ))}
        </span>
        <span
          className="rank-stage-plate"
          data-side="target"
          data-empty={!to || undefined}
        >
          <RankEmblem source={rankArtwork(slug, to?.label ?? "")} />
          <span className="rank-stage-name">
            {to?.label ??
              t("rankGoalFields.target", { defaultValue: "Target" })}
          </span>
        </span>
      </div>
      {/* No hidden copy of the climb: the estimate's live region says
          "From X to Y" once (04 §5.2), and the rank cards hold the values. */}
    </>
  );
}

/**
 * A representative climb for the boosting list's preview stage: the first
 * progression's lowest and highest rank options of the catalog.
 */
export function previewClimb(service: Service, config: Configuration) {
  const rule = service.rules.find((item) => item.kind === "progression");
  const field = service.fields.find(
    (item) => item.key === rule?.from && item.type === "rank",
  );
  const options = field ? optionsFor(field, config) : [];
  const first = options.at(0),
    last = options.at(-1);
  if (!first || !last || options.length < 2) return;
  return {
    from: { label: first.label, index: 0 },
    to: { label: last.label, index: options.length - 1 },
  };
}

/** Only complete visible progression pairs are grouped; no answers are inferred. */
export default function RankGoalFields({
  fields,
  service,
  config,
  values,
  slug,
  enhanced,
  renderField,
}: {
  fields: Field[];
  service: Service;
  config: Configuration;
  values: Answers;
  slug: string;
  enhanced: boolean;
  renderField: (field: Field, presentation?: FieldPresentation) => ReactNode;
}) {
  const { t } = useI18n("catalog");
  const used = new Set<string>();
  const pairs = enhanced
    ? service.rules.flatMap((rule) => {
        if (rule.kind !== "progression") return [];
        const from = fields.find(
          (field) => field.key === rule.from && field.type === "rank",
        );
        const to = fields.find(
          (field) => field.key === rule.to && field.type === "rank",
        );
        if (!from || !to || from === to) return [];
        const current = [
          from,
          ...fields.filter(
            (field) =>
              field.key === rule.from_units && field !== from && field !== to,
          ),
        ];
        const target = [
          to,
          ...fields.filter(
            (field) =>
              field.key === rule.to_units && field !== from && field !== to,
          ),
        ];
        const keys = [...current, ...target].map((field) => field.key);
        if (
          new Set(keys).size !== keys.length ||
          keys.some((key) => used.has(key))
        )
          return [];
        keys.forEach((key) => used.add(key));
        return [{ key: rule.key, current, target }];
      })
    : [];
  const other = fields.filter((field) => !used.has(field.key));
  return (
    <>
      {pairs.length > 0 && slug === "mobile-legends" && (
        <link rel="preload" as="image" href={rankSprite} />
      )}
      {pairs.map((pair) => {
        const chosen = (rank: Field | undefined) => {
          if (!rank) return undefined;
          const options = optionsFor(rank, config);
          const index = options.findIndex(
            (option) => option.key === values[rank.key],
          );
          const option = index >= 0 ? options.at(index) : undefined;
          return option ? { label: option.label, index } : undefined;
        };
        const from = chosen(pair.current[0]);
        return (
          <Fragment key={pair.key}>
            <RankStage slug={slug} from={from} to={chosen(pair.target[0])} />
            <div className="rank-goal-pair">
              {[pair.current, pair.target].map((side, index) => {
                const rank = side[0];
                if (!rank) return null;
                const title =
                  index === 0
                    ? t("rankGoalFields.currentRank", {
                        defaultValue: "Current rank",
                      })
                    : t("rankGoalFields.targetRank", {
                        defaultValue: "Target rank",
                      });
                return (
                  <section
                    key={rank.key}
                    className="rank-goal-card"
                    data-side={index === 0 ? "current" : "target"}
                    aria-label={title}
                  >
                    <div className="configuration-fields rank-goal-controls">
                      {side.map((field) => (
                        <Fragment key={field.key}>
                          {field === rank
                            ? renderField(field, {
                                kind: "rank-cards",
                                slug,
                                floor: index === 1 ? from?.index : undefined,
                              })
                            : renderField(field, { kind: "stepper" })}
                        </Fragment>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          </Fragment>
        );
      })}
      {other.length > 0 && (
        <div className="configuration-fields">
          {other.map((field) => (
            <Fragment key={field.key}>{renderField(field)}</Fragment>
          ))}
        </div>
      )}
    </>
  );
}
