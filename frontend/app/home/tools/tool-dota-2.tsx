import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Link } from "../../portal-router";
import { useI18n } from "../../i18n/provider";
import { climbState } from "../../catalog/climb-state";
import { RankEmblem, rankArtwork } from "../../catalog/rank-emblem";
import {
  starRange,
  starWords,
  type LadderEnd,
  type LadderSide,
} from "../../catalog/rank-ladder";
import { Icon } from "../../ui/icon";
import { customBoostPath } from "../../catalog/boost-urls";
import {
  matches,
  optionsFor,
  type Answers,
  type Configuration,
  type Field,
  type Option,
  type Rule,
  type Service,
} from "../../catalog/model";
import { ToolField } from "../field-renderer";
import type { ClimbChoice } from "../hero-climb";
import type { ToolView } from "../tool-view";
import { BoostLink, type GreyedProps, type ToolProps } from "../slot";
import "./tool-dota-2.css";

/**
 * Dota 2's homepage tool, the medal board (card #461, FINAL-r2 §2.2): a
 * Now / Goal switch, a square board of medal tiles, the chosen medal's star
 * pips, a Position row when staff publish a `role` reference, the other
 * estimate-stage fields through the shared renderer, a recap line and the
 * primary. Every name, count and range comes from the published catalog;
 * a medal with no licensed emblem (O6) is its typographic stop. No estimate.
 */
export default function Dota2Tool({ game, view }: ToolProps) {
  const board = medalBoard(view);
  return board ? (
    <MedalBoard slug={game.slug} board={board} />
  ) : (
    <BoostLink slug={game.slug} />
  );
}

type Board = {
  service: Service;
  rule: Rule;
  config: ToolView["config"];
  medals: Option[];
  role: Field | undefined;
  others: Field[];
  /** The service's configurator: `/custom` only for a lone service. */
  path: string;
};

/** The first progression over two estimate-stage rank fields, with the
 * service's `role` field (Position) and its other estimate-stage fields. */
export function medalBoard(view: ToolView | null): Board | undefined {
  if (!view) return;
  for (const service of view.services) {
    const rule = service.rules.find((item) => item.kind === "progression");
    const rank = (key: string | undefined) =>
      service.fields.find(
        (field) => field.key === key && field.type === "rank",
      );
    const from = rank(rule?.from);
    // Both ends must be on the board, with medals to pick, or the hero
    // keeps its link instead.
    if (!rule || !from || !rank(rule.to)) continue;
    if (optionsFor(from, view.config).length === 0) continue;
    const ruled = new Set([rule.from, rule.to, rule.from_units, rule.to_units]);
    const rest = service.fields.filter((field) => !ruled.has(field.key));
    const role = rest.find(
      (field) =>
        (field.type === "radio" || field.type === "select") &&
        view.config.references.find((item) => item.key === field.reference)
          ?.kind === "role",
    );
    return {
      service,
      rule,
      config: view.config,
      medals: optionsFor(from, view.config),
      role,
      others: rest.filter((field) => field !== role),
      path: customBoostPath(view.slug, service.key, view.services),
    };
  }
}

