import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import { createTranslator, type Translator } from "../i18n/runtime";
import { useFirstView, type FirstView } from "../ui/first-view";
import { MedallionSlot } from "./medallion-slot";
import { familyTier } from "../home/climb-families";
import type { Option } from "./model";
import {
  RankEmblem,
  rankArtwork,
  rankFamily,
  rankFamilyGroups,
  longRankName,
  tileRankName,
  type RankFamilyGroup,
} from "./rank-emblem";
import { RankSheet } from "./rank-sheet";
import "./rank-ladder.css";
// A's motion layer must follow the static styles (handoff H-BT03-1, item 4).
import "./rank-ladder.motion.css";

/**
 * The Rank Ladder (register R-041 to R-059, plan BT-03): one horizontal 2D
 * ladder of the game's rank families that is the picker itself. No drag, no
 * camera and no painted stage. It holds no answers: the configuration form
 * owns them and the ladder reports a chosen option key through `change`.
 */
export type LadderSide = "current" | "goal";
export type LadderState = "empty" | "incomplete" | "invalid" | "valid";

export type LadderEnd = {
  /** The chosen option key, if any. */
  key: string | undefined;
  /** A whole star count inside the option's range; invalid input is undefined. */
  stars: number | undefined;
};

export type LadderCheck = {
  state: LadderState;
  /** The waiting or problem line ("" when the climb is complete). */
  message: string;
  /** The one-press fix for an invalid goal: the option just above current. */
  fix?: Option | undefined;
  /** The current stars are required and still empty (PR-3). */
  needsStars?: boolean | undefined;
};

/** The star range the catalog gives an option, or undefined without stars. */
export function starRange(option: Option | undefined) {
  if (!option || option.units < 1) return undefined;
  const low = option.unit_start ?? 0;
  return {
    low,
    high: low + option.units - (option.unit_start === undefined ? 0 : 1),
  };
}

const english = createTranslator("en", undefined, "catalog");

export function starWords(
  stars: number | undefined,
  unit: string,
  t: Translator = english,
  format: (count: number) => string = String,
) {
  if (stars === undefined) return "";
  if (unit !== "stars") return `, ${format(stars)} ${unit}`;
  return t("catalog:rankGoalFields.starSuffix", {
    defaultValue: ", {{count}} stars",
    defaultValue_one: ", {{count}} star",
    count: stars,
  });
}

/** "Epic V ★0": the visible short form of one end. */
export function endText(option: Option | undefined, stars: number | undefined) {
  if (!option) return "";
  return stars === undefined
    ? option.label
    : `${option.label} ★${String(stars)}`;
}

/**
 * Whether the answers make a climb (R-042 to R-044, plan §9.2 PR-3). A goal
 * at or below the current rank is kept but invalid; a same-rank goal counts
 * only when its stars are above the current stars. `needsStars` says the
 * current side has a required stars field, which starts empty.
 */
export function ladderCheck(
  options: readonly Option[],
  current: LadderEnd,
  goal: LadderEnd,
  needsStars: boolean,
  unit = "stars",
  t: Translator = english,
): LadderCheck {
  const from = options.findIndex((option) => option.key === current.key);
  const to = options.findIndex((option) => option.key === goal.key);
  const fromOption = from >= 0 ? options.at(from) : undefined;
  if (!fromOption)
    return {
      state: "empty",
      message: t("catalog:rankLadder.pickCurrentRank", {
        defaultValue: "Pick your current rank",
      }),
    };
  const range = starRange(fromOption);
  const waiting =
    needsStars && range && current.stars === undefined
      ? t("catalog:rankLadder.addCurrentStars", {
          defaultValue: "Add your current stars",
        })
      : "";
  const needs = waiting ? { needsStars: true } : {};
  if (to < 0)
    return {
      state: "incomplete",
      message: t("catalog:rankLadder.nowPickGoalRank", {
        defaultValue: "Now pick your goal rank",
      }),
      ...needs,
    };
  const same = to === from;
  const below =
    to < from ||
    (same &&
      (goal.stars === undefined ||
        (current.stars !== undefined
          ? goal.stars <= current.stars
          : goal.stars <= (range?.low ?? 0))));
  if (below) {
    // The staff rank name is bidi-isolated, so the star words around it
    // keep their order in a right-to-left line.
    const rank = `\u2068${fromOption.label}\u2069`;
    const above =
      same && current.stars !== undefined
        ? `${rank}${starWords(current.stars, unit, t)}`
        : rank;
    return {
      state: "invalid",
      message: t("catalog:rankLadder.goalMustBeAbove", {
        defaultValue: "Your goal must be above {{rank}}",
        rank: above,
      }),
      fix: options.at(from + 1),
      ...needs,
    };
  }
  if (waiting) return { state: "incomplete", message: waiting, ...needs };
  return { state: "valid", message: "" };
}

