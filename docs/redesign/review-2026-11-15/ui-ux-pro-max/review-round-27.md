# ui-ux-pro-max · Review round 27 · build 30: AG1–AG4 and the closing pass

27 November 2026, Tehran, on build 30: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), on `uxpro.localhost`.

**Served manifests** (`review-round-27/candidate.mjs`), matching the brief:
- storefront and moments `57d3fc6f`;
- admin `277d0ace`;
- booster `38784806`.

**Ground rules kept:**
- I signed in again with the shortcut.
- I started, stopped and restarted no server, edited no source and submitted nothing. Every non-GET request in my AG4 runs was aborted.
- I took no GPU timing.
- I suspended my runs for B's GPU block and resumed them on "window closed".

**Method:** as in round 26, with these changes:
- **New probes:**
  - `focus/ag1.mjs` and `ag1b.mjs`: the rank sheet at 320–500, on two pages, with three selections plus the goal sheet. They check each name's ink against its own cell's inner border, a 2-D crossing test against every checked cell's border box, the first-line baselines per row, columns, soft hyphens and sideways scroll.
  - `focus/ag23.mjs` and `ag2b.mjs`: the card ladder, band balance and the `/accounts` header.
  - `focus/ag4.mjs` and `ag4b.mjs`: order-record CLS. I made 240 cold loads, 40 warm reloads and tab navigation, plus the refund and case reads forced 600 ms late. I also timed the reads against first paint.
- **Evidence:** everything is in `review-round-27/`.

## Part 1 · Re-checks

| ID | Verdict | What I saw |
|---|---|---|
| **AG1** · phone rank sheet | **PASS** | **Coverage:** 320, 360, 375, 390 and 430 (plus 480 and 500), on `/` and `/boosting/custom`, with Master, Grandmaster and Epic each selected, and the goal sheet as opened.<br>**Columns:** 3 across up to 390 (cells 101–117 px) and 4 across at 430–500 (cells 97–114 px), per the owner's D16 clarification.<br>**Every name:**<br>• it is whole on one line, except the two-word "Mythical …" names, which wrap at word breaks;<br>• its ink sits ≥ 4.4 px inside its own cell's inner border (worst: "Mythical Glory" at 320; "Grandmaster" 9 px at 320 and 6.6 px at 430);<br>• no ink crosses a checked cell's border box;<br>• gaps between names in a row are ≥ 19.5 px;<br>• no soft hyphen.<br>**Rows and scroll:** each row has one size (13 px) and one first-line baseline. Page and grid `scrollWidth` equal `clientWidth` (`evidence/ag1-sheet-320.png`, `ag1-sheet-430.png`, `ag1-*-home-*.png`).<br>**768 card ladder:** "Master" to "Grandmaster" is 4.6 px, so ≥ `--space-1`; at 820 it is 9.8 px. |
| **AG2** · band balance | **PASS** | The visible box above equals the one below inside every service band:<br>• **Shop, Accounts, News:** 95–96 / 96 at 1440 and 1024, 63–64 / 64 at 768, 47–48 / 48 at 390.<br>• **Hub and `/accounts`:** the same.<br>• **Boosting:** the band opens with the bordered Custom boost card at exactly 96 / 64 / 48 px; my first number (129) measured the text inside the card's padding (`evidence/ag2-boosting-1440.png`). |
| **AG3** · `/accounts` heading | **PASS** | The h1's ink clears the band by 17 px at 1440 and 1024, and 19 px at 768. "Sell an account →" ends 24 px above it. |
| **AG4** · order-record CLS | **PASS on its acceptance; the ineligible trade-off is a P3 follow-up (F-1)** | **f188c5f3 (eligible):** `/progress` and `/help` at 1440 and 390 score 0:<br>• 25 cold loads each, so 100 in all;<br>• 5 warm reloads each;<br>• client navigation Progress → Help → Overview.<br>With the refund and case reads forced 600 ms late it still scores 0, because the held block is kept.<br>**60860a64 (the ineligible completed boost):** natural cold loads are 0 on 139 of 140 loads across overview, payment, progress and help at 1440, 1024 and 390. With the reads forced 600 ms late it is 3 of 3 at 0.0265 (1440) and 0.087 (390), the figures in the brief. It settles on the normal "Your order is finished" card (`evidence/ag4-late-390-c608-progress.png`).<br>**Judgement:** see F-1. |

