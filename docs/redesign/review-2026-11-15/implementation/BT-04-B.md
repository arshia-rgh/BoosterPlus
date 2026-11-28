# BT-04 · Implementer B · Goal and Details steps, bar and card

16 November 2026, **build 5**. BT-04 shipped in the same build as BT-02 round 3 and BT-03 round 2 (parent's instruction). This file replaces `BT-04-B-notes.md`. The §4 run on build 5 is in `BT-03-B.md` §8; it covers all three batches.

## 0. Summary

The custom boost now has one place for each thing:
- **Goal holds** what the estimate needs.
- **Details holds** the order's own fields and the optional preferences.
- **Summary:** one 64 px bar below 1440, and one sticky card from 1440.
- **Continue:** a single button, on the bar or the card.

Region and server become one "Where you play" select wherever the catalog links every server to exactly one region. The timezone is a text box that suggests the browser's own zone list. Details opens with a one-line recap of the climb and an "Edit goal" button. The review dialog uses the same recap and counts with plurals. Stored answers, prices and requests are unchanged.

## 1. R items done

R-060, R-061, R-062, R-064, R-065, plus PR-5 and D13 as they apply to this step.

## 2. Files changed (B)

| File | Change |
|---|---|
| `app/catalog/dynamic-form.tsx` | Step split (`optionalPreference()`), live estimate on Details, required-answer messages on Goal, Details recap, review-dialog recap, "Where you play" and timezone wiring, no form-level Continue for the custom boost |
| `app/catalog/where-you-play.tsx` (new) | `wherePairFor()` and the combined select |
| `app/catalog/timezone-input.tsx` (new) | `isTimezoneField()` and the input with zone suggestions |
| `app/catalog/rank-goal-fields.tsx` | `starCount()` (`Intl.PluralRules`) and `climbRecap()` |
| `app/experience/selection-summary.tsx`, `.css` | Card plus bar; the "Price & selections" sheet is removed |
| `app/catalog/configurator.css` | One column with the bottom bar below 1440; the 8/4 split and the sticky card from 1440 (D2, see `BT-03-B.md` §8) |
| `app/catalog/public.tsx` | "How pricing works" section after the form; `pricingHref` |
| `app/ui/mobile-action-bar.css` | The shared mobile action bar is 64 px too |
| Tests | New: `where-you-play.test.tsx`, `timezone-input.test.tsx`, `configurator-steps.test.tsx`. Updated: `boost-journey.test.tsx`, `selection-summary.test.tsx` |

## 3. What changed, item by item

- **Field placement (R-062, PR-5).** `optionalPreference()` decides this from the catalog's `required` / `required_when` flags, never from the game's name. Packages and previews keep one list.
  - Goal holds the rank goal, play mode and every estimate-stage field that is required or conditionally required.
  - Optional estimate-stage fields move to Details, after the order's own fields.
- **Estimate on Details (PR-5).**
  - Arriving on Details sends no request.
  - Changing an estimate-stage preference there clears the Goal step's figure. The live estimate then sends one request after a 400 ms rest and shows a same-height "Updating…".
  - "Review order" prices the new answers when needed, sending the estimate answers only.
  - Because Details always has a live estimate, no game needs the "Preferences (optional)" fallback on Goal.
- **Where you play (D13, R-064).** One select: servers grouped by region in catalog order, with "Other / not listed" last.
  - It applies only when a `single_parent` linked-choices rule links every server to exactly one region, and both fields are selects in the same step with the same `required` flag and no `visible_when`.
  - Choosing a server sets both answers, so the stored values are the same two as before. "Other / not listed" stores `other` / `other`.
  - Otherwise the two questions stay.
- **Timezone (R-064).**
  - Which fields: any field whose key or label names a time zone.
  - Control: a text box suggesting the browser's IANA zone list (`Intl.supportedValuesOf("timeZone")`), filled once with the device zone and named by its label.
  - Stored value: the same plain text as before.
- **Bar and card (R-061, R-062).** Below 1440:
  - the card sits in the flow after the step's fields;
  - one 64 px bar sticks to the bottom inside the form: the estimate in champagne tabular figures, Continue, and safe-area padding;
  - fields and the ladder have `scroll-margin-block-end` so the bar never covers a focused field.

  From 1440 there is one summary card, sticky below the header and game bar (`calc(var(--header-h) + var(--gamebar-h) + var(--space-4))`, 137 px), height capped to the screen, holding Continue. This answers uxpro F-4: the card no longer slides under the game bar. The "Price & selections" sheet is gone; the card shows the price breakdown. "How pricing works" is a link under the estimate to a section after the form.
- **One Continue (R-062).** The form's own Continue is not rendered for the custom boost.
  - An early Continue on Goal names every missing required answer ("Choose where you play.", "Enter a value."), focuses the first and sends no request.
  - The climb keeps its BT-03 messages. Its registered label is now "Current rank" / "Goal rank" (uxpro N-2, impeccable §3.4).
- **Details recap (R-060).** "Epic V ★0 → Mythic ★2 · Edit goal" at the top of Details, with a spoken version: "Your goal: Epic V, 0 stars to Mythic, 2 stars." "Edit goal" returns to Goal with every answer kept.
- **Review dialog (R-065).** The Goal line uses the recap ("Epic II ★1 → Mythic ★1"). Counted answers use `Intl.PluralRules` ("1 star", "24 hours").

## 4. Per game (fixture catalog)

| Game | Goal | Details | Where you play |
|---|---|---|---|
| Mobile Legends (`rank_boost`) | Ranks and stars; play mode; region and server; earliest and latest completion hours (all `required`) | Order fields: timezone, dates, instructions, screenshot. Then the optional estimate fields: lane and heroes (a "Lane & heroes" disclosure) and the win-rate preference | Combined: all 31 servers link to exactly one of 8 regions |
| Dota 2, League of Legends, VALORANT, Wild Rift, World of Warcraft | No custom boost service in the fixture (placeholder games, all services off) | — | — |

The parent still needs to run a read-only check of the live catalog before release (D13).

## 5. Acceptance (build 5)

Re-run on build 5 after §4. Evidence is in `BT-04-B/`: `flow.json` (Goal empty and filled, then Details, at 390, 1024 and 1440), `behave.json` (stored answers, the Details estimate, "Edit goal", early Continue), `pack.json` (package page and review dialog) and the PNGs.

- Bar 64 px and sticky at 390 and 1024 (and at 1200 and 1439, `BT-03-B/round2/ladder.txt`); from 1440 there is no bar and the card is sticky at 136 px. Exactly one Continue (`selection-bar-continue` below 1440, `selection-card-continue` from 1440); "Review order" on Details. No "Price & selections" button, and no sideways scroll.
- "Your timezone" sits on Details, pre-filled with the device zone ("Asia/Tehran" on this machine).
- Goal sends `region: option_1, server: option_1` for Singapore; "Other / not listed" sends `other` / `other`.
- Changing the win-rate preference on Details sends one estimate request; the price row is 63 px before and during "Updating…", then shows USD 16.30.
- An early Continue at 390 with the climb set focuses "Where you play" (bottom 664 px, above the bar at 780) and lists "Choose where you play." plus the two hour fields, with no request. With nothing chosen it focuses the climb message "Choose your current rank".
- The review dialog shows "Epic II ★1 → Mythic ★1" and "24 hours".
- The package page has one visual at the top, "Where you play" and the timezone list.

## 6. Open

- Completion hours stay number fields. The chips idea (uxpro, R-062) needs a catalog decision.
- The parent's read-only check of the live catalog for D13 (above).

## 7. Round 2 (19 November 2026, build 6)

Round 4 verdicts on BT-04 named four fixes:
- R-061 from 1440 (impeccable, taste F-1);
- "Updating…" height (impeccable);
- the package page's second picture (taste F-3, uxpro F-3);
- the time zone check (uxpro F-2).

The step URL (R-044) is in `BT-03-B.md` §9. Evidence is in `BT-04-B/round2/`, and the §4 run on build 6 in `BT-05-B.md`.

| # | Finding | Fix | Check (build 6) |
|---|---|---|---|
| 1 | **R-061 from 1440.** The sticky card's content (1,132 px) was taller than its visible height, so Continue sat below a 12-row list, out of view. It arrived on Details already scrolled 206–486 px, which hid the estimate there. | `experience/selection-summary.tsx`, `configurator.css`. The card now runs: estimate, "How pricing works", Continue / Review order, then a one-line status in a fixed slot. The answers follow in a closed "Your selections · N of M" disclosure. The card resets to scroll 0 on every step change. Its rows use the form's words: "Current rank", "Goal rank", "Current stars", "Goal stars", and one "Where you play" row, e.g. "Singapore (Southeast Asia)". | `round2/card.txt`. The card is 450 px with nothing to scroll, at 1440×800, 1440×900 and 1920×1080. On Goal (page scrolled 400 px) and on arrival on Details, the estimate and Continue / Review order are both in view, with the card's scroll at 0. Below 1440 the in-flow card is 444 px at 1024 and 350 px at 390 (it was 1,065 and 1,094). |
| 2 | **R-045 "Updating…" height on Details.** The price block went 194 → 150 px (157 → 113 at 390) while updating, because the breakdown row disappeared. The guidance line also changed length. | `price-estimate.tsx`: while an update runs, a same-height stand-in holds the "Price breakdown" row and shows no old lines. The card's status is one short line in a fixed one-line slot (fix 1). | `round2/card.txt` and the manual probe. With the estimate delayed and "Exactly 100%" chosen on Details, the price block stays 194 px and the card 452 px at 1440 (194/444 at 1024, 157/350 at 390) from the change until the new figure. |
| 3 | **R-064: second picture on the package page.** The climb package repeated its art (747 × 420) inside "What's included". | `catalog/public.tsx`: that picture is removed, and its now-unused CSS rule is deleted from `package-detail.css`. The unavailable-variant branch keeps its single picture. | `round2/package.txt`. On `package_1` and `epic_to_legend`, at 1440 and 390, the only visual over 60 × 60 px in `main` is the stage at the top; the two 960 px images are the rank sprite inside it. |
| 4 | **R-064: the time zone field accepted any text** ("Mars/Olympus"). | `timezone-input.tsx`, `dynamic-form.tsx`. A value must be a real zone: in `Intl.supportedValuesOf("timeZone")`, or a name the browser accepts as a zone (aliases such as "UTC"). Leaving the field with anything else shows "Choose a time zone from the list." with `aria-invalid`. "Review order" lists the same issue, focuses the field and sends nothing. An empty value stays as the catalog's `required` flag decides. | `round2/timezone.txt`, at 1440 and 390. Blur → the error and `aria-invalid`. Review order → the field focused, no dialog, no request. "Asia/Kolkata" → the error clears and Review order opens the dialog at `?step=review`. |

**Also from the notes.**
- uxpro N-3: collapsing the in-flow card's answers is done by fix 1.
- uxpro N-2 and taste note 1: the card's labels are fixed. The review dialog still lists "Region" and "Server / usual play location" separately; that is open.
- uxpro N-1 (the extra estimate request on arriving at Details) is not changed in this round.

**Tests.** New:
- `selection-summary.test.tsx`: action before the answers, the status slot, the closed list and the form's labels;
- `price-estimate.test.tsx`: the held breakdown row with no old lines;
- `timezone-input.test.tsx`: real zones only, inline error on leaving.

## 8. Round 3 (19 November 2026, build 7)

Round 5 failed one point (taste F-1, R-045): on Details below 1440, while a changed preference was being priced, the bar's figure read "No estimate yet" for the whole update. The card on the same page read "Updating…".

**Cause and fix (`catalog/dynamic-form.tsx`).** The bar showed "Updating…" only on Goal (`stage === "estimate"`). It now follows the card's rule on both steps: while a price is being worked out it reads "Updating…" with `data-updating`, never "No estimate yet". When the new estimate arrives it shows the new figure. The bar's height was already fixed, so nothing else moves.

**Test: `catalog/details-bar.test.tsx` (new).** On Details, a changed optional preference whose estimate is held back keeps the bar on "Updating…" (with `data-updating`), and "No estimate yet" never appears. Releasing the estimate shows the new figure, USD 17.90. The test failed on build 6's code with "No estimate yet", as the review found, and passes with the fix.

**For review: build 8.1** (20 November 2026). Build 7 never went to review. Build 8.1 carries this fix unchanged, together with hero C, asset 3, `twitter:card`, the featured-price hooks and the hub layout-shift fix. Its checks are in `BT-06-B.md` §6–§7.