type Stop = {
  group: RankFamilyGroup;
  /** The game's rank art, if licensed (O6). */
  art: string | undefined;
  /** Mobile Legends only: the coin's family (coins stay MLBB-only). */
  family: ReturnType<typeof rankFamily>;
};

/** Where a family's group sits among the stops, for an option key. */
function stopOf(stops: readonly Stop[], key: string | undefined) {
  if (key === undefined) return -1;
  return stops.findIndex((stop) =>
    stop.group.entries.some((entry) => entry.option.key === key),
  );
}

/**
 * The option a goal stop selects: the lowest entry above the current rank,
 * or the current rank itself when it has stars to climb (a stars-only
 * climb). Never the current rank otherwise (R-052).
 */
export function goalChoice(group: RankFamilyGroup, from: number) {
  if (from < 0) return group.entries[0];
  return (
    group.entries.find((entry) => entry.index > from) ??
    group.entries.find(
      (entry) =>
        entry.index === from && (starRange(entry.option)?.high ?? 0) > 0,
    )
  );
}

/** What each side shows under the ladder: its division stepper and stars. */
export type LadderControls = Partial<Record<LadderSide, ReactNode>>;

/**
 * Sets custom properties through the CSSOM. The production policy is
 * `style-src 'self'`, which blocks a server-rendered style attribute, and
 * hydration would not apply it again (the RANKCSP237 lesson).
 */
function useCssVars(
  ref: RefObject<HTMLElement | null>,
  vars: Record<string, number>,
) {
  const text = JSON.stringify(vars);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    for (const [name, value] of Object.entries(
      JSON.parse(text) as Record<string, number>,
    ))
      element.style.setProperty(name, String(value));
  }, [ref, text]);
}

/** Calls back when any `disabled` attribute changes around the ladder. */
function subscribeDisabled(node: HTMLElement | null, notify: () => void) {
  const scope = node?.closest("form") ?? node?.ownerDocument;
  if (!scope) return () => undefined;
  const observer = new MutationObserver(notify);
  observer.observe(scope, {
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled"],
  });
  return () => {
    observer.disconnect();
  };
}

const fillOf = (view: FirstView) =>
  view === "pending" ? "pending" : view === "now" ? "initial" : "change";

