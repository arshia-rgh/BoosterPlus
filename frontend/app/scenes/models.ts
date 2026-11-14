import { createContext, useCallback, useEffect, useRef, useState } from "react";
import { platesFor } from "./assets";
import { useSceneState } from "./gate";
import type { PortalModel, ServiceView, StageStatus } from "./types";

/**
 * View-model hooks for route code (threejs-experience-spec §14.6). They import
 * no order, payment, wallet, identity or API module, and no Three.js.
 */

const entranceKey = (surface: string) => `playora.scenes.entrance.${surface}`;

function entrancePlayed(surface: string) {
  try {
    return window.sessionStorage.getItem(entranceKey(surface)) === "1";
  } catch {
    // Unknown: do not replay motion the visitor may have seen (§12.1).
    return true;
  }
}

/** The portal's view model for the hero or a hub (§6.5, §7). */
export function usePortalModel({
  surface,
  game,
  services,
  view,
  empty = false,
  focus,
}: {
  /** "home" or the hub's game slug: the entrance plays once per surface. */
  surface: string;
  game: string | null;
  services: readonly ServiceView[];
  view: ServiceView | null;
  empty?: boolean;
  focus?: [number, number] | undefined;
}) {
  const { tier } = useSceneState();
  // Read once per surface (a hub-to-hub navigation is a new surface).
  const [entranceState, setEntranceState] = useState(() => ({
    surface,
    value: typeof window === "undefined" ? false : !entrancePlayed(surface),
  }));
  if (entranceState.surface !== surface)
    setEntranceState({ surface, value: !entrancePlayed(surface) });
  const entrance =
    entranceState.surface === surface ? entranceState.value : false;
  const servicesKey = services.join(",");
  const model: PortalModel | null =
    tier === "static"
      ? null
      : {
          type: "portal",
          plates: {
            ...platesFor(
              game,
              tier,
              servicesKey ? (servicesKey.split(",") as ServiceView[]) : [],
            ),
            focus,
          },
          view,
          entrance,
          empty,
        };
  const onStatus = useCallback(
    (status: StageStatus) => {
      if (!status.ready) return;
      try {
        window.sessionStorage.setItem(entranceKey(surface), "1");
      } catch {
        /* See entrancePlayed. */
      }
    },
    [surface],
  );
  return { model, onStatus, focus };
}

/**
 * Service rows and cards drive the portal view (§6.5): hover after a 120 ms
 * intent delay or focus shows a view; leaving returns (the scene waits
 * 600 ms). Touch navigates as usual and never changes the view.
 */
export function useServiceView() {
  const [view, setView] = useState<ServiceView | null>(null);
  const timer = useRef(0);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  const bind = useCallback(
    (service: ServiceView) => ({
      onPointerEnter: (event: { pointerType: string }) => {
        if (event.pointerType !== "mouse") return;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
          setView(service);
        }, 120);
      },
      onPointerLeave: () => {
        window.clearTimeout(timer.current);
        setView((current) => (current === service ? null : current));
      },
      onFocus: () => {
        window.clearTimeout(timer.current);
        setView(service);
      },
      onBlur: () => {
        setView((current) => (current === service ? null : current));
      },
    }),
    [],
  );
  return { view, bind };
}

type ViewHandlers = ReturnType<ReturnType<typeof useServiceView>["bind"]>;

/** Hub ServiceCards bind their hover/focus to the hub portal (§7). */
export const ServiceViewContext = createContext<
  ((service: ServiceView) => ViewHandlers) | null
>(null);
