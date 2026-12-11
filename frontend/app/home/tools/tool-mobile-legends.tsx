import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Link } from "../../portal-router";
import { useI18n } from "../../i18n/provider";
import { climbState } from "../../catalog/climb-state";
import {
  RankEmblem,
  rankArtwork,
  rankFamilies,
  rankFamily,
  tierName,
} from "../../catalog/rank-emblem";
import { MedallionSlot } from "../../catalog/medallion-slot";
import { hasPortal, HomePortal } from "../portal";
import { Aperture } from "../aperture";
import RankLadder, {
  ladderCheck,
  type LadderSide,
} from "../../catalog/rank-ladder";
import { useMotionReduced } from "../../ui/reduced-motion";
import type { Configuration } from "../../catalog/model";
import { boostingPath } from "../../catalog/boost-urls";
import type { ClimbChoice, HeroClimb } from "../hero-climb";
import {
  BoostLink,
  GreyedTool,
  type GreyedProps,
  type ToolProps,
} from "../slot";

/**
 * Mobile Legends' homepage tool (card #456): the climb, moved here unchanged
 * from home/hero-ladder.tsx so it loads as its own chunk. It draws the
 * game's aperture itself, the floating plate. Without a climb (no rank
 * progression published) the primary is the boosting page.
 */
export default function MobileLegendsTool({ climb, game }: ToolProps) {
  return climb ? <HeroLadder climb={climb} /> : <BoostLink slug={game.slug} />;
}
export const ownsAperture = true;
export const readsClimb = true;

/**
 * The greyed climb (card #460, FINAL-r2 §2.2 (c)): boosting is paused or
 * off. Two greyed regions laid out as the live climb's: the ladder, with the
 * release's real ranks and nothing chosen, and the actions, a disabled
 * "Build this climb". When another service is open, its live link takes the
 * actions' place. The plate keeps its picture in full colour, with no pair
 * on it. No label, no example, no price. Without published ranks, the shared
 * frame.
 */
