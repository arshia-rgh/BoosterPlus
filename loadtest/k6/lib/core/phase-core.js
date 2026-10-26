// Phase timeline helpers shared by k6 (request tagging) and analysis (windows).

/**
 * @typedef {{name: string, duration: string}} PhaseSpec
 */

/**
 * Parse k6-style durations such as 90s, 5m, 1h30m.
 * @param {string|number} value
 * @returns {number} milliseconds
 */
export function durationMs(value) {
  if (typeof value === "number") return value;
  const text = String(value).trim();
  if (text === "0") return 0;
  const pattern = /(\d+(?:\.\d+)?)(ms|s|m|h)/gu;
  let total = 0;
  let consumed = "";
  for (const match of text.matchAll(pattern)) {
    const amount = Number(match[1]);
    const unit = match[2];
    total += amount * (unit === "ms" ? 1 : unit === "s" ? 1000 : unit === "m" ? 60000 : 3600000);
    consumed += match[0];
  }
  if (consumed !== text || text === "") {
    throw new Error(`invalid duration: ${value}`);
  }
  return total;
}

/**
 * @param {PhaseSpec[]} timeline
 * @returns {{name: string, startMs: number, endMs: number}[]}
 */
export function windows(timeline) {
  let cursor = 0;
  return timeline.map((phase) => {
    const startMs = cursor;
    cursor += durationMs(phase.duration);
    return { name: phase.name, startMs, endMs: cursor };
  });
}

/**
 * @param {{name: string, startMs: number, endMs: number}[]} spans
 * @param {number} elapsedMs
 * @returns {string}
 */
export function phaseFor(spans, elapsedMs) {
  for (const span of spans) {
    if (elapsedMs >= span.startMs && elapsedMs < span.endMs) return span.name;
  }
  return spans.length > 0 && elapsedMs >= spans[spans.length - 1].endMs ? "after" : "before";
}