function MedalBoard({ slug, board }: { slug: string; board: Board }) {
  const { t, formatNumber } = useI18n("home");
  const id = useId();
  const { service, rule, medals, role } = board;
  const [side, setSide] = useState<LadderSide>("current");
  const [answers, setAnswers] = useState<Answers>({});
  const [announcement, setAnnouncement] = useState("");
  // Bumped by a medal choice: the pips fade in (the tool's one motion),
  // once per choice, never on a Now / Goal switch.
  const [picked, setPicked] = useState(0);
  const [faded, setFaded] = useState(0);
  // Arrow keys move through a native radio group by choosing: browsing on
  // Now must not jump to Goal, so only a click or Space does. Cleared on
  // key up, so a later click still moves on.
  const arrowed = useRef(false);
  // Moving to Goal can disable or remove the focused control (a medal with
  // no stars, the current pips): focus then goes to the goal's board.
  const goalBoard = useRef<HTMLFieldSetElement>(null);
  const refocus = useRef(false);
  const messageId = `${id}-message`;
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const inputs = [...(goalBoard.current?.querySelectorAll("input") ?? [])];
    (
      inputs.find((input) => input.checked && !input.disabled) ??
      inputs.find((input) => !input.disabled) ??
      document.getElementById(messageId)
    )?.focus();
  });
  const state = climbState(
    service,
    board.config as Configuration,
    answers,
    rule,
    t,
  );
  if (!state) return null;
  const { current, goal, check, unit } = state;
  const set = (key: string, value: Answers[string] | undefined) => {
    setAnswers((previous) => {
      const next = Object.entries(previous).filter(([name]) => name !== key);
      if (value !== undefined && value !== "") next.push([key, value]);
      return Object.fromEntries(next);
    });
  };
  const units = (which: LadderSide) => {
    const key = which === "current" ? rule.from_units : rule.to_units;
    return service.fields.some((field) => field.key === key) ? key : "";
  };
  const toGoal = () => {
    setSide("goal");
    refocus.current = true;
    setAnnouncement(
      t("catalog:rankLadder.editingGoal", {
        defaultValue: "Editing your goal. Pick your goal rank.",
      }),
    );
  };
  const hasStars = (key: string | undefined, which: LadderSide = "current") =>
    !!units(which) && !!starRange(medals.find((item) => item.key === key));
  // Now is done when its medal is chosen and, if it has stars, its stars:
  // then (by click or Space, never an arrow) the tool moves to Goal.
  const choose = (which: LadderSide, key: string) => {
    set(which === "current" ? rule.from : rule.to, key);
    // A new medal starts with no stars chosen.
    if (units(which)) set(units(which), undefined);
    setPicked((count) => count + 1);
    // Moving on by itself is no new choice there: no fade on Goal. A medal
    // without pips (no stars, or the count field) has nothing to fade.
    const wide = starRange(medals.find((item) => item.key === key));
    // Nor does a choice on the side not shown (the "Set goal to" fix on Now).
    if (
      which !== side ||
      !hasStars(key, which) ||
      (wide && wide.high - wide.low >= 10)
    )
      setFaded(picked + 1);
    if (
      which === "current" &&
      side === "current" &&
      !arrowed.current &&
      !hasStars(key)
    )
      toGoal();
  };
  const fromIndex = medals.findIndex((medal) => medal.key === current.key);
  const end = side === "current" ? current : goal;
  const medal = medals.find((item) => item.key === end.key);
  const range = units(side) ? starRange(medal) : undefined;
  // Staff ranges reach 1,000,000: past a pip row, the configurator's own
  // number field, with its own typing and checks.
  const countField =
    range && range.high - range.low >= 10
      ? service.fields.find((field) => field.key === units(side))
      : undefined;
  // A typed count outside the medal's range is not its stars yet: it holds
  // the primary like missing stars, or the hand-off would drop the climb.
  const stray = (end: LadderEnd, which: LadderSide) =>
    !!answers[units(which)] && end.stars === undefined;
  const strayNow = stray(current, "current");
  const strayGoal = stray(goal, "goal");
  const blocked = check.state !== "valid" || strayNow || strayGoal;
  // "Current stars (1–5)": the pips' legend, and the line for a stray count.
  const rangeText = (
    which: LadderSide,
    span: { low: number; high: number } | undefined,
  ) => {
    const values = {
      min: formatNumber(span?.low ?? 0),
      max: formatNumber(span?.high ?? 0),
    };
    if (unit !== "stars")
      return t(
        which === "current" ? "dotaTool.currentUnits" : "dotaTool.goalUnits",
        {
          defaultValue:
            which === "current"
              ? "Current {{unit}} ({{min}}–{{max}})"
              : "Goal {{unit}} ({{min}}–{{max}})",
          // Staff text in a translated line: isolated for bidi.
          unit: `\u2068${unit}\u2069`,
          ...values,
        },
      );
    return which === "current"
      ? t("dotaTool.currentStars", {
          defaultValue: "Current stars ({{min}}–{{max}})",
          ...values,
        })
      : t("dotaTool.goalStars", {
          defaultValue: "Goal stars ({{min}}–{{max}})",
          ...values,
        });
  };
  const rangeOf = (key: string | undefined) =>
    starRange(medals.find((item) => item.key === key));
  const invalid = check.state === "invalid";
  // On Now, a medal with stars waits for them before any goal (R-042).
  // As the ladder does: only stars the climb needs hold up the primary.
  const waitingStars =
    strayNow || (!invalid && side === "current" && !!check.needsStars);
  // A goal on Now's own medal waits for its stars before it is judged
  // (on either side), while a star above Now's is left to choose.
  const ownRange = starRange(medals.find((item) => item.key === current.key));
  const waitingGoalStars =
    strayGoal ||
    (invalid &&
      goal.key === current.key &&
      goal.stars === undefined &&
      hasStars(goal.key, "goal") &&
      (ownRange?.high ?? 0) > (current.stars ?? ownRange?.low ?? 0));
  const shownInvalid = invalid && !waitingStars && !waitingGoalStars;
  // Staff names inside a translated line: isolated for bidi.
  const isolate = (text: string) => `\u2068${text}\u2069`;
  const label = (key: string | undefined) =>
    isolate(medals.find((item) => item.key === key)?.label ?? "");
  const stars = (count: number | undefined) =>
    starWords(count, unit === "stars" ? unit : isolate(unit), t, formatNumber);
  // A field the catalog shows only on a condition (`visible_when`) is
  // drawn, and handed over, only while it holds, as the configurator does.
  const shown = (field: Field) =>
    matches(field.visible_when, answers, service.fields);
  const hidden = new Set(
    service.fields.filter((field) => !shown(field)).map((field) => field.key),
  );
  const choice: ClimbChoice = {
    service: service.key,
    answers: Object.fromEntries(
      Object.entries(answers).filter(
        (entry): entry is [string, string | string[]] =>
          !hidden.has(entry[0]) &&
          (typeof entry[1] === "string" || Array.isArray(entry[1])),
      ),
    ),
    example: false,
  };
  return (
    <div className="dota-tool">
      <SideSwitch
        name={`${id}-side`}
        side={side}
        change={(next) => {
          setSide(next);
          // Cleared on Now, so the next move to Goal is announced again.
          if (next === "current") setAnnouncement("");
        }}
      />
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <Medals
        name={`${id}-medal`}
        slug={slug}
        medals={medals}
        group={goalBoard}
        legend={
          side === "current"
            ? t("catalog:rankGoalFields.currentRank", {
                defaultValue: "Current rank",
              })
            : t("catalog:rankGoalFields.goalRank", {
                defaultValue: "Goal rank",
              })
        }
        checked={end.key}
        now={current.key}
        editing={side}
        goal={goal.key}
        invalid={shownInvalid}
        // R-052: on Goal, a medal below Now (or Now itself without stars
        // to climb) is never a target.
        blocked={(index, option) => {
          if (side !== "goal" || fromIndex < 0) return false;
          if (index < fromIndex) return true;
          // Now's own medal only while the service asks goal stars and a
          // star above Now's is left.
          if (index !== fromIndex) return false;
          const range = starRange(option);
          return (
            !hasStars(option.key, "goal") ||
            (range?.high ?? 0) <= (current.stars ?? range?.low ?? 0)
          );
        }}
        keyDown={(key, checked) => {
          arrowed.current = key.startsWith("Arrow");
          // Space on the medal already chosen (reached by arrows) confirms it.
          if (
            key === " " &&
            checked &&
            side === "current" &&
            !hasStars(end.key)
          )
            toGoal();
        }}
        keyUp={() => {
          arrowed.current = false;
        }}
        change={(key) => {
          choose(side, key);
        }}
      />
      {countField ? (
        <ToolField
          key={units(side)}
          field={countField}
          config={board.config}
          value={answers[units(side)]}
          change={(value) => {
            set(units(side), value);
          }}
        />
      ) : (
        range &&
        medal && (
          <Pips
            key={`${side}-${String(picked)}`}
            name={`${id}-stars`}
            // A goal on Now's own medal climbs only above Now's stars (R-043).
            floor={
              side === "goal" && goal.key === current.key
                ? (current.stars ?? range.low)
                : undefined
            }
            legend={rangeText(side, range)}
            low={range.low}
            high={range.high}
            value={end.stars}
            format={formatNumber}
            problem={shownInvalid && side === "goal"}
            fade={picked !== faded}
            faded={() => {
              setFaded(picked);
            }}
            keyDown={(key, checked) => {
              arrowed.current = key.startsWith("Arrow");
              if (key === " " && checked && side === "current") toGoal();
            }}
            keyUp={() => {
              arrowed.current = false;
            }}
            change={(count) => {
              set(units(side), String(count));
              // The current stars finish Now.
              if (side === "current" && !arrowed.current) toGoal();
            }}
          />
        )
      )}
      {role && shown(role) && (
        <Chips
          name={`${id}-role`}
          legend={role.label}
          options={optionsFor(role, board.config)}
          value={answers[role.key]}
          change={(key) => {
            set(role.key, key);
          }}
        />
      )}
      {board.others.filter(shown).map((field) => (
        <ToolField
          key={field.key}
          field={field}
          config={board.config}
          value={answers[field.key]}
          change={(value) => {
            set(field.key, value);
          }}
        />
      ))}
      {/* R-042: the recap of a valid climb, else what is missing or the
          invalid goal with its one-press fix. Invalid values never recap. */}
      <div
        className="rank-ladder-message dota-recap"
        id={messageId}
        tabIndex={-1}
        aria-live="polite"
        data-tone={shownInvalid ? "problem" : undefined}
      >
        {shownInvalid && (
          <Icon className="rank-ladder-message-icon" name="warning-circle" />
        )}
        <span>
          {/* A stray count: the line names the medal's range (ruling, #506). */}
          {strayNow
            ? rangeText("current", rangeOf(current.key))
            : strayGoal
              ? rangeText("goal", rangeOf(goal.key))
              : waitingStars
                ? t("catalog:rankLadder.addCurrentStars", {
                    defaultValue: "Add your current stars",
                  })
                : waitingGoalStars
                  ? t("dotaTool.addGoalStars", {
                      defaultValue: "Add your goal stars",
                    })
                  : blocked
                    ? check.message
                    : t("catalog:rankGoalFields.climb", {
                        defaultValue:
                          "From {{from}}{{fromUnits}} to {{to}}{{toUnits}}.",
                        from: label(current.key),
                        fromUnits: stars(current.stars),
                        to: label(goal.key),
                        toUnits: stars(goal.stars),
                      })}
        </span>
        {shownInvalid && check.fix && (
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            onClick={() => {
              if (check.fix) choose("goal", check.fix.key);
              document.getElementById(messageId)?.focus();
            }}
          >
            {t("catalog:rankLadder.setGoalTo", {
              defaultValue: "Set goal to {{rank}}",
              rank: isolate(check.fix.label),
            })}
          </button>
        )}
      </div>
      <div className="home-hero-actions">
        {/* D1: an unfinished climb keeps the primary focusable; pressing it
            moves to the line that names what is missing. */}
        <Link
          className="btn"
          data-variant="primary"
          data-size="lg"
          to={board.path}
          state={{ climbChoice: choice }}
          aria-describedby={messageId}
          aria-disabled={blocked || undefined}
          onClick={(event) => {
            if (!blocked) return;
            event.preventDefault();
            document.getElementById(messageId)?.focus();
          }}
        >
          {t("tool.buildThisBoost", { defaultValue: "Build this boost" })}
        </Link>
      </div>
    </div>
  );
}

