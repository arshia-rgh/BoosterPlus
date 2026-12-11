import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "../../portal-router";
import { useI18n } from "../../i18n/provider";
import {
  RankEmblem,
  rankArtwork,
  rankFamilyGroups,
  type RankFamilyGroup,
} from "../../catalog/rank-emblem";
import { customBoostPath } from "../../catalog/boost-urls";
import { Icon } from "../../ui/icon";
import { useMotionReduced } from "../../ui/reduced-motion";
import { optionsFor, type Option } from "../../catalog/model";
import type { ClimbChoice, HeroClimb } from "../hero-climb";
import { BoostLink, type GreyedProps, type ToolProps } from "../slot";
import type { ToolView } from "../tool-view";
import "./tool-wild-rift.css";

/**
 * Wild Rift's homepage tool, "the thumb climb" (card #464, FINAL-r2 §2.2):
 * one phone-shaped 420 px column at every width. A Now / Goal switch, a
 * thumb-scrolled row of tier radios (scroll-snap; it moves only when the
 * visitor scrolls it or an arrow key moves the choice into view), the
 * chosen tier's divisions, and the marks as a pip radio group. Then the
 * recap and "Build this boost" (DESIGN.md §8.4, O1(e)), which hands the climb to the configurator.
 * Names, divisions and marks are the published catalog's; no estimate.
 */
type Side = "from" | "to";
type End = { key?: string | undefined; marks?: number | undefined };
const sides = ["from", "to"] as const;

/**
 * The climb to show: the first boost service whose climb is a rank pair, read
 * from the tool view, else from `climb` (the loader sends that instead of the
 * view for every ranked game until #461 limits it to Mobile Legends).
 */
function climbOf(view: ToolView | null, climb: HeroClimb | null = null) {
  const sources = view
    ? [view]
    : climb
      ? [{ services: [climb.service], config: climb.config }]
      : [];
  for (const { services, config } of sources)
    for (const service of services) {
      const rule = service.rules.find((item) => item.kind === "progression");
      const field =
        rule &&
        service.fields.find(
          (item) => item.key === rule.from && item.type === "rank",
        );
      if (rule && field)
        return {
          services,
          service,
          rule,
          options: optionsFor(field, config),
        };
    }
}

/** An option's marks, low to high (rank-ladder's starRange, kept out of
 * this chunk because the ladder is not loaded here). */
function marksOf(option: Option | undefined) {
  if (!option || option.units < 1) return [];
  const low = option.unit_start ?? 0;
  const high = low + option.units - (option.unit_start === undefined ? 0 : 1);
  return Array.from({ length: high - low + 1 }, (_, index) => low + index);
}

export default function WildRiftTool({ game, view, climb }: ToolProps) {
  const found = climbOf(view, climb);
  return found ? (
    <ThumbClimb slug={game.slug} {...found} />
  ) : (
    <BoostLink slug={game.slug} />
  );
}