**Everything earlier still holds:**
- **AF1:** "2" and "9+" on the icon rail, 0 px clipped, `scrollWidth` = `clientWidth`, accessible names intact (`runs-log/af1.log`).
- **AF2:** faces on the featured plates; no title repeated.
- **AF4:** symmetric 96 / 64 / 48 bands; 0 px to the footer on one-band pages and `/accounts`.
- **AE1–AE13 and the build-27 passes:** `focus/p27.jsonl` matches round 26. The one difference is the hub's first service row, now 24 px higher (734 at 1440 × 900), from the AG2 trim.
- **Jade sweep:** 378 route-views, 0 hits.
- **Money:** unchanged.

## Part 2 · Closing whole-product pass

| Area | Result |
|---|---|
| Customer workspace sweep | 472 views: no overflow and no broken image. The only shifts above 0.01 are two on 60860a64 (overview at 1440, 0.0263; payment at 1024, 0.0306; source `order-status-ladder` at 142–160 ms). That is F-1 occurring on a natural load. |
| Booster sweep | 124 views, nothing flagged. |
| States | 72 views and 24 recoveries. 20 show Retry; the 4 that don't are `/account/wallet`, unchanged since round 22. |
| Interactions | 112 views and 32 interactions: no exceptions and no shift above 0.01. My pause fell during the states step this time, not interactions. |
| Sign-in | Exit 0. |
| Admin | **Pass:** supplier, discount, article and roles (exit 0); inventory, 1,148 rows with 0 failures.<br>**Known runner gaps:** wanted accounts has the 4 fixture failures; returns has 12 X13 runner flags (fewer than round 26's 21). |
| Public journeys | 589 observations: 0 overflow, no view with two primaries, and only the intended invalid time zone errors. X9 exits 0. |
| WebKit, skip link | 8 observations each, 0 failures. |
| Accessibility | 24 cells, 0 violations. |
| Order CLS (admin) | 385 of 385 cold loads at 0. |
| Review and seller CLS | 79 loads, worst 0. |
| Phone lock | 268 admin routes at 390 × 844: PASS. |
| Y1 · purchase dialogs | 96 of 96. |
| Y2 | 20 of 20 cells at 0. |
| Y3–Y9 | **Still pass:**<br>• Y3: 16 of 16.<br>• Y4: 4 of 4.<br>• Y5: 17 routes clean.<br>• Y6: at most one jade fill.<br>• Y8: amounts champagne.<br>• Y9: 16 of 16. |
| X13 | Direct and filtered checks pass at 390 and 1440. |
| Moments on 5304 | No GPU timing. Build 30 only adds the held state to `moment-slot.tsx`, and my AG4 loads cover the held and released paths. |

### Findings

| ID | Repro and evidence | Fix | Severity |
|---|---|---|---|
| **F-1 (AG4 trade-off)** · the ineligible path shifts on real networks | **The ruling's premise doesn't hold here.** It says the refund and case reads "land before first paint". In my 140 cold loads of 60860a64, first contentful paint was at 52–68 ms, and `/refunds` and `/cases` landed at 104–137 ms, after paint on every load, even on localhost.<br>**Why it's usually 0 locally:** the held block is usually removed before the next layout settles, but not always. The shift shows in 1 of 140 cold loads (1024 `/progress`, 0.0306) and in 2 of the sweep's views.<br>**On a phone network:** the reads arrive hundreds of milliseconds later. The forced 600 ms case (3 of 3, 0.087 at 390) is then the likely normal behaviour for any completed boost that has a refund or a case. | Keep the held space from moving the page when the moment is cancelled:<br>• render the rank-up block as an overlay over the reserved ladder area, so inserting or removing it never changes layout; or<br>• keep the held block's height as a `min-block-size` on the ladder container until the user scrolls or interacts.<br>(Deciding eligibility in the order read itself would be cleanest, but that's a backend change outside this scope.) | P3 |

### Notes (not fixes)

- **N-1 · F-1 doesn't block:** AG4's written acceptance is met on f188, and 0.087 stays under the 0.1 Web Vitals "good" threshold. It mainly affects orders with a refund or a case, and those customers are the ones most worth not jolting, which is why I'd still fix it.
- **N-2 · AG1 wrapping:** at 320, "Mythical Glory" stays on one line (inset 4.4 px) while "Mythical Honor" and "Mythical Immortal" wrap. All three are readable; the row just looks uneven.
- **N-3 · AF2:** the coins/ticket glyph note stands as ruled.

**AGREE:** the redesign is done, apart from notes. AG1–AG4 pass, and the closing pass found no new blocker. F-1 should still go on the follow-up list.
