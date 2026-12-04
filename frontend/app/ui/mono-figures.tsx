/**
 * DESIGN §15.1 item 4 (R-035): only figures are set in Geist Mono. Digits
 * come from its small subset; the words stay in the text face, so a page
 * never downloads the full printable-ASCII file for a date or a count.
 * A whole number ("24.00", "22:30", "1 000") is one span: each span is an
 * LTR isolate, so split digit runs would be reordered on right-to-left pages.
 */
export function monoFigures(text: string) {
  return (
    text
      // eslint-disable-next-line security/detect-unsafe-regex -- linear: a separator must sit between digit runs, so no input matches two ways
      .split(/(\d+(?:[.,:\u066B\u066C\u00A0\u202F]\d+)*)/)
      .map((part, index) =>
        index % 2 === 1 ? (
          <span className="mono" key={index}>
            {part}
          </span>
        ) : (
          part
        ),
      )
  );
}
