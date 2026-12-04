import { useId, useRef, useState } from "react";
import { Link } from "../portal-router";
import { useI18n } from "../i18n/provider";
import { climbState } from "../catalog/rank-goal-fields";
import { RankEmblem, rankArtwork } from "../catalog/rank-emblem";
import { MedallionSlot } from "../catalog/medallion-slot";
import { hasPortal, HomePortal } from "./portal";
import RankLadder, { ladderCheck } from "../catalog/rank-ladder";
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
  return (
    <div className="home-climb" data-example={example || undefined}>
      <HeroPair
        slug={climb.slug}
        now={label(state.current.key)}
        goal={label(state.goal.key)}
        invalid={check.state === "invalid"}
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
        change={(side, key) => {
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
 * P-1's stroke in the pair box's own 480 × 480 frame: Now (128 px) centred
 * at (96, 336), Goal (160 px) at (368, 128); the line runs ring edge to ring
 * edge. The box scales to 360 at 1024, so the frame scales with it.
 */
const NOW = { x: 96, y: 336, r: 64 };
// P-4: with the portal, Now sits half outside its bottom-left edge.
const PORTAL_NOW = { x: 16, y: 464, r: 64 };
const GOAL = { x: 368, y: 128, r: 80 };
function strokeEnds(NOW: { x: number; y: number; r: number }) {
  const dx = GOAL.x - NOW.x,
    dy = GOAL.y - NOW.y,
    length = Math.hypot(dx, dy);
  const ux = dx / length,
    uy = dy / length;
  return {
    x1: NOW.x + ux * NOW.r,
    y1: NOW.y + uy * NOW.r,
    x2: GOAL.x - ux * GOAL.r,
    y2: GOAL.y - uy * GOAL.r,
  };
}
const strokes = { plain: strokeEnds(NOW), portal: strokeEnds(PORTAL_NOW) };

/**
 * P-1 (owner-adopted): the hero's focal pair at ≥ 1024. It mirrors the
 * track's selection (the same state, so the same frame): Now lower left,
 * Goal upper right, joined by one jade stroke. Decorative: the track's
 * radio group and labels speak the state. An invalid goal turns the stroke
 * to dashed amber. Missing art leaves a neutral ring with the rank name.
 * The endpoint boxes are where the medallions mount (Full tier, A).
 */
function HeroPair({
  slug,
  now,
  goal,
  invalid,
}: {
  slug: string;
  now: string;
  goal: string;
  invalid: boolean;
}) {
  const portal = hasPortal();
  return (
    <div
      className="home-pair"
      data-hero-pair
      data-portal={portal || undefined}
      aria-hidden="true"
    >
      {portal && <HomePortal />}
      <svg
        className="home-pair-stroke"
        viewBox="0 0 480 480"
        data-invalid={invalid || undefined}
        focusable="false"
      >
        <line {...(portal ? strokes.portal : strokes.plain)} />
      </svg>
      <PairEnd end="now" slug={slug} label={now} />
      <PairEnd end="goal" slug={slug} label={goal} />
    </div>
  );
}

function PairEnd({
  end,
  slug,
  label,
}: {
  end: "now" | "goal";
  slug: string;
  label: string;
}) {
  const family = label ? rankArtwork(slug, label) : undefined;
  const box = useRef<HTMLSpanElement>(null);
  return (
    <span className="home-pair-end" data-pair-end={end}>
      <span
        className="home-pair-box"
        ref={box}
        data-missing={!family || undefined}
      >
        {family && <RankEmblem source={family} />}
        {/* P-1 (R-018): the page's two coins, Full tier only (A). */}
        {family && (
          <MedallionSlot
            endpoint={end === "now" ? "current" : "goal"}
            family={family}
            box={box}
          />
        )}
      </span>
      <span className="home-pair-label">{label}</span>
    </span>
  );
}