export function Greyed(props: GreyedProps) {
  const { t } = useI18n("home");
  const id = useId();
  const { game, view, describedBy, primary } = props;
  // The same climb heroClimbFor picks: the first rank-to-rank progression
  // whose current rank is asked at the estimate stage.
  let state: ReturnType<typeof climbState>;
  for (const service of view?.services ?? []) {
    const rule = service.rules.find((item) => item.kind === "progression");
    state =
      rule && climbState(service, view?.config as Configuration, {}, rule, t);
    if (state?.rank.stage === "estimate") break;
    state = undefined;
  }
  // No published ranks: the shared frame, loaded only then, and the
  // game's aperture (this tool draws it, so the page does not).
  if (!state)
    return (
      <>
        <GreyedTool {...props} module={null} />
        <Aperture stage={props.stage} name={game.name} />
      </>
    );
  const none = { key: undefined, stars: undefined };
  return (
    <div className="home-climb">
      <HeroPair slug={game.slug} now="" goal="" bare />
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
        <div className="tool-greyed home-climb-ladder" data-greyed>
          <RankLadder
            slug={game.slug}
            options={state.options}
            current={none}
            goal={none}
            check={ladderCheck(state.options, none, none, false, state.unit, t)}
            unit={state.unit}
            messageId={`${id}-message`}
            change={() => undefined}
            disabled
          />
        </div>
        {!primary && (
          <div className="tool-greyed home-hero-actions" data-greyed>
            <button
              type="button"
              className="btn"
              data-variant="primary"
              data-size="lg"
              disabled
            >
              {t("heroLadder.buildThisClimb", {
                defaultValue: "Build this climb",
              })}
            </button>
          </div>
        )}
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

/**
 * The home hero's climb (BT-05, R-032, taste C-1; hero option C, agreed by
 * all five reviewers on 19 November 2026): the Goal step's Rank Ladder with
 * ranks only. It has no division or stars steppers and no price element, and
 * it sends no request. It starts on the example climb, labelled as one.
 * "Build this climb" carries the visitor's rank pair to the configurator,
 * which asks for the stars (PR-3) and prices the climb.
 */
export function HeroLadder({ climb }: { climb: HeroClimb }) {
  const { t } = useI18n("home");
  const id = useId();
  const { service, rule } = climb;
  const config = climb.config as Configuration;
  const [ranks, setRanks] = useState<{ from?: string; to?: string }>(() =>
    climb.example ? { ...climb.example } : {},
  );
  const [touched, setTouched] = useState(false);
  // A stop the pointer rests on, or focus is on: the pair shows it on the
  // end being edited before it is chosen. The track never changes.
  const [preview, setPreview] = useState<{ side: LadderSide; key: string }>();
  // The end whose rank was last chosen (a new object per choice): the plate
  // nods toward it. Presentation only.
  const [nod, setNod] = useState<{ side: LadderSide }>();
  const state = climbState(
    service,
    config,
    {
      ...(ranks.from ? { [rule.from]: ranks.from } : {}),
      ...(ranks.to ? { [rule.to]: ranks.to } : {}),
    },
    rule,
    t,
  );
  if (!state) return null;
  // Ranks only: the stars wait for the configurator, so the check never asks
  // for them here.
  const current = { key: state.current.key, stars: undefined };
  const goal = { key: state.goal.key, stars: undefined };
  const check = ladderCheck(state.options, current, goal, false, state.unit, t);
  const choice: ClimbChoice = {
    service: service.key,
    answers: {
      ...(ranks.from ? { [rule.from]: ranks.from } : {}),
      ...(ranks.to ? { [rule.to]: ranks.to } : {}),
    },
    example: !touched,
  };
  const example = !touched && !!climb.example;
  // D1, as on Goal (threejs round 6 §3.2): an incomplete or invalid climb
  // keeps the visitor's ranks on screen. "Build this climb" looks
  // unavailable but stays focusable, and pressing it moves to the ladder's
  // message line, which names the reason, instead of leaving the pair behind.
  const blocked = check.state !== "valid";
  const messageId = `${id}-message`;
  const label = (key: string | undefined) =>
    state.options.find((option) => option.key === key)?.label ?? "";
  const shown = { current: state.current.key, goal: state.goal.key };
  const previewing =
    preview && preview.key !== shown[preview.side] ? preview.side : undefined;
  if (preview) shown[preview.side] = preview.key;
  return (
    <div className="home-climb" data-example={example || undefined}>
      <HeroPair
        slug={climb.slug}
        now={label(shown.current)}
        goal={label(shown.goal)}
        invalid={check.state === "invalid" && !previewing}
        preview={previewing}
        nod={nod}
        valid={!blocked}
      />
      <p className="home-climb-label" id={`${id}-label`}>
        {example
          ? t("heroLadder.exampleClimb", {
              defaultValue: "Example climb. Pick your own ranks.",
            })
          : t("heroLadder.yourClimb", { defaultValue: "Your climb" })}
      </p>
      {/* P-1: the coins render in the pair, not on the track's endpoints. */}
      <RankLadder
        slug={climb.slug}
        options={state.options}
        current={current}
        goal={goal}
        check={check}
        unit={state.unit}
        messageId={messageId}
        preview={(side, key) => {
          setPreview(key ? { side, key } : undefined);
        }}
        change={(side, key) => {
          setPreview(undefined);
          setTouched(true);
          setNod({ side });
          setRanks((previous) =>
            side === "current"
              ? { ...previous, from: key }
              : { ...previous, to: key },
          );
        }}
      />
      <div className="home-hero-actions">
        <Link
          className="btn"
          data-variant="primary"
          data-size="lg"
          to={`${boostingPath(climb.slug)}/custom`}
          state={{ climbChoice: choice }}
          aria-describedby={messageId}
          aria-disabled={blocked || undefined}
          onClick={(event) => {
            if (!blocked) return;
            event.preventDefault();
            document.getElementById(messageId)?.focus();
          }}
        >
          {t("heroLadder.buildThisClimb", { defaultValue: "Build this climb" })}
        </Link>
        <Link className="standalone-link" to={boostingPath(climb.slug)}>
          {t("heroLadder.browsePackages", { defaultValue: "Browse packages" })}
        </Link>
      </div>
    </div>
  );
}

/*
 * The pair's frame, the 480 × 480 portal (360 at 1024): Now (a 128 px
 * disc) centred at (112, 368), Goal (160 px) at (352, 128), each 48 px in
 * from its corner. home.css places the discs by the same numbers, as
 * percentages.
 */
const NOW = { x: 112, y: 368, r: 64 };
const GOAL = { x: 352, y: 128, r: 80 };
const GAP = 6;

/**
 * The climb stroke, ring edge to ring edge, in one piece per rank climbed
 * (§15.1 item 2: per-step dashes, never a gradient).
 */
export function strokePieces(count: number) {
  const dx = GOAL.x - NOW.x,
    dy = GOAL.y - NOW.y,
    length = Math.hypot(dx, dy);
  const ux = dx / length,
    uy = dy / length;
  const piece = (length - NOW.r - GOAL.r - GAP * (count - 1)) / count;
  return Array.from({ length: count }, (_, index) => {
    const from = NOW.r + index * (piece + GAP);
    return {
      x1: NOW.x + ux * from,
      y1: NOW.y + uy * from,
      x2: NOW.x + ux * (from + piece),
      y2: NOW.y + uy * (from + piece),
    };
  });
}

/** A CSS time ("320ms", or ".32s" as the built CSS serves it) in ms. */
export function milliseconds(time: string) {
  const value = parseFloat(time) || 0;
  return time.trim().endsWith("ms") ? value : value * 1000;
}

/** One breath: the plate rises 6 px and settles, once. Never a loop. */
function breathe(pair: HTMLElement) {
  const bob = pair.querySelector(".home-float-bob");
  if (typeof bob?.animate !== "function" || bob.getAnimations().length) return;
  const timing = { duration: 4200, easing: "cubic-bezier(0.45, 0, 0.55, 1)" };
  bob.animate({ translate: ["0 0", "0 -6px", "0 0"] }, timing);
  pair
    .querySelector(".home-float-shadow")
    ?.animate({ scale: [1, 0.97, 1], opacity: [1, 0.8, 1] }, timing);
}

/**
 * The plate leans a little toward a mouse or pen that is over it (owner,
 * 5 December 2026: only the plate reacts, and gently). The pair takes no
 * pointer events, so the hero is listened to and the footprint is tested.
 * It writes --px and --py (-1…1 across the plate) at most once per frame
 * and home.css does the rest with transitions: no loop runs. A touch drag
 * is a scroll and is ignored. When the pointer leaves the plate it returns
 * to its CSS pose. Nothing attaches under reduced motion.
 */
function usePlateFollow(
  ref: RefObject<HTMLDivElement | null>,
  reduced: boolean,
) {
  useEffect(() => {
    const pair = ref.current;
    const hero = pair?.closest<HTMLElement>(".home-hero");
    if (!pair || !hero || reduced) return;
    let frame = 0,
      x = 0,
      y = 0;
    const rest = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (!pair.style.getPropertyValue("--px")) return;
      pair.dataset.float = "rest";
      pair.style.removeProperty("--px");
      pair.style.removeProperty("--py");
    };
    const write = () => {
      frame = 0;
      // The footprint: it is never transformed. Only a pointer over the
      // plate itself turns it (owner, 5 December 2026).
      const box = pair.getBoundingClientRect();
      const px = ((x - box.left) / box.width) * 2 - 1,
        py = ((y - box.top) / box.height) * 2 - 1;
      if (!(Math.abs(px) <= 1 && Math.abs(py) <= 1)) {
        rest();
        return;
      }
      pair.style.setProperty("--px", px.toFixed(3));
      pair.style.setProperty("--py", py.toFixed(3));
      delete pair.dataset.float;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      x = event.clientX;
      y = event.clientY;
      frame ||= requestAnimationFrame(write);
    };
    const hidden = () => {
      if (document.hidden) rest();
    };
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", rest);
    document.addEventListener("visibilitychange", hidden);
    breathe(pair);
    return () => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", rest);
      document.removeEventListener("visibilitychange", hidden);
      cancelAnimationFrame(frame);
      pair.style.removeProperty("--px");
      pair.style.removeProperty("--py");
      delete pair.dataset.float;
    };
  }, [ref, reduced]);
}

