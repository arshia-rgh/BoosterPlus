# threejs · review round 27 · AG1–AG4 and the closing pass (build 30)

27 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 30 on 5301–5304, fresh fixtures 8100/8101.
- **Manifests:** each app served the brief's manifest and root CSS: storefront and moments `manifest-57d3fc6f` / `root-C75z7t-n`, admin `manifest-277d0ace` / `root-DK6gNX8w`, booster `manifest-38784806` / `root-DuDLCrvI`.
- **Per-page check:** every layout script checks the served manifest on each page (`R17_MANIFESTS=57d3fc6f,277d0ace,38784806`).

All runs are mine, from 03:20 Tehran, on `threejs.localhost`. All are layout runs: Chromium 153 with the GPU disabled. I took no GPU window; AG4's held state is order-page layout, which these runs measure directly. I paused everything for B's GPU block (03:34 until "window closed").

**Evidence** is in `threejs/screenshots/r27/`:
- `p27.mjs`: AG1–AG4;
- `home27.mjs`: home section spacing;
- the round-24 and round-25 acceptance scripts (`p24.mjs`, `p25.mjs`, `p25c.mjs`, `portalbytes.mjs`, `af2shop.mjs`), rerun unchanged on build 30;
- the full sweep (`sweep.mjs`) and class/jade scan (`class.mjs`).

## Part 1 · Re-checks

| Item | Verdict | What I measured | Evidence |
| --- | --- | --- | --- |
| **AG1** (P2) | **PASS** | Phone sheet at 320, 360, 375, 390, 414 and 430, on `/` and `/games/mobile-legends/boosting/custom`, for "Your current rank" and "Your goal rank". On each, I checked the default choice, then Master, Grandmaster and Epic; Master and Grandmaster are disabled on the goal side, as expected below the current Epic. Every rank's text box is inside its own cell's inner border edge. The tightest is 4.4 px (320, "Mythical Glory"), then 4.5 (360), 4.6 (414, "Grandmaster"), 6.6 (430), 7.0 (375) and 9.5 (390). No name crosses any other cell or selection border. The smallest gap between neighbouring names is 19.5 px (360). There's no sideways scroll on the page, sheet or grid. There's no soft hyphen; all names are 13 px and "Grandmaster" is on one line. Two-word names wrap between their words ("Mythical / Honor"), with first lines on a shared baseline. **Columns:** 3/3/3/1 at 320–390 (101–117 px columns) and 4/4/2 at 414 and 430 (93 and 97 px columns). I flagged the 4 across at 414–430 against the D16 amendment; the owner then ruled "4 across is fine there" (D16 clarified, `owner-decisions.md:425`). So it passes. The 768 boosting card ladder: Master–Grandmaster is 4.6 px apart (6.4 on the custom page, 11.2 on home); at 1024 and 1440 the gap is at least 21.9 px. | `p27-AG1-sk3nnI` (`AG1.jsonl`, `AG1ladder.jsonl`, `AG1-320-*.jpeg`, `AG1-430-*.jpeg`, `AG1-card-768.jpeg`) |
| **AG2** (P3) | **PASS** | I measured the visible content inside every `.game-band` and `.market-band` on the hub, the four service pages and `/accounts`, at 390, 768, 1024 and 1440. Above equals below within 1 px everywhere: 48/48 (390), 64/64 (768), 96/96 (1024 and 1440). Shop and news are 95/96 (a 1 px glyph inset); the FAQ is 96/97. Build 29's news 95/211 and shop 119/180 are gone. | `p27-AG2AG3-ZKTI1F/AG2.jsonl` |
| **AG3** (P3) | **PASS** | On `/accounts` the h1 text ends 19 px above its band at 768 and 17 px at 1024 and 1440, matching the game shell header's 17 px on `/games/mobile-legends/accounts` and `/boosting`. "Sell an account →" ends 24 px above the band. At 390 the link wraps under the heading, so the band is 55 px below the heading text and 24 px below the link. | `p27-AG2AG3-ZKTI1F/AG3.jsonl`, `AG3-*.jpeg` |
| **AG4** (P3) | **PASS** | **f188c5f3 (eligible, rank-up shown), `/progress` and `/help`, 1440 and 390:** 80 cold loads (20 each, fresh context) and 12 warm reloads all have CLS 0. With the refund and case reads forced 600 ms late (Playwright route delay, 3 loads each), CLS is also 0: the held block takes the eligible path's build-29 shift away. **The ineligible trade-off** is judged below. | `p27-AG4-benqIN`, `p27-AG4-5XDTbi` |

**AG4, the ineligible trade-off** (60860a64, a completed boost with a case; `/progress` and `/help`, 1440 and 390). **I accept it, as a note.**
- **Forced 600 ms late:** every load shifts, 0.0265 at 1440 and 0.087 at 390. The held block (94 px at 1440, 164 px at 390) is removed when the reads answer, and the ladder, latest update and steps move up. These are B's numbers exactly.
- **Natural loads:** 1 of 80 cold loads shifted. It was the first ineligible `/progress` load at 1440: the reads landed at 194 ms, after first paint, for 0.0265 with the same sources. The other 79 cold loads and all 12 warm reloads had CLS 0. So "0 on natural loads" isn't absolute: a slow first read on a quiet server reproduces it. That load ran while the other reviewers were also loading 5301.
- **Why I accept it:** both values are under the 0.1 "good" CLS threshold. The shift collapses space and pushes nothing down. It only affects orders with a refund or case, and only when the reads land after first paint. The eligible path, where the moment sits, is now 0. Option (b), the heading-first reservation, would remove it, but it's a P-3 layout change that this round shouldn't force.

