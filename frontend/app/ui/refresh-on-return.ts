import { useEffect } from "react";

/**
 * Re-reads a page's data when the visitor comes back to it (register
 * R-013): on window focus and when the tab becomes visible again, at most
 * once per `minGapMs`. Pages that use it carry no manual Refresh control.
 */
export function useRefreshOnReturn(reload: () => void, minGapMs = 30_000) {
  useEffect(() => {
    let last = Date.now();
    const run = () => {
      if (document.hidden) return;
      const now = Date.now();
      if (now - last < minGapMs) return;
      last = now;
      reload();
    };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [reload, minGapMs]);
}
