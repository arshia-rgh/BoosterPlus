import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Link } from "../../portal-router";
import { useI18n } from "../../i18n/provider";
import ChoiceInput from "../../catalog/choice-input";
import {
  emptyField,
  optionsFor,
  type Answers,
  type Configuration,
  type Option,
  type Service,
} from "../../catalog/model";
import {
  ladderCheck,
  starRange,
  type LadderSide,
} from "../../catalog/rank-ladder";
import {
  RankEmblem,
  rankArtwork,
  rankFamilyGroups,
} from "../../catalog/rank-emblem";
import { customBoostPath } from "../../catalog/boost-urls";
import { allowed } from "../../catalog/climb-choice";
import { Dialog } from "../../ui/primitives/dialog";
import { NumberStepper } from "../../ui/number-stepper";
import { Icon } from "../../ui/icon";
import { useMotionReduced } from "../../ui/reduced-motion";
import { ToolField } from "../field-renderer";
import type { ClimbChoice } from "../hero-climb";
import { BoostLink, type GreyedProps, type ToolProps } from "../slot";
import type { ToolView } from "../tool-view";
import "./tool-league-of-legends.css";

/**
 * League of Legends' homepage tool (card #462, FINAL-r2 §2.2 "The ranked
 * column"). Three regions on the hero grid, in DOM and Tab order: (a) the
 * situation (one radio card per published boost service, then its queue),
 * (b) the climb (Now/Goal switch, one row per tier with its division
 * radios, the climbed stretch as a jade stroke, Current LP) or the chosen
 * service's own fields, and (c) the recap and the primary. Below 1024 the
 * column opens in a bottom sheet from From/To rows, and an aria-hidden LP
 * readout closes the hero. No estimate in v1.
 */
/** The first-view wave plays once per page load, not on each return. */
export const ascent = { played: false };

export default function LeagueOfLegendsTool({
  game,
  view: sent,
  climb,
}: ToolProps) {
  // Until #461, the loader may send MLBB's climb slice instead of the view.
  // shortcut: a one-service release redirects /boosting/<key> to /custom and
  // drops the hand-off state; gone once #461 sends the view.
  const view =
    sent ??
    (climb && {
      slug: climb.slug,
      services: [climb.service],
      config: climb.config,
    });
  // No published service: the primary is the boosting page (§2.1).
  return view?.services.length ? (
    <Ranked slug={game.slug} view={view} partial={!sent} />
  ) : (
    <BoostLink slug={game.slug} />
  );
}

/** Greyed (§2.1): the same regions, disabled, nothing selected. */
export function Greyed({ game, view, describedBy, primary }: GreyedProps) {
  const { t } = useI18n("home");
  return (
    <Ranked slug={game.slug} view={view} greyed={{ describedBy, primary }}>
      <legend className="visually-hidden">
        {t("tool.legend", {
          defaultValue: "Boosting for {{game}}",
          game: game.name,
        })}
      </legend>
    </Ranked>
  );
}

/** The service's progression, when both of its ends are rank fields. */
function climbOf(service: Service | undefined) {
  const rule = service?.rules.find((item) => item.kind === "progression");
  const rank = (key: string | undefined) =>
    service?.fields.find((field) => field.key === key && field.type === "rank");
  const from = rank(rule?.from);
  return rule && from && rank(rule.to) ? { rule, from } : undefined;
}

