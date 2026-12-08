import { climbState } from "../catalog/rank-goal-fields";
import { endText } from "../catalog/rank-ladder";
import { RankEmblem, rankArtwork, rankFamily } from "../catalog/rank-emblem";
import {
  matches,
  type Answers,
  type Release,
  type Service,
} from "../catalog/model";
import { useRef, type ReactNode } from "react";
import { MedallionSlot } from "../catalog/medallion-slot";
import "./rank-up.css";

/**
 * P-3 (owner-adopted), B's static layout: a completed boost's status card
 * leads with the goal emblem (160 / 120 / 96 px, 2 px jade ring) and the
 * target rank in display type, read from the order's own target, never
 * authored. The status card holds no amount. On first view at Full tier A's
 * medallion turns once in `.rank-up-coin`; everything here is static.
 */
export function RankUp({
  release,
  service,
  answers,
  coin = false,
  held = false,
  children,
}: {
  release: Release;
  service: Service;
  answers: Answers;
  /** The moment plays (first view): A's coin turns from the start rank. */
  coin?: boolean;
  /**
   * AG4: the boost's refund and case reads are still running. The block
   * keeps its size with the emblem and rank hidden, so nothing below moves
   * when it is revealed; the card's own heading and reason stay visible.
   */
  held?: boolean;
  /** The card's own heading and reason, under the rank. */
  children?: ReactNode;
}) {
  const rule = service.rules.find(
    (item) =>
      item.kind === "progression" &&
      matches(item.when, answers, service.fields),
  );
  const state =
    rule?.kind === "progression"
      ? climbState(service, release.configuration, answers, rule)
      : undefined;
  const box = useRef<HTMLSpanElement>(null);
  const goal = state?.options.find((option) => option.key === state.goal.key);
  // Build-37 run: answers that don't make a climb (a fixed package) get no
  // rank block, but the card keeps its own heading and reason.
  if (!state || !goal) return <>{children}</>;
  const art = rankArtwork(release.slug, goal.label);
  // Coins stay Mobile Legends only (O6).
  const family = rankFamily(release.slug, goal.label);
  const startLabel = state.options.find(
    (option) => option.key === state.current.key,
  )?.label;
  const start = startLabel ? rankFamily(release.slug, startLabel) : undefined;
  return (
    <div className="rank-up" data-held={held || undefined}>
      <span
        className="rank-up-coin"
        ref={box}
        data-missing={!art || undefined}
        aria-hidden="true"
      >
        <RankEmblem slug={release.slug} source={art} name={goal.label} />
        {/* P-3: one coin, only when the moment plays, so Three.js loads only
            then; it turns once from the start rank (A). */}
        {coin && family && start && (
          <MedallionSlot
            endpoint="goal"
            family={family}
            box={box}
            turnFrom={start}
          />
        )}
      </span>
      <div className="rank-up-text">
        <p className="rank-up-rank" aria-hidden={held || undefined}>
          {endText(goal, state.goal.stars)}
        </p>
        {children}
      </div>
    </div>
  );
}
