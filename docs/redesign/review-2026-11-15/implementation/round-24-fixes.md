# Findings from the build 27 review (round 24): build 28 scope

Build 27 stays on the review servers until B reports. B (and A for AE11) fix in source and prove on private builds. **Don't write into `frontend/build` until the coordinator clears it.** No value, backend, schema or API change. Don't commit, push or deploy.

**Round 24 verdicts on build 27:** A AGREE. impeccable, art director, design-pro, unslop, threejs and design-taste-frontend OBJECT, all on items below. ui-ux-pro-max is still finishing; anything new it finds is added here. Build 28 is build 27 plus every item below.

## Blocking (P2)

| Item | Finding and acceptance | Found by |
| --- | --- | --- |
| AE1 | **The P-4 portal plate downloads where the portal is hidden.** At 390 and 768 (also with Save-Data), `/artwork/portal/mlbb-plate-960.avif` (122,151 B) loads into a `display:none` `.home-portal`. Cause: `home/portal.tsx` sets `loading="eager"`. Fix: gate the image to ≥ 1024, with a media-gated `<source>` and an empty fallback, or `loading="lazy"` if that's proven not to delay the ≥ 1024 view. **Acceptance:** no `/artwork/portal/` request at 390 or 768, cold and with Save-Data; at 1024 and 1440 the plate still loads at once, LCP stays the h1 and CLS stays 0. | impeccable, threejs, art director G-03, unslop N3 |
| AE2 | **Two-digit admin rail badges wrap at 768.** `.admin-rail-count` (20×16, `white-space: normal`) breaks "12" into "1" in the pill and "2" below it. Fix: `white-space: nowrap`, `min-inline-size: 16px`, inline padding so the pill grows; keep the 16 px height and the corner overlap. **Acceptance:** at 768, "2", "12" and "99+" each render on one line inside the pill. | threejs, impeccable, design-taste, design-pro DP6, art director G-04, unslop N4 |
| AE3 | **News cards without a cover are broken** (`/games/mobile-legends/news` and an article's "More news"). The headline prints twice (plate and title), the copy sits 1 px from the card border, the lead card is an empty plate of about 730–870 × 550–650 at ≥ 1024, and its neighbour stretches to an empty band. Cause: the P-2 plate sits inside the D5 overlay frame (`news/news-card.tsx:77`, `news-card.css`). Fix: a coverless card is the plain P-2 tile (plate, then copy, no overlay frame); the headline appears once; no lead span for plated cards (or a 4:3 plate); the grid aligns items to start. Cards with a cover keep D5. **Acceptance:** at four widths, each headline appears once visually, the copy inset matches the shop and account tiles, and no card has an empty band taller than its copy. | art director G-01, impeccable, design-pro DP3, unslop N2 |
| AE10 | **The shop at 390.** The flag/globe marker covers the numeral on 275, 514, 1412 and 2195 (up to 323 px²); pass names clip ("Weekly Diamond…"); the grid is 2 columns where P-2 says 1. Fix: one column at 390 per the spec, and the marker clear of the numeral. **Acceptance:** at 390, one column, no marker–numeral overlap on any plate, and names wrap rather than clip. | design-pro DP4, unslop N1 |
| AE11 | **The rank-up at 1024×768** (`/orders/f188c5f3…0007/progress` on 5304). `seen` waits for the fill rows, which are below the fold, so the coin rests on the From face beside the goal text and turns off-screen once the visitor scrolls. Agreed fix (A, with B): in `moment-slot.tsx` `seenTargets`, a completed card with a coin targets `.rank-up` (wholeSeen). **Acceptance:** at 1024×768 and 1366×768 the coin turns in view on load; one flag is written; the rows below show their final state on scroll with no replay; 1280–1440, reload and reduced motion are unchanged; plus A's Vitest case and GPU run. | design-pro DP5, design-taste, impeccable |
| AE13 | **The P-5 hub banner slows phone loading.** B's §4 measurement on build 27: the phone hub's cold-cache LCP went from 5,468 ms (build 26) to 15,520 ms, and its warm-cache LCP from 732 ms to 1,272 ms; CLS is unchanged. Fix (B's proposal): below 1024 serve only the 960-wide banner (or smaller), with `sizes` matching the rendered width; keep the 1920 file for ≥ 1024. **Acceptance:** phone hub cold and warm LCP back within the build-26 values (±10%), and no 1920 banner request below 1024. | B (§4 measure) |

## Also fix (P3)

| Item | Finding | Found by |
| --- | --- | --- |
| AE4 | On package pages at 390 and 768, the fixed `.package-action-bar` jade "Continue" shows while the form's "Review order" is in view. Mark the bar covered while the form's submit row is in view. One primary on screen at any time. | design-taste |
| AE5 | Account and listing tile titles wrap to a line-start "·" at 1024 and 1440 (narrower P-2 tiles). Use the shared separator handling or a no-break space before " ·". | design-taste, impeccable |
| AE6 | `.order-timeline li[data-status]` has a jade left rule (`orders/order-workspace.css:566`). Use `--line` or the status pattern. | design-taste |
| AE7 | `.wanted-chip[data-state="shown"]` has a jade border (`resale/wanted-admin.css:101`). Use a neutral chip. **Class sweep** (DP2, AE6, AE7): find every `--action`/`--action-*` on non-interactive state elements across all three apps, fix every hit, and list them. | design-taste |
| AE8 | Featured offers repeat their title in the plate and below it. The headline appears once. | art director G-02 |
| AE9 | Four packages render as 3 + 1 at 1440. Use the P-2 auto-fit plate grid (ruling: it supersedes R-040's 3 columns for plate tiles); the same applies to boosting and news column caps. | art director G-05, design-pro DP7, impeccable, unslop N5 |
| AE12 | The service pages (boosting, shop, accounts, news) have no P-6 sunken band. Apply P-6's rhythm per the spec. | impeccable |
| F-12 | Owner decision: rank names never break with a soft hyphen; "Grandmaster" shows whole on one line, smaller where needed (amends R-049/D16). | owner |

## Notes, not fixes

- G-07 (no primary in the package page's first screen): one primary per screen stays "Review order", consistent with AE4.
- G-06 ("Mythic ★0" on the rank-up): the accurate rank-and-star value from data; the owner may revisit it.
- The five identical "Processing · customer withdrawals" tiles come from the fixture (states the backend never sends).

## Process

B and A fix in source and prove everything on private builds at 390, 768, 1024 and 1440, with motion on and off, including AE1's network log, AE11's Vitest and GPU runs, and AE7's class-sweep before and after counts. Report to the coordinator before writing `frontend/build`.
