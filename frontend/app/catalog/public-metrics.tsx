import { useEffect, useState } from "react";

export function useEvidenceClock(expires: readonly string[]) {
  const [now, setNow] = useState(0);
  const signature = expires.join("|");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      const instant = Date.now();
      setNow(instant);
      clearTimeout(timer);
      const next = signature
        .split("|")
        .map(Date.parse)
        .filter((at) => at > instant)
        .sort((a, b) => a - b)[0];
      if (next != null)
        timer = setTimeout(update, Math.min(next - instant + 10, 2147483647));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [signature]);
  return now;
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
