import { useId } from "react";
import { climbState } from "./rank-goal-fields";
import RankLadder, { ladderCheck } from "./rank-ladder";
import {
  matches,
  type Answers,
  type Release,
  type Service,
  type Variant,
} from "./model";
import "./package-ladder.css";

/**
 * R-063: a climb package's picture is the read-only Rank Ladder at the
 * package's two published endpoints, across the full left column, with no
 * panel frame and no caption; "What's included" follows directly. It has no
 * controls and no scene: the ranks come only from the variant's preset
 * answers.
 */
export function PackageLadder({
  release,
  service,
  variant,
}: {
  release: Release;
  service: Service;
  variant: Variant;
}) {
  return variant.preset_answers ? (
    <ClimbLadder
      className="package-ladder"
      release={release}
      service={service}
      answers={variant.preset_answers}
      medallions
    />
  ) : null;
}

/**
 * The read-only Rank Ladder for a climb's two endpoints, from the answers
 * alone (a package's preset answers, or an order's accepted answers). Null
 * when the answers make no climb.
 */
export function ClimbLadder({
  release,
  service,
  answers,
  firstFill,
  className,
  medallions,
}: {
  release: Release;
  service: Service;
  answers: Answers;
  /** See RankLadder: false draws the fill at once, with no first fill. */
  firstFill?: boolean;
  /** The wrapper's class; the wrapper renders only with a climb. */
  className: string;
  /** OA-2 coins: the package page only; the order record passes none. */
  medallions?: boolean;
}) {
  const id = useId();
  const rule = service.rules.find(
    (item) =>
      item.kind === "progression" &&
      matches(item.when, answers, service.fields),
  );
  const state =
    rule?.kind === "progression"
      ? climbState(service, release.configuration, answers, rule)
      : undefined;
  if (!state?.current.key || !state.goal.key) return null;
  const check = ladderCheck(
    state.options,
    state.current,
    state.goal,
    false,
    state.unit,
  );
  return (
    <div className={className}>
      <RankLadder
        slug={release.slug}
        options={state.options}
        current={state.current}
        goal={state.goal}
        check={check}
        unit={state.unit}
        messageId={`${id}-message`}
        firstFill={firstFill}
        medallions={medallions}
      />
    </div>
  );
}
