/**
 * DESIGN §15.1 item 4 (R-035): only figures are set in Geist Mono. Digits
 * come from its small subset; the words stay in the text face, so a page
 * never downloads the full printable-ASCII file for a date or a count.
 */
export function monoFigures(text: string) {
  return text.split(/(\d+)/).map((part, index) =>
    index % 2 === 1 ? (
      <span className="mono" key={index}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}
