import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  attachMedallion,
  medallionMemory,
  medallionShaderReport,
  medallionTurns,
  type MedallionHandle,
} from "./medallion-scene";
import type { MedallionSlotProps } from "./medallion-slot";
import "./medallion.css";

/**
 * The endpoint medallion (BT-10b, interface I-1; owner OA-2). Loaded only
 * through medallion-loader.ts, which has already established the Full tier
 * (scenes/gate.ts selectTier), and only by MedallionSlot, which renders
 * nothing under reduced motion (device or setting).
 *
 * The canvas is decorative (the endpoint's name is text beside it) and never
 * changes layout: it is absolutely placed over the box, and the box keeps
 * its 2D emblem until the first frame is drawn (data-medallion="ready").
 *
 * The canvas exists only while its box is displayed (a non-empty box). A
 * read-only ladder renders both its track and its From/To rows, and CSS
 * shows one of them by container width (package-ladder.css), so only the
 * shown endpoints hold a canvas, and a box that is hidden later detaches.
 *
 * Measuring and attaching run in layout effects, before the browser paints,
 * and the scene draws an endpoint's first frame as it attaches. So when a
 * rank change moves an endpoint to another stop, its medallion is there,
 * turning from the old rank, in the first painted frame: no frame of the 2D
 * emblem first. (Only on the client: this module loads after hydration.)
 *
 * The tier is decided once per document, but a window narrowed below
 * 1024 px detaches its medallions, and widening it again re-attaches them
 * (round 10, threejs N-2: never below 1024).
 */
const wideQuery = "(min-width: 1024px)";
function subscribeWide(listener: () => void) {
  const media = window.matchMedia(wideQuery);
  media.addEventListener("change", listener);
  return () => {
    media.removeEventListener("change", listener);
  };
}
function wideNow() {
  return window.matchMedia(wideQuery).matches;
}
function useWide() {
  return useSyncExternalStore(subscribeWide, wideNow, () => false);
}

export function Medallion({
  family,
  box,
  endpoint,
  turnFrom,
}: MedallionSlotProps) {
  const wide = useWide();
  // Whether the endpoint box is displayed: null until measured.
  const [displayed, setDisplayed] = useState<boolean | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<MedallionHandle | null>(null);
  const familyNow = useRef(family);
  const turnFromNow = useRef(turnFrom);
  // The canvas renders until the box is known to be hidden: its DOM parent
  // is the box. On a stop change the new box's ref (`box`) is attached
  // only after this component's layout effects run, so the box is found
  // from the canvas, not from the ref. A hidden box loses the canvas in
  // the same pass, before paint; medallion.css keeps a canvas that isn't
  // ready invisible meanwhile.
  const render = wide && displayed !== false;
  useLayoutEffect(() => {
    const element: HTMLElement | null =
      canvas.current?.parentElement ?? box.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setDisplayed(rect.width > 0 && rect.height > 0);
    };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [box, wide]);
  const shown = wide && displayed === true;
  useLayoutEffect(() => {
    const target = canvas.current;
    const element = target?.parentElement;
    if (!shown || !target || !element) return;
    // P-3, the rank-up moment: the coin rests on the starting rank and turns
    // once to the goal when the status card is first seen (the hook sets
    // data-moment-seen, the same t = 0 as the ladder fill). If the card loses
    // that mark before the flag is written, the fill replays, so the coin
    // rests on the start again. A card already seen shows the goal, still.
    const from = turnFromNow.current;
    const card = from ? element.closest("[data-moment]") : null;
    const seen = () => !!card?.hasAttribute("data-moment-seen");
    const attached = attachMedallion(
      element,
      target,
      familyNow.current,
      endpoint,
      from && !seen() ? from : undefined,
    );
    handle.current = attached;
    let watch: MutationObserver | null = null;
    if (from && card && !seen()) {
      watch = new MutationObserver(() => {
        if (seen()) attached.turn();
        else attached.rest(from);
      });
      watch.observe(card, { attributeFilter: ["data-moment-seen"] });
    }
    return () => {
      watch?.disconnect();
      attached.detach();
      handle.current = null;
    };
  }, [shown, endpoint]);
  useEffect(() => {
    familyNow.current = family;
    handle.current?.setFamily(family);
  }, [family]);
  if (!render) return null;
  return <canvas ref={canvas} className="rank-medallion" aria-hidden="true" />;
}

// Diagnostics for the shader-link and lifecycle checks
// (scripts/check-medallion-shaders.mjs, check-scene-lifecycle.mjs). Present
// only once this chunk has loaded, that is on the Full tier.
declare global {
  interface Window {
    __playoraMedallions?: {
      shaderReport: typeof medallionShaderReport;
      memory: typeof medallionMemory;
      turns: typeof medallionTurns;
    };
  }
}
if (typeof window !== "undefined")
  window.__playoraMedallions = {
    shaderReport: medallionShaderReport,
    memory: medallionMemory,
    turns: medallionTurns,
  };
