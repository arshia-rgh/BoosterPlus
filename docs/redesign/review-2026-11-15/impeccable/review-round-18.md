# Impeccable · Round 18 · Build 21

**OBJECT.** X6 isn't closed. On the fixed-package and custom-boost purchase reviews, the total moves between the dialog's first two visible frames. The coordinator logged it as **Y1**. The other 14 re-checks pass on build 21. The whole-product pass found two new P3 issues on the admin seller discount request; neither blocks.

**Candidate:**
- `impeccable.localhost` at 5301–5304, served build 21. I confirmed the manifests myself: storefront and moments `manifest-fccca8d0`, admin `manifest-1a319a95`, booster `manifest-b0ae5f26`.
- I used fresh fixture sign-ins.
- Fixture 8100 was restarted at 18:29 to add `POST /api/v1/admin/conversations`. Every order-conversation result below was collected after that.

**Browser and conditions:**
- Chromium 153 (headless; the motion and frame runs used the Metal GPU), and WebKit 26.6 for X1. I ran WebKit myself.
- Viewports: 390 × 844 (phone emulation), 768 × 1024, 1024 × 768 and 1440 × 900 (DPR 2), plus 767 and 769 where an item names an edge.
- I paused browser work for threejs's GPU window (18:40 to 18:59).

**Evidence:** everything is in `r18-evidence/`, including every attempt, and harness failures are kept and labelled.

## Re-checks