/**
 * A chosen rank (never a preview): the end that changed tips toward the
 * viewer for a moment, and on a valid climb one band of light crosses the
 * glass from the Now corner to the Goal corner.
 */
function usePlateNod(
  ref: RefObject<HTMLDivElement | null>,
  nod: { side: LadderSide } | undefined,
  valid: boolean,
  reduced: boolean,
) {
  const played = useRef(nod);
  useEffect(() => {
    const pair = ref.current;
    if (nod === played.current) return;
    played.current = nod;
    if (!nod || !pair || reduced) return;
    const tip = nod.side === "goal" ? -0.4 : 0.4;
    pair.style.setProperty("--nx", String(tip));
    pair.style.setProperty("--ny", String(-tip));
    const release = () => {
      pair.style.removeProperty("--nx");
      pair.style.removeProperty("--ny");
    };
    const timer = window.setTimeout(release, 180);
    // #460: the jade stroke redraws from Now to Goal over --dur-value
    // (DESIGN.md P-1). Transform only; the reduced-motion return above
    // makes it instant.
    const stroke = pair.querySelector(
      ".home-pair-stroke:not([data-invalid]) g",
    );
    if (valid && typeof stroke?.animate === "function") {
      const style = getComputedStyle(pair);
      const origin = `${String(NOW.x)}px ${String(NOW.y)}px`;
      stroke.animate(
        { scale: [0, 1], transformOrigin: [origin, origin] },
        {
          duration: milliseconds(style.getPropertyValue("--dur-value")),
          easing: style.getPropertyValue("--ease-out").trim() || "ease-out",
        },
      );
    }
    const sweep = pair.querySelector(".home-float-sweep");
    if (valid && typeof sweep?.animate === "function") {
      const way = getComputedStyle(pair).direction === "rtl" ? -1 : 1;
      sweep.animate(
        [
          { translate: `${String(-30 * way)}% 30%`, opacity: 0, offset: 0 },
          { opacity: 1, offset: 0.2 },
          { opacity: 1, offset: 0.8 },
          { translate: `${String(30 * way)}% -30%`, opacity: 0, offset: 1 },
        ],
        { duration: 700, easing: "cubic-bezier(0.45, 0, 0.55, 1)" },
      );
    }
    return () => {
      window.clearTimeout(timer);
      release();
    };
  }, [ref, nod, valid, reduced]);
}

