import { useEffect, useId, useRef, useState } from "react";
import { Link } from "../portal-router";
import { useI18n } from "../i18n/provider";
import { climbState } from "../catalog/rank-goal-fields";
import { RankEmblem, rankArtwork, rankFamilies } from "../catalog/rank-emblem";
import { MedallionSlot } from "../catalog/medallion-slot";
import { hasPortal, HomePortal } from "./portal";
import RankLadder, {
  ladderCheck,
  type LadderSide,
} from "../catalog/rank-ladder";
import { useMotionReduced } from "../ui/reduced-motion";
import type { Configuration } from "../catalog/model";
import { boostingPath } from "../catalog/boost-urls";
import type { ClimbChoice, HeroClimb } from "./hero-climb";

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

/**
 * The hero's focal pair at ≥ 1024 (P-1, P-4; owner, 4 December 2026). It
 * stands inside the portal, beside the headline: Now lower at
 * the start side, Goal upper at the end side, each on the ladder's own
 * ringed disc, joined by the climb stroke. A stop the pointer rests on or
 * focus is on shows on the end being edited, with that ring and the stroke
 * neutral until it is chosen (jade means chosen). Decorative, with no
 * words: the track's radio group and labels speak the state. An invalid
 * goal turns the stroke to dashed amber. Missing art leaves the fallback
 * icon. The boxes are where the medallions mount (Full tier, A).
 */
function HeroPair({
  slug,
  now,
  goal,
  invalid,
  preview,
}: {
  slug: string;
  now: string;
  goal: string;
  invalid: boolean;
  preview: LadderSide | undefined;
}) {
  const portal = hasPortal();
  const from = rankArtwork(slug, now),
    to = rankArtwork(slug, goal);
  const climbed =
    from && to ? rankFamilies.indexOf(to) - rankFamilies.indexOf(from) : 1;
  return (
    <div
      className="home-pair"
      data-hero-pair
      data-medallion-warm
      data-preview={preview}
      aria-hidden="true"
    >
      {portal && <HomePortal />}
      {now && goal && (
        <svg
          className="home-pair-stroke"
          viewBox="0 0 480 480"
          data-invalid={invalid || undefined}
          focusable="false"
        >
          {strokePieces(invalid ? 1 : Math.max(1, climbed)).map((piece) => (
            <line key={piece.x1} {...piece} />
          ))}
        </svg>
      )}
      <PairEnd end="now" family={from} invalid={false} />
      <PairEnd end="goal" family={to} invalid={invalid} />
    </div>
  );
}

function PairEnd({
  end,
  family,
  invalid,
}: {
  end: "now" | "goal";
  family: ReturnType<typeof rankArtwork>;
  invalid: boolean;
}) {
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
  }, [family, reduced]);
  return (
    <span
      className="home-pair-end"
      data-pair-end={end}
      data-invalid={invalid || undefined}
    >
      <span className="home-pair-box" ref={box}>
        <RankEmblem source={family} />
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
