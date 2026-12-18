import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSceneState } from "./gate";
import { claimMoment, type MomentDecision } from "./moment-state";
import { Stage } from "./stage";
import type { MomentKind, MomentModel, StageStatus } from "./types";
import { momentCrops, momentPosterNames, previewPosters } from "./poster";
import "./moment-region.css";

/** What the route passes in: no ids, prices or names reach the scene (§14.6). */
export type MomentScene = Omit<MomentModel, "type" | "kind" | "final">;

/** One moment per order per page view (§10.2), across every block. */
const shownThisView = new Map<string, MomentKind>();

/**
 * The final-frame poster name for this moment (§10.4, §16.4), rendered from
 * the finished scene by scripts/render-scene-posters.mjs; null when none
 * exists, and then the Static tier shows only the page's text.
 */
export function momentPosterName(kind: MomentKind, scene: MomentScene) {
  const name =
    kind === "request"
      ? "moment-request"
      : [
          "moment",
          kind,
          scene.variant,
          scene.object,
          ...(scene.object === "token" && scene.target ? [scene.target] : []),
        ].join("-");
  return momentPosterNames.has(name) ? name : null;
}

const posterBase = "/artwork/scenes/posters";

/** 16:9 below 768 and 21:9 from 768, AVIF → WebP → JPEG; `alt=""` (§13). */
function MomentPoster({ name }: { name: string }) {
  const set = (crop: keyof typeof momentCrops, ext: string) =>
    // eslint-disable-next-line security/detect-object-injection -- crop is the closed "wide" | "narrow" union.
    momentCrops[crop]
      .map(
        (width) =>
          `${posterBase}/${name}-${crop}-${String(width)}.${ext} ${String(width)}w`,
      )
      .join(", ");
  const wide = "(min-width: 768px)";
  const sizes = "(min-width: 768px) 660px, 100vw";
  return (
    <picture>
      {(["avif", "webp", "jpg"] as const).map((ext) => (
        <source
          key={`wide-${ext}`}
          media={wide}
          type={ext === "jpg" ? "image/jpeg" : `image/${ext}`}
          sizes={sizes}
          srcSet={set("wide", ext)}
        />
      ))}
      {(["avif", "webp"] as const).map((ext) => (
        <source
          key={`narrow-${ext}`}
          type={`image/${ext}`}
          sizes={sizes}
          srcSet={set("narrow", ext)}
        />
      ))}
      <img
        alt=""
        width={768}
        height={432}
        sizes={sizes}
        decoding="async"
        loading="lazy"
        srcSet={set("narrow", "jpg")}
        src={`${posterBase}/${name}-narrow-768.jpg`}
      />
    </picture>
  );
}

/**
 * A confirmation moment region (threejs-experience-spec §10.4): the last
 * child of its confirmation block, after the text and actions. It renders
 * only when the server state the route derived (`decision`) is this block's
 * kind, only on the first observation in this browser (flag written before
 * playback, fail closed), and disappears at once when the state moves on.
 * It never starts or delays anything: there is no callback out of it.
 */
export function MomentRegion({
  orderId,
  kind,
  decision,
  scene,
  focusTarget,
}: {
  orderId: string;
  kind: MomentKind;
  decision: MomentDecision | null;
  scene: MomentScene;
  /** The block's confirmation text, focused if Skip vanishes with focus. */
  focusTarget: () => HTMLElement | null;
}) {
  const { tier, minimal } = useSceneState();
  const region = useRef<HTMLDivElement>(null);
  const claim = useRef<{ key: string; promise: Promise<boolean> } | null>(null);
  const [allowed, setAllowed] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const [final, setFinal] = useState(false);
  const skipFocused = useRef(false);
  const key = `${orderId}:${kind}`;
  const active = decision?.kind === kind && !gone;
  // Moment posters ship with the 3D experience in every build (released
  // 15 November 2026); only the unit test runner has none.
  const poster = previewPosters ? momentPosterName(kind, scene) : null;
  const showable = tier !== "static" || poster !== null;

  useEffect(() => {
    if (!active || !showable) return;
    const other = shownThisView.get(orderId);
    if (other && other !== kind) return;
    // Refs survive Strict Mode's double effect, so one claim serves both;
    // a real remount (refresh, Back, section change) finds the flag.
    if (claim.current?.key !== key)
      claim.current = { key, promise: claimMoment(orderId, kind) };
    let cancelled = false;
    void claim.current.promise.then((ok) => {
      if (cancelled || !ok) return;
      shownThisView.set(orderId, kind);
      setAllowed(key);
    });
    return () => {
      cancelled = true;
    };
  }, [active, showable, key, orderId, kind]);

  // State moved on while shown: remove the region for this page view.
  const visible = allowed === key;
  if (visible && !gone && decision?.kind !== kind) setGone(true);

  // §10.4: when Skip disappears while focused, focus moves to the block's
  // confirmation text instead of dropping to the document.
  // Consumed once per Skip, and the target is read through a ref, so later
  // re-renders (polling) never move focus again.
  const [handoff, setHandoff] = useState(0);
  const handled = useRef(0);
  const target = useRef(focusTarget);
  useLayoutEffect(() => {
    target.current = focusTarget;
  });
  useLayoutEffect(() => {
    if (!handoff || handled.current === handoff) return;
    handled.current = handoff;
    const current = document.activeElement;
    if (current && current !== document.body && current.isConnected) return;
    const element = target.current();
    if (!element) return;
    if (!element.hasAttribute("tabindex"))
      element.setAttribute("tabindex", "-1");
    element.focus();
  }, [handoff]);

  // Escape inside the block jumps to the final frame (§10.4).
  useEffect(() => {
    const block = region.current?.parentElement;
    if (!visible || !block) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFinal(true);
    };
    block.addEventListener("keydown", escape);
    return () => {
      block.removeEventListener("keydown", escape);
    };
  }, [visible]);

  // §10.4: a hidden tab ends a playing moment without replay — it resumes
  // on its final frame, never from the start. Attached at commit, not after
  // paint, so a tab hidden right after the moment commits is not missed (#298).
  useLayoutEffect(() => {
    if (!visible) return;
    const hidden = () => {
      if (document.visibilityState === "hidden") setFinal(true);
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [visible]);

  if (!visible || !active) return null;
  const model: MomentModel | null =
    tier === "static"
      ? null
      : { type: "moment", kind, ...scene, final: final || minimal };
  return (
    <div
      ref={region}
      className="moment-region"
      onFocus={(event) => {
        skipFocused.current = event.target.matches(
          ".stage-control[data-place='skip']",
        );
      }}
    >
      <Stage
        kind="moment"
        model={model}
        poster={poster ? <MomentPoster name={poster} /> : <span />}
        onStatus={(status: StageStatus) => {
          // The Skip button is still mounted here; hand focus over after the
          // commit that removes it (the layout effect below).
          if (status.moment === "done" && skipFocused.current) {
            skipFocused.current = false;
            setHandoff((count) => count + 1);
          }
        }}
      />
    </div>
  );
}
