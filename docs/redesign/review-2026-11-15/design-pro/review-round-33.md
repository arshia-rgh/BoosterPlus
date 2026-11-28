# design-pro · review round 33 · build 36

28 November 2026. Read-only review of build 36. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-4518ceb7`, 5302 `manifest-991eb904`, 5303 `manifest-57a257bc`.

**Probes:**
- `p33a`: the order-record heading (`r33/heading.log`).
- `capture33` + `scan33`: storefront and customer at four widths, 144 captures, diffed against build 35.
- `p28m`: jade sweep.
- `p33af2`: AF2.
- `p27c2` and `p27w`: the two moments.
- `p33d7`: D7.

## Part 1 · Re-check

**PASS.** "PLAYORA response" (`reviews/form.tsx:409`, `h2.section-heading`) on both orders whose reviews carry a response:
- `f188c5f3/progress` and `54cdc1db/delivery`, at 390, 768 and 1440.
- It renders at **16 px, weight 600, line height 20.8 px, margins 16/16**, in `--text`: the brief's build-33 look, identical at every width.
- axe `heading-order` and `page-has-heading-one` are clean on all 12 views (both sections of both orders at three widths).
- Cold-load CLS is 0.

## Part 2 · Smoke

| Check | Result |
|---|---|
| Customer and storefront captures | 144: 140 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows. **Against build 35: 0 differences** in height, status or money, so the customer order records are otherwise unchanged. |
| Jade sweep | 0. |
| AF2 | Unchanged at all eight views. |
| Moments | Rank-up and payment behave as in rounds 27–31, motion on and reduced. |
| D7 | 48 of 48 admin table views pass at 1280, 1366 and 1440. |

This also closes my round-32 open items (AF2, the moments, D7). Item 3 of round 32, the restore notice after a sign-in return, still can't be reached in the fixture.

**A note, not blocking and older than this build:** on `54cdc1db/delivery` (shop completion), the status card's "Your order is finished." heading renders at 20 px, weight **700**. DESIGN.md §2.2 says "No 700 or above". On the boost's rank-up card the same line is the 18 px, 400 lead. This rule wasn't changed in build 36.

**AGREE:** the order-record heading is back to its build-33 look, with axe clean and CLS 0. Nothing else moved, and the AF2, moment and D7 checks I skipped in round 32 pass on build 36.
