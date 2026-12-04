/**
 * An authored title's " · " never starts a wrapped line (uxpro N-8, round 8;
 * round 11 K1 for order titles): the "·" is joined to the word before it
 * with a no-break space. Joining both sides made long unbreakable chunks
 * that split mid-word.
 */
/** " · " with a no-break space before it, for JSX between two parts. */
export const separator = "\u00a0· ";

export function joinSeparators(title: string) {
  return title.replaceAll(" · ", " · ");
}
