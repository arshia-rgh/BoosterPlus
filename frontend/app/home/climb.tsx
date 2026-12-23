import { useEffect, useId, useRef, useState } from "react";
import { Link } from "../portal-router";
import { useI18n } from "../i18n/provider";
import type { GameState } from "../catalog/game-state";
import { RankEmblem, longRankName } from "../catalog/rank-emblem";
import { useLiveEstimate } from "../catalog/live-estimate";
import type { Answers } from "../catalog/model";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { Icon } from "../ui/icon";
import type { ClimbChoice } from "./hero-climb";

export type HomeLadder = {
  /** One tile per rank family; `key` is the family's first option. */
  ranks: {
    key: string;
    name: string;
    art?: string | undefined;
    /** The option's lowest star count, when it has stars. */
    low?: number | undefined;
  }[];
  /** Only while boosting is active: what "Build this climb" carries. */
  order?:
    | {
        service: string;
        path: string;
        releaseID: string;
        from: string;
        to: string;
        fromUnits: string;
        toUnits: string;
        priced: boolean;
        defaults: Answers;
      }
    | undefined;
};

type Mode = "now" | "goal";

/** The board's example climb: the third family to the sixth. */
function example(count: number) {
  const now = Math.min(2, count - 2);
  return { now, goal: Math.min(count - 1, Math.max(5, now + 1)) };
}

/**
 * "See a climb before you build it" (card #559, DESIGN §6.11): the selected
 * game's rank families as tiles, a Now / Goal switch, and "Your climb" with
 * the visitor's own estimate when the catalog can price it from the ranks
 * alone (D5, R-044); otherwise the price waits for the configurator. A game
 * that is not open shows its ranks greyed and nothing to order.
 */