**Earlier items, rerun unchanged on build 30.**
- **AF1, AF2 and AF4:** `p24.mjs`, `p25.mjs`, `p25c.mjs`, `portalbytes.mjs` and `af2shop.mjs` were rerun against build 29's output. The only differences are explained by AG2 and AG4:
  - P-1, P-4 and P-5 CLS fell: 0.001→0.0006, 0.0016→0.0006, 0.0012→0.0006. Home LCP is still `home-title`.
  - P-5 first-row and AE3 card positions moved up by 1–25 px, from the zeroed last-child padding.
  - `p25c` band and footer positions moved by 26–27 px.
  - P5b, AF2 shop plates, portal bytes, AE4, AE5, AE8, AE10, AE13 and F-12 are identical.
  - The AF1 badge is unchanged: the admin class totals are identical, and the sweep is clean at all four admin widths.
- **Round-24 items:** AE1 portal bytes are identical (no `/artwork/portal/` request at 390 or 768; the 480 file at 1024, the 960 file at 1440). AE9 grids are the same as build 29: home [1,1,1] / [2,1] / [3] / [3].
- **Build-27 items:** P-4, P-5, P-5b, P-6, P3N, P3S, AD1, DP1, DP2, F-02, F-03, F-05 and HUE are identical apart from the position and CLS changes above.
- **Home:** the first home section at 390 is 27 px shorter than on build 29, and the offer grid is unchanged. Every home section still has even space above and below at every width (48/64/96 px; `home27-*`), so this is a content height change, not a spacing fault.

## Part 2 · Closing pass

**Full sweep.** 3,012 of 3,012 planned visits (admin 1,668, customer 672, booster 312, storefront 300, moments 36, both logins 12 each), at four viewports and three motion modes. There are 0 flags: no console errors, failed requests, horizontal overflow, broken images or focus loss.
- **Layout shift:** the largest cumulative shift in any sweep session is 0.003 (the booster support thread at 768 and 1024, as on build 29).
- **Order record:** build 29's 0.0297 on `/orders/f188c5f3…0007/progress` at 768 (customer and moments) no longer appears. AG4 fixed it.

**Keyboard.** On 408 representative pages, Tab is pressed six times: 2,448 stops, all visible and on screen with a ring. The only stops without their own outline are the 36 on the admin "Find a module" search. Its ring is the `.admin-finder-field:focus-within` outline (`admin/shell.css:104`), so the detector's "no ring" there is an artefact, as in rounds 25 and 26.

**Both reduced-motion settings.** Device reduced motion and "Animated scenes: Off" ran on every page of the sweep with no flags. The moments group (36 visits, three modes) is clean.

**Money, jade and motion.** The class scan summaries are byte-identical to build 29 on all 17 app/width lanes:
- admin money 5 / champagne 12 / jade 24 per width;
- customer money 3 / jade 77–78;
- storefront money 6 / jade 3–8;
- booster champagne 6 / jade 9;
- moments money 1 / jade 13.

Jade is only on the ruled classes (progress fills and step checks, the rank-up coin, the P-1 stroke, the ruled stepper marks, the sheet's selected border). Champagne is only on money values and the accepted fixture classes. B states the held rank-up block hides its emblem and rank (`visibility: hidden`) and loads no coin until the moment is decided; my layout runs found no shift on the eligible order and no new champagne or jade anywhere.

**Moments on 5304.** Build 30 changes `moment-slot.tsx` only by adding the held state. In layout runs the eligible moment's block is held in place before the reads answer and is revealed without a shift. The rank-up coin and medallion code are B's; I didn't re-time them on the GPU (A's AE11 probe on this source passed 5 of 5).

## Notes, not FAILs

1. **AG4, the ineligible trade-off:** accepted, as described above. If someone wants it at 0, B's option (b), reserving the space with the card's heading, is the change that removes it.
2. **AG1 at 320:** in the "Mythic / Mythical Honor / Mythical Glory" row, Honor wraps onto two lines while Glory stays on one. Both are inside their cells (Glory with 4.4 px to spare) and the first lines share a baseline, so this is cosmetic.
3. **AF2 glyph note** (coins vs ticket): unchanged and not counted, per the brief.
4. **Not counted:** the rulings in `round-25-fixes.md` and `round-26-fixes.md`, the D16 amendment and its clarification, and the brief's "Don't fail" list.

## Verdict

**AGREE.** AG1–AG4 pass (AG1's 4 across at 414–430 is the owner's D16 clarification). AF1, AF2, AF4 and every round-24 and build-27 item still hold, and the closing pass found nothing new. The AG4 ineligible shift is accepted as a note.
