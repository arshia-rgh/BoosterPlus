import { useSyncExternalStore } from "react";

// R-088: no modal create dialog below 768, even from ?new=1. A modal would make
// the page inert while the shell's CSS hides every data-edit-entry. The list
// is not an editor path, so the shell's editor lock is off here.
const wideQuery = "(width >= 768px)";
export function useWide() {
  return useSyncExternalStore(
    (change) => {
      if (typeof window.matchMedia !== "function") return () => undefined;
      const query = window.matchMedia(wideQuery);
      query.addEventListener("change", change);
      return () => {
        query.removeEventListener("change", change);
      };
    },
    () =>
      typeof window.matchMedia !== "function" ||
      window.matchMedia(wideQuery).matches,
    () => true,
  );
}