function Ranked({
  slug,
  view,
  partial,
  greyed,
  children,
}: {
  slug: string;
  view: ToolView | null;
  /** The climb slice only: other services exist, so link by key. */
  partial?: boolean;
  greyed?: Pick<GreyedProps, "describedBy" | "primary">;
  children?: ReactNode;
}) {
  const { t, formatNumber } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const id = useId();
  const services = view?.services ?? [];
  // Nothing published (no view, or no services): the frame of labels.
  const blank = !services.length;
  const config = (view?.config ?? { references: [] }) as Configuration;
  const [chosen, setChosen] = useState(greyed ? "" : services[0]?.key);
  const [answers, setAnswers] = useState<Answers>({});
  const [side, setSide] = useState<LadderSide>("current");
  const [sheet, setSheet] = useState<LadderSide>();
  const [announcement, setAnnouncement] = useState("");
  const reduced = useMotionReduced();
  const column = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLDivElement>(null);
  // Greyed, nothing is chosen; the column shows the first climb's tiers.
  const service =
    services.find((item) => item.key === chosen) ??
    (greyed ? services.find((item) => climbOf(item)) : undefined) ??
    services[0];
  const climb = climbOf(service ?? undefined);
  const rule = climb?.rule;
  const ends = new Set([
    rule?.from,
    rule?.to,
    rule?.from_units,
    rule?.to_units,
  ]);
  // Staff order the queue first: it stays in (a) whatever the service.
  const [queue, ...rest] = (service?.fields ?? []).filter(
    (field) => !ends.has(field.key),
  );
  const options = climb ? optionsFor(climb.from, config) : [];
  const value = (key = "") => {
    // eslint-disable-next-line security/detect-object-injection -- key is one of the service's own field keys.
    const answer = greyed ? undefined : answers[key];
    return typeof answer === "string" ? answer : undefined;
  };
  const set = (key: string, next: Answers[string] | undefined) => {
    setAnswers((previous) =>
      Object.fromEntries([
        ...Object.entries(previous).filter(([item]) => item !== key),
        ...(next === undefined || next === "" ? [] : [[key, next] as const]),
      ]),
    );
  };
  const current = value(rule?.from),
    goal = value(rule?.to);
  const at = (key: string | undefined) =>
    options.findIndex((option) => option.key === key);
  const nowIndex = at(current);
  const nowOption = nowIndex >= 0 ? options.at(nowIndex) : undefined;
  const label = (key: string | undefined) =>
    options.find((option) => option.key === key)?.label ?? "";
  const check = ladderCheck(
    options,
    { key: current, stars: undefined },
    { key: goal, stars: undefined },
    false,
    "LP",
    catalogT,
  );
  const lpField = service?.fields.find(
    (field) => field.key === rule?.from_units,
  );
  const lpRange = starRange(nowOption);
  // The rank's range, inside the field's own bounds.
  const lpMin = Math.max(lpRange?.low ?? 0, Number(lpField?.min || -Infinity));
  const lpMax = Math.min(lpRange?.high ?? 0, Number(lpField?.max || Infinity));
  const lp = value(lpField?.key);
  // Arrow keys only move the choice (`commit` false); a click, Space or
  // Enter commits it, also on the cell already chosen: the column turns to
  // Goal or the sheet closes.
  const choose = (end: LadderSide, key: string, commit: boolean) => {
    // R-052: the current rank is never a goal (its cell is aria-disabled, so
    // it keeps focus and still gets keys).
    if (!rule || (end === "goal" && key === current)) return;
    set(end === "current" ? rule.from : rule.to, key);
    // LP belongs to the Now rank; a new rank starts it empty.
    if (end === "current" && key !== current && lpField)
      set(lpField.key, undefined);
    if (!commit) return;
    // Inline, the column turns to Goal; a sheet keeps its side.
    if (end === "current" && !goal && !sheet) {
      setSide("goal");
      setAnnouncement(
        catalogT("rankLadder.editingGoal", {
          defaultValue: "Editing your goal. Pick your goal rank.",
        }),
      );
    }
    setSheet(undefined);
  };
  // "The Ascent" (§10.3, §15.15): a token's time in ms ("320ms", or ".32s"
  // as the built CSS serves it) and the page's ease-out.
  const timing = (token: string) => {
    const style = getComputedStyle(column.current ?? document.body);
    const time = style.getPropertyValue(token);
    return [
      parseFloat(time) * (time.includes("ms") ? 1 : 1000) || 0,
      style.getPropertyValue("--ease-out").trim() || "ease-out",
    ] as const;
  };
  // First view, once per page load: the tier emblems light in turn from Iron
  // up and settle back. Never greyed, never under reduced motion, and not
  // used up while the row emblems are hidden (below 1280 px).
  useEffect(() => {
    const emblems = [
      ...(column.current?.querySelectorAll(".lol-row > .rank-goal-emblem") ??
        []),
    ];
    if (
      reduced ||
      greyed ||
      ascent.played ||
      !emblems[0] ||
      getComputedStyle(emblems[0]).display === "none"
    )
      return;
    ascent.played = true;
    const [duration, easing] = timing("--dur-value");
    emblems.reverse().forEach((emblem, index) =>
      emblem.animate([{ opacity: 1, translate: "0 -3px", offset: 0.35 }], {
        delay: index * 45,
        duration,
        easing,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Once per page load (ascent.played).
  }, []);
  // A valid climb: the stroke redraws from the Now row, piece by piece, and
  // each crossed tier's emblem lights with its piece. A new climb cancels
  // the last one, so no row finishes lighting after it leaves the climb.
  useEffect(() => {
    if (reduced) return;
    const pieces = column.current?.querySelectorAll(".lol-stroke") ?? [];
    const [total, easing] = timing("--dur-value");
    const step = total / pieces.length;
    const runs = [...pieces].reverse().flatMap((piece, index) => [
      piece.animate(
        { scale: ["1 0", "1 1"] },
        {
          delay: index * step,
          duration: step,
          fill: "backwards",
          easing: index === pieces.length - 1 ? easing : "linear",
        },
      ),
      piece.nextElementSibling?.animate(
        { opacity: [0.55, 1], scale: [0.9, 1] },
        { delay: index * step, duration: total, easing, fill: "backwards" },
      ),
    ]);
    return () => {
      for (const run of runs) run?.cancel();
    };
  }, [current, goal, reduced]);
  // On a phone the readout's Goal emblem fades in on a new valid goal.
  useEffect(() => {
    if (reduced || check.state !== "valid") return;
    const [duration, easing] = timing("--dur-hover");
    readoutRef.current?.lastElementChild?.animate(
      { opacity: [0, 1], scale: [0.92, 1] },
      { duration, easing },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- A new goal only.
  }, [goal]);
  const blocked = !!climb && check.state !== "valid";
  const messageId = `${id}-message`;
  const region = (name: string) => `${name}${greyed ? " tool-greyed" : ""}`;
  const grey = greyed ? { "data-greyed": true } : {};
  const choice: ClimbChoice = {
    service: service?.key ?? "",
    answers: Object.fromEntries(
      (service?.fields ?? []).flatMap((field) => {
        // The LP shown by default (§6.3) goes with the climb.
        const answer =
          field === lpField && lpRange && answers[field.key] === undefined
            ? String(lpMin)
            : answers[field.key];
        // A typed number out of range is left out, so the configurator
        // still takes the rest.
        return (typeof answer === "string" || Array.isArray(answer)) &&
          allowed(field, answer, config)
          ? [[field.key, answer]]
          : [];
      }),
    ),
    example: false,
  };
  // DESIGN.md §8.4 (O1(e)): only Mobile Legends says "Build this climb".
  const build = t("tool.buildThisBoost", { defaultValue: "Build this boost" });
  const own = climb || rest.length > 0;
  const need = {
    ...emptyField("need"),
    type: "radio" as const,
    label: t("lolTool.need", { defaultValue: "What do you need?" }),
  };
  const regions = (
    <>
      <div className={region("lol-situation")} {...grey}>
        <ChoiceInput
          field={need}
          options={
            !blank
              ? services.map((item): Option => ({
                  key: item.key,
                  label: item.name,
                  units: 0,
                }))
              : // Nothing published: one disabled placeholder card.
                [{ key: "-", label: "—", units: 0 }]
          }
          value={greyed ? chosen : service?.key}
          change={(next) => {
            if (typeof next === "string") setChosen(next);
          }}
          id={`${id}-need`}
          label={need.label}
          describedBy={undefined}
          invalid={false}
          disabled={undefined}
          cards
        />
        {queue && (
          <ToolField
            field={queue}
            config={config}
            value={greyed ? undefined : answers[queue.key]}
            change={(next) => {
              set(queue.key, next);
            }}
          />
        )}
      </div>
      {(own || (greyed && blank)) && (
        <div className={region("lol-climb")} {...grey}>
          {(climb || blank) && (
            <>
              <fieldset className="rank-ladder-mode lol-switch">
                <legend className="visually-hidden">
                  {catalogT("rankLadder.editing", { defaultValue: "Editing" })}
                </legend>
                {(["current", "goal"] as const).map((end) => (
                  <label key={end} className="rank-ladder-mode-option">
                    <input
                      type="radio"
                      name={`${id}-side`}
                      checked={!greyed && side === end}
                      onChange={() => {
                        setSide(end);
                        setAnnouncement("");
                      }}
                    />
                    <span>
                      {end === "current"
                        ? catalogT("rankLadder.now", { defaultValue: "Now" })
                        : catalogT("rankLadder.goal", { defaultValue: "Goal" })}
                    </span>
                  </label>
                ))}
              </fieldset>
              <p
                className="visually-hidden"
                aria-live="polite"
                aria-atomic="true"
              >
                {announcement}
              </p>
              <div className="lol-inline" ref={column}>
                <Column
                  slug={slug}
                  side={side}
                  options={options}
                  current={current}
                  goal={goal}
                  choose={choose}
                  invalid={check.state === "invalid"}
                />
              </div>
              <div className="lol-ends">
                {(["current", "goal"] as const).map((end) => (
                  <button
                    key={end}
                    type="button"
                    className="rank-ladder-row"
                    aria-haspopup="dialog"
                    onClick={() => {
                      setSide(end);
                      setSheet(end);
                    }}
                  >
                    <span className="rank-ladder-row-text">
                      <span className="rank-ladder-row-label">
                        {end === "current"
                          ? catalogT("rankLadder.from", {
                              defaultValue: "From",
                            })
                          : catalogT("rankLadder.to", { defaultValue: "To" })}
                      </span>{" "}
                      <span
                        className="rank-ladder-row-value"
                        lang="en"
                        dir="auto"
                      >
                        {label(end === "current" ? current : goal) || "—"}
                      </span>
                    </span>
                    <Icon name="caret-down" size="sm" />
                  </button>
                ))}
              </div>
              {(lpField || blank) && (greyed || lpRange) && (
                <div className="catalog-input lol-lp">
                  <label htmlFor={`${id}-lp`} dir="auto">
                    <span lang={lpField ? "en" : undefined}>
                      {lpField?.label ??
                        t("lolTool.currentLp", { defaultValue: "Current LP" })}
                    </span>
                    {lpRange &&
                      ` ${t("lolTool.lpRange", {
                        defaultValue: "({{min}}–{{max}})",
                        min: formatNumber(lpMin),
                        max: formatNumber(lpMax),
                      })}`}
                  </label>
                  <NumberStepper
                    id={`${id}-lp`}
                    label={
                      lpField?.label ??
                      t("lolTool.currentLp", { defaultValue: "Current LP" })
                    }
                    // §6.3: default 0 (the range's low end).
                    value={lp ?? (lpRange ? String(lpMin) : "")}
                    min={lpMin}
                    max={lpMax}
                    change={(next) => {
                      if (lpField) set(lpField.key, next);
                    }}
                  />
                </div>
              )}
            </>
          )}
          {rest.map((field) => (
            <ToolField
              key={field.key}
              field={field}
              config={config}
              value={greyed ? undefined : answers[field.key]}
              change={(next) => {
                set(field.key, next);
              }}
            />
          ))}
        </div>
      )}
      {!greyed?.primary && (
        <div
          className={region(
            `home-hero-actions lol-actions${queue && !greyed ? " lol-beside" : ""}`,
          )}
          {...grey}
        >
          {greyed ? (
            <button
              type="button"
              className="btn"
              data-variant="primary"
              data-size="lg"
              disabled
            >
              {build}
            </button>
          ) : (
            <Link
              className="btn"
              data-variant="primary"
              data-size="lg"
              to={customBoostPath(
                slug,
                service?.key ?? "",
                partial ? [] : services,
              )}
              state={{ climbChoice: choice }}
              aria-describedby={climb ? messageId : undefined}
              aria-disabled={blocked || undefined}
              onClick={(event) => {
                if (!blocked) return;
                event.preventDefault();
                document.getElementById(messageId)?.focus();
              }}
            >
              {build}
            </Link>
          )}
          {climb && !greyed && (
            <p className="lol-recap" id={messageId} tabIndex={-1}>
              {check.state === "valid"
                ? t("lolTool.recap", {
                    defaultValue: "From {{from}} to {{to}}",
                    from: label(current),
                    to: label(goal),
                  })
                : check.message}
            </p>
          )}
        </div>
      )}
    </>
  );
  // Live, an empty ring until a rank is chosen; the blank frame shows "—"
  // (O3).
  const none = blank ? "—" : "";
  // Greyed, the phone readout shows the ladder's two ends (#548).
  const [low, high] = greyed
    ? [label(options[0]?.key), label(options.at(-1)?.key)]
    : [label(current), label(goal)];
  const readout = (climb || (greyed && blank)) && (
    <div
      className={region("lol-readout")}
      ref={readoutRef}
      aria-hidden="true"
      data-goal={goal ? true : undefined}
      data-now={current ? true : undefined}
    >
      <RankEmblem
        slug={slug}
        source={rankArtwork(slug, low)}
        name={low || none}
        fit={[high || none]}
      />
      <progress
        max={lpRange?.high ?? 1}
        value={Number(lp) <= (lpRange?.high ?? 0) ? Number(lp) || 0 : 0}
      />
      <RankEmblem
        slug={slug}
        source={rankArtwork(slug, high)}
        name={high || none}
        fit={[low || none]}
      />
    </div>
  );
  if (greyed)
    return (
      <>
        <fieldset
          className="tool-fieldset"
          disabled
          aria-describedby={greyed.describedBy}
        >
          {children}
          {regions}
        </fieldset>
        {greyed.primary && (
          <div className="home-hero-actions lol-actions">
            <Link
              className="btn"
              data-variant="primary"
              data-size="lg"
              to={greyed.primary.to}
            >
              {greyed.primary.label}
            </Link>
          </div>
        )}
        {readout}
      </>
    );
  return (
    <>
      {regions}
      {readout}
      {climb && (
        <Dialog
          open={!!sheet}
          inert={!sheet}
          returnFocus
          className="rank-sheet lol-sheet"
          title={
            side === "goal"
              ? catalogT("rankSheet.yourGoalRank", {
                  defaultValue: "Your goal rank",
                })
              : catalogT("rankSheet.yourCurrentRank", {
                  defaultValue: "Your current rank",
                })
          }
          closeLabel={catalogT("rankSheet.closeRankList", {
            defaultValue: "Close rank list",
          })}
          onClose={(event) => {
            if (!event.currentTarget.open) setSheet(undefined);
          }}
          onCancel={() => {
            setSheet(undefined);
          }}
        >
          {sheet && (
            <Column
              slug={slug}
              side={sheet}
              options={options}
              current={current}
              goal={goal}
              choose={choose}
              invalid={check.state === "invalid"}
            />
          )}
        </Dialog>
      )}
    </>
  );
}

/**
 * The ranked column: one row per tier, highest first, so the DOM (and the
 * radio group's arrow keys) run from the top rank down. Each row is the
 * tier name at the inline start and its division radios at the inline end,
 * also highest first; an apex tier is one radio, the whole row. Rows from
 * the Now tier to the Goal tier carry one stroke piece each.
 */
function Column({
  slug,
  side,
  options,
  current,
  goal,
  choose,
  invalid,
}: {
  slug: string;
  side: LadderSide;
  options: readonly Option[];
  current: string | undefined;
  goal: string | undefined;
  choose: (side: LadderSide, key: string, commit: boolean) => void;
  /** The goal is below Now (R-042): marked amber, not jade. */
  invalid?: boolean;
}) {
  const { t } = useI18n("catalog");
  const name = useId();
  // The last key was an arrow: the radio's change only moves the choice.
  const arrowed = useRef(false);
  const at = (key: string | undefined) =>
    options.findIndex((option) => option.key === key);
  const from = at(current),
    to = at(goal);
  const rows = rankFamilyGroups(options).reverse();
  return (
    <fieldset className="lol-column" data-side={side}>
      <legend className="visually-hidden">
        {side === "current"
          ? t("rankGoalFields.currentRank", { defaultValue: "Current rank" })
          : t("rankGoalFields.goalRank", { defaultValue: "Goal rank" })}
      </legend>
      {rows.length ? (
        rows.map((row) => {
          const low = row.entries[0]?.index ?? 0,
            high = row.entries.at(-1)?.index ?? 0;
          const climbed = from >= 0 && to > from && high >= from && low <= to;
          const apex = row.entries.length === 1 && !row.entries[0]?.division;
          const cells = [...row.entries]
            .reverse()
            .map(({ option, division }) => (
              <label
                key={option.key}
                className="lol-cell"
                data-end={
                  option.key === current
                    ? "current"
                    : option.key === goal
                      ? "goal"
                      : undefined
                }
                data-invalid={(invalid && option.key === goal) || undefined}
              >
                <input
                  type="radio"
                  name={name}
                  value={option.key}
                  checked={option.key === (side === "current" ? current : goal)}
                  aria-label={option.label}
                  // R-052: the current rank is never a goal target; not
                  // `disabled`, which would drop focus as Now is committed.
                  aria-disabled={
                    (side === "goal" && option.key === current) || undefined
                  }
                  // The arrow's own click comes before its keyup; any other
                  // click (also from assistive technology) commits.
                  onPointerDown={() => {
                    arrowed.current = false;
                  }}
                  onKeyUp={() => {
                    arrowed.current = false;
                  }}
                  onKeyDown={(event) => {
                    arrowed.current = event.key.startsWith("Arrow");
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    choose(side, option.key, true);
                  }}
                  // A click commits, also on the cell already chosen; the
                  // click an arrow key sends only moves the choice.
                  onClick={() => {
                    if (!arrowed.current) choose(side, option.key, true);
                  }}
                  onChange={() => {
                    choose(side, option.key, false);
                  }}
                />
                <span aria-hidden="true" lang="en" dir="auto">
                  {apex ? row.name : division}
                </span>
              </label>
            ));
          return (
            <div
              key={row.name}
              className="lol-row"
              data-apex={apex || undefined}
            >
              {climbed && <span className="lol-stroke" aria-hidden="true" />}
              <RankEmblem
                slug={slug}
                source={rankArtwork(slug, row.name)}
                name={row.name}
              />
              {!apex && (
                <span
                  className="lol-tier"
                  aria-hidden="true"
                  lang="en"
                  dir="auto"
                >
                  {row.name}
                </span>
              )}
              {apex ? cells : <span className="lol-cells">{cells}</span>}
            </div>
          );
        })
      ) : (
        // Nothing published: the frame, one disabled row of "—".
        <div className="lol-row" aria-hidden="true">
          <span className="lol-tier">—</span>
          <span className="lol-cell">—</span>
        </div>
      )}
    </fieldset>
  );
}