/** Greyed never falls back to the shared frame: the loader skips its assets. */
export const ownsGreyed = true;
/**
 * The greyed medal board (FINAL-r2 §2.1): boosting is paused or off. One
 * greyed region in a disabled fieldset described by the state line. With
 * published medals it shows their names (and the Position names), nothing
 * chosen and no pips; without, the frame of labels with "—". The live link
 * to another open service takes the actions' place, in full colour.
 */
export function Greyed({ game, view, describedBy, primary }: GreyedProps) {
  const { t } = useI18n("home");
  const id = useId();
  const board = medalBoard(view);
  // With nothing chosen, a field shown only on a condition is not drawn.
  const plain = (field: Field) =>
    !!board && matches(field.visible_when, {}, board.service.fields);
  const dash = [{ key: "", label: "—", units: 0 }];
  const none = () => undefined;
  return (
    <div className="dota-tool">
      <fieldset
        className="tool-fieldset"
        disabled
        aria-describedby={describedBy}
      >
        <legend className="visually-hidden">
          {t("tool.legend", {
            defaultValue: "Boosting for {{game}}",
            game: game.name,
          })}
        </legend>
        <div className="tool-greyed dota-region" data-greyed>
          <SideSwitch name={`${id}-side`} change={none} />
          {board ? (
            <>
              <Medals
                name={`${id}-medal`}
                slug={game.slug}
                medals={board.medals}
                legend={t("catalog:rankGoalFields.currentRank", {
                  defaultValue: "Current rank",
                })}
                change={none}
              />
              {board.role && plain(board.role) && (
                <Chips
                  name={`${id}-role`}
                  legend={board.role.label}
                  options={optionsFor(board.role, board.config)}
                  change={none}
                />
              )}
              {board.others.filter(plain).map((field) => (
                <ToolField
                  key={field.key}
                  field={field}
                  config={board.config}
                />
              ))}
            </>
          ) : (
            <>
              <Medals
                name={`${id}-medal`}
                slug={game.slug}
                medals={dash}
                legend={t("catalog:rankGoalFields.currentRank", {
                  defaultValue: "Current rank",
                })}
                change={none}
              />
              <Chips
                name={`${id}-stars`}
                legend={t("dotaTool.stars", { defaultValue: "Stars" })}
                own
                options={dash}
                change={none}
              />
              <Chips
                name={`${id}-role`}
                legend={t("dotaTool.position", { defaultValue: "Position" })}
                own
                options={dash}
                change={none}
              />
            </>
          )}
          {!primary && (
            <div className="home-hero-actions">
              <button
                type="button"
                className="btn"
                data-variant="primary"
                data-size="lg"
                disabled
              >
                {t("tool.buildThisBoost", { defaultValue: "Build this boost" })}
              </button>
            </div>
          )}
        </div>
      </fieldset>
      {primary && (
        <div className="home-hero-actions">
          <Link
            className="btn"
            data-variant="primary"
            data-size="lg"
            to={primary.to}
          >
            {primary.label}
          </Link>
        </div>
      )}
    </div>
  );
}

