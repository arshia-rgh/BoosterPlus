# threejs · review round 14 · M1–M6 (build 17)

23 November 2026. Reviewer: threejs. Read-only review.

**Build.** Build 17 on 5301–5304 with fixtures 8100/8101, restarted together at 04:27 Tehran. Every run below is from 06:42 onwards. `frontend/build` was last written at 03:14 and did not change during the round.

**Measured with:** headless Chromium on the real GPU, labelled **"headless GPU (checks passed)"**:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible;
- rAF 118–122 frames in 2 s;
- `document.timeline` +1,000 to +1,017 ms;
- the test IntersectionObserver fired.

DOM-only probes ran without GPU flags. Evidence is in `threejs/screenshots/r14/`:
- `focus14.mjs` → `focus14.json`, `focus14.txt` (M1);
- `so14.mjs`, `so14b.mjs`, `so14c.mjs` → `so14*.txt`, `so-*.png` (sign-out boundary);
- `clsm2.mjs`, `clsm2slow.mjs` → `clsm2*.txt` (M2);
- `m14.mjs` → `m14.json`, `m14.txt`, `probes/m3-*`, `m5-*`, `m6-*` (M3, M5, M6);
- `m4b.mjs`, `m4c.mjs` → `m4b.txt`, `m4c.txt`, `probes/m4-*` (M4);
- `turn.mjs` → `turn-*.json`; A's and B's checks in `a-checks.txt` and the logs;
- `sweep14.mjs` → `sweep14-*.json`, `sweep14-*/` (Part 2, after 12:20; the morning run is in `run0705/`);
- `clsrecheck.mjs`, `acctshift.mjs` → `clsrecheck.txt`, `acctshift.txt` (F1);
- `catring.mjs` → `probes/catalog-focus-390.png`.

## Part 1 · M1–M6

