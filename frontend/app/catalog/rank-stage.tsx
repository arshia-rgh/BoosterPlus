import { optionsFor, type Configuration, type Service } from "./model";
import {
  RankEmblem,
  rankArtwork,
  rankSheet,
  type RankFamilyGroup,
} from "./rank-emblem";
import "./rank-stage.css";
import { useI18n } from "../i18n/provider";

/*
 * The CSS rank stage and its helpers: the boosting list's preview poster and
 * the scenes' rank model (BT-05/BT-06 retire the stage). Kept apart from the
 * Rank Ladder so those pages never load the configurator's ladder code.
 */

/**
 * A target family card is unavailable when every one of its entries is
 * below the current rank (`floor`, the current option's catalog index).
 */
export function familyBelow(group: RankFamilyGroup, floor: number | undefined) {
  const last = group.entries.at(-1);
  return floor !== undefined && !!last && last.index < floor;
}

/**
 * "Choose this family" (§8.5): the option a family card selects, the lowest
 * entry at or above `floor`. The radio cards and the Rank Ascent's plinths
 * share this one rule; the scene never re-implements it.
 */
export function chooseFamily(
  group: RankFamilyGroup,
  floor: number | undefined,
) {
  const pick =
    group.entries.find(
      (candidate) => floor === undefined || candidate.index >= floor,
    ) ?? group.entries[0];
  return pick?.option.key;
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
  const cells = rankSheet(slug)?.cells;
  if (!start || !end || !cells) return options;
  const levels = cells.indexOf(end) - cells.indexOf(start);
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
          <RankEmblem
            slug={slug}
            source={rankArtwork(slug, from?.label ?? "")}
            name={from?.label ?? ""}
            fit={[to?.label ?? ""]}
          />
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
          <RankEmblem
            slug={slug}
            source={rankArtwork(slug, to?.label ?? "")}
            name={to?.label ?? ""}
            fit={[from?.label ?? ""]}
          />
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