| Item | Verdict | Evidence |
| --- | --- | --- |
| X1 · Staff attachment help | **PASS** (WebKit 26.6, my run) | Standalone support and the order conversation `fa29eecc…0011`, opening triage first and attachments first, at four widths: **16 of 16 cells**. Genuine centre clicks (mouse) and touch at 390 hit the Image limits button and opened it. In support, 35 of 35 sampled points hit the target at every width. The first WebKit attempt failed only in my harness: it blocked the order thread's idempotent open request and the read marker. I allowed those two viewing requests, and the rerun passed. [Results](r18-evidence/admin-X1-ejVWdk/results.jsonl) |
| X2 · Phone supplier settings | **PASS** | On `/admin/shop/suppliers` at 390 and 767, for owner and admin, the notice shows and settings are readable (MLBB, 15.00% markup, counts matching the response). No Manage automation, Refresh, Save, markup field, Pause or Import is reachable. At 768 and wider, Manage automation opens the editor in place with the publication checkbox, "Default markup (%)" and the templates. Owner-only Pause and Import appear only for the owner. Nothing was saved. [Results](r18-evidence/admin-X2-DWe1XQ/results.jsonl) · [Desktop editor](r18-evidence/supplier-desktop/1024-click.png) |
| X3 · Money role on wallets, earnings and refunds | **PASS** | **100 of 100** standalone figures at four widths are champagne with tabular numerals and match the response. That covers Maya's wallet (65.61 / 30.00 / 10.00), the admin wallet, the booster wallet and earnings (24.00 / 32.00 / 10.00 / 36.00) and both customer refunds (USD 12.00 and 8.00). Labels stay neutral. The custom boost Review estimate (USD 10.00) and the shop Review total (USD 3.30 for quantity 1.50) are champagne and tabular at four widths, matching the estimate and quote responses. [Wallets etc.](r18-evidence/workspace-X3-2ij9EB/observations.jsonl) · [Reviews](r18-evidence/public-checks-kGEzE4/results.jsonl) |
| X4 · Leaving Wanted accounts | **PASS** | With the catalog read held, leaving for Submissions by keyboard and by pointer lands on Submissions with its h1, at four widths. Back restores Wanted accounts with its game, and Forward works. A direct visit picks the game. 12 of 12 cells pass on the reruns. The first run had one late read of the select value at 1440, which didn't reproduce in 6 more cells there. The fixture has one game, so I couldn't test a second-choice filter history. [Run](r18-evidence/admin-X4-U4sqQh/results.jsonl) |
| X5 · Case-driven customer action | **PASS** | 56 of 56 cells: real open, delayed open, failed, closed and no-case reads, on Payment and Progress at four widths. No action appears before the case read. Once it answers, the open case shows "Open Help" and nothing asks for the game sign-in. [Observations](r18-evidence/workspace-X5-mIyrgo/observations.jsonl) |
| X6 · Money in an entering dialog | **FAIL → Y1** | Frame sampler started before the click, 84 cells (listing, package, boost, shop, wallet receipt and credit grant, at four widths, normal and both reduced settings). The **account listing** (the original case) held USD 105.00 still in all 12 cells, and the **credit grant** dialog held still in 12 of 12. The **package** total moved in 9 of 12 cells: 3 px at 1024 and 1440, 10 px at 768 normal, 46 px at 768 reduced and 3 px at 390 reduced. The **custom boost** total moved 39.8 px at 768, normal and app reduce. Cause: on the first visible frame, the dialog's content block is 679 px tall; one frame later it's 927 px, and the dialog grows from 940 to 960 px and re-centres. Translate is 0, so this isn't the entrance animation, and it's intermittent (3 of 6 loads at 768). See Y1 in `round-18-fixes.md`. [Frames](r18-evidence/public-frames-36a8Ie/results.jsonl) · [Layout trace](r18-evidence/package-jump/frames.json) |
| X7 · Article preview width | **PASS** | Admin saved preview and public article at 390, 767, 768, 769, 1024 and 1440 (12 cells). The document stays within the viewport, the page doesn't scroll sideways and the whole code line stays reachable. [Results](r18-evidence/admin-X7-szjAmL/results.jsonl) |
| X8 · Phone discount decision | **PASS** | On the pending request `5eed215b` at 390 and 767, for owner and admin, there's no Approve, no Reject, no editable reason and no submit; status and request details stay readable. At 768 and wider the decision controls are there and the Reject path opens; I dismissed it without deciding. 10 of 10 cells. [Results](r18-evidence/admin-X8-fqH1l8/results.jsonl) |
| X9 · Listing refresh failure | **PASS** | At four widths: a failed initial read, then a refresh whose next read fails. The error and "Try account again" stay in view under the sticky navigation, purchase stays guarded, and keyboard Retry restores the real listing and returns focus to Refresh availability. [Results](r18-evidence/public-checks-QsrUdO/results.jsonl) · [Phone failure state](r18-evidence/public-checks-QsrUdO/recovery-390-failed.png) |
| X10 · Booster readiness | **PASS** | On the phone, `3cd72184` (Resume work) and `a211eed5` (Start work), normal (×6) and delayed reads, 26 cells: the content keeps its place (range 0 px, no layout-shift entries). A brief "Checking what this order needs." can show before the action; it fits the same space. [Observations](r18-evidence/workspace-X10-edaNPO/observations.jsonl) |
| X11 · Privacy request controls | **PASS** | Normal and delayed retention reads at four widths, 13 cells: the request controls keep their place (range 0). The policy shown matches `retention-2026-11-01`. [Observations](r18-evidence/workspace-X11-UgikvH/observations.jsonl) |
| X12 · Booster list retry | **PASS** | A 503 on assignments and on earnings shows "Your assignments/earnings couldn't load." with Try again. Keyboard and pointer retries restore all 4 rows each, on the same page, at four widths. 16 of 16. [Observations](r18-evidence/workspace-X12-KnNPX3/observations.jsonl) · [Failed state at 1024](r18-evidence/workspace-X12-KnNPX3/1024-booster-earnings-keyboard-failed.png) |
| X13 · Duplicate record returns | **PASS** | Account listing, booster pay, article, shop product, discount, submission and support thread, at four widths, by direct and filtered entry and after Back (28 cells). The probe waits for the record's own h1. Each record has exactly one contextual return. From a filtered list it keeps the filter (`?owner=playora`, `?state=unreleased`, `?q=Season+38`, `?q=86+Diamonds`, `?tab=draft`, `?state=submitted`, `?state=open`), and following it returns to that URL. The phone notice is visible at 390. The account cells show my probe blocking the listing's video-preview URL requests; the links are correct. My first X13 run read the list page before the record had loaded and is kept as an attempt. [Strict run](r18-evidence/x13-me1xV2/results.jsonl) |
| X14 · Stale rank error | **PASS** | At four widths: equal Epic V endpoints give "Your goal must be above Epic V". Editing the goal clears it. Raising current to Legend V gives "…above Legend V", with no Epic V left in the error or its description. The repair clears it and continues to Details. Some runs failed in my harness only: it pressed the side switch and then Enter on a rank within the same frame. In isolation, 24 of 24 fresh pages applied the side switch, even with no pause. [Run](r18-evidence/public-checks-kGEzE4/results.jsonl) |
| X15 · Closing the phone Goal chooser | **PASS** | At 390, choosing Epic then Mythic by touch: every sampled closing frame keeps the title "Your goal rank" and Mythic selected (17 frames in normal motion; reduced motion closes at once). The Goal row shows Mythic and focus returns to it. [Frames](r18-evidence/public-frames-36a8Ie/results.jsonl) |

## Whole-product findings

1. **P2 · Y1, the purchase total moves after the dialog's first frame (X6 not closed).** See the X6 row above. I reported it to the coordinator when it reproduced.
   - **Fix:** render the review's whole body before the dialog's first visible frame, or reserve its final height, so the dialog doesn't re-centre after the total shows.
   - **Acceptance:** recorded in `round-18-fixes.md`.
2. **P3 · Admin seller discount request: the figures aren't in the money style, and the "50% off" percentage is.**
   - **Repro:** `/admin/discounts/requests/5eed215b…`. At 1440 and 390, all 12 money figures in the price change table are body white `rgb(238, 243, 236)` (USD 35.50, 64.00, +28.50, 89.99, −54.49, 3.36…). The seller's "50% off" is champagne.
   - **Why it matters:** the customer-side card for the same request was made champagne (S7), and X3 now treats standalone figures this way everywhere. The values match the response, which is contract-generated fixture data.
   - **Fix:** money style on the amount cells, with labels and "Original agreement / If approved" neutral. Don't use champagne for the percentage.
   - [Measurements](r18-evidence/seller-request) · [Phone capture](r18-evidence/admin-X8-fqH1l8/390-decision-owner.png)
