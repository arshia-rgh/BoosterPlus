import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion, usePreview3d } from "./flag";
import { useI18n } from "../i18n/provider";
import type { HeroScene } from "./hero-scene";
import type { RankScene, RankSceneState } from "./rank-scene";

/** Games with a depth map for the 3D hero (hero-scene.ts). */
const depthGames = new Set(["mlbb"]);

/**
 * 3D preview hero (06-3d-plan §7.2). Rendered inside the hero aperture;
 * nothing renders or loads unless the preview is on. The still image stays
 * underneath as the fallback and under reduced motion.
 */
export function Hero3d({ game }: { game: string | null }) {
  const { t } = useI18n("ui");
  const on = usePreview3d();
  const host = useRef<HTMLSpanElement>(null);
  const scene = useRef<HeroScene | null>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const element = host.current;
    const image = element?.parentElement?.querySelector("img");
    if (!on || !element || !image || !game || !depthGames.has(game)) return;
    if (prefersReducedMotion()) return;
    let cancelled = false;
    Promise.all([import("./hero-scene"), image.decode().catch(() => undefined)])
      .then(([module]) => {
        if (cancelled || image.naturalWidth === 0) return;
        scene.current = module.createHeroScene({
          host: element,
          image,
          game,
          onReady: () => {
            setReady(true);
          },
        });
      })
      .catch(() => {
        /* The still image remains. */
      });
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
      setReady(false);
    };
  }, [on, game]);
  useEffect(() => {
    scene.current?.setPaused(paused);
  }, [paused]);
  if (!on) return null;
  return (
    <span ref={host} className="preview3d-hero" data-ready={ready || undefined}>
      {ready && (
        <button
          type="button"
          className="preview3d-pause"
          aria-pressed={paused}
          onClick={() => {
            setPaused((value) => !value);
          }}
        >
          {paused
            ? t("preview3d.play", { defaultValue: "Play 3D scene" })
            : t("preview3d.pause", { defaultValue: "Pause 3D scene" })}
        </button>
      )}
    </span>
  );
}

/**
 * 3D preview rank stage (06-3d-plan §7.3), inside the existing stage. The
 * CSS plates keep their layout and names; the coins follow their positions.
 */
export function RankStage3d({
  sprite,
  ...state
}: RankSceneState & { sprite: string }) {
  const on = usePreview3d();
  const host = useRef<HTMLSpanElement>(null);
  const scene = useRef<RankScene | null>(null);
  const latest = useRef<RankSceneState>(state);
  useEffect(() => {
    const element = host.current;
    const stage = element?.parentElement;
    if (!on || !element || !stage || prefersReducedMotion()) return;
    let cancelled = false;
    import("./rank-scene")
      .then((module) => {
        if (cancelled) return;
        scene.current = module.createRankScene({
          host: element,
          stage,
          sprite,
          onReady: () => {
            stage.dataset.preview3d = "";
          },
        });
        scene.current.update(latest.current);
      })
      .catch(() => {
        /* The CSS stage remains. */
      });
    return () => {
      cancelled = true;
      scene.current?.dispose();
      scene.current = null;
      delete stage.dataset.preview3d;
    };
  }, [on, sprite]);
  const { from, to, steps } = state;
  useEffect(() => {
    latest.current = { from, to, steps };
    scene.current?.update(latest.current);
  }, [from, to, steps]);
  if (!on) return null;
  return <span ref={host} className="preview3d-rank" />;
}

/**
 * Turns on the card tilt and shows the preview badge with a way out.
 * Mounted once in the root layout.
 */
export function Preview3dRoot() {
  const { t } = useI18n("ui");
  const on = usePreview3d();
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement;
    root.dataset.preview3d = "";
    let stop: (() => void) | undefined;
    let cancelled = false;
    if (!prefersReducedMotion())
      import("./tilt")
        .then((module) => {
          if (!cancelled) stop = module.startTilt();
        })
        .catch(() => undefined);
    else import("./preview3d.css").catch(() => undefined);
    return () => {
      cancelled = true;
      stop?.();
      delete root.dataset.preview3d;
    };
  }, [on]);
  if (!on) return null;
  return (
    <p
      className="preview3d-badge"
      role="note"
      title={t("preview3d.title", {
        defaultValue: "Experimental 3D preview; not the approved design",
      })}
    >
      {t("preview3d.badge", { defaultValue: "3D preview" })}
      <a className="standalone-link" href="?3d=off">
        {t("preview3d.turnOff", { defaultValue: "Turn off" })}
      </a>
    </p>
  );
}
