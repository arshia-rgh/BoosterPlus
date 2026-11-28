# threejs · review round 13 · the owner's follow-ups (build 15)

22–23 November 2026. Reviewer: threejs. Read-only review.

**Runs and interruptions**
- **22 November, 18:06–18:30 Tehran:** build 15, after the parent's restart. This covers the L1, L2, L4, L6–L10 probes, A's and B's checks, the coin turn, and part of L3 (admin, plus the first customer routes).
- **Interruption:** the app then quit and 5301–5304 refused connections. An "IN PROGRESS" version of this file recorded the partial results. The parent restarted the servers on build 15 at about 01:43 on 23 November.
- **23 November, about 01:44–01:49:** the rest of L3, the signed-out redirect, and L5 on 5304. These runs show the app working:
  - the payment and completed fills ran;
  - the amount text was present;
  - a moment flag was written mid-screen.
- **From about 01:49:** `frontend/build` was being rewritten in place (last write 02:15:44, presumably B's build 16 for M1–M4). The running servers kept build-15 references, so `assets/manifest-c8cc5f3a.js` and `assets/root-ChHDhlG9.js` now return 404 on 5302. Pages log 404s and refuse stylesheets.
- **Invalid:** my Part 2 regression sweep (`sweep13-*.json`, 01:49–02:17) ran against that mix. It is **invalid and not used**; the files are kept as evidence of the breakage.

**Measured with:** headless Chromium on the real GPU, labelled **"headless GPU (checks passed)"**:
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
- visible;
- rAF 121–122 frames in 2 s;
- `document.timeline` +1,017 ms;
- the test IntersectionObserver fired.

DOM-only probes ran without GPU flags. Evidence is in `threejs/screenshots/r13/`:
- `l13.mjs` → `l13.json`, `probes/`;
- `focus13.mjs`;
- `cls13-admin.mjs`, `cls13-cust.mjs`, `cls13-cust2.mjs` → `*.json`;
- `redir13.mjs` → `redir13.txt`;
- `m390c.mjs` → `m390c.txt`;
- `moment.mjs` → `moment-*.json`;
- `turn.mjs` → `turn-*.json`;
- `l7*.mjs`;
- A's and B's checks: `a-checks.txt` and the logs.

## Part 1 · L1–L10

| # | Verdict | Evidence |
|---|---|---|
| **L1** | **PASS** | At 390, the h1 on `…0003`, `…0004` and `…0011` is **24 px**, two lines (55 px) inside the 55.19 px `2lh` reserve. At 768 and 1440 it is 32 px on one line (`probes/l1-*-390.png`). J5's cold-load CLS stays 0 (L3 table). |
| **L2** | **PASS** | Step tracks at 1440 on all 16 orders:<ul><li>`…0007`, `…0008`, `…0010` and `…0016` (done) have all four checked;</li><li>`…0004`, `…0006` and `…0009` (paid, then in progress or on hold): Ordered ✓, Paid ✓, In progress and Done unchecked;</li><li>`…0003` and `…0011` (unpaid): Ordered ✓ only;</li><li>`…0005` (custom, paid): Requested, Price accepted and Paid ✓;</li><li>`…0001`, `…0002` and `…0012`: Requested ✓;</li><li>cancelled, rejected and expired (`…0013`–`…0015`) have no track.</li></ul>No step claims more than the order's state. |
| **L3** | **PASS** | Cold load, two fresh contexts per cell, worst kept, at 390, 768, 1024 and 1440. Every listed route is **≤ 0.01**:<ul><li>**admin (18 routes):** finance; payouts; cases; withdrawals; the submission review; review record; support thread (0.0053 at 1440); support inbox (0.0009 at 1024); customers; coupons; team/boosters; audit; catalog; shop; order record; alerts; discount record; account listing (0.0033 at 1440, and 0 at 768 in my two loads; impeccable's 0.0115 at 768 is M2);</li><li>**customer:** `/account/sessions`, `/account`, `/support/:id` (0.0088 at 1440), `…0003`, `…0004`, `…0007/progress`, `…0012`, `…0002`, `/orders`, `/reviews/:id` and `/sell/:id`.</li></ul>**Signed-out deep link** (`/orders`, `/privacy`, `/reviews` → sign-in), 4 loads per cell, 48 loads: worst 0.0063 at 390, 0.0025 at 1024, 0.0012 at 1440, 0 at 768. The footer pop-in is gone. |
| **L4** | **FAIL, P2** (the route-focus part); this is **M1** | **Passes:**<ul><li>exactly one h1 on all 14 record types at 1440 and 390 (28 cells): admin order, account listing, shop product, news article, admin and customer submission, admin and customer review, discount, seller request, admin and customer support conversation, booster assignment and customer order;</li><li>the hidden route h1 is gone;</li><li>the admin order's document title reads "Mythical Glory 60★ · 4 Legend skins — PLAYORA".</li></ul>**Fails: route focus on admin records.** Opening an admin record from its list ends with focus on `<body>`:<ul><li>order: `H1 "Order fa29eecc"` at 111 ms → `BODY` at 125 ms;</li><li>discount: `H1 "Discount"` → `BODY` at 112 ms;</li><li>review: `BODY` at 88 ms.</li></ul>The booster assignment and the customer review, support and order records keep focus on their h1 (`focus13.mjs`). M1 covers this, with the three candidate causes. |
| **L5** | **PASS** | 5304, headless GPU (checks passed).<br>**At 390 × 844 DPR 3 touch** (`m390c.txt`):<ul><li>the Paid step held at y = 790, under the tab bar (top 779): fill not run (`inset(0 100% 0 0)`), check hidden, **no `playora.moment.*` flag**;</li><li>mid-screen (y = 400): it plays and writes one flag;</li><li>mid-screen again: one flag.</li></ul>This reverses my round-12 F2 repro exactly.<br>**Unchanged elsewhere:**<ul><li>payment fill at 1440 (95 → 449 ms) and at 768 (83 → 450 ms);</li><li>completed ladder at 1440 and 390 (about 102 → 733 ms);</li><li>under device reduce, instant (84 → 132 ms);</li><li>each plays once, and a second visit doesn't replay;</li><li>"Paid USD 48.00 from your wallet" is the only amount text, in every frame.</li></ul>A's money check passes on 5301 and 5304. |
| **L6** | **PASS** | At 390, Tabbing through all five record tabs on `…0003`, `…0004` and `…0007` keeps every ring inside the row. The closest gap is 3 px (Overview on the left, "Progress & sessions" on the right after it scrolls into view), with 0 px of page sideways scroll. The admin phone card ring sits outside the card (offset 4 px, `probes/l6-admincard-390.png`). |
| **L7** | **PASS** | The `/orders` totals are `rgb(232, 201, 138)` at 390, 768 and 1440. The record's "Accepted total" is champagne on `…0011`, `…0003`, `…0004` and `…0009`. "Amount due" and the phone pay bar's amount paint champagne (`probes/l7-amount-due-1440.png`, `probes/l7-paybar-390.png`). |
| **L8** | **PASS** | `…0012`: one primary, "Update your request". "Reorder with current catalog" and "Revise request" are transparent secondaries, which accepts B's note that they lead to different tasks.<br>**Submission review at 1440, 1024 and 768:**<ul><li>one primary, "Prepare sale proposal";</li><li>Request and Approve secondary;</li><li>Reject has danger text `rgb(255, 143, 128)`;</li><li>both Refresh buttons are quiet.</li></ul>**Reject confirm:** with a reason entered, Reject opens "Reject this account submission? The seller sees your reason." with focus inside the dialog, sends **no request**, and Escape returns focus to Reject (`probes/l8-reject-confirm-1440.png`). The phone lock passes on 81 routes. |
| **L9** | **PASS** | At 1440, `/admin/finance` opens with `scrollLeft` 0. The first tab (Withdrawals) and the current one (Order payments) are fully visible, with an edge fade on the right. At 1024 and 768 the current tab sits off-screen unscrolled, so the row scrolls to it, with fades at both edges (`probes/l9-finance-1440.png`, `-1024.png`). |
| **L10** | **PASS** (B's note accepted) | At 390, "Edit and resubmit my review" (jade) is above "Withdraw my review". From 768 they share one line, Edit first (x 44 at 768, x 324 at 1440) and Withdraw second. Tab order matches. Putting the primary first, as the confirm dialog does, meets the intent; the fix list's "on the right" wording isn't a reason to fail it. Withdraw still confirms first. |

## Part 2 · regressions on the touched surfaces

**Valid evidence (build 15 intact):**
- **Coins:**
  - the turn takes 336–345 ms on its own clock over 10 turns (1440 and 1024), with gaps of 17–18 ms;
  - the unchanged endpoint draws 0 times;
  - 0 flat frames;
  - 0 draws at rest.
- **A's and B's checks**, all exit 0:
  - shader-link (5 programs);
  - lifecycle with `--admin`/`--booster` (no canvas or scene code in either staff app);
  - money on 5301 and 5304;
  - the phone lock (81 routes).
- **Customer record and orders list:** the L1, L2, L6, L7 and L10 probes at 390, 768 and 1440, and cold-load CLS on 11 customer routes. No regression: the h1 look, tabs, totals, step tracks and review actions are as specified, and money text is unchanged.
- **Records with their title as the h1:** one h1 each, at 1440 and 390. The type matches the record titles before, as B's title-style diff reports. Route focus fails on admin records only (M1).
- **Admin submission review and Reject confirm:** see L8.
- **Admin finance and the other L3 routes:** all ≤ 0.01.
- **`/account/sessions` and the sign-in redirect:** see L3.
- **Review form:** see L10.
- **Payment moment on 5304:** see L5.

**Not completed:** the four-viewport × three-motion-mode keyboard sweep of these surfaces. It ran after the build directory was rewritten, so it is invalid. Round 14 will run it on build 16, where M1 changes the admin shell and route focus anyway.

**Nothing new beyond M1–M4.** My G1 is M1. I saw M3 (the full UUID in review h1s) and M4 independently: M3 in the L4 audit, M4 as a value whose colour I didn't check then. I measured M2 as 0.0033 at 1440 and 0 at 768, but it is intermittent, so impeccable's 0.0115 stands.

## Notes (not FAILs)

- **N-1, environment.** Building into `frontend/build` while 5301–5304 serve from it breaks the review servers until they restart. Their SSR still references the old hashes, so the manifest and root chunks 404. Build 16 should go into a separate output, or the servers should restart before anyone reviews on it.
- **N-2, owner item unchanged:** fixed packages still show as "Custom rank boost" on booster and admin surfaces.

## Status: paused at the parent's request, with no final verdict

**Timing.** The parent reports that B wrote build 16 into `frontend/build` at 01:57 on 23 November. Everything above ran on build 15 before that:
- 22 November, 18:06–18:30: the L1, L2, L4, L6–L10 probes, A's and B's checks, the coin turns, and the admin and first customer L3 routes.
- 23 November, 01:44–01:49:01 (end time from `l3l5-status2.txt`): the rest of L3 (`cls13-cust2.json`), the signed-out redirect (`redir13.txt`) and L5 (`m390c.txt`, `moment-*.json`).

The Part 2 sweep started at 01:49:27 and is invalid regardless. Its first pages already logged 404s, earlier than the 01:57 the parent gives, so the build output may have started changing before 01:57. The 01:44–01:49 runs themselves show the JavaScript working: the fills ran, the amount text was present, and the flag was written mid-screen.

The L4 route-focus FAIL stands (M1). At the parent's request, the final AGREE or OBJECT is held until round 14 on a clean build 16, together with the Part 2 sweep and the M1–M4 checks.
