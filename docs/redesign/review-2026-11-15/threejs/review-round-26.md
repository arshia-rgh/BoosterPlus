# threejs · review round 26 · AF1–AF4 and the closing pass (build 29)

26 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills.

**Build.** Build 29 on 5301–5304, fresh fixtures 8100/8101.
- **Manifests:** each app served the brief's manifest and root CSS: storefront and moments `manifest-8868067b` / `root-C75z7t-n`, admin `manifest-7990e351` / `root-DK6gNX8w`, booster `manifest-1bdad96a` / `root-DuDLCrvI`.
- **Per-page check:** every layout script checks the served manifest on each page (`R17_MANIFESTS=8868067b,7990e351,1bdad96a`).

All runs are mine, from 16:19 Tehran, on `threejs.localhost`. All are layout runs: Chromium 153 with the GPU disabled. I took no GPU window. The brief says the scene code is unchanged from build 28, which I timed in round 25 (`review-round-25.md`), and nothing in this round needed timing.

**Evidence** is in `threejs/screenshots/r26/`:
- `p26.mjs` and `p26b.mjs`: AF1–AF4;
- `af2shop.mjs`: the AF2 list-plate comparison;
- the round-24 and round-25 acceptance scripts (`p24.mjs`, `p25.mjs`, `p25c.mjs`, `portalbytes.mjs`), rerun unchanged on build 29;
- the full sweep (`sweep.mjs`) and class/jade scan (`class.mjs`);
- `shift26*.mjs`: the shift re-check.

## Part 1 · Re-checks

| Item | Verdict | What I measured | Evidence |
| --- | --- | --- | --- |
| **AF1** (P2) | **PASS** | On `/admin`, `/admin/orders` and `/admin/finance`, at 768 and on the collapsed rail at 1024 and 1440 (`playora.admin.sidebar = collapsed`, `[data-collapsed]` present), with every clipping ancestor checked. "2" renders "2" (pill 36–52 at 768) and "12" renders "9+" (36–56). Each is on one line, 16 px high, with its text inside the pill, and loses 0 px to every clipping ancestor. `nav.admin-rail-nav` `scrollWidth` equals `clientWidth` (48/48 at 768, 56/56 collapsed), and setting `scrollLeft = 50` leaves it at 0. The accessible names keep the full count ("Activity, 2 unread"; "Discounts, 12 seller requests waiting"). The icon is 20×20 and the pill overlaps it by 6 px, as F-16 requires. The expanded rail at 1024/1440 shows the full count (pill 194–216, 22 px high). At 768 the pill's 2 px separation ring is cut by 2 px on the right. The ring is drawn in the rail colour, so nothing changes visibly; the 3× crop shows a whole "9+" pill and a recognisable % icon. A 99+ count also displays "9+" (the same `/^\d$/` rule), so "12" covers that case. | `p26-AF1-DlrSTZ` |
| **AF2** (P3) | **PASS** | Home and hub, 390/768/1024/1440: "Legend to Mythic" shows its emblem pair and "Legend → Mythic" (2 emblems), the Mythical Glory account shows its rank emblem, and "Weekly Diamond Pass" shows its item glyph. That's the same glyph as its shop list plate; the list's name and region marker stay off the featured plate because of AE8 (title once, under the plate). No plate is a lone kind word. The title appears once. Plates stay 4:3 on `--surface-2`, with no jade or champagne. | `p26-AF2AF3AF4-CxYUcT` (AF2-*.jpeg), `af2shop-*` |
| **AF3** (P3) | **FAIL** at phone widths below about 370 px; PASS at 375 and wider | Ladder rows (custom boost, 768/1024/1440): one size per row (13, 14, 13 px), first-line baselines within 0 px, "Grandmaster" on one line, no soft hyphen. The gap is 5 px at 768 ("Master" to "Grandmaster"), 28 px at 1024 and 23 px at 1440. Phone sheet (current and goal), one size (13 px) and one baseline: the Grandmaster–Epic gap is 21.4 px at 430, 16.6 at 414, 9.4 at 390 and 4.9 at 375, then **0.4 px at 360 and −6 px at 320**. At 320 the names collide into "GrandmasteEpic". See F1 in Part 2. | `p26b-dqicM1` (`sheet.jsonl`, `sheet-320.jpeg`), `p26-AF2AF3AF4-CxYUcT/AF3-sheet-320.jpeg` |
| **AF4** (P3) | **PASS** | (a) On every service page and the hub, at all four widths, the last band (`game-local-content`, `game-faq` or `market-band`) meets `.site-footer` with a 0 px gap. (b) Padding is symmetric on the P-6 scale: 48/48 (390), 64/64 (768), 96/96 (1024+), against build 28's 32/96. The short news list at 1440 now has 96 px above and below its cards. (c) `/accounts` has a full-bleed `market-band` with the same padding. No horizontal overflow. | `p26-AF2AF3AF4-CxYUcT` (AF4), `p26b-dqicM1` (`foot.jsonl`), `p25c-0k8IPT` |

