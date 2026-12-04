# BT-04 · Implementer B · working notes (source only, not built)

> Superseded by `BT-04-B.md` (build 5). Kept as the pre-build record.

16 November 2026. BT-04 is implemented in source and checked on my dev server (5404) and in Vitest; it is not built. This file becomes `BT-04-B.md` after the next build and the §4 run.

## What changed

- **Field placement (R-062, PR-5).** For the custom boost, the Goal step holds the rank goal, play mode and every estimate-stage field that is required (or conditionally required). Optional estimate-stage fields move to Details, after the order's own fields. `optionalPreference()` in `app/catalog/dynamic-form.tsx` decides this from the catalog's `required` / `required_when` flags, never from the game's name. Packages and previews keep one list.
- **Estimate on Details (PR-5).** Arriving on Details sends no request. Changing an estimate-stage preference there clears the Goal step's figure, and the live estimate sends one request (400 ms rest, same-height "Updating…"). "Review order" prices the new answers when needed, with the estimate answers only. Because the live estimate runs on Details for every game, no game needs the "Preferences (optional)" fallback on Goal.
- **Where you play (D13, R-064).** `app/catalog/where-you-play.tsx`. One select, with servers grouped by region in catalog order and "Other / not listed" last. It is used only when a `single_parent` linked-choices rule links every server option to exactly one region and both fields are selects in the same step. Choosing a server sets both answers, so the stored values are the same as before; "Other / not listed" stores `other` / `other`. Otherwise the two questions stay.
- **Timezone (R-064).** `app/catalog/timezone-input.tsx`. A field whose key or label names a time zone becomes a text box with the browser's IANA zone list as native suggestions, filled in with the device zone once and named by its label. The stored value is the same plain text.
- **Bar and card (R-061, R-062).** `app/experience/selection-summary.tsx`, `app/catalog/configurator.css`. From 1200 px there is one summary card, sticky at `top: 88px` (its height capped to the screen) and holding Continue. Below 1200 px the card sits in the flow after the step's fields, and one 64 px bar (estimate in champagne tabular figures, Continue, safe-area padding) sticks to the bottom inside the form. Fields and the ladder have `scroll-margin-block-end` for the bar. The "Price & selections" sheet is gone; the card shows the price breakdown. "How pricing works" is a link under the estimate to a section after the form (`app/catalog/public.tsx`). The shared mobile action bar is now 64 px too.
- **One Continue.** The form's own Continue is not rendered for the custom boost. An early Continue on Goal names every missing required answer ("Choose where you play.", "Enter a value."), focuses the first and sends no request; the climb keeps its BT-03 messages.
- **Details recap (R-060).** "Epic V ★0 → Mythic ★2 · Edit goal" at the top of Details, with a spoken version ("Your goal: Epic V, 0 stars to Mythic, 2 stars."). "Edit goal" returns to Goal with every answer kept.
- **Review dialog (R-065).** The Goal line uses the recap ("Epic II ★1 → Mythic ★1"). Counted answers use `Intl.PluralRules` ("1 star", "24 hours").

## Per game (fixture catalog)

| Game | Goal | Details | Where you play |
|---|---|---|---|
| Mobile Legends (`rank_boost`) | ranks and stars; play mode; region and server; earliest and latest completion hours (all `required`) | lane and heroes ("Lane & heroes" disclosure), win-rate preference (optional estimate fields); timezone, dates, instructions, screenshot (order fields) | combined: all 31 servers link to exactly one of 8 regions |
| Dota 2, League of Legends, VALORANT, Wild Rift, World of Warcraft | no custom boost service in the fixture (placeholder games, all services off) | — | — |

The live catalog still needs the parent's read-only check before release (D13).

## Checks so far (source)

- Typecheck, ESLint, Stylelint and Prettier pass; Vitest 372 files, 2,801 tests (new: `where-you-play.test.tsx`, `timezone-input.test.tsx`, `configurator-steps.test.tsx`; updated: `boost-journey.test.tsx`, `selection-summary.test.tsx`).
- Dev server 5404:
  - bar 64 px at 390 and 1024;
  - one visible Continue at 390 / 1024 / 1440;
  - "Your timezone" at 536 px on Details at 1440, pre-filled "Asia/Tehran";
  - Goal sends `region: option_1, server: option_1` for Singapore, and "Other / not listed" sends `other` / `other`;
  - one estimate and a 63 px "Updating…" when the win-rate preference changes on Details;
  - an early Continue at 390 focuses "Where you play" above the bar, with no request;
  - the review dialog shows "Epic II ★1 → Mythic ★1" and "24 hours";
  - the package page has one visual at the top, "Where you play" and the timezone list.

## Open

- The 1200–1279 stop pitch waits for the reviewers' answer on D2 (parent's instruction).
- Completion hours stay number fields; the chips idea (uxpro, R-062) needs a catalog decision.