function ThumbClimb({
  slug,
  services,
  service,
  rule,
  options,
}: NonNullable<ReturnType<typeof climbOf>> & { slug: string }) {
  const { t } = useI18n("home");
  const { t: c } = useI18n("catalog");
  const id = useId();
  const [side, setSide] = useState<Side>("from");
  const [ends, setEnds] = useState<Record<Side, End>>({ from: {}, to: {} });
  // eslint-disable-next-line security/detect-object-injection -- side is "from" or "to".
  const end = ends[side];
  const groups = rankFamilyGroups(options);
  const tierOf = (key?: string) =>
    groups.findIndex((group) =>
      group.entries.some((entry) => entry.option.key === key),
    );
  const tier = tierOf(end.key);
  // Nothing chosen is -1, which `at` would read as the last tier.
  const current = tier < 0 ? undefined : groups.at(tier);
  const marks = marksOf(options.find((option) => option.key === end.key));
  const set = (next: End) => {
    setEnds((previous) => ({ ...previous, [side]: next }));
  };
  // Like the Mobile Legends ladder, a finished Now hands over to Goal, but
  // only on a press: arrow keys also check radios, and must stay on Now.
  const root = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const [advanced, setAdvanced] = useState(0);
  // The tier Now finished on: Goal's focus starts there, near the goal.
  const handedFrom = useRef(-1);
  const done = (next: End) => {
    set(next);
    if (side !== "from" || !pressed.current) return;
    handedFrom.current = tierOf(next.key);
    setSide("to");
    setAdvanced((count) => count + 1);
  };
  // Listen on the column: a pointer press arms the hand-over, a key disarms.
  useEffect(() => {
    const row = root.current;
    if (!row) return;
    const press = () => {
      pressed.current = true;
    };
    const key = () => {
      pressed.current = false;
    };
    row.addEventListener("pointerdown", press);
    row.addEventListener("keydown", key);
    return () => {
      row.removeEventListener("pointerdown", press);
      row.removeEventListener("keydown", key);
    };
  }, []);
  // The pressed control may be gone (Now's pips): focus Goal's tier row.
  useEffect(() => {
    if (!advanced) return;
    const row = root.current;
    const chosen = row?.querySelector<HTMLInputElement>(
      ".wr-tiers input:checked",
    );
    if (chosen) {
      chosen.focus({ preventScroll: true });
      // Bring Goal's tier into the row's view, as a tier pick does.
      if (typeof chosen.scrollIntoView === "function")
        chosen.scrollIntoView({ block: "nearest", inline: "center" });
      return;
    }
    // No Goal tier yet: focus (not choose) Now's tier; the row stays put.
    row
      ?.querySelectorAll<HTMLInputElement>(".wr-tiers input")
      .forEach((tile, index) => {
        if (index === handedFrom.current) tile.focus({ preventScroll: true });
      });
  }, [advanced]);
  // Motion (card #464 motion spec): still under the OS setting, the
  // account's Reduce motion and a stored "Animated scenes: Off".
  const reduced = useMotionReduced() || scenesOff();
  // A pressed tier flies from its tile into its switch segment: [segment, tile].
  const carried = useRef<[number, number]>(undefined);
  useLayoutEffect(() => {
    const carry = carried.current;
    carried.current = undefined;
    if (!carry) return;
    const emblem = (selector: string, index: number) =>
      [...(root.current?.querySelectorAll(selector) ?? [])]
        .at(index)
        ?.querySelector<HTMLElement>(".rank-goal-emblem");
    const to = emblem(".wr-switch .wr-opt", carry[0]);
    const from = emblem(".wr-tier", carry[1]);
    if (!to || !from || typeof to.animate !== "function") return;
    // A carry still in flight would skew the measure: land it first.
    to.getAnimations().forEach((animation) => {
      animation.cancel();
    });
    const a = from.getBoundingClientRect(),
      b = to.getBoundingClientRect();
    const token = getComputedStyle(to);
    // Built CSS minifies "320ms" to ".32s".
    const duration = token.getPropertyValue("--dur-value").trim();
    to.animate(
      [
        {
          transform: `translate(${String(a.x + a.width / 2 - b.x - b.width / 2)}px, ${String(a.y + a.height / 2 - b.y - b.height / 2)}px) scale(${String(a.width / b.width)})`,
        },
        { transform: "none" },
      ],
      {
        duration: parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000),
        easing: token.getPropertyValue("--ease-out"),
      },
    );
  }, [ends]);
  // The camera: the aperture's picture rises with the tier (the other
  // side's while this one has none); a mouse or pen on a tier previews it.
  const climb =
    tier >= 0 ? tier : tierOf((side === "from" ? ends.to : ends.from).key);
  const steps = groups.length - 1;
  useEffect(() => {
    const row = root.current;
    const art = row
      ?.closest(".home-tool")
      ?.querySelector<HTMLElement>(":scope > .home-aperture[data-art]");
    if (!row || !art) return;
    const go = (index: number) => {
      if (reduced || index < 0 || steps < 1)
        art.style.removeProperty("--wr-climb");
      else art.style.setProperty("--wr-climb", (index / steps).toFixed(3));
    };
    go(climb);
    const over = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const tile =
        event.target instanceof Element && event.target.closest(".wr-tier");
      go(tile ? [...row.querySelectorAll(".wr-tier")].indexOf(tile) : climb);
    };
    const leave = () => {
      go(climb);
    };
    row.addEventListener("pointerover", over);
    row.addEventListener("pointerleave", leave);
    return () => {
      row.removeEventListener("pointerover", over);
      row.removeEventListener("pointerleave", leave);
      art.style.removeProperty("--wr-climb");
    };
  }, [climb, reduced, steps]);
  // The rows wait for the first tier, then keep one height across tiers.
  const shown = !!(ends.from.key ?? ends.to.key);
  const value = (which: Side) => {
    // eslint-disable-next-line security/detect-object-injection -- which is "from" or "to".
    const { key, marks: count } = ends[which];
    const label = options.find((option) => option.key === key)?.label;
    if (!label) return "—";
    const art = rankArtwork("wild-rift", label);
    return (
      <>
        {art && <RankEmblem slug="wild-rift" source={art} name={label} />}
        {/* The separator ends the rank, so a wrapped line never starts with it. */}
        <span>
          <span lang="en" dir="auto">
            {label}
          </span>
          {count !== undefined && " ·"}
        </span>
        {count !== undefined && (
          <>
            {" "}
            <span>
              {t("wildRift.markCount", {
                defaultValue: "{{count, number}} marks",
                defaultValue_one: "{{count, number}} mark",
                count,
              })}
            </span>
          </>
        )}
      </>
    );
  };
  const at = (key?: string) => options.findIndex((item) => item.key === key);
  const from = at(ends.from.key),
    to = at(ends.to.key);
  const problem = from >= 0 && to >= 0 && to <= from;
  const message =
    from < 0
      ? c("rankLadder.pickCurrentRank", {
          defaultValue: "Pick your current rank",
        })
      : to < 0
        ? side === "to"
          ? c("rankLadder.editingGoal", {
              defaultValue: "Editing your goal. Pick your goal rank.",
            })
          : c("rankLadder.nowPickGoalRank", {
              defaultValue: "Now pick your goal rank",
            })
        : to <= from
          ? c("rankLadder.goalMustBeAbove", {
              defaultValue: "Your goal must be above {{rank}}",
              rank: options.at(from)?.label,
            })
          : "";
  const fields = new Set(service.fields.map((field) => field.key));
  const answers: Record<string, string> = {};
  for (const [which, rank, units] of [
    ["from", rule.from, rule.from_units],
    ["to", rule.to, rule.to_units],
  ] as const) {
    // eslint-disable-next-line security/detect-object-injection -- which is "from" or "to".
    const { key, marks: count } = ends[which];
    // eslint-disable-next-line security/detect-object-injection -- the rule's own field keys.
    if (key) answers[rank] = key;
    if (count !== undefined && fields.has(units))
      // eslint-disable-next-line security/detect-object-injection -- the rule's own field keys.
      answers[units] = String(count);
  }
  const choice: ClimbChoice = { service: service.key, answers, example: false };
  const messageId = `${id}-message`;
  return (
    // A goal at or below Now marks the chosen goal tiles (--warning).
    <div
      className="wr"
      data-invalid={(problem && side === "to") || undefined}
      data-shown={shown || undefined}
      // CSS motion is still here too: the tokens follow only the OS and Reduce motion.
      data-still={reduced || undefined}
      ref={root}
    >
      <Switch
        name={`${id}-side`}
        side={side}
        change={setSide}
        values={[value("from"), value("to")]}
      />
      <Tiers
        name={`${id}-tier`}
        names={groups.map((group) => group.name)}
        chosen={tier}
        choose={(index) => {
          carried.current =
            pressed.current && !reduced
              ? [sides.indexOf(side), index]
              : undefined;
          const group = groups.at(index);
          const key = group?.entries[0]?.option.key;
          // A tier with no divisions and no marks is a finished choice.
          if (
            group?.entries.length === 1 &&
            !marksOf(options.find((option) => option.key === key)).length
          )
            done({ key });
          else set({ key });
        }}
      />
      {shown && (
        <>
          <Divisions
            pending={!end.key}
            name={`${id}-division`}
            entries={(current?.entries.length ?? 0) > 1 ? current?.entries : []}
            chosen={end.key}
            choose={(key) => {
              // A division with no marks is a finished choice too.
              if (marksOf(options.find((option) => option.key === key)).length)
                set({ key });
              else done({ key });
            }}
          />
          <Marks
            pending={!end.key}
            name={`${id}-marks`}
            marks={marks}
            chosen={end.marks}
            choose={(count) => {
              done({ ...end, marks: count });
            }}
          />
        </>
      )}
      <div className="home-hero-actions">
        <Link
          className="btn"
          data-variant="primary"
          data-size="lg"
          to={customBoostPath(slug, service.key, services)}
          state={{ climbChoice: choice }}
          aria-describedby={messageId}
          aria-disabled={!!message || undefined}
          onClick={(event) => {
            if (!message) return;
            event.preventDefault();
            document.getElementById(messageId)?.focus();
          }}
        >
          {t("tool.buildThisBoost", { defaultValue: "Build this boost" })}
        </Link>
        <p
          className="wr-message"
          id={messageId}
          tabIndex={-1}
          role="status"
          data-tone={problem ? "problem" : undefined}
        >
          {problem && <Icon name="warning-circle" />}
          {message}
        </p>
      </div>
    </div>
  );
}

