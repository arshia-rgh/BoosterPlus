import { useEffect, useRef, useState, type ReactNode } from "react";
import { setPaused, useSceneState } from "./gate";
import { useI18n } from "../i18n/provider";
import type {
  SceneFactory,
  SceneModel,
  ScrollProbe,
  StageKind,
  StageStatus,
} from "./types";
import type { StageHandle } from "./host";
import "./stage.css";

/**
 * Scene modules are lazy chunks (§14.2); each kind names its module. BT-10a
 * (R-018): the story, portal, item and moment entries are removed, so those
 * kinds keep their poster and never request a scene; their modules stay on
 * disk, unimported.
 */
const loaders: Partial<
  Record<StageKind, () => Promise<{ default: SceneFactory }>>
> = {
  ascent: () => import("./scene-ascent"),
  preview: () => import("./scene-ascent"),
  package: () => import("./scene-ascent"),
};

const idle: StageStatus = {
  live: false,
  ready: false,
  ambient: false,
  moment: null,
};

/**
 * §14.3: the host is requested only after `load` and an idle callback, and
 * only once the stage is within one viewport of being visible.
 */
function whenNearAndIdle(element: HTMLElement, run: () => void) {
  let cancelled = false;
  let observer: IntersectionObserver | undefined;
  let idleId = 0;
  let timer = 0;
  const near = () => {
    if (cancelled) return;
    if (typeof IntersectionObserver !== "function") {
      run();
      return;
    }
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer?.disconnect();
          if (!cancelled) run();
        }
      },
      { rootMargin: "100% 0px" },
    );
    observer.observe(element);
  };
  const schedule = () => {
    if (typeof requestIdleCallback === "function")
      idleId = requestIdleCallback(near, { timeout: 2000 });
    else timer = window.setTimeout(near, 200);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    cancelled = true;
    observer?.disconnect();
    window.removeEventListener("load", schedule);
    if (idleId && typeof cancelIdleCallback === "function")
      cancelIdleCallback(idleId);
    window.clearTimeout(timer);
  };
}

/**
 * A stage (§4.1): the only place a scene renders. The poster is the complete
 * static experience and stays underneath the canvas; the canvas and poster
 * are aria-hidden, the stage control is their sibling. Nothing here reaches
 * order, payment, wallet or identity code (§14.6).
 */
export function Stage({
  kind,
  model,
  poster,
  className,
  select,
  hover,
  probe,
  onStatus,
  children,
  hold = false,
  transitionName,
  minWidth = 0,
}: {
  kind: StageKind;
  /** Null keeps the poster: the projection could not be built. */
  model: SceneModel | null;
  poster: ReactNode;
  className?: string | undefined;
  select?: ((value: string) => void) | undefined;
  hover?: ((value: string | null) => void) | undefined;
  probe?: ScrollProbe | undefined;
  onStatus?: ((status: StageStatus) => void) | undefined;
  /** HTML that belongs to the stage (inspect buttons), after the stage. */
  children?: ReactNode;
  /** Keep the poster only (e.g. while a View Transition snapshots it). */
  hold?: boolean | undefined;
  /** Portal passage (§7, §11): the stage container carries the name. */
  transitionName?: string | undefined;
  /** Below this viewport width the stage stays a poster (§6.5, §7: phones). */
  minWidth?: number | undefined;
}) {
  const { t } = useI18n("ui");
  const { tier, minimal, paused } = useSceneState();
  const element = useRef<HTMLDivElement>(null);
  const handle = useRef<StageHandle | null>(null);
  const latest = useRef({ model, select, hover, probe, onStatus });
  const [status, setStatus] = useState<StageStatus>(idle);
  const modelKey = model ? JSON.stringify(model) : "";
  // Set through CSSOM after hydration, never as an SSR style (CSP, §14.5).
  useEffect(() => {
    const stage = element.current;
    if (!stage || !transitionName) return;
    stage.style.setProperty("view-transition-name", transitionName);
    return () => {
      stage.style.removeProperty("view-transition-name");
    };
  }, [transitionName]);
  useEffect(() => {
    latest.current = { model, select, hover, probe, onStatus };
  });
  // A stage with a minimum width registers only while the viewport is wide
  // enough, and leaves (releasing its scene) when it narrows below it.
  const [wideEnough, setWideEnough] = useState(minWidth === 0);
  useEffect(() => {
    if (minWidth === 0) return;
    const update = () => {
      setWideEnough(window.innerWidth >= minWidth);
    };
    update();
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
    };
  }, [minWidth]);
  useEffect(() => {
    const stage = element.current;
    if (!stage || tier === "static" || hold || !modelKey) return;
    if (!wideEnough) return;
    // eslint-disable-next-line security/detect-object-injection -- Typed key or numeric index from scene code, never user input.
    const load = loaders[kind];
    // A retired kind has no scene: the poster is the whole stage.
    if (!load) return;
    let cancelled = false;
    const stop = whenNearAndIdle(stage, () => {
      // §14.3: wait for the surface's own CSS entrance (bounded at 1.5 s).
      const running =
        typeof stage.getAnimations === "function"
          ? stage.getAnimations({ subtree: true })
          : [];
      Promise.race([
        Promise.allSettled(running.map((animation) => animation.finished)),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ])
        // A cancelled or newly ineligible startup (unmounted, tier now
        // static, model gone) stops here, before any Three.js is imported.
        .then(() =>
          cancelled || !latest.current.model ? null : import("./host"),
        )
        .then((host) => {
          const current = latest.current.model;
          if (!host || cancelled || !current) return;
          const { registerStage } = host;
          handle.current = registerStage({
            element: stage,
            kind,
            tier,
            minimal,
            load,
            model: current,
            select: (value) => latest.current.select?.(value),
            hover: (value) => latest.current.hover?.(value),
            probe: latest.current.probe
              ? () => latest.current.probe?.() ?? { chapter: 0, progress: 0 }
              : undefined,
            status: (next) => {
              if (cancelled) return;
              setStatus(next);
              latest.current.onStatus?.(next);
            },
          });
        })
        .catch(() => {
          /* The poster is the complete experience (§6.8). */
        });
    });
    return () => {
      cancelled = true;
      stop();
      handle.current?.unregister();
      handle.current = null;
      setStatus(idle);
    };
    // The model reaches the host through update(); registering once per tier.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, tier, minimal, hold, modelKey === "", wideEnough]);
  useEffect(() => {
    if (model) handle.current?.update(model);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelKey]);
  const skip = status.moment === "playing" && (
    <button
      type="button"
      className="btn stage-control"
      data-variant="secondary"
      data-place="skip"
      onClick={() => handle.current?.skip()}
    >
      {t("scenes.skipAnimation", { defaultValue: "Skip animation" })}
    </button>
  );
  return (
    <>
      <div
        ref={element}
        className={["stage", className].filter(Boolean).join(" ")}
        data-kind={kind}
        data-live={status.live || undefined}
        data-ready={(status.live && status.ready) || undefined}
      >
        {skip}
        <div className="stage-poster" aria-hidden="true">
          {poster}
        </div>
        {status.ambient && (
          <button
            type="button"
            className="btn stage-control"
            data-variant="secondary"
            onClick={() => {
              setPaused(!paused);
            }}
          >
            {paused
              ? t("scenes.playScene", { defaultValue: "Play scene" })
              : t("scenes.pauseScene", { defaultValue: "Pause scene" })}
          </button>
        )}
      </div>
      {children}
    </>
  );
}
