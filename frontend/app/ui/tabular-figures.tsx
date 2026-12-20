/**
 * Card #642: figures inside running text ("At least 100 items", "Ends in
 * 2 days") stay in the text face with tabular figures, as the canvas draws
 * them; Geist Mono is for identifiers only (DESIGN §2.1, §2.4).
 * A whole number ("24.00", "22:30", "1 000") is one span: each span is an
 * LTR isolate, so split digit runs would be reordered on right-to-left pages.
 */
export function tabularFigures(text: string) {
  return (
    text
      // eslint-disable-next-line security/detect-unsafe-regex -- linear: a separator must sit between digit runs, so no input matches two ways
      .split(/(\d+(?:[.,:\u066B\u066C\u00A0\u202F]\d+)*)/)
      .map((part, index) =>
        index % 2 === 1 ? (
          <span className="ltr tabular" key={index}>
            {part}
          </span>
        ) : (
          part
        ),
      )
  );
}