/** Now / Goal (§6.11 D3), the ladder's own switch. Greyed: neither chosen. */
function SideSwitch({
  name,
  side,
  change,
}: {
  name: string;
  side?: LadderSide;
  change: (side: LadderSide) => void;
}) {
  const { t } = useI18n("catalog");
  return (
    <fieldset className="tool-fieldset rank-ladder-mode">
      <legend className="sr-only">
        {t("rankLadder.editing", { defaultValue: "Editing" })}
      </legend>
      {(["current", "goal"] as const).map((item) => (
        <label key={item} className="rank-ladder-mode-option">
          <input
            type="radio"
            name={name}
            checked={side === item}
            onChange={() => {
              change(item);
            }}
          />
          <span>
            {item === "current"
              ? t("rankLadder.now", { defaultValue: "Now" })
              : t("rankLadder.goal", { defaultValue: "Goal" })}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** The board: one radio group of square medal tiles, four across. Each
 * tile is the emblem (O6) or its typographic stop, the name, and a "Now"
 * or "Goal" mark on the chosen ends. */
function Medals({
  name,
  slug,
  medals,
  legend,
  checked,
  now,
  goal,
  invalid = false,
  editing,
  blocked = () => false,
  group,
  keyDown,
  keyUp,
  change,
}: {
  name: string;
  slug: string;
  medals: readonly Option[];
  legend: string;
  checked?: string | undefined;
  now?: string | undefined;
  goal?: string | undefined;
  invalid?: boolean;
  editing?: LadderSide;
  blocked?: (index: number, option: Option) => boolean;
  group?: RefObject<HTMLFieldSetElement | null>;
  keyDown?: (key: string, checked: boolean) => void;
  keyUp?: () => void;
  change: (key: string) => void;
}) {
  const { t } = useI18n("catalog");
  const names = medals.map((medal) => medal.label);
  return (
    <fieldset className="tool-fieldset" ref={group}>
      <legend className="sr-only">{legend}</legend>
      <div className="dota-board">
        {medals.map((medal, index) => {
          const off = blocked(index, medal);
          const isGoal = medal.key === goal;
          const isNow = medal.key === now;
          const showsNow = !isGoal || (isNow && editing === "current");
          const art = medal.key ? rankArtwork(slug, medal.label) : undefined;
          return (
            <label
              key={medal.key}
              className="dota-tile"
              data-now={isNow || undefined}
              data-goal={isGoal || undefined}
              data-invalid={(isGoal && invalid) || undefined}
              data-blocked={off || undefined}
              data-art={art ? true : undefined}
            >
              <input
                className="sr-only"
                type="radio"
                name={name}
                checked={medal.key === checked}
                disabled={off}
                onKeyDown={(event) =>
                  keyDown?.(event.key, event.currentTarget.checked)
                }
                onKeyUp={keyUp}
                onChange={() => {
                  change(medal.key);
                }}
              />
              {/* O6: the game's own medal art when it is approved; until
                  then the name alone, once (a stop would repeat it). */}
              {art && (
                <RankEmblem
                  slug={slug}
                  source={art}
                  name={medal.label}
                  fit={names}
                />
              )}
              <span className="dota-tile-name" lang="en" dir="auto">
                {medal.label}
              </span>
              {(isNow || isGoal) && (
                <span
                  className="dota-tile-mark"
                  data-now={showsNow || undefined}
                >
                  {/* One medal for both ends: the label names the side
                      being edited. */}
                  {!showsNow
                    ? t("rankLadder.goal", { defaultValue: "Goal" })
                    : t("rankLadder.now", { defaultValue: "Now" })}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The chosen medal's stars as a radio group of pips, filled up to the
 * chosen count. They fade in when a medal is chosen (--dur-value, instant
 * under reduced motion, which zeroes the token). */
function Pips({
  name,
  legend,
  low,
  high,
  value,
  format,
  problem,
  floor,
  fade,
  faded,
  keyDown,
  keyUp,
  change,
}: {
  name: string;
  legend: string;
  low: number;
  high: number;
  value: number | undefined;
  format: (count: number) => string;
  /** The goal is invalid: its stars are marked, not accepted. */
  problem: boolean;
  /** Counts at or below this are no choice (a goal on Now's medal). */
  floor?: number | undefined;
  /** A medal was just chosen: fade in once, then say so. */
  fade: boolean;
  faded: () => void;
  keyDown: (key: string, checked: boolean) => void;
  keyUp: () => void;
  change: (count: number) => void;
}) {
  // The pips fade, never the legend's text (§10.2, §10.3).
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!fade) return;
    faded();
    if (typeof node?.animate !== "function") return;
    const style = getComputedStyle(node);
    const time = style.getPropertyValue("--dur-value").trim();
    const duration = (parseFloat(time) || 0) * (time.endsWith("ms") ? 1 : 1000);
    // Reduced motion makes the token 0.01ms: show the pips without a frame at 0.
    if (duration < 1) return;
    node.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration,
      easing: style.getPropertyValue("--ease-out").trim() || "ease-out",
    });
    // Only on mount: the parent keys the pips by side and choice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const counts = Array.from(
    { length: high - low + 1 },
    (_, index) => low + index,
  );
  return (
    <fieldset
      className="tool-fieldset dota-pips"
      data-tone={problem ? "problem" : undefined}
    >
      <legend>{legend}</legend>
      <div className="dota-pips-row" ref={root}>
        {counts.map((count) => (
          <label
            key={count}
            className="dota-pip"
            // A 0 pip (a range from 0) is "none": never filled, ringed when chosen.
            data-filled={
              (value !== undefined && count >= 1 && count <= value) || undefined
            }
            data-none={count === 0 || undefined}
            data-chosen={value === count || undefined}
          >
            <input
              className="sr-only"
              type="radio"
              name={name}
              checked={value === count}
              disabled={floor !== undefined && count <= floor}
              onKeyDown={(event) => {
                keyDown(event.key, event.currentTarget.checked);
              }}
              onKeyUp={keyUp}
              onChange={() => {
                change(count);
              }}
            />
            <span className="dota-pip-mark" aria-hidden="true" />
            <span className="sr-only">{format(count)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A radio row of chips: Position, or a greyed frame's "—". */
function Chips({
  name,
  legend,
  options,
  value,
  own = false,
  change,
}: {
  name: string;
  legend: ReactNode;
  options: readonly Option[];
  value?: Answers[string] | undefined;
  /** The legend is a PLAYORA string, not a staff-written catalog label. */
  own?: boolean;
  change: (key: string) => void;
}) {
  // Staff labels are English catalog text (as in the shared renderer).
  const staff = own ? {} : ({ lang: "en", dir: "auto" } as const);
  return (
    <fieldset className="tool-fieldset dota-chips">
      <legend {...staff}>{legend}</legend>
      <div className="dota-chips-row">
        {options.map((option) => (
          <label key={option.key} className="dota-chip">
            <input
              className="sr-only"
              type="radio"
              name={name}
              checked={value === option.key}
              onChange={() => {
                change(option.key);
              }}
            />
            <span {...(option.key ? staff : {})}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
