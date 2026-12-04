import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useMotionReduced } from "../ui/reduced-motion";

/**
 * The optional endpoint-medallion slot (interface I-1, register R-018,
 * implementation-plan BT-03 / BT-10b). B's RankLadder renders it inside each
 * endpoint box. It never changes layout: the 2D emblem stays in the box, and
 * a medallion hides it (data-medallion="ready" on the box) only after its
 * canvas has drawn a first frame.
 *
 * BT-10b step 2 (owner OA-2, 20 November 2026: "Ship 3D coins."). The
 * storefront root provides the loader (medallion-loader.ts) through
 * MedallionContext. The dynamic import lives there, not here, because this
 * file is also in the admin and booster builds, which must carry no Three.js
 * (check-scene-budget.mjs --boundary): there the context is null and this
 * renders nothing.
 *
 * With a loader it still renders nothing under reduced motion (the device's
 * or the Preferences setting), and never asks the loader then. The loader
 * itself waits for the page's load and an idle moment, and resolves only on
 * the Full tier (scenes/gate.ts selectTier); otherwise it rejects and the 2D
 * emblem stays. RankLadder renders the slot only on the surfaces that opt in
 * (the home hero, the configurator and the package page).
 */
export type MedallionEndpoint = "current" | "goal";

export type MedallionSlotProps = {
  endpoint: MedallionEndpoint;
  /** The rank family key of the emblem shown at this endpoint. */
  family: string;
  /** The endpoint box the medallion draws into and marks ready. */
  box: RefObject<HTMLElement | null>;
  /**
   * P-3, the rank-up moment: the starting rank's family. The coin rests on
   * it and turns once to `family` when its status card is first seen. Render
   * the slot only when the moment will play, so Three.js loads only then.
   */
  turnFrom?: string | undefined;
};

export type MedallionModule = {
  Medallion: (props: MedallionSlotProps) => ReactNode;
};

/** The storefront's loader; null in the admin and booster builds. */
export const MedallionContext = createContext<
  (() => Promise<MedallionModule>) | null
>(null);

const resolved = new WeakMap<() => Promise<MedallionModule>, MedallionModule>();

function LoadedMedallion({
  load,
  props,
}: {
  load: () => Promise<MedallionModule>;
  props: MedallionSlotProps;
}) {
  const [loaded, setLoaded] = useState<MedallionModule | null>(
    () => resolved.get(load) ?? null,
  );
  const moment = !!props.turnFrom;
  const { box } = props;
  useEffect(() => {
    let active = true;
    // A moment coin that may draw (≥ 1024 px) marks its box "loading", so
    // the moment's hook (orders/moment-slot.tsx) holds the fill until the
    // coin's first frame ("ready") or until this marker goes.
    const element = box.current;
    const marked =
      moment &&
      !resolved.has(load) &&
      !!element &&
      !element.hasAttribute("data-medallion") &&
      window.matchMedia("(min-width: 1024px)").matches;
    if (marked) element.setAttribute("data-medallion", "loading");
    const unmark = () => {
      if (marked && element.getAttribute("data-medallion") === "loading")
        element.removeAttribute("data-medallion");
    };
    load()
      .then((module) => {
        resolved.set(load, module);
        if (active) setLoaded(module);
      })
      .catch(() => {
        /* The 2D emblem is the complete endpoint. */
        unmark();
      });
    return () => {
      active = false;
      unmark();
    };
  }, [load, moment, box]);
  return loaded ? <loaded.Medallion {...props} /> : null;
}

export function MedallionSlot(props: MedallionSlotProps) {
  const load = useContext(MedallionContext);
  const reduced = useMotionReduced();
  if (!load || reduced) return null;
  return <LoadedMedallion load={load} props={props} />;
}
