import { useSyncExternalStore } from "react";

/**
 * 3D preview switch (docs/redesign/06-3d-plan.md §7). The owner asked to see
 * richer 3D than DESIGN.md allows, as a preview only. It is reachable only in
 * the dev server or a build made with VITE_3D_PREVIEW=1, and only after
 * opening any page with `?3d=preview` (kept for the tab session;
 * `?3d=off` ends it). Normal production builds never enable it.
 */
const previewBuild =
  import.meta.env.DEV || import.meta.env.VITE_3D_PREVIEW === "1";
const key = "playora.preview-3d";
const parameter = "3d";

export function readPreview3d() {
  if (!previewBuild || typeof window === "undefined") return false;
  const value = new URLSearchParams(location.search).get(parameter);
  try {
    if (value === "preview") sessionStorage.setItem(key, "1");
    if (value === "off") sessionStorage.removeItem(key);
    return sessionStorage.getItem(key) === "1";
  } catch {
    return value === "preview";
  }
}

/** Device motion preference: the preview still honours it. */
export function prefersReducedMotion() {
  return (
    typeof matchMedia !== "function" ||
    document.documentElement.dataset.motion === "reduce" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** False during SSR and the first client render, so hydration matches. */
export function usePreview3d() {
  return useSyncExternalStore(subscribe, readPreview3d, () => false);
}
// The switch changes only with a page load (`?3d=off` reloads the page).
function subscribe() {
  return () => undefined;
}
