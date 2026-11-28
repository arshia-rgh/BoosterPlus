import type { MedallionModule } from "./medallion-slot";

/**
 * The storefront's endpoint-medallion loader (BT-10b step 2, interface I-1;
 * owner OA-2). root.tsx provides it through MedallionContext; the admin and
 * booster roots provide nothing, so their builds never reach Three.js.
 *
 * Order, once per document (the tier is fixed per document, as in gate.ts):
 * 1. after the page's `load` event and an idle moment, so the medallions
 *    never compete with the first render or the largest contentful paint;
 * 2. a cheap check with no download: a wide (≥ 1024 px) window, a fine
 *    pointer, no Save-Data, no forced colours and no known memory under
 *    4 GB, the parts of the Full tier known without WebGL, so phones,
 *    tablets and those settings fetch nothing (round 10, threejs N-3);
 * 3. the full tier rule (scenes/gate.ts selectTier: no Save-Data, forced
 *    colours, low memory, small desktop, missing WebGL 2 or a software
 *    renderer), from its own small chunk;
 * 4. only on the Full tier, the medallion chunk (Three.js and the scene).
 *
 * Anything else rejects, and MedallionSlot keeps the 2D emblem. Reduced
 * motion is decided before this is called (MedallionSlot).
 */
export type MedallionImports = {
  gate: () => Promise<typeof import("../scenes/gate")>;
  medallion: () => Promise<MedallionModule>;
};

const defaultImports: MedallionImports = {
  gate: () => import("../scenes/gate"),
  medallion: () => import("./medallion"),
};

/** Resolves after `load` plus an idle moment. */
export function afterLoadIdle(): Promise<void> {
  return new Promise((resolve) => {
    const idle = () => {
      if (typeof window.requestIdleCallback === "function")
        window.requestIdleCallback(
          () => {
            resolve();
          },
          { timeout: 2000 },
        );
      else
        window.setTimeout(() => {
          resolve();
        }, 200);
    };
    if (document.readyState === "complete") idle();
    else window.addEventListener("load", idle, { once: true });
  });
}

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/** The parts of the Full tier known without a download or WebGL. */
export function wideFinePointer() {
  if (window.innerWidth < 1024) return false;
  if (typeof window.matchMedia !== "function") return false;
  if (window.matchMedia("(pointer: coarse)").matches) return false;
  if (window.matchMedia("(forced-colors: active)").matches) return false;
  const hints = navigator as NavigatorHints;
  if (hints.connection?.saveData === true) return false;
  return !(hints.deviceMemory !== undefined && hints.deviceMemory < 4);
}

export class NotFullTier extends Error {
  constructor() {
    super("The endpoint medallions run on the Full tier only.");
    this.name = "NotFullTier";
  }
}

/** A memoized loader: one decision and one download per document. */
export function medallionLoader(imports: MedallionImports = defaultImports) {
  let pending: Promise<MedallionModule> | null = null;
  return function loadMedallion() {
    pending ??= (async () => {
      await afterLoadIdle();
      if (!wideFinePointer()) throw new NotFullTier();
      const { readEnvironment, selectTier } = await imports.gate();
      if (selectTier(readEnvironment()).tier !== "full")
        throw new NotFullTier();
      return imports.medallion();
    })();
    return pending;
  };
}

/** The storefront root's loader. */
export const loadMedallion = medallionLoader();
