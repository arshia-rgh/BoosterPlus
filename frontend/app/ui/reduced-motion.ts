import { useSyncExternalStore } from "react";

/**
 * The motion setting (interface I-4, register R-018, plan P-7). Two options:
 * "device" (the default: follow the device's reduced-motion setting) and
 * "reduce". It can only reduce motion: "device" never overrides a device
 * `prefers-reduced-motion: reduce`, and there is no "more motion" option.
 * MotionRoot (ui/foundation.tsx) applies the result as
 * html[data-motion="reduce"], which makes the motion tokens instant.
 *
 * Kept in its own module, not app/ui/motion.ts, so a build that splits it
 * into a chunk never names that chunk `motion-*`, which the admin and
 * booster scene boundary check rejects (check-scene-budget.mjs --boundary);
 * the booster build renders this setting too. Import it from here.
 *
 * Stored in localStorage as a per-viewer convenience. A storage failure on
 * read counts as "device", so the device setting always applies.
 */
export type MotionSetting = "device" | "reduce";

export const motionSettingKey = "playora.motion";

const listeners = new Set<() => void>();
// This page view's choice when storage refused to save it: it wins over
// storage, so a refused write or removal still applies here. A saved
// choice, or another tab's change, clears it.
let current: MotionSetting | null = null;

function read(): MotionSetting {
  try {
    return window.localStorage.getItem(motionSettingKey) === "reduce"
      ? "reduce"
      : "device";
  } catch {
    return "device";
  }
}

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab changing the setting applies here too.
  const storage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== motionSettingKey) return;
    current = null;
    listener();
  };
  window.addEventListener("storage", storage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", storage);
  };
}

/** The saved setting; "device" on the server and before hydration. */
export function useMotionSetting(): MotionSetting {
  return useSyncExternalStore(subscribe, motionSetting, () => "device");
}

/** Saves the setting and applies it at once in every subscriber. */
export function setMotionSetting(value: MotionSetting) {
  try {
    if (value === "reduce")
      window.localStorage.setItem(motionSettingKey, "reduce");
    else window.localStorage.removeItem(motionSettingKey);
    current = null;
  } catch {
    // Not saved: the setting still applies for this page view.
    current = value;
  }
  notify();
}

/** The setting now, outside React too (MotionRoot). */
export function motionSetting(): MotionSetting {
  return current ?? read();
}

/** Listens for setting changes outside React; returns the unsubscribe. */
export function onMotionSetting(listener: () => void) {
  return subscribe(listener);
}

/** True when motion is reduced, by the device or by the setting. */
export function motionReduced() {
  return deviceReduced() || motionSetting() === "reduce";
}

/**
 * The device request; false where matchMedia is missing (test DOMs). The
 * only place app code reads `prefers-reduced-motion` (round 9, G8; guarded
 * by ui/motion-guard.test.ts): everything else asks motionReduced(), so the
 * "Reduce motion" setting always counts too.
 */
function deviceQuery() {
  return typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
}
/** The device's own request alone (useMotionPreference tells them apart). */
export function deviceMotionReduced() {
  return deviceQuery()?.matches ?? false;
}
const deviceReduced = deviceMotionReduced;

/**
 * Listens for changes to motionReduced(): the device request or the
 * setting. Returns the unsubscribe.
 */
export function onMotionReduced(listener: () => void) {
  return subscribeReduced(listener);
}

function subscribeReduced(listener: () => void) {
  const media = deviceQuery();
  media?.addEventListener("change", listener);
  const stop = subscribe(listener);
  return () => {
    media?.removeEventListener("change", listener);
    stop();
  };
}

/** Live `motionReduced()`; true on the server and before hydration. */
export function useMotionReduced(): boolean {
  return useSyncExternalStore(subscribeReduced, motionReduced, () => true);
}
