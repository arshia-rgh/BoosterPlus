import type { ListTone } from "../ui/list-rows";

/** StatusBadge tones as the canvas pill tints (`act`, `warn`, `bad`, `info`, neutral). */
export function pillTone(
  tone: "neutral" | "positive" | "warning" | "danger" | "info",
): ListTone {
  return tone === "positive"
    ? "done"
    : tone === "warning"
      ? "action"
      : tone === "danger"
        ? "problem"
        : tone === "info"
          ? "working"
          : "closed";
}