export function ClimbBand({
  slug,
  game,
  state,
  ladder,
}: {
  slug: string;
  game: string;
  /** The game's state: with no order, it says why nothing can be ordered. */
  state: GameState;
  ladder: HomeLadder;
}) {
  const { t, formatMoney } = useI18n("home");
  const { t: catalogT } = useI18n("catalog");
  const id = useId();
  const { ranks, order } = ladder;
  const last = ranks.length - 1;
  const [mode, setMode] = useState<Mode>("goal");
  const [ends, setEnds] = useState(() => example(ranks.length));
  const [touched, setTouched] = useState(false);
  const { now, goal } = ends;
  const from = ranks.at(now);
  const to = ranks.at(goal);
  const answers: Answers =
    order && from && to
      ? {
          ...order.defaults,
          [order.from]: from.key,
          [order.to]: to.key,
          ...(order.fromUnits && from.low !== undefined
            ? { [order.fromUnits]: String(from.low) }
            : {}),
          ...(order.toUnits && to.low !== undefined
            ? { [order.toUnits]: String(to.low) }
            : {}),
        }
      : {};
  const estimate = useLiveEstimate({
    enabled: !!order?.priced,
    complete: !!order?.priced,
    slug,
    releaseID: order?.releaseID ?? "",
    service: order?.service ?? "",
    answers,
    coupon: "",
  });
  const figure = estimate.estimate ?? estimate.previous;
  // Arrow keys walk the radios one rank at a time: they move the choice but
  // stay in Now, so focus never lands on a rank the switch to Goal disables.
  const arrowed = useRef(false);
  // A pick that hands Now over to Goal disables the radio that had focus,
  // so focus moves to the Goal rank instead of dropping to the page.
  const tiles = useRef<HTMLFieldSetElement>(null);
  const handOver = useRef(false);
  useEffect(() => {
    if (!handOver.current) return;
    handOver.current = false;
    tiles.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
  }, [mode]);
  const pick = (index: number) => {
    setTouched(true);
    if (mode === "now") {
      setEnds({ now: index, goal: Math.max(goal, index + 1) });
      if (!arrowed.current) {
        handOver.current = true;
        setMode("goal");
      }
    } else setEnds({ now, goal: index });
    arrowed.current = false;
  };
  const hint = !order
    ? state === "paused"
      ? t("hero.paused", { defaultValue: "{{game}} is paused for now.", game })
      : state === "notOpen"
        ? t("climb.notOpen", {
            defaultValue: "{{game}} is not open yet.",
            game,
          })
        : t("climb.unavailable", {
            defaultValue: "Boosting for {{game}} is not available right now.",
            game,
          })
    : mode === "now"
      ? t("climb.tapNow", { defaultValue: "Tap your current rank." })
      : t("climb.tapGoal", { defaultValue: "Tap the rank you want to reach." });
  const choice: ClimbChoice | undefined =
    order && from && to
      ? {
          service: order.service,
          answers: { [order.from]: from.key, [order.to]: to.key },
          example: !touched,
        }
      : undefined;
  return (
    <section className="home-band home-climb" aria-labelledby={`${id}-title`}>
      <div className="wrap home-climb-wrap">
        <div className="home-head">
          <h2 id={`${id}-title`}>
            {t("climb.title", {
              defaultValue: "See a climb before you build it",
            })}
          </h2>
          <p className="home-muted">
            {t("climb.lead", {
              defaultValue: "Current rank and target rank, for {{game}}.",
              game,
            })}
          </p>
        </div>
        <div className="home-climb-row">
          <div className="ui-card home-ladder">
            <div className="home-ladder-head">
              <SegmentedControl<Mode>
                label={t("climb.which", {
                  defaultValue: "Which rank are you choosing?",
                })}
                options={[
                  {
                    value: "now",
                    label: t("climb.now", { defaultValue: "Now" }),
                  },
                  {
                    value: "goal",
                    label: t("climb.goal", { defaultValue: "Goal" }),
                  },
                ]}
                value={mode}
                onChange={setMode}
              />
              <span
                className="home-subtle"
                aria-live="polite"
                id={`${id}-hint`}
              >
                {hint}
              </span>
            </div>
            <fieldset
              ref={tiles}
              className="home-ladder-tiles"
              data-count={ranks.length}
              data-now={now}
              data-goal={goal}
              disabled={!order}
              aria-describedby={`${id}-hint`}
            >
              <legend className="visually-hidden">
                {t("climb.ranks", { defaultValue: "{{game}} ranks", game })}
              </legend>
              <span className="home-ladder-ramp" aria-hidden="true" />
              <span className="home-ladder-span" aria-hidden="true" />
              {ranks.map((rank, index) => {
                const tag =
                  index === now ? "now" : index === goal ? "goal" : undefined;
                const off =
                  !order || (mode === "now" ? index === last : index <= now);
                return (
                  <label
                    key={rank.key}
                    className="home-rank"
                    data-tier={Math.min(
                      6,
                      Math.floor((index * 6) / ranks.length) + 1,
                    )}
                    data-mark={
                      tag ?? (index > now && index < goal ? "span" : undefined)
                    }
                    data-off={(order && off) || undefined}
                  >
                    <input
                      type="radio"
                      className="visually-hidden"
                      name={`${id}-${mode}`}
                      value={rank.key}
                      checked={mode === "now" ? index === now : index === goal}
                      disabled={off}
                      onKeyDown={(event) => {
                        arrowed.current = event.key.startsWith("Arrow");
                      }}
                      onKeyUp={() => {
                        arrowed.current = false;
                      }}
                      onChange={() => {
                        pick(index);
                      }}
                    />
                    <RankEmblem
                      slug={slug}
                      source={rank.art}
                      name={rank.name}
                      fit={ranks.map((item) => item.name)}
                    />
                    <span
                      className="home-rank-name"
                      lang="en"
                      data-long={longRankName(rank.name) || undefined}
                    >
                      {rank.name}
                    </span>
                    {tag && (
                      <span className="home-rank-tag">
                        {tag === "now"
                          ? t("climb.now", { defaultValue: "Now" })
                          : t("climb.goal", { defaultValue: "Goal" })}
                      </span>
                    )}
                  </label>
                );
              })}
            </fieldset>
          </div>
          <div className="ui-card home-summary" data-raised>
            <div className="home-summary-body">
              <span className="home-subtle">
                {t("climb.yourClimb", { defaultValue: "Your climb" })}
              </span>
              <p className="home-summary-end">
                <span className="home-muted">
                  {t("climb.from", { defaultValue: "From" })}
                </span>
                <span className="home-summary-value" lang="en">
                  {from?.name}
                </span>
              </p>
              <p className="home-summary-end" data-goal>
                <span className="home-muted">
                  {t("climb.to", { defaultValue: "To" })}
                </span>
                <span className="home-summary-value" lang="en">
                  {to?.name}
                </span>
              </p>
              <p className="home-summary-price">
                <span className="home-muted">
                  {t("climb.estimate", { defaultValue: "Estimate" })}
                </span>
                {/* Nothing moves near money (§10.2): the figure updates in place. */}
                <span data-money-slot>
                  {figure ? (
                    <span className="home-money">
                      {formatMoney(figure.amount_minor, figure.currency)}
                    </span>
                  ) : (
                    <span className="home-subtle">
                      {!order
                        ? state === "paused"
                          ? catalogT("gameState.paused", {
                              defaultValue: "Paused",
                            })
                          : state === "notOpen"
                            ? t("climb.notOpenShort", {
                                defaultValue: "Not open yet",
                              })
                            : t("climb.unavailableShort", {
                                defaultValue: "Not available now",
                              })
                        : order.priced && estimate.state === "checking"
                          ? t("climb.updating", { defaultValue: "Updating…" })
                          : t("climb.nextStep", {
                              defaultValue: "Priced in the next step",
                            })}
                    </span>
                  )}
                </span>
              </p>
              <p className="home-subtle home-small">
                {t("climb.notReserved", {
                  defaultValue:
                    "Not reserved. Price and availability are confirmed when you continue.",
                })}
              </p>
            </div>
            {order && choice ? (
              <Link
                className="btn"
                data-variant="primary"
                data-size="lg"
                to={order.path}
                state={{ climbChoice: choice }}
              >
                {t("climb.build", { defaultValue: "Build this climb" })}
                <Icon name="arrow-right" directional />
              </Link>
            ) : (
              <button
                type="button"
                className="btn"
                data-variant="primary"
                data-size="lg"
                disabled
                aria-describedby={`${id}-hint`}
              >
                {t("climb.build", { defaultValue: "Build this climb" })}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
