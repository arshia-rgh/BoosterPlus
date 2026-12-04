# threejs · review round 30 · D2 news heading and D7 tables (build 33)

27 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-ae713c72` / `root-Bf1fyo_a`;
- admin: `manifest-163cf182` / `root-F4j2xstW`;
- booster: `manifest-c9c9a7dd` / `root-C7oQplLL`.

Every script checks the served manifest on each page. Evidence is in `threejs/screenshots/r30/`:
- `p30.mjs`: D2 and D7;
- the full sweep (`sweep.mjs`) and the class/jade scan (`class.mjs`);
- `p28.mjs`: the plates;
- `p29.mjs` CLS and D2: layout shift and axe on 329 pages.

## Part 1 · Re-checks

| Item | Verdict | Measured |
| --- | --- | --- |
| **D2**, news editor | **PASS** | On `/admin/news/5eed8606…?section=editor` at 768, 1024 and 1440, "Article body" is `h2.section-heading` directly under the record's h1. axe (heading-order, page-has-heading-one, empty-heading, landmark-unique) finds 0 violations at all three widths. It renders 16 px / 600 / 20.8 px line height, `--text`, with 16 px margins: the D2 section-heading look. There's no other section heading on that page to compare against (`D2-*.jpeg`). In the all-route axe run the news editor no longer appears. |
| **D7**, admin tables | **PASS** | Every admin route with a table, at 1280, 1366 and 1440: no page scroll; no table past its region (spill ≤ −1) or the content edge (≥ 64 px inside); headers, sort buttons and reference buttons have **no mid-word break** anywhere ("Game", "Reduction" and the c0ffee00 refs stay whole); "Assigned booster" on `/admin/orders` wraps to 2 lines at its space; every `data-table` header is `position: sticky`. The two tables that aren't data tables (catalog games, discount request figures) are static and fit. On `/admin/accounts` all 5 price cells keep "Buyer pays USD …" in their text, with the prefix hidden on screen (0 of 5 visible). **Below 1280** (1024): no page scroll, and wide tables scroll inside their own region, which is the existing narrow-width design. The "Buyer pays" prefix is visible there (5 of 5), as intended. I have no build 32 capture at 1024 to diff against, so "unchanged below 1280" rests on that structure plus B's sweep. |

## Part 2 · Regression smoke

This also covers the regression pass I couldn't finish in round 29.
- **Full sweep:** 3,012 of 3,012 planned visits (admin 1,668, customer 672, booster 312, storefront 300, moments 36, both logins 12 each), at four viewports and three motion modes. There are 0 flags.
- **Money and jade:** class scan totals are identical to build 30 on every admin, customer, booster and moments lane.
  - Storefront differs only in "raw" (4 → 7), which is the AF2 plate's "skins" label, identical to build 31 (round 28). It's my detector's artefact.
  - Money is unchanged and champagne. Jade is only on the ruled classes; jade-on-state finds 0.
- **AF2 plates:** byte-identical to round 28 at all four widths on home and the hub.
- **Cold-load layout shift** on the changed routes (3 loads each at 390 and 1440):
  - 0 everywhere at 390, and 0 on `/account`, `/sell/new` and `/account/wallet`.
  - The only non-zero values are the known header/wallet-chip shift (0.0003–0.0007 at 1440).
  - The hub's "10+ items" shift didn't appear in these runs.
- **axe:** 329 pages, storefront and customer at 1440 and 390, admin and booster at 1440. The only remaining hits are the five I listed as outside D2's scope in round 29: heading-order on `/account/wallet`, `/reviews/:id` and `/admin/reviews/:id`; landmark-unique on `/sell/14038786…` and `/admin/finance/wallet-activity`. These are follow-ups, unchanged from build 32 and not counted.

## Notes, not FAILs

1. The five out-of-scope axe hits above are worth a follow-up ticket (they're the same D2 pattern on pages outside its file list).
2. As the brief says, D4, D5, D10 and D11 depend on states the review fixture can't reach. My round-29 D10 check (ladder locked in the page) still stands; the ladder code is unchanged in this build.

## Verdict

**AGREE.** D2 and D7 pass, and the regression smoke (full sweep, money, jade, plates, layout shift, axe) found nothing new.