/**
 * The hero's focal pair (P-1, P-4; owner, 4 and 5 December 2026): the
 * portal plate, a thin plate of dark glass floating beside the headline
 * (after the actions below 1024). The picture lies behind its face; Now
 * hangs in front, lower at the start side, and Goal nearer still, upper at
 * the end side, each on the ladder's own ringed disc, joined by the climb
 * stroke, which rises between them. home.css draws the pose, the depth and
 * the light; the two hooks above only move them. A stop the pointer rests
 * on or focus is on shows on the end being edited, with that ring and the
 * stroke neutral until it is chosen (jade means chosen). Decorative, with
 * no words: the track's radio group and labels speak the state. An invalid
 * goal turns the stroke to dashed amber. A rank without art is a
 * typographic stop, both ends at one size (§6.11). The boxes are where the medallions mount (Full tier, A).
 */
function HeroPair({
  slug,
  now,
  goal,
  invalid = false,
  preview,
  nod,
  valid = false,
  bare = false,
}: {
  slug: string;
  now: string;
  goal: string;
  invalid?: boolean;
  preview?: LadderSide | undefined;
  nod?: { side: LadderSide } | undefined;
  valid?: boolean;
  /** The greyed climb: the plate and its picture only, no ends (#460). */
  bare?: boolean;
}) {
  const portal = hasPortal();
  const pair = useRef<HTMLDivElement>(null);
  const reduced = useMotionReduced();
  // A greyed tool never moves (DESIGN.md §13).
  usePlateFollow(pair, reduced || bare);
  usePlateNod(pair, nod, valid, reduced);
  const from = rankFamily(slug, now),
    to = rankFamily(slug, goal);
  const climbed =
    from && to ? rankFamilies.indexOf(to) - rankFamilies.indexOf(from) : 1;
  return (
    <div
      className="home-pair"
      data-hero-pair
      data-medallion-warm
      data-preview={preview}
      data-bare={bare || undefined}
      aria-hidden="true"
      ref={pair}
    >
      <span className="home-float-pool" />
      <span className="home-float-shadow" />
      <div className="home-float-bob">
        <div className="home-float">
          <span className="home-float-edge" />
          {portal && <HomePortal />}
          {now && goal && (
            <svg
              className="home-pair-stroke"
              viewBox="0 0 480 480"
              data-invalid={invalid || undefined}
              focusable="false"
            >
              <g>
                {strokePieces(invalid ? 1 : Math.max(1, climbed)).map(
                  (piece) => (
                    <line key={piece.x1} {...piece} />
                  ),
                )}
              </g>
            </svg>
          )}
          {!bare && (
            <>
              <PairEnd
                end="now"
                slug={slug}
                name={now}
                other={goal}
                family={from}
                invalid={false}
              />
              <PairEnd
                end="goal"
                slug={slug}
                name={goal}
                other={now}
                family={to}
                invalid={invalid}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PairEnd({
  end,
  slug,
  name,
  other,
  family,
  invalid,
}: {
  end: "now" | "goal";
  slug: string;
  name: string;
  /** The other end's name, so both ends share one size. */
  other: string;
  family: ReturnType<typeof rankFamily>;
  invalid: boolean;
}) {
  // A division step (Epic V → Epic IV) keeps the same picture: no fade.
  const tier = tierName(name);
  const box = useRef<HTMLSpanElement>(null);
  const reduced = useMotionReduced();
  // A new rank fades in on the same element (--dur-hover): no new picture
  // is decoded, so the emblem is never blank. The coin, when it draws,
  // turns instead (its 2D emblem is hidden).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (reduced) return;
    const emblem = box.current?.querySelector(".rank-goal-emblem");
    if (typeof emblem?.animate !== "function") return;
    emblem.animate(
      [
        { opacity: 0, scale: 0.92 },
        { opacity: 1, scale: 1 },
      ],
      { duration: 140, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }, [family, tier, reduced]);
  return (
    <span
      className="home-pair-end"
      data-pair-end={end}
      data-invalid={invalid || undefined}
    >
      <span className="home-pair-box" ref={box}>
        <RankEmblem
          slug={slug}
          source={rankArtwork(slug, name)}
          name={name}
          fit={[other]}
        />
        {/* P-1 (R-018): the page's two coins, Full tier only (A). */}
        {family && (
          <MedallionSlot
            endpoint={end === "now" ? "current" : "goal"}
            family={family}
            box={box}
          />
        )}
      </span>
    </span>
  );
}
