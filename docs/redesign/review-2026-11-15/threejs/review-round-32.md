# threejs · review round 32 · build 35 (partial)

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`.

**Manifests verified:**
- storefront and moments: `manifest-7659b739` / `root-Bf1fyo_a`;
- admin: `manifest-d88608c4` / `root-F4j2xstW`;
- booster: `manifest-918eec13` / `root-C7oQplLL`.

Evidence: `threejs/screenshots/r32/p32-RESTOREORDERSJOBSWACTTABS-962jsn/`.

**This round is partial.** My usage limit was reached before I could finish. The checks below that say "not run" still need doing.

## Part 1 · Re-checks

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 1 | Record section headings | **PASS** | I ran axe (heading-order, landmark-unique, page-has-heading-one, empty-heading, document-title) on **258 `?section=` tabs**: every tab link found on every customer (1440 and 390), admin and booster (1440) route, plus the brief's `/reviews/{id}` and `/admin/reviews/{id}` `policy`/`history`, shop editor `routing` and news editor `preview`. **0 violations.** |
| 2 | Promoted headings look unchanged | **Not run** | Build 33's sweep captures of `/account/wallet` (`r30/sweep-customer-*/{390,768,1024,1440}-28-customer.jpeg`) are ready for comparison, but this round's sweep wasn't run. |
| 3 | One restore notice | **Not run** | My sign-in harness didn't tick the terms checkbox, so the code field never appeared. That's a harness fault, not a product result. |
| 4 | Sign-in returns to order sections | **Not run** | Same harness fault; no result. |
| 5 | `/admin/jobs?task=` shift | **PASS** | 5 cold loads each at 1024 and 1440: CLS 0 on all 10. |
| 6 | `/admin/finance/wallet-activity` | **PASS** | At 390 and 1440 there's one h1, "Wallet activity". The other "Wallet activity" text is the nav link and entry labels, not headings. Entry headings are h2 (16 px / 600 / 20.8 px) with h3 sub-entries ("Original spending credit…"). axe is clean. |

## Part 2 · Regression smoke

**Not run** this round: the sweep, class/jade scan, AF2 plates, D7 and the changed-route shift.

## Verdict

**No verdict yet. No FAILs found so far.** Items 1, 5 and 6 pass. Items 2–4 and the regression smoke still need to run; I'll finish them and add AGREE or OBJECT when I can continue.
