import { useRef, useState, type KeyboardEvent } from "react";
import { useSceneState } from "./gate";
import { useI18n } from "../i18n/provider";
import { ScenePoster } from "./poster";
import { Stage } from "./stage";
import type { ItemModel, StageStatus } from "./types";
import "./item-stage.css";

/**
 * §9.3 eligibility, from the card's own data path: the item has no art of
 * its own (shared game art or no valid artwork) and its title's leading
 * amount is in "Diamonds". The caller passes the results of the card's
 * `sharedGameArt`/`validArtwork` test and `itemAmount` parser, so the scene
 * and the visible amount can never disagree. Anything else: no stage.
 */
export function diamondTier(
  noOwnArt: boolean,
  amount: { amount: string; unit: string } | undefined,
): 1 | 3 | 5 | 7 | null {
  if (!noOwnArt || !amount) return null;
  if (amount.unit.trim().toLowerCase() !== "diamonds") return null;
  const value = Number(amount.amount.replaceAll(",", ""));
  if (!Number.isFinite(value) || value <= 0) return null;
  if (value < 100) return 1;
  if (value < 500) return 3;
  if (value < 2000) return 5;
  return 7;
}

const maxTurn = 2;
const itemPosters = {
  1: "item-crystals-1",
  3: "item-crystals-3",
  5: "item-crystals-5",
  7: "item-crystals-7",
} as const;

/**
 * The inspectable item stage. Its poster is the rest frame rendered from
 * this scene per crystal tier (§16.3), so Static, reduced motion and no-JS
 * show the same still the canvas fades in over; the amount stays the h1.
 * "Turn left", "Turn right" and "Reset view" appear only while the scene is
 * live, since they move only it.
 */
export function ItemStage({
  crystals,
  className,
}: {
  crystals: 1 | 3 | 5 | 7;
  className?: string;
}) {
  const { t } = useI18n("ui");
  const { tier } = useSceneState();
  const [turn, setTurn] = useState(0);
  const [live, setLive] = useState(false);
  const left = useRef<HTMLButtonElement>(null);
  const right = useRef<HTMLButtonElement>(null);
  const reset = useRef<HTMLButtonElement>(null);
  const model: ItemModel | null =
    tier === "static" ? null : { type: "item", crystals, turn };
  /**
   * The clamp is visible: Turn left/right disable at ±30° and Reset only
   * works once turned. A focused button about to be disabled hands focus to
   * one that stays enabled, so focus never drops out of the group.
   */
  const go = (next: number) => {
    const value = Math.max(-maxTurn, Math.min(maxTurn, next));
    const focused = document.activeElement;
    const keep =
      value === -maxTurn
        ? right.current
        : value === maxTurn
          ? left.current
          : value === 0
            ? right.current
            : null;
    const disabling =
      (value === -maxTurn && focused === left.current) ||
      (value === maxTurn && focused === right.current) ||
      (value === 0 && focused === reset.current);
    if (disabling) keep?.focus();
    setTurn(value);
  };
  const keys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") go(turn - 1);
    else if (event.key === "ArrowRight") go(turn + 1);
    else return;
    event.preventDefault();
  };
  return (
    <Stage
      kind="item"
      className={["shop-item-stage", className].filter(Boolean).join(" ")}
      model={model}
      poster={
        <ScenePoster
          // eslint-disable-next-line security/detect-object-injection -- crystals is the closed 1 | 3 | 5 | 7 union.
          name={itemPosters[crystals]}
          sizes="(min-width: 1024px) 58vw, 100vw"
          max={1200}
          height={750}
        />
      }
      onStatus={(status: StageStatus) => {
        // Once the scene has shown, the inspect buttons stay for this page
        // view: unmounting them when the stage scrolls out of the live
        // election would drop focus (WCAG 2.4.3). The turn state is kept in
        // the model and applies when the stage is live again.
        if (status.live && status.ready) setLive(true);
      }}
      select={(value) => {
        const next = Number(value);
        if (Number.isInteger(next)) go(next);
      }}
    >
      {live && tier !== "static" && (
        // Arrow keys work while focus is in this group (§9.3).
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- arrow keys for the native buttons inside (§9.3).
        <div
          className="shop-item-inspect"
          role="group"
          aria-label={t("scenes.rotateItem", {
            defaultValue: "Rotate the item",
          })}
          onKeyDown={keys}
        >
          <button
            ref={left}
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={turn <= -maxTurn}
            onClick={() => {
              go(turn - 1);
            }}
          >
            {t("scenes.turnLeft", { defaultValue: "Turn left" })}
          </button>
          <button
            ref={right}
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={turn >= maxTurn}
            onClick={() => {
              go(turn + 1);
            }}
          >
            {t("scenes.turnRight", { defaultValue: "Turn right" })}
          </button>
          <button
            ref={reset}
            type="button"
            className="btn"
            data-variant="secondary"
            disabled={turn === 0}
            onClick={() => {
              go(0);
            }}
          >
            {t("scenes.resetView", { defaultValue: "Reset view" })}
          </button>
        </div>
      )}
    </Stage>
  );
}
