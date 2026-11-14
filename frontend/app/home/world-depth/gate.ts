import { useEffect, type RefObject } from "react";
import { readPreview3d } from "../../preview3d/flag";

/**
 * World depth gate (DESIGN §11.2, D4; docs/redesign/06-3d-plan.md §3.3).
 * This file stays in the home chunk and decides, without loading anything,
 * whether the WebGL island may run. The island itself is a separate chunk
 * with its own budget.
 */

/**
 * Depth maps per bundled game. `reviewed` stays false until the owner decides
 * the depth-map source (DESIGN §15.2 item 5); until then the effect runs only
 * with the preview opt-in.
 */
export const depthMaps: Partial<Record<string, { reviewed: boolean }>> = {
  mlbb: { reviewed: false },
};

/**
 * `?world-depth=preview` shows an unreviewed depth map for owner review. It
 * works only in the dev server or in a build made with
 * VITE_WORLD_DEPTH_PREVIEW=1, never in a normal production build (review
 * W3D-03).
 */
export const previewParameter = "world-depth";
const previewBuild =
  import.meta.env.DEV || import.meta.env.VITE_WORLD_DEPTH_PREVIEW === "1";
const sessionKey = "playora.world-depth.played";
/** Later than this after navigation start, motion would surprise. */
export const startDeadline = 4000;

export type DepthEnvironment = {
  game: string | null;
  search: string;
  /** Whether this build honours the preview parameter. */
  previewBuild: boolean;
  reducedMotion: boolean;
  forcedColors: boolean;
  saveData: boolean;
  deviceMemory: number | undefined;
  played: boolean;
};

export function depthAllowed(env: DepthEnvironment) {
  if (!env.game) return false;
  const map = depthMaps[env.game];
  if (!map) return false;
  const preview =
    env.previewBuild &&
    new URLSearchParams(env.search).get(previewParameter) === "preview";
  if (!map.reviewed && !preview) return false;
  if (env.reducedMotion || env.forcedColors || env.saveData) return false;
  if (env.deviceMemory !== undefined && env.deviceMemory < 4) return false;
  // Previews replay on every load so the owner can judge it again.
  return preview || !env.played;
}

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/** Unknown media support counts as a match: the effect then stays off. */
function media(query: string) {
  return typeof matchMedia === "function" ? matchMedia(query).matches : true;
}

function readEnvironment(game: string | null): DepthEnvironment {
  const hints = navigator as NavigatorHints;
  let played = false;
  try {
    played = sessionStorage.getItem(sessionKey) === "1";
  } catch {
    /* Storage blocked: the effect may play again; nothing else depends on it. */
  }
  return {
    game,
    search: location.search,
    previewBuild,
    reducedMotion:
      document.documentElement.dataset.motion === "reduce" ||
      media("(prefers-reduced-motion: reduce)"),
    forcedColors: media("(forced-colors: active)"),
    saveData: hints.connection?.saveData === true,
    deviceMemory: hints.deviceMemory,
    played,
  };
}

export function markPlayed() {
  try {
    sessionStorage.setItem(sessionKey, "1");
  } catch {
    /* See readEnvironment. */
  }
}

/**
 * Resolves once the hero entrance (aperture opens, text rises; home.css) has
 * finished, so two motions never stack at the focal point (review W3D-02).
 * Bounded, so a stuck animation cannot hold the effect past its deadline.
 */
function entranceFinished(hero: HTMLElement) {
  const running = [
    ...hero.querySelectorAll(".home-hero-art, .home-hero-text"),
  ].flatMap((element) =>
    typeof element.getAnimations === "function" ? element.getAnimations() : [],
  );
  return Promise.race([
    Promise.allSettled(running.map((animation) => animation.finished)),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
}

function afterLoadAndIdle(run: () => void) {
  let idle = 0;
  let timer = 0;
  const schedule = () => {
    if (typeof requestIdleCallback === "function")
      idle = requestIdleCallback(run, { timeout: 600 });
    else timer = window.setTimeout(run, 120);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idle && typeof cancelIdleCallback === "function")
      cancelIdleCallback(idle);
    window.clearTimeout(timer);
  };
}

/**
 * Plays World depth once on the hero aperture inside `hero` when every
 * condition holds; otherwise does nothing and loads nothing.
 */
export function useWorldDepth(
  hero: RefObject<HTMLElement | null>,
  game: string | null,
) {
  useEffect(() => {
    // The 3D preview hero replaces this effect while the preview is on.
    if (readPreview3d() || !depthAllowed(readEnvironment(game)) || !game)
      return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    const stopWaiting = afterLoadAndIdle(() => {
      if (cancelled || performance.now() > startDeadline) return;
      const section = hero.current;
      const aperture = section?.querySelector<HTMLElement>(".aperture");
      const image = aperture?.querySelector("img");
      if (!section || !aperture || !image) return;
      // Fetch the island while the entrance runs; start only after it ends.
      Promise.all([import("./world-depth"), entranceFinished(section)])
        .then(([{ playWorldDepth }]) => {
          if (cancelled) return;
          dispose = playWorldDepth({
            aperture,
            image,
            game,
            deadline: startDeadline,
            onStart: markPlayed,
          });
        })
        .catch(() => {
          /* The still image is the complete experience. */
        });
    });
    return () => {
      cancelled = true;
      stopWaiting();
      dispose?.();
    };
  }, [hero, game]);
}