3. **P3 · The same record has two returns.**
   - **What shows:** the breadcrumb "Discounts" (`/admin/discounts`) and "← Seller requests" (`/admin/discounts?tab=requests`). On a phone they stack as two back arrows. This family wasn't one of X13's seven.
   - **Fix:** keep one contextual return, "Seller requests", and let the breadcrumb carry the parent, as on the other records.

## Whole-product coverage

**Public discovery and purchase.**
- **Route sweep:** 75 of 76 route/state/width cells pass across home and ladder, Games, MLBB hub, boosting, configurator, package, shop and item, account market and listing, news and article, How it works, sign-in, rank edges, empty shop, slow filters and filter error.
- **The one failure:** a harness race at configurator 1024, the same press-then-read as under X14.
- **Reduced motion:** 16 of 16 cells pass.
- **Signed-out shop link:** keeps the item return path at four widths.
- **Signed-in reviews:** Maya reached the actual Review dialog for:
  - custom boost USD 10.00;
  - fixed package USD 50.00;
  - account USD 100.00 + 5.00 = 105.00;
  - shop at quantity 1 (USD 2.20) and quantity 1.50 (USD 3.30, product, release and quantity match the quote).

  Each matched its response. Every run stopped before submission.
- [Storefront](r18-evidence/public-storefront-unVSgb) · [Purchases](r18-evidence/logs/purchases.log)

**Customer.**
- **Sweep:** 189 route/interaction cells. Four failed only on the primary-navigation marker: the runner expects "6 conversations", and Maya has 10 after the fixture update.
- **Route focus, checked separately once each page settled:** moving between Orders, Messages, Wallet, Selling and Overview focuses each page's h1 at 1440, 768 and 390.
- **States:** 9 of 9 rich, empty, slow and error cells.
- **Record returns:** 32 of 32.
- **Moments (5304, headless GPU):**
  - liveness checks passed: ANGLE Metal Apple M4 Pro, visible, 121 frames in 2 s, timeline +1000 ms;
  - the paid `a211eed5` fill and check end at 0.32 s and completed `f188c5f3` at 0.60 s, at four widths;
  - neither replays on reload;
  - 21 eligibility and negative cells pass.
- [Customer](r18-evidence/workspaces-customer-PoDAYp/observations.jsonl) · [Moments](r18-evidence/motion-Wezgo9/events.jsonl)

**Booster.**
- **Sweep:** 129 cells.
- **Settle failures:** the wallet-chip and Preferences cells at 390 and 1440 failed because my runner waited for background reads to settle. A direct check showed the chip and popover (USD 89.99 cash, USD 48.00 held) agree with the wallet page (and its USD 34.00 pending) and with the balance response at 390 and 1440. On build 20 the chip and wallet disagreed.
- **Navigation:** the work-to-finance cell timed out at 768 and 1024 in the runner. Done by hand at three widths, Orders, Calendar, Earnings, Wallet and Home each land with focus on the h1.
- [Booster](r18-evidence/workspaces-booster-Nk33Fs/observations.jsonl)

**Admin.**
- **Routes:** 412 route and interaction events across the current rail, all ten finance views and record sections at four widths, with zero failures.
- **Settled modules:** 111 views, all clean.
- **Locks:** the phone editor locks pass.
- [Routes](r18-evidence/admin-routes-full/run.json) · [Settled](r18-evidence/admin-settled-1440-ZcTzJv)

**Cross-portal and accessibility.**
- **40 portal state samples:** each shows a visible "Skip to content" on the first Tab, with no page errors. The 16 axe scans found **0** violations.
- **Sign-in:** 12 actual local flows, all three portals at four widths.
- **Authenticator setup:** one primary at four widths; Cancel returns focus to "Set up authenticator", but only after the dialog's close, about 400 ms (note 2).
- [Accessibility](r18-evidence/accessibility-QKB0P2/results.jsonl) · [Authenticator](r18-evidence/authenticator-3bz8q4/results.jsonl)

**Coins.** The full-tier goal coin turned once in 340 ms at 1024 and 343 ms at 1440, over 22 frames, under the same liveness checks. [Motion](r18-evidence/motion-Wezgo9/events.jsonl)

## Notes (not findings)

1. **Shop purchase review focus.** Closing the shop item's review (Escape or Back) focuses the Quantity field, not "Review order". The source does this on purpose (`leaveReview` focuses the first form field), and the other three purchase reviews return focus to their opener. Worth aligning, so dismissal behaves the same across purchases.
2. **Authenticator focus timing.** Focus returns to the trigger about 400 ms after the dialog closes. On build 20 it was there immediately.
3. **Account listing load-failure copy.** "That didn't go through. Try again." reads like a failed submission. A read failure could say the listing couldn't load.
4. **Not covered:** natural trackpad scrolling, physical devices and human assistive-technology use, as in earlier rounds.

**OBJECT**