**Round-24 and build-27 items, rerun unchanged on build 29.**
- **Round-24 items:**
  - AE1: no `/artwork/portal/` request at 390 or 768, cold or with Save-Data; 1024 loads the 480 file (56,604 B), 1440 the 960 file (122,151 B).
  - AE4, AE10, AE13 and F-12: results identical to build 28.
  - AE3: identical apart from card positions moved by AF4's padding.
  - AE5/AE8: no line-start "·" and no duplicated headline (the "dup" hits are my known name-label heuristic).
  - AE6/AE7: the jade scan is unchanged (below).
  - AE9: 1440 boosting [4], shop [4,4,4], news [4]; 1024 as ruled. Accounts [4,1] at 1440 is the same as build 28 (auto-fit, ruled).
  - AE11: the scene code and `moment-slot` are unchanged, and both moments behave as in round 25 (below).
  - AE12: bands present on every service page.
- **Build-27 items (`p24.mjs`):**
  - P-4, P-5, P-5b, P-6, P3N, P3S, AD1, DP1, DP2, F-02, F-03, F-05 and HUE are byte-identical to build 28 after normalising times.
  - P-1 differs only by a 2 px CTA position at 768.
  - P-2 differs only in that the home plates now load the rank sprite, which is AF2.

## Part 2 · Closing pass

**Full sweep.** 3,012 of 3,012 planned visits (admin 1,668, customer 672, booster 312, storefront 300, moments 36, both logins 12 each), at four viewports and three motion modes. There are 0 flags: no console errors, failed requests, horizontal overflow, broken images or focus loss.

**Keyboard.** On 408 representative pages, Tab is pressed six times: 2,448 stops, all on screen with a visible ring. The only stops without their own outline are 36 on the admin "Find a module" search. Its ring is on the `.admin-finder-field` wrapper through `:focus-within` (2 px `--focus` outline, `admin/shell.css:104`); that's a detector artefact, as in round 25.

**Both reduced-motion settings.** Device reduced motion and "Animated scenes: Off" ran on every page of the sweep with no flags. The moments show their final state, and the scene/lifecycle results are unchanged from round 25.

**Money, jade and motion.** The class scan, every app at every width, has per-app totals identical to build 28:
- admin money 5 / champagne 12 / jade 24 per width;
- customer money 3 / jade 77–78;
- storefront money 6 / jade 3–8;
- booster champagne 6 / jade 9;
- moments money 1 / jade 13.

The only difference is booster 1440's jade count, 6 in round 25 and 9 now. That matches the other booster widths: round 25's 1440 lane was the one suspended over the GPU block. All jade is on the ruled classes:
- progress fills and step checks;
- the rank-up coin;
- the P-1 stroke;
- the ruled stepper marks.

All champagne is on money values and the accepted fixture classes. No surface outside the money and moment pages changed motion code.

**Moments on 5304.** Build 29 serves the same moment chunks as build 28: `moment-slot-DLI7l_Hz.js` and `medallion-slot-CTYV7VPk.js` in `manifest-8868067b`. Round 25's GPU results (one play, no replay, nothing near money) therefore still apply; I didn't re-time them. The layout sweep's moments group (36 visits, three motion modes) is clean.

**F1 · AF3, the rank sheet at phone widths below about 370 px** (P3, blocking: a supported width with its own sheet rule since round 4, and the labels collide).
- **Repro:** sign in as the customer on 5301, open `/games/mobile-legends/boosting/custom` at 320×700, and tap the current-rank (or goal-rank) row.
- **Evidence:** the first sheet row reads "Warrior Elite Master GrandmasteEpic". "Grandmaster" overlaps "Epic" by 6 px at 320, the gap is 0.4 px at 360, and it's 4.9 px at 375. The row is all 13 px with one baseline, so AF3's size rule is working. The five equal columns are too narrow for the unbreakable word (F-12). `p26b-dqicM1/sheet-320.jpeg`, `sheet.jsonl`.
- **Fix:** below a sheet width of about 370 px, size the columns to their content: `grid-template-columns: repeat(5, max-content); justify-content: space-between`. The first row's names total about 220 px at 13 px, which fits the 288 px sheet at 320. Alternatively, drop the sheet names one size step there.
- **Acceptance:** at least `--space-1` between neighbouring names at 320, 360 and 375, with F-12 still holding.

## Notes, not FAILs

1. **The 0.0297 layout shift on `/orders/f188c5f3…0007/progress` at 768.**
   - In the sweep it appears on 3 of 6 visits (customer setting, moments default, moments setting).
   - Ten fresh-context visits with shift sources show 0 shifts: customer and moments, at 768 in all three modes and at 1024 (`shift26-*`, `shift26m-*`).
   - So it depends on the sweep's sequential state. It's below the CLS 0.1 threshold, and round 25 saw the same value on the same record.
   - If someone wants it gone, the next step is a sweep-ordered repro with `LayoutShift.sources`.
2. **The AF1 ring.** At 768 the 2 px separation ring on the "9+" pill is cut by 2 px at the rail's scroll box. It's rail-coloured, so nothing changes visibly. `inset-inline-start` 2 px further left would remove even that.
3. The rulings in `round-25-fixes.md` (AE9 auto-fit wrap, stepper jade marks, soft phone banner, the 1024 unflagged-replay case, the custom-page LCP) and the brief's "Don't fail" list are applied and not counted.

## Verdict

**OBJECT: F1 / AF3 (P3).** The custom-boost rank sheet's "Grandmaster" collides with "Epic" below about 370 px (−6 px at 320, 0.4 px at 360). AF1, AF2 and AF4 pass, every round-24 and build-27 item holds, and the closing pass found nothing else.
