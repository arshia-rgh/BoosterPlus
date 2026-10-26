// Redaction for anything that might be printed or exported.
const PATTERNS = [
  [/(__Host-bp-[a-z]+-(?:session|browser)|bp-[a-z]+-(?:session|browser))=[^;\s]+/giu, "$1=<redacted>"],
  [
    /("(?:[a-z_]*(?:secret|token|password|code|cookie|csrf|challenge_id|recovery)[a-z_]*)"\s*:\s*)"[^"]*"/giu,
    '$1"<redacted>"',
  ],
  [/\b[0-9]{6}\b/gu, "<code>"],
  [/\b[A-Z2-7]{26,}\b/gu, "<secret>"],
  [/\b[0-9a-f]{128}\b/giu, "<signature>"],
];

/**
 * @param {unknown} value
 * @returns {string}
 */
export function redact(value) {
  let text = typeof value === "string" ? value : JSON.stringify(value);
  if (text === undefined) return "";
  for (const [pattern, replacement] of PATTERNS) {
    text = text.replace(pattern, /** @type {string} */ (replacement));
  }
  return text;
}