| # | Verdict | Evidence |
|---|---|---|
| **M1** | **PASS** | **Records:** all nine admin record types (order, account listing, shop product, news article, submission, review, discount, seller discount request, support conversation), each opened from its list by click and by Enter, at 1440 and 390: 36 of 36 end on the record's single visible h1. Focus was sampled every frame for 3 s; the last change is at most 149 ms after the click, and nothing drops after it.<ul><li>order: link → H1 "Order fa29eecc" at 116 ms → the title h1 "Mythical Glory 60★ · 4 Legend skins" at 134 ms;</li><li>review: H1 "Moderate purchase review" → "Review 730280b5" at 99 ms;</li><li>discount: H1 "Discount" → "Season 38 launch" at 94 ms.</li></ul>Round 13's `BODY` at 112–125 ms is gone. In 11 cases focus passes through `<body>` for 2–22 ms between the link unmounting and the new h1 taking focus; the customer support record does the same, so this is the normal hand-over, not the M1 drop.<br>**List-to-list:** Orders → Messages, Orders → Calendar, Calendar → Orders and Messages → Orders, by click and Enter: from the sidebar at 1440 and from the menu sheet at 390, 16 of 16 end on the page h1.<br>**Unchanged:** the booster assignment and the customer order and support records still land on their h1 at 1440 and 390.<br>**Boundaries** (B's note 2 judged and accepted):<ul><li>Session ended server-side under an open list, then a record opened: the shell stays for 8 ms (1440) and 14 ms (390) with no rows rendered, then clears to `/admin/login`. No page data shows from the old session.</li><li>A customer session on the admin host: sign-in page, no shell or sidebar.</li><li>Sign-out: see note N-1. With the contract's 204 answer, the shell goes at 69–71 ms, the URL is `/admin/login`, focus is on the sign-in h1, and Back does not bring the staff pages back.</li></ul>B's note 1 (no hand-off from `<body>`): agreed. No case needs it, and it would take focus from a click on empty space. |
| **M2** | **PASS** | Cold load, two fresh contexts per cell, worst kept: the account listing (with and without `?section=details`) and two shop products (`5eed7dc7`, `5eed2aa0`) are **0** at 390, 768, 1024 and 1440. With fixture latency (1,500 ms), so "Checking discounts" is on screen at 1024 and 1440, CLS is also 0 (`clsm2slow.txt`). Below 768 the editors are read-only, so the strip isn't shown there. The catalog package editor's strip opens only after client clicks, so it has no cold load to measure; I saw no shift in the sweep. |
| **M3** | **PASS** | At 1440, 768 and 390, the admin and customer review records read "Review 730280b5". The full ID `730280b5-4e7a-4000-8000-000000000001` is in the meta line in Geist Mono, and the document title is "Review 730280b5 — PLAYORA" (`probes/m3-*`). |
| **M4** | **PASS** | On `…0002`, "Current quote · revision 1" `USD 62.50` (`.order-agreement > .package-price`) is `rgb(232, 201, 138)` on the customer and admin records at 1440, 768 and 390 (`probes/m4-admin-0002-1440.png`). Seller offers on the Sale agreement section of all six admin and seven seller submissions: every offer amount (`.seller-offer dd`, USD 12.99 to 125.00) is champagne. The values are the fixture's, unchanged. The line item "Rank climb: USD 62.50" stays body text, as before. |
| **M5** | **PASS** | At 1440, 768 and 390, package order `208636ff` reads "Mythic to Honor · 25-star climb · account play" on booster Today, its booster assignment, booster earnings, admin booster earnings and the admin order's Service row. Custom order `a211eed5` still reads "Custom rank boost" on each. No sideways scroll (`probes/m5-*`). |
| **M6** | **PASS** | The table at 1440 and the cards at 768 and 390 name the customer on 3 of 5 rows ("Nadia Petrova 5eed819a", "Tom Becker 5eedb77d", "Nadia Petrova 5eedec84"). The other two show the reference alone. All 5 keep the 8-character reference and its full ID. 0 px of sideways scroll at 390 (`probes/m6-alerts-390.png`). |

**Also on build 17:**
- **Coins:** headless GPU (checks passed). The turn takes 337–350 ms on its own clock (10 turns, 1440 and 1024), with gaps of 18–20 ms. Only the changed endpoint draws, with 0 flat frames and 0 draws at rest.
- **A's and B's checks**, all exit 0:
  - shader-link (5 programs);
  - lifecycle with `--admin`/`--booster` (no canvas or scene code in either staff app);
  - money on 5301 and 5304 (5304's completed moment played);
  - the phone lock (81 routes).

## Part 2 · regressions

**Sweep run.** The sweep ran 12:21:28–13:02:10 on the servers the parent restarted at 12:20 (still build 17; `frontend/build` last written at 03:14). It was a headless GPU run with the checks passing: renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 122 in 2 s, timeline +1,000 ms, IntersectionObserver fired. It covered four viewports (1440 × 900 DPR 2, 1024 × 768, 768 × 1024, 390 × 844 DPR 3) and three motion modes (default, device reduce, Preferences "Reduce motion"), with 12 Tabs per page in default mode. 1,020 page loads, on these surfaces:
- **customer (37 routes):**
  - `/account` and `/orders`;
  - all 16 order records;
  - `…0003/payment`, `…0004/progress`, `…0007/progress` (the review form), `…0009/delivery` and `…0010/delivery`;
  - the reviews list and record, the support list and thread, `/sell` and a sell record, `/sell/new`;
  - wallet, preferences, settings, security, `/account/sessions`, favourites and notifications.
- **admin (32 routes):**
  - orders, plus a record and its payment section, and the records `…0002` (quote), `…0004` (package) and `…0005` (custom);
  - the accounts list and the account listing, a shop product, a news article;
  - submissions and two submission records (overview and details), the review record, the discount record and the seller request;
  - support and a thread;
  - finance and all six views, plus booster earnings;
  - customers, coupons, team/boosters, audit, the overview, alerts and the catalog.
- **booster (12 routes):** Today, orders and three assignments, the calendar, wallet, earnings and an earnings record, notifications, preferences and security.
- **5304 moments (3 routes):** `…0005/payment`, `…0007/progress` and `…0001`.

A full sweep from 07:05–07:45 on the same build, before the restart, is kept in `screenshots/r14/run0705/`. It agrees with this one except for the CLS item below.

**Results:**
- **No 3D outside its pages:** 0 canvases and 0 scene, Three.js, model or video requests on any of these surfaces.
- **No motion:** nothing animates after load in any mode, apart from the scroll-linked `header-edge`. The 5304 pages are calm on load in all three modes; L5's measured play behaviour from build 15 stands.
- **Money:** every `[data-money-slot]` holds one value and one position over 1.5 s on every load. Totals, quotes and offers are as in M4.
- **Other checks:**
  - 0 px of sideways scroll;
  - 0 broken images;
  - 0 console errors;
  - exactly one h1 on every page.
- **Keyboard:** every focused element is in view and has a visible ring. The only detector flags are the known false positives: the skip link "under the header", the search input whose ring is on its wrapper, and phone cards and rows whose ring is on the card or row. The new flag, the 390 `/admin/catalog` "View <game>" buttons, is the same row pattern: the `tr` carries a 2 px jade outline (`probes/catalog-focus-390.png`).
- **Admin navigation:** see M1. The shell, rail, menu sheet, lists and records hand focus over correctly. The expired-session and wrong-portal boundaries hold.

**F1 · P3 · `/account` at 1440 sometimes shifts 0.0147 on cold load** (budget 0.01).
- **Repro:** a cold load at 1440 × 900 DPR 2, signed in as Maya. It hit once in the 12:21 sweep and once in 5 fresh-context loads (`clsrecheck.txt`). It was 0 in 12 more loads (`acctshift.txt`), 0 in the morning sweep, and 0 at 1024 in 10 loads. So it happens roughly 1 load in 10. It is a timing race, not every load.
- **The shift:** at 94 ms, the account panels and `.wallet-actions` move down 158 px (`account-panel y441→599`, `wallet-actions y320→478`), and one panel collapses from 213 to 55 px. Something about 158 px tall arrives above them after first paint.
- **Fix:** reserve that block's space from first paint, as L3 did for the records, or render it in the same pass as the panels. Then add `/account` at 1440 to the CLS table with at least 5 loads, not 2.
- **Scope:** `/account` was not touched by M1–M6. Round 13's L3 measured it at ≤ 0.01 in two loads, so it is probably older than build 17 and was missed by the two-load sampling.
- **Not a finding:** the sweep's other value over budget, `…0006` at 1024 with the Preferences setting (0.0125), was 0 in 10 cold loads at 1024 and 1440 in both modes. It came from two sweep groups running in parallel.

**Also passed on to the parent during the round** (now S7 and a fixture fix):
- On `/sell/…0006` (Overview, "Price and discount"), "Your payout USD 89.99" is near-white beside the champagne buyer price. See N-2.
- The fixture's logout returns 200 with a body. See N-1.

## Notes (not FAILs)

- **N-1, fixture: sign-out.** `POST /auth/portals/{portal}/logout` returned 200 with session JSON on 5301–5303. The contract says 204, and `command()` parses `z.null()`. So in all three apps, Sign out showed "The service is unavailable. Please try again." and the page stayed signed in. This is a fixture artefact. With a 204 stub, admin sign-out works (see M1). The parent has changed `world.mjs` to return 204, live from the restart before round 15, which will check sign-out on the real path.
- **N-2, now S7 (P3, money colour).** On the seller's "Price and discount" card (`submissions/seller-discount.tsx`), "Your payout" is `rgb(238, 243, 236)` while "Buyer price" beside it is champagne. The values are right. The code is unchanged since the 13 November redesign.
- **N-3, alerts card at 390.** An unnamed row's reference sits about 6 px right of the title's left edge (`probes/m6-alerts-390.png`). It is the same item as S6.
- **N-4, fixture data.** The admin catalog shows slug `mobile-legends` under every game (environment §5, generated data).
- **N-5, S1 and S2 (finance click navigation and the order record's phone lock).** These were found by other reviewers. My sweep loads every finance view directly and reads the order record at 390, so it could catch neither. I add nothing to them, and I'll re-check both in round 15.
- **N-6, the M1 hand-over.** On the admin, customer and booster records alike, focus passes through `<body>` for 2–22 ms between the link unmounting and route focus. This is expected and not a regression.
- **N-7, B's `moment-region.test.tsx` flake** (R14-B §1, step 5). It is in threejs/A's scenes area. The diagnosis is plausible: an async `crypto.subtle` registration asserted after one `act()`. Wrapping that assertion in `waitFor` is the right fix. It doesn't affect the build.

**AGREE.** M1–M6 pass on build 17, and the Part 2 sweep finds no regression. My one new FAIL, F1 (P3, an intermittent 0.0147 shift on `/account` at 1440), doesn't block. The other reviewers' S1 and S2 objections stand on their own evidence, and I'll re-check them with S3–S7 in round 15.
