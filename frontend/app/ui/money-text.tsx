import type { ReactNode } from "react";

const digit = "\\d\\u0660-\\u0669\\u06f0-\\u06f9";
const run = `[${digit}.,\\u00a0\\u202f\\u066b\\u066c]`;
// "USD 42.00" (ending at its two decimals, so a following "19 Dec" stays out) or "42,00 USD", in any digit script.
// Single quantifiers only: the bidi marks and sign in front are taken by the loop below, not the pattern (ReDoS).
const figure = new RegExp(
  `USD[\\u00a0 ][${digit}]${run}*?[.,\\u066b][${digit}]{2}(?![${digit}])|[${digit}]${run}*[\\u00a0 ]USD`,
  "g",
);
const marks = "\u061c\u200e\u200f";

/**
 * AB3 (D1): each "USD n" in a title takes the money style; the words around
 * it stay neutral. The text itself is unchanged.
 */
export function moneyText(text: string) {
  // shortcut: a title over 512 characters stays plain (bounds the scan); raise it if real titles grow.
  if (text.length > 512) return [text];
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(figure)) {
    // Take the formatter's bidi marks (ALM, LRM, RLM) and one sign in front of the figure, e.g. RLM LRM "-43.00 USD".
    let start = match.index;
    let signed = false;
    while (start > last) {
      const before = text.charAt(start - 1);
      if (marks.includes(before)) start--;
      else if (!signed && "−+-".includes(before)) {
        signed = true;
        start--;
      } else break;
    }
    const end = match.index + match[0].length;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <span key={start} className="money">
        {text.slice(start, end)}
      </span>,
    );
    last = end;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