/** Now and Goal, each showing its chosen rank (the recap). */
function Switch({
  name,
  side,
  change,
  values = ["—", "—"],
}: {
  name: string;
  side?: Side;
  change?: (side: Side) => void;
  values?: readonly [ReactNode, ReactNode];
}) {
  const { t } = useI18n("catalog");
  return (
    <fieldset className="wr-switch">
      <legend className="visually-hidden">
        {t("rankLadder.editing", { defaultValue: "Editing" })}
      </legend>
      {sides.map((which, index) => (
        <label className="wr-opt" key={which}>
          <input
            type="radio"
            className="visually-hidden"
            name={name}
            checked={side === which}
            onChange={() => change?.(which)}
          />
          <span className="wr-side">
            {which === "from"
              ? t("rankLadder.now", { defaultValue: "Now" })
              : t("rankLadder.goal", { defaultValue: "Goal" })}
          </span>{" "}
          <span className="wr-value">{values.at(index)}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** The tier row: native radios, so arrow keys move the choice and focus
 * scrolls it into view; the row itself never moves on its own. */
function Tiers({
  name,
  names,
  chosen = -1,
  choose,
}: {
  name: string;
  names: readonly string[];
  chosen?: number;
  choose?: (index: number) => void;
}) {
  const { t } = useI18n("home");
  return (
    <fieldset className="wr-group" data-inline>
      <legend>{t("wildRift.tier", { defaultValue: "Tier" })}</legend>
      <div className="wr-row wr-tiers">
        {!names.length && <span className="wr-opt wr-tier">—</span>}
        {names.map((tier, index) => (
          // Index keys: the list never reorders and names may repeat.
          <label className="wr-opt wr-tier" key={index}>
            <input
              type="radio"
              className="visually-hidden"
              name={name}
              checked={chosen === index}
              onChange={(event) => {
                choose?.(index);
                // The hidden input is already in view, so bring the whole
                // tile in, on the visitor's own key or tap only. Centred, so
                // the mandatory snap cannot leave it under the fade.
                const tile = event.currentTarget.parentElement;
                if (typeof tile?.scrollIntoView === "function")
                  tile.scrollIntoView({ block: "nearest", inline: "center" });
              }}
            />
            {/* Riot's emblem; a tier without one keeps its name alone. */}
            {rankArtwork("wild-rift", tier) && (
              <RankEmblem
                slug="wild-rift"
                source={rankArtwork("wild-rift", tier)}
                name={tier}
              />
            )}
            <span lang="en" dir="auto">
              {tier}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The chosen tier's divisions, or one "—" tile when it has none, so the
 * column keeps one height while the visitor moves across tiers. */
function Divisions({
  pending,
  name,
  entries = [],
  chosen,
  choose,
}: {
  /** No tier on this side yet: keep the row's height, show nothing. */
  pending?: boolean;
  name: string;
  entries?: RankFamilyGroup["entries"] | undefined;
  chosen?: string | undefined;
  choose?: (key: string) => void;
}) {
  const { t } = useI18n("home");
  return (
    <fieldset
      className="wr-group"
      data-inline
      data-pending={pending || undefined}
    >
      <legend>{t("wildRift.division", { defaultValue: "Division" })}</legend>
      <div className="wr-row wr-divisions">
        {entries.length ? (
          entries.map((entry) => (
            <label className="wr-opt" key={entry.option.key}>
              <input
                type="radio"
                className="visually-hidden"
                name={name}
                checked={entry.option.key === chosen}
                onChange={() => choose?.(entry.option.key)}
              />
              <span lang="en" dir="auto">
                {entry.division}
              </span>
            </label>
          ))
        ) : (
          <span className="wr-opt">—</span>
        )}
      </div>
    </fieldset>
  );
}

/** Marks as neutral pips: "0" then one pip per mark, filled up to the
 * choice. Never the in-game mark art. */
function Marks({
  pending,
  name,
  marks,
  chosen,
  choose,
}: {
  pending?: boolean;
  name: string;
  marks: readonly number[];
  chosen?: number | undefined;
  choose?: (count: number) => void;
}) {
  const { t, formatNumber } = useI18n("home");
  return (
    <fieldset
      className="wr-group"
      data-inline
      data-pending={pending || undefined}
    >
      <legend>{t("wildRift.marks", { defaultValue: "Marks" })}</legend>
      <div className="wr-row wr-pips">
        {marks.length ? (
          marks.map((count) => (
            <label
              className="wr-pip"
              key={count}
              data-zero={count === 0 || undefined}
              data-on={
                (chosen !== undefined && count > 0 && count <= chosen) ||
                undefined
              }
            >
              <input
                type="radio"
                className="visually-hidden"
                name={name}
                checked={chosen === count}
                onChange={(event) => {
                  // Marks newly earned fill one after another, in reading
                  // order; marks that empty clear together.
                  let n = 0;
                  event.currentTarget
                    .closest(".wr-pips")
                    ?.querySelectorAll<HTMLElement>(".wr-pip")
                    .forEach((pip, index) => {
                      const each = marks.at(index) ?? 0;
                      pip.style.setProperty(
                        "--wr-n",
                        String(
                          each > 0 &&
                            each <= count &&
                            pip.dataset.on === undefined
                            ? n++
                            : 0,
                        ),
                      );
                    });
                  choose?.(count);
                }}
                aria-label={t("wildRift.markCount", {
                  defaultValue: "{{count, number}} marks",
                  defaultValue_one: "{{count, number}} mark",
                  count,
                })}
              />
              {count === 0 && <span aria-hidden="true">{formatNumber(0)}</span>}
            </label>
          ))
        ) : (
          <span className="wr-opt">—</span>
        )}
      </div>
    </fieldset>
  );
}

/**
 * The greyed thumb climb (FINAL-r2 §2.2 Wild Rift): one greyed region, the
 * 420 px column, in a disabled fieldset described by the state line. The
 * tier row shows the published tier names, or one "—" tile; nothing is
 * chosen and no pip is filled. Its actions, the recap and a disabled
 * "Build this boost", end the column; when another service is open they
 * are not rendered and its live link follows the fieldset. The aperture
 * stays in colour (the page draws it).
 */
export function Greyed({ game, view, describedBy, primary }: GreyedProps) {
  const { t } = useI18n("home");
  const id = useId();
  const climb = climbOf(view);
  const names = climb
    ? rankFamilyGroups(climb.options).map((group) => group.name)
    : [];
  return (
    <>
      <fieldset
        className="tool-fieldset wr-fieldset"
        disabled
        aria-describedby={describedBy}
      >
        <legend className="visually-hidden">
          {t("tool.legend", {
            defaultValue: "Boosting for {{game}}",
            game: game.name,
          })}
        </legend>
        <div className="tool-greyed wr" data-greyed>
          <Switch name={`${id}-side`} />
          <Tiers name={`${id}-tier`} names={names} />
          {!primary && (
            <>
              <div className="home-hero-actions">
                <button
                  type="button"
                  className="btn"
                  data-variant="primary"
                  data-size="lg"
                  disabled
                >
                  {t("tool.buildThisBoost", {
                    defaultValue: "Build this boost",
                  })}
                </button>
              </div>
            </>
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
    </>
  );
}

function scenesOff() {
  try {
    return localStorage.getItem("playora.scenes") === "off";
  } catch {
    return false;
  }
}
