# Findings from the build 28 review (round 25): build 29 scope

**Round 25 verdicts on build 28:** A AGREE. The art director, impeccable, threejs, design-pro, unslop and design-taste-frontend OBJECT on AE2 only. ui-ux-pro-max also OBJECTs on AE2 only. Every other round-24 item passes for every reviewer.

Build 29 is build 28 plus the items below. B builds it; A has nothing this round unless B asks. Prove on private builds at 390, 768, 1024 and 1440, with motion on and off. **Don't write into `frontend/build` until the coordinator clears it.** No value, backend, schema or API change. Don't commit, push or deploy.

## Blocking (P2)

| Item | Finding and acceptance | Found by |
| --- | --- | --- |
| AF1 (AE2, not yet passing) | **The collapsed admin rail clips the count badge.** `.admin-rail-count` is `nowrap` and grows to the right from x 36. Its ancestor `nav.admin-rail-nav` has `overflow: auto` (`overflow-y: auto` makes `overflow-x` compute to auto) and its inner right edge is at x 56 at 768. "12" (36–62) loses 6 px of its pill and an injected "99+" (36–69) reads "99". The rail scrolls sideways by about 6 px. The collapsed rail at 1440 also clips "99+" by 4 px. Booster and customer rails are fine. **Fix:** anchor the badge with `inset-inline-end` (and `inset-inline-start: auto`) so it grows leftward over the icon corner, inside the rail. Or give the collapsed rail enough inline padding for a three-character pill, or cap the collapsed display at "9+" with the full count kept in the accessible name. Keep the 16 px height and the corner overlap. **Acceptance:** at 768 and on the collapsed rail at 1440, "2", "12" and "99+" each render whole on one line inside the pill and lose 0 px to any clipping ancestor; the rail's `scrollWidth` equals its `clientWidth`; the accessible names are unchanged. | impeccable, ui-ux-pro-max, design-taste, art director (G-08), threejs, design-pro, unslop (U1); coordinator measurement |

## Also fix (P3)

| Item | Finding | Found by |
| --- | --- | --- |
| AF2 | **The featured plates are empty slabs with one word** (after AE8), about 800 px of them on the phone homepage. Reuse each featured item's own list plate face (numeral, emblem pair, rank emblem, glyph) under the "Featured" badge, rather than a kind word alone. | art director G-09, unslop |
| AF3 | **"Grandmaster" crowds its neighbours** after F-12: "Master Grandmaster" with about 2 px between labels on the 768 ladder, and "Grandmaster Epic" in the phone sheet. It also sits about 1 px high. Fix: one baseline for the row, and the micro size for the whole row wherever the column is narrower than the word, with at least `--space-1` between labels. F-12 still holds (no soft hyphen). | art director G-10, design-pro, unslop |
| AF4 | **P-6 band edges.** (a) About 64 px of plain canvas (the page's bottom padding) sits between the last sunken band and the footer on one-band service pages; move that padding inside the last band so it meets the footer rule. (b) The band's top padding is 32 px against 48/64/96 at the bottom, which leaves up to 211 px of empty sunken space under a short news list at 1440; use symmetric padding from the P-6 scale. (c) `/accounts` (all games) has no band; apply P-6 there as on the other service pages. | art director, design-pro, unslop |

## Notes and rulings, not fixes

- AE9 at 1024 ([3,1], [3,2]) is the specified auto-fit wrap: accepted.
- The `purchase-steps-number` and `sell-step-mark` current/done marks in jade: accepted as stepper selection/progress marks (the same class as the stepper ✓ and D17 fills).
- The 640 w phone banner looks soft on DPR 3 phones: accepted trade-off for AE13's LCP.
- At 1024×768, a visitor who scrolls more than about 275 px within the first 600 ms leaves the rank-up unflagged, so it replays on the next visit: accepted under R-078 (the flag is written only after a whole in-view play).
- impeccable's `motion.mjs` flag failures are harness-caused (it scrolls `.rank-ladder` mid-fill); a direct check shows the flag written at fill end.
- B's phone custom-page LCP of 6,196 ms is within the build-26 +10% limit (6,204); keep it within that.