export default function RankLadder({
  slug,
  options,
  current,
  goal,
  check,
  change,
  unit = "stars",
  messageId,
  problem,
  controls,
  firstFill = true,
  medallions = false,
  disabled = false,
  preview,
  tiles = false,
}: {
  slug: string;
  options: readonly Option[];
  current: LadderEnd;
  goal: LadderEnd;
  check: LadderCheck;
  /** Omitted for a read-only ladder (no stops are controls). */
  change?: ((side: LadderSide, key: string) => void) | undefined;
  unit?: string;
  /** The message line's id: Continue describes itself with it (D1). */
  messageId: string;
  /** A checked problem with a rank answer (the server's or Continue's). */
  problem?: string | undefined;
  controls?: LadderControls | undefined;
  /**
   * Interface I-5: false draws a restored climb's fill at once, with no
   * first fill. The order record passes the completed moment's `play`, so a
   * completed boost fills once in this browser and never again.
   */
  firstFill?: boolean | undefined;
  /**
   * Owner OA-2 (H-BT10b-3): the endpoint coins, opted in only by the home
   * hero, the configurator and the package page. The order record, the hub
   * and staff ladders never draw them.
   */
  medallions?: boolean | undefined;
  /**
   * D10: no control changes the climb (a paused service, a busy form). A
   * ladder inside a disabled fieldset is disabled too: its stations are
   * divs, which a disabled fieldset does not disable by itself.
   */
  disabled?: boolean | undefined;
  /**
   * The home pair's preview (owner, 4 December 2026): called with the option
   * a click on a stop would choose once the pointer rests on it (80 ms) or
   * focus reaches it, and with undefined when that ends, when the stop is
   * off, and on any choice. The track itself never changes on a preview.
   */
  preview?: ((side: LadderSide, key: string | undefined) => void) | undefined;
  /**
   * The canvas Configurator's tiles (DESIGN §6.11): one tinted tile per
   * family at every width (10 / 5 / 2 columns), a hint beside Now / Goal,
   * and Now / Goal tags; no phone rows or rank sheet.
   */
  tiles?: boolean | undefined;
}) {
  const { t } = useI18n("catalog");
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const attach = useCallback((element: HTMLDivElement | null) => {
    root.current = element;
    setNode(element);
  }, []);
  const fieldsetOff = () => !!root.current?.closest("fieldset:disabled");
  // The fieldset is the parent's: watched as an outside store.
  const subscribe = useCallback(
    (notify: () => void) => subscribeDisabled(node, notify),
    [node],
  );
  const inDisabled = useSyncExternalStore(
    subscribe,
    () => !!node?.closest("fieldset:disabled"),
    () => false,
  );
  const locked = disabled || inDisabled;
  // Checked again when acted on, so a stale render never lets a change in.
  const lockedNow = () => disabled || fieldsetOff();
  const stops: Stop[] = rankFamilyGroups(options).map((group) => {
    const label = group.entries[0]?.option.label ?? "";
    return {
      group,
      art: rankArtwork(slug, label),
      family: rankFamily(slug, label),
    };
  });
  // shortcut: the families of this service's stops, not the whole catalog's
  // (rankTier); they differ only for a service covering part of the ranks,
  // so pass catalogFamilies down if such a game is added.
  const families = [
    ...new Set(stops.flatMap((stop) => (stop.family ? [stop.family] : []))),
  ];
  const stopNames = stops.map((stop) => stop.group.name);
  const fromIndex = options.findIndex((option) => option.key === current.key);
  const fromOption = fromIndex >= 0 ? options.at(fromIndex) : undefined;
  const goalOption = options.find((option) => option.key === goal.key);
  const fromStop = stopOf(stops, current.key);
  const toStop = stopOf(stops, goal.key);
  const sameStop = fromStop >= 0 && fromStop === toStop;
  const [mode, setMode] = useState<LadderSide>("current");
  const [announcement, setAnnouncement] = useState("");
  // The ranks make a climb even while the required current stars are still
  // empty (PR-3): a home hand-off arrives that way and still gets its fill.
  const climbs =
    check.state === "valid" ||
    (check.state === "incomplete" && goal.key !== undefined);
  // A restored climb fills once on first view; a climb built here does not
  // replay the first fill (later changes take --dur-value).
  const [restored] = useState(() => climbs);
  const first = restored && firstFill;
  const view = useFirstView(root, first && climbs);
  // A read-only ladder told not to fill (the order record, I-5) is "still":
  // no transition, so a moment withdrawn while pending never grows back.
  const fill = !climbs
    ? "none"
    : first
      ? fillOf(view)
      : !change && !firstFill
        ? "still"
        : "change";
  const shownProblem =
    problem || (check.state === "invalid" ? check.message : "");

  const disabledFor = (side: LadderSide, index: number) => {
    const stop = stops.at(index);
    if (!stop || side === "current") return false;
    return fromIndex >= 0 && !goalChoice(stop.group, fromIndex);
  };
  const choose = (side: LadderSide, index: number) => {
    const stop = stops.at(index);
    if (!change || !stop || lockedNow()) return;
    if (side === "current") {
      if (index !== fromStop) {
        const first = stop.group.entries[0];
        if (first) change("current", first.option.key);
      }
      if (mode === "current") {
        setMode("goal");
        setAnnouncement(
          t("catalog:rankLadder.editingGoal", {
            defaultValue: "Editing your goal. Pick your goal rank.",
          }),
        );
      }
      return;
    }
    if (index === toStop) return;
    const pick = goalChoice(stop.group, fromIndex);
    if (pick) change("goal", pick.option.key);
  };

  const previewTimer = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(previewTimer.current);
    },
    [],
  );
  const show = (index: number | undefined, wait: number) => {
    if (!preview) return;
    window.clearTimeout(previewTimer.current);
    const stop = index === undefined ? undefined : stops.at(index);
    const key =
      !stop || lockedNow()
        ? undefined
        : mode === "current"
          ? stop.group.entries[0]?.option.key
          : goalChoice(stop.group, fromIndex)?.option.key;
    previewTimer.current = window.setTimeout(() => {
      preview(mode, key);
    }, wait);
  };

  const selected = mode === "current" ? fromStop : toStop;
  const [focusStop, setFocusStop] = useState<number>();
  const firstOpen = stops.findIndex((_, index) => !disabledFor(mode, index));
  const tabStop =
    focusStop ?? (selected >= 0 ? selected : Math.max(0, firstOpen));
  const stopRefs = useRef(new Map<number, HTMLDivElement>());
  const moveTo = (index: number) => {
    const next = Math.max(0, Math.min(stops.length - 1, index));
    setFocusStop(next);
    stopRefs.current.get(next)?.focus();
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    if (lockedNow()) return;
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (step) {
      event.preventDefault();
      moveTo(index + step);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      moveTo(event.key === "Home" ? 0 : stops.length - 1);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!disabledFor(mode, index)) choose(mode, index);
    }
  };

  // The endpoint boxes the optional medallions draw into (interface I-1).
  const currentBox = useRef<HTMLSpanElement>(null);
  const goalBox = useRef<HTMLSpanElement>(null);
  // The read-only From and To rows' boxes (the package page's endpoints).
  const currentRowBox = useRef<HTMLSpanElement>(null);
  const goalRowBox = useRef<HTMLSpanElement>(null);
  const boxFor = (
    index: number,
  ): RefObject<HTMLSpanElement | null> | undefined =>
    index === toStop ? goalBox : index === fromStop ? currentBox : undefined;

  // The closing sheet still paints the side that was opened.
  const [sheetSide, setSheetSide] = useState<LadderSide>("current");
  const [sheetOpen, setSheetOpen] = useState(false);

  useCssVars(root, {
    "--ladder-stops": stops.length,
    "--ladder-from": Math.max(0, fromStop),
    "--ladder-to": Math.max(0, toStop),
  });
  const notChosen = t("catalog:rankLadder.notChosen", {
    defaultValue: "not chosen",
  });
  const currentName = t("catalog:rankLadder.currentName", {
    defaultValue: "Current: {{rank}}{{stars}}",
    rank: fromOption?.label ?? notChosen,
    stars: starWords(current.stars, unit, t),
  });
  const goalName = t("catalog:rankLadder.goalName", {
    defaultValue: "Goal: {{rank}}{{stars}}",
    rank: goalOption?.label ?? notChosen,
    stars: starWords(goal.stars, unit, t),
  });
  const range = sameStop ? starRange(goalOption) : undefined;
  const divisions = sameStop ? (stops.at(fromStop)?.group.entries ?? []) : [];
  const readOnly = !change;
  const fix = !readOnly && check.state === "invalid" ? check.fix : undefined;
  const sides = (["current", "goal"] as const).flatMap((side) => {
    const node = side === "current" ? controls?.current : controls?.goal;
    return node ? [{ side, node }] : [];
  });

  const rails = (
    <>
      <span className="rank-ladder-line" />
      <span className="rank-ladder-fill" />
      {check.state === "invalid" && !sameStop && (
        <span className="rank-ladder-invalid" />
      )}
    </>
  );

  return (
    <div
      ref={attach}
      className="rank-ladder"
      data-ladder-state={check.state}
      data-fill={fill}
      data-same={sameStop || undefined}
      data-read-only={readOnly || undefined}
      data-disabled={(!readOnly && locked) || undefined}
      data-layout={tiles ? "tiles" : undefined}
    >
      {!readOnly && (
        <div className="rank-ladder-head">
          <fieldset className="rank-ladder-mode" disabled={locked}>
            <legend className="sr-only">
              {t("catalog:rankLadder.editing", { defaultValue: "Editing" })}
            </legend>
            {(["current", "goal"] as const).map((side) => (
              <label key={side} className="rank-ladder-mode-option">
                <input
                  type="radio"
                  name={`${id}-mode`}
                  value={side}
                  checked={mode === side}
                  onChange={() => {
                    setMode(side);
                    setFocusStop(undefined);
                    show(undefined, 0);
                  }}
                />
                <span>
                  {side === "current"
                    ? t("catalog:rankLadder.now", { defaultValue: "Now" })
                    : t("catalog:rankLadder.goal", { defaultValue: "Goal" })}
                </span>
              </label>
            ))}
          </fieldset>
          {tiles && (
            // Not live: the message line below already speaks the step.
            <span className="rank-ladder-hint">
              {mode === "current"
                ? t("configurator.tapNow", {
                    defaultValue: "Tap your current rank.",
                  })
                : t("configurator.tapGoal", {
                    defaultValue: "Tap the rank you want to reach.",
                  })}
            </span>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>

      <div className="rank-ladder-board">
        <div
          className="rank-ladder-track"
          role={readOnly ? "group" : "listbox"}
          aria-label={
            readOnly
              ? t("catalog:rankLadder.climb", { defaultValue: "Climb" })
              : mode === "current"
                ? t("catalog:rankGoalFields.currentRank", {
                    defaultValue: "Current rank",
                  })
                : t("catalog:rankGoalFields.goalRank", {
                    defaultValue: "Goal rank",
                  })
          }
          aria-describedby={readOnly ? undefined : messageId}
        >
          <span className="rank-ladder-rail" aria-hidden="true">
            {rails}
          </span>
          {stops.map((stop, index) => {
            const end =
              index === fromStop && index === toStop
                ? "both"
                : index === fromStop
                  ? "current"
                  : index === toStop
                    ? "goal"
                    : undefined;
            const off = !readOnly && disabledFor(mode, index);
            const box = boxFor(index);
            const between = climbs && index > fromStop && index < toStop;
            return (
              <div
                key={stop.group.entries[0]?.option.key ?? stop.group.name}
                ref={(node) => {
                  if (node) stopRefs.current.set(index, node);
                  else stopRefs.current.delete(index);
                }}
                id={`${id}-stop-${String(index)}`}
                className="rank-ladder-stop"
                role={readOnly ? undefined : "option"}
                aria-label={readOnly ? undefined : stop.group.name}
                aria-selected={readOnly ? undefined : index === selected}
                aria-disabled={off || (!readOnly && locked) || undefined}
                tabIndex={
                  readOnly ? undefined : !locked && index === tabStop ? 0 : -1
                }
                data-end={end}
                // The tile's tint: the families in six steps (§6.11).
                data-tier={familyTier(stop.family, families)}
                data-between={between || undefined}
                // An endpoint is never drawn dimmed (an invalid goal keeps
                // its place and its amber ring), though it stays unavailable.
                data-off={(off && !end) || undefined}
                onClick={
                  readOnly
                    ? undefined
                    : () => {
                        if (lockedNow()) return;
                        setFocusStop(index);
                        if (!off) choose(mode, index);
                        show(undefined, 0);
                      }
                }
                // A resting mouse (80 ms) or focus previews; a moving one
                // does not flicker (the leave waits 120 ms for the next stop).
                onPointerEnter={
                  readOnly || !preview
                    ? undefined
                    : (event) => {
                        if (event.pointerType === "mouse") show(index, 80);
                      }
                }
                onPointerLeave={
                  readOnly || !preview
                    ? undefined
                    : (event) => {
                        if (event.pointerType === "mouse") show(undefined, 120);
                      }
                }
                onFocus={
                  readOnly || !preview
                    ? undefined
                    : () => {
                        show(index, 0);
                      }
                }
                onBlur={
                  readOnly || !preview
                    ? undefined
                    : () => {
                        show(undefined, 0);
                      }
                }
                onKeyDown={
                  readOnly
                    ? undefined
                    : (event) => {
                        keys(event, index);
                      }
                }
              >
                <span
                  className="rank-ladder-emblem"
                  ref={box}
                  data-ring={end}
                  data-invalid={
                    (check.state === "invalid" && end && end !== "current") ||
                    undefined
                  }
                >
                  <RankEmblem
                    slug={slug}
                    source={stop.art}
                    name={stop.group.name}
                    fit={stopNames}
                  />
                  {box && stop.family && medallions && (
                    <MedallionSlot
                      endpoint={box === goalBox ? "goal" : "current"}
                      family={stop.family}
                      box={box}
                    />
                  )}
                </span>
                <span
                  className="rank-ladder-name"
                  // Staff write rank names in English (hyphenation, §15.17 #9).
                  lang="en"
                  data-long={longRankName(stop.group.name) || undefined}
                >
                  {tiles ? tileRankName(stop.group.name) : stop.group.name}
                </span>
                {end === "both" && divisions.length > 1 && (
                  <span className="rank-ladder-ticks" aria-hidden="true">
                    {divisions.map((entry) => (
                      <i
                        key={entry.option.key}
                        data-on={
                          // Filled once the ranks make a climb, even while
                          // the current stars are still empty (PR-2).
                          (climbs &&
                            entry.index >= fromIndex &&
                            entry.index <=
                              options.findIndex((o) => o.key === goal.key)) ||
                          undefined
                        }
                      />
                    ))}
                  </span>
                )}
                {end === "both" && divisions.length <= 1 && range && (
                  <StarsBar
                    share={
                      check.state === "valid" &&
                      goal.stars !== undefined &&
                      current.stars !== undefined
                        ? (goal.stars - current.stars) /
                          Math.max(1, range.high - range.low)
                        : 0
                    }
                  />
                )}
                {end && tiles && (
                  <span className="rank-ladder-tag" aria-hidden="true">
                    {end === "both"
                      ? t("ui:format.rankRoute", {
                          defaultValue: "{{from}} → {{to}}",
                          from: t("catalog:rankLadder.now", {
                            defaultValue: "Now",
                          }),
                          to: t("catalog:rankLadder.goal", {
                            defaultValue: "Goal",
                          }),
                        })
                      : end === "current"
                        ? t("catalog:rankLadder.now", { defaultValue: "Now" })
                        : t("catalog:rankLadder.goal", {
                            defaultValue: "Goal",
                          })}
                  </span>
                )}
                {end && !tiles && (
                  <span
                    className="rank-ladder-end"
                    data-edge={
                      end !== "both"
                        ? undefined
                        : index < 2
                          ? "start"
                          : index > stops.length - 3
                            ? "end"
                            : undefined
                    }
                    aria-hidden="true"
                  >
                    {end === "both"
                      ? t("ui:format.rankRoute", {
                          defaultValue: "{{from}} → {{to}}",
                          from: endText(fromOption, current.stars),
                          to: endText(goalOption, goal.stars),
                        })
                      : endText(
                          end === "current" ? fromOption : goalOption,
                          end === "current" ? current.stars : goal.stars,
                        )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {/* The ends as text for screen readers (R-049); the stops carry the
            same words visibly. */}
        <ul
          className="sr-only"
          aria-label={t("catalog:rankLadder.yourClimb", {
            defaultValue: "Your climb",
          })}
        >
          {fromOption && <li>{currentName}</li>}
          {goalOption && <li>{goalName}</li>}
        </ul>
      </div>

      {/* Phones, read-only (R-063): the two endpoints as plain From and To
          rows, with the mini track; nothing to open or change. */}
      {readOnly && !tiles && (fromStop >= 0 || toStop >= 0) && (
        <div className="rank-ladder-phone" data-read-only>
          {(["current", "goal"] as const).map((side) => {
            const option = side === "current" ? fromOption : goalOption;
            const family = stops.at(
              side === "current" ? fromStop : toStop,
            )?.family;
            const stars = side === "current" ? current.stars : goal.stars;
            const index = side === "current" ? fromStop : toStop;
            if (index < 0) return null;
            return (
              <div key={side} className="rank-ladder-row" data-side={side}>
                {/* The endpoint box (I-1): its direct child is the emblem,
                    the coin draws inside it. */}
                <span
                  className="rank-ladder-row-emblem"
                  ref={side === "current" ? currentRowBox : goalRowBox}
                >
                  <RankEmblem
                    slug={slug}
                    source={stops.at(index)?.art}
                    name={stops.at(index)?.group.name ?? ""}
                    fit={stopNames}
                  />
                  {medallions && family && (
                    <MedallionSlot
                      endpoint={side}
                      family={family}
                      box={side === "current" ? currentRowBox : goalRowBox}
                    />
                  )}
                </span>
                <span className="rank-ladder-row-text">
                  <span className="rank-ladder-row-label">
                    {side === "current"
                      ? t("catalog:rankLadder.from", { defaultValue: "From" })
                      : t("catalog:rankLadder.to", { defaultValue: "To" })}
                  </span>
                  <span className="rank-ladder-row-value">
                    {endText(option, stars)}
                  </span>
                </span>
              </div>
            );
          })}
          <span className="rank-ladder-mini" aria-hidden="true">
            <span className="rank-ladder-rail">{rails}</span>
          </span>
        </div>
      )}
      {!readOnly && !tiles && (
        <div className="rank-ladder-phone">
          {(["current", "goal"] as const).map((side) => {
            const option = side === "current" ? fromOption : goalOption;
            const stars = side === "current" ? current.stars : goal.stars;
            const index = side === "current" ? fromStop : toStop;
            const waiting = side === "current" && !!check.needsStars;
            return (
              <button
                key={side}
                type="button"
                className="rank-ladder-row"
                aria-haspopup="dialog"
                disabled={locked}
                data-side={side}
                onClick={() => {
                  setSheetSide(side);
                  setSheetOpen(true);
                }}
              >
                {index >= 0 ? (
                  <RankEmblem
                    slug={slug}
                    source={stops.at(index)?.art}
                    name={stops.at(index)?.group.name ?? ""}
                    fit={stopNames}
                  />
                ) : (
                  // R-059: no rank is shown before one is chosen.
                  <span className="rank-ladder-row-empty" aria-hidden="true" />
                )}
                <span className="rank-ladder-row-text">
                  <span className="rank-ladder-row-label">
                    {side === "current"
                      ? t("catalog:rankLadder.from", { defaultValue: "From" })
                      : t("catalog:rankLadder.to", { defaultValue: "To" })}
                  </span>
                  <span className="rank-ladder-row-value">
                    {waiting
                      ? t("catalog:rankLadder.addStarsFor", {
                          defaultValue: "{{rank}} · Add your current stars",
                          rank: option?.label ?? "",
                        })
                      : option
                        ? endText(option, stars)
                        : side === "current"
                          ? t("catalog:rankGoalFields.chooseCurrentRank", {
                              defaultValue: "Choose your current rank",
                            })
                          : t("catalog:rankGoalFields.chooseGoalRank", {
                              defaultValue: "Choose your goal rank",
                            })}
                  </span>
                </span>
                <Icon name="caret-down" size="sm" />
              </button>
            );
          })}
          <span className="rank-ladder-mini" aria-hidden="true">
            <span className="rank-ladder-rail">{rails}</span>
          </span>
          {/* Mounted once and opened by state, like every Dialog here: a
              dialog mounted at the click is closed again by React's
              development double effect, whose queued close event wins. */}
          <RankSheet
            slug={slug}
            open={sheetOpen}
            side={sheetSide}
            stops={stops}
            selected={sheetSide === "goal" ? toStop : fromStop}
            disabled={(index) => disabledFor(sheetSide, index)}
            choose={(index) => {
              choose(sheetSide, index);
              setSheetOpen(false);
            }}
            close={() => {
              setSheetOpen(false);
            }}
          />
        </div>
      )}

      {!readOnly && (
        <div
          className="rank-ladder-message"
          id={messageId}
          tabIndex={-1}
          // The line announces itself (once, politely); the separate region
          // above only says when the switch moves to Goal.
          aria-live="polite"
          data-empty={(!shownProblem && !check.message) || undefined}
          // Tiles: the hint already says "Tap your current rank"; the line
          // shows once it has something else to say.
          data-quiet={
            (tiles &&
              !shownProblem &&
              (check.state === "empty" ||
                (check.state === "incomplete" && !check.needsStars))) ||
            undefined
          }
          data-tone={shownProblem ? "problem" : undefined}
        >
          {shownProblem && (
            <Icon className="rank-ladder-message-icon" name="warning-circle" />
          )}
          {/* Two focus targets in one line: the registry keys fields by id,
              so the current rank (here) and the goal (the line) differ. */}
          <span
            id={`${messageId}-text`}
            className="rank-ladder-message-text"
            tabIndex={-1}
          >
            {shownProblem || check.message}
          </span>
          {fix && (
            <button
              type="button"
              className="btn"
              data-variant="secondary"
              disabled={locked}
              onClick={() => {
                if (lockedNow()) return;
                change("goal", fix.key);
                document.getElementById(messageId)?.focus();
              }}
            >
              {t("catalog:rankLadder.setGoalTo", {
                defaultValue: "Set goal to {{rank}}",
                rank: fix.label,
              })}
            </button>
          )}
        </div>
      )}

      {sides.length > 0 && (
        <div className="rank-ladder-controls">
          {sides.map(({ side, node }) => (
            <div
              key={side}
              className="rank-ladder-side"
              role="group"
              aria-label={
                side === "current"
                  ? t("catalog:rankGoalFields.currentRank", {
                      defaultValue: "Current rank",
                    })
                  : t("catalog:rankGoalFields.goalRank", {
                      defaultValue: "Goal rank",
                    })
              }
              data-side={side}
            >
              {node}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * A division stepper for one side (R-054: "Current division", "Raise goal
 * division"). Divisions are the family's entries in catalog order, lowest
 * first; the answer is always the entry's exact option key.
 */
export function DivisionStepper({
  side,
  options,
  value,
  change,
}: {
  side: LadderSide;
  options: readonly Option[];
  value: string | undefined;
  change: (key: string) => void;
}) {
  const { t } = useI18n("catalog");
  const label = useId();
  const group = rankFamilyGroups(options).find((item) =>
    item.entries.some((entry) => entry.option.key === value),
  );
  const entries = group?.entries ?? [];
  const at = entries.findIndex((entry) => entry.option.key === value);
  const entry = entries.at(at);
  if (!group || entries.length < 2 || !entry) return null;
  const step = (by: number) => {
    const next = entries.at(at + by);
    if (next && at + by >= 0) change(next.option.key);
  };
  return (
    <div className="rank-ladder-division">
      <span id={label} className="rank-ladder-division-label">
        {side === "current"
          ? t("catalog:rankLadder.currentDivision", {
              defaultValue: "Current division",
            })
          : t("catalog:rankLadder.goalDivision", {
              defaultValue: "Goal division",
            })}
      </span>
      <div className="number-stepper">
        {/* aria-disabled, not disabled: the pressed button keeps focus
            when it reaches the end of the range. */}
        <button
          type="button"
          className="number-stepper-button"
          aria-label={
            side === "current"
              ? t("catalog:rankLadder.lowerCurrentDivision", {
                  defaultValue: "Lower current division",
                })
              : t("catalog:rankLadder.lowerGoalDivision", {
                  defaultValue: "Lower goal division",
                })
          }
          aria-disabled={at <= 0 || undefined}
          onClick={() => {
            step(-1);
          }}
        >
          <Icon name="minus" />
        </button>
        <output aria-labelledby={label} className="rank-ladder-division-value">
          {entry.division}
        </output>
        <button
          type="button"
          className="number-stepper-button"
          aria-label={
            side === "current"
              ? t("catalog:rankLadder.raiseCurrentDivision", {
                  defaultValue: "Raise current division",
                })
              : t("catalog:rankLadder.raiseGoalDivision", {
                  defaultValue: "Raise goal division",
                })
          }
          aria-disabled={at >= entries.length - 1 || undefined}
          onClick={() => {
            step(1);
          }}
        >
          <Icon name="plus" />
        </button>
      </div>
    </div>
  );
}

/** D15: a stars-only climb is a small bar filled in proportion. */
function StarsBar({ share }: { share: number }) {
  const bar = useRef<HTMLSpanElement>(null);
  useCssVars(bar, { "--ladder-bar": Math.max(0, Math.min(1, share)) });
  return (
    <span className="rank-ladder-bar" ref={bar} aria-hidden="true">
      <i />
    </span>
  );
}
