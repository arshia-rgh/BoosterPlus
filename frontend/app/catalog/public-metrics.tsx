import { useCallback, useMemo, useSyncExternalStore } from "react";

const serverClock = () => 0;

/** Observe crossed deadlines. A fresh response is checked against the current
 * clock during its first render, even when it replaces a different snapshot. */
export function useEvidenceClock(expires: readonly string[]) {
  const signature = expires.join("|");
  const deadlines = useMemo(
    () =>
      signature
        .split("|")
        .map(Date.parse)
        .filter(Number.isFinite)
        .sort((a, b) => a - b),
    [signature],
  );
  const sample = useCallback(() => {
    const now = Date.now();
    // Stable between deadlines. Zero is reserved for server rendering/hydration.
    return deadlines.findLast((at) => at <= now) ?? 1;
  }, [deadlines]);
  const subscribe = useCallback(
    (changed: () => void) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      function update() {
        clearTimeout(timer);
        if (document.hidden) return;
        const now = Date.now();
        changed();
        const next = deadlines.find((at) => at > now);
        if (next != null)
          timer = setTimeout(update, Math.min(next - now, 2_147_483_647));
      }
      update();
      document.addEventListener("visibilitychange", update);
      window.addEventListener("focus", update);
      return () => {
        clearTimeout(timer);
        document.removeEventListener("visibilitychange", update);
        window.removeEventListener("focus", update);
      };
    },
    [deadlines],
  );
  return useSyncExternalStore(subscribe, sample, serverClock);
}
export function publicTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleString("en-GB", {
        timeZone: "UTC",
        dateStyle: "medium",
        timeStyle: "short",
      }) + " UTC";
}
