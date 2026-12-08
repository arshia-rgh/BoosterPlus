/**
 * News grid layout (owner, 8 December 2026, card #115, option A).
 * From 1024 px the grid has 12 tracks: a card spans 4, the lead spans 8 over
 * two rows beside two stacked cards. A short last row shares its width so no
 * column is left empty; a lone card is full width, 16:9, with the lead's
 * treatment. At 768 px (two tracks) an odd last card spans both.
 * Each loaded page is laid out on its own, so Load more never reshapes cards
 * already on screen.
 */
export type NewsCell = {
  /** The lead's treatment: the cover fills the card. */
  lead: boolean;
  /** Tracks from 1024 px; undefined is the default 4 (8 for the lead). */
  span?: 6 | 12;
  /** Spans both tracks at 768 px. */
  wideMedium: boolean;
};

/** The public list's page size (backend `Browse`). */
const pageSize = 24;

export function newsGridLayout(
  covers: boolean[],
  { firstPage }: { firstPage: boolean },
): NewsCell[] {
  const count = covers.length;
  const lead =
    covers[0] === true &&
    (count === 1 || (firstPage && (count === 3 || count >= 5)));
  // shortcut: pages are cut every 24 items; an article published between two
  // loads (deduplicated in public.tsx) shifts later pages by one.
  return covers.flatMap((_, start) =>
    start % pageSize === 0
      ? page(covers.slice(start, start + pageSize), lead && start === 0)
      : [],
  );
}

function page(covers: boolean[], lead: boolean): NewsCell[] {
  const count = covers.length;
  // Cards after the lead block (the lead and its two stacked cards).
  const rest = lead && count >= 3 ? count - 3 : count;
  const wide = rest % 3 === 2 ? 2 : rest % 3 === 1 && rest >= 4 ? 4 : 0;
  const oddMedium = (lead ? count - 1 : count) % 2 === 1;
  return covers.map((cover, i): NewsCell => {
    const last = i === count - 1;
    if (rest === 1 && last) return { lead: cover, span: 12, wideMedium: true };
    return {
      lead: lead && i === 0,
      wideMedium: (lead && i === 0) || (oddMedium && last),
      ...(i >= count - wide && { span: 6 as const }),
    };
  });
}
