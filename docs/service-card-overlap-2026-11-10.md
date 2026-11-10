# Game service cards overlapped between 1001 and 1151 px — 10 November 2026 (CARDS235)

## Owner request

During the STATS234 checks the four service cards on a game page were seen overlapping at about 1024 px wide. The same happened on earlier releases. The owner replied "Yes, fix it" to "Fix the game service card overlap at 1024 px next?", and later "Push yours now" when a second, uncommitted fix for the same rule turned up in another working session.

## Cause

`.game-service-card` had `min-height: 400px` together with `aspect-ratio: 1.27`. A browser turns that pair into a minimum width of 400 × 1.27 = 508 px. From 1001 to 1151 px the two grid columns are 440 to 508 px wide, so each card was wider than its column:

- the two cards in a row overlapped;
- the page scrolled sideways by 17 px at 1001 and 6 px at 1024.

At 1000 px and below the tablet rule already switched the aspect ratio off, and from 1152 px the columns are wide enough.

## Fix

The card's height is now derived from the grid's width, never the reverse:

- `.game-service-grid` is an inline-size container;
- the card has `min-height: 400px` as a plain fallback, then `min-height: max(400px, calc((100cqi - 1.25rem) / 2 / 1.27))`, where 1.25rem is the grid gap;
- `aspect-ratio` is gone from the card, along with the tablet rule's `aspect-ratio: auto`.

A card is still 1.27 times as wide as it is tall once its column allows it, and never shorter than 400 px. Frontend only: one stylesheet and one browser test.

## Measured

First card, width × height, on the live site before and on the fixed build:

| Width         | Before                           | After       |
| ------------- | -------------------------------- | ----------- |
| 390           | 358 × 420                        | same        |
| 700           | 668 × 420                        | same        |
| 701           | 305.4 × 395                      | same        |
| 820           | 359 × 395                        | same        |
| 1000          | 440 × 395                        | same        |
| 1001          | 508 × 400, overlap, 17 px scroll | 440.4 × 400 |
| 1024          | 508 × 400, overlap, 6 px scroll  | 450.8 × 400 |
| 1100          | 508 × 400, overlap               | 485 × 400   |
| 1151          | 508 × 400                        | 507.9 × 400 |
| 1152          | 508.4 × 400.3                    | same        |
| 1280          | 566 × 445.7                      | same        |
| 1440 and 1920 | 630 × 496.1                      | same        |

After the fix there is no sideways scroll and no overlap at any of the 13 widths. Hover and keyboard focus were checked at 1024 px: the 3 px focus outline and the hover shadow are not clipped by the new container.

## Design review

The senior designer who reviewed STATS234 reviewed the captures: **PASS** on the first round. The artwork keeps its subject from 1001 to 1151 px, the text block and the "100+ items" count sit as they do at wider sizes, and the step at 1000/1001 is the long-standing tablet-to-desktop switch. The one recommendation, the plain `min-height: 400px` fallback, is applied.

Noted by the designer, not changed here:

- between 1001 and 1152 px the bright chest artwork passes behind "100+ items" on the Shop card, and about a seventh of the text's width dips to roughly 3:1 contrast; a soft dark text shadow on the count would fix it;
- the third character's face sits at the right edge of the Accounts card at 1001 to 1024 px;
- the artwork treatment changes abruptly at 1000/1001 px.

Captures are in `.cache/stats234/cards-r1/`, with the harness in `.cache/stats234/harness/cards.mjs` and `cards-focus.mjs`. They come from a local build of this change with read-only live public data.

## Checks

- **Regression test:** `frontend/tests/e2e/game-artwork.spec.ts` has a new case that loads the game page at 720, 1000, 1001, 1024, 1100, 1151, 1152 and 1440 px and requires no sideways scroll, the first card ending before the second begins, both inside the grid, and every card at least 395 px tall. It has **not been run**: it needs the server's test fixtures. The same conditions were measured by hand, and they fail on the live site at 1001, 1024 and 1100 px.
- **Commit hook:** the normal frontend-scope hook ran in a clean local clone, because another session's uncommitted work in the main checkout blocks the hook there. Its result is recorded with the commit.

## Another fix for the same rule

While this was in review, another working session's uncommitted changes in the main checkout added `width: 100%; min-width: 0;` to the same rule, keeping the aspect ratio. Tried on the live page at 1024 px it also removes the overlap. The owner chose this change. That session should drop its two lines when it next syncs with main.

Not deployed.
