# ui-ux-pro-max · Review round 19 · Y1–Y9 re-checks and the whole-product pass (build 22)

24–25 November 2026, Tehran, on build 22: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), as restarted together at 21:14, on `uxpro.localhost`. The served manifests match the brief: storefront and moments `e4dd8120`, admin `38b1cd6f`, booster `8701ac0f` (`review-round-19/candidate.mjs`, checked again on resume). I signed in with the shortcut for Maya, the owner, the administrator and the booster. I started, stopped and restarted no server, edited no source and submitted no purchase, payment, decision or reject. The Reject confirms were opened and dismissed by keyboard.

**Interruptions:** the usage limit cut the run at about 21:41, and I paused it twice for the threejs GPU windows. Each interrupted step was rerun from scratch after its partial output was removed. `review-round-19-progress.md` is kept as the record of the interruption.

**Method:**
- Playwright Chromium 153 (the repository's install) and WebKit 26.6.
- **Viewports:** 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024 and 390 × 844 with phone emulation (plus 390 without emulation for layout shift, and 767 at the admin edit-lock boundary).
- **Motion:** normal, device reduced motion, and the app's "Reduce motion" setting.
- **Y1 and the 5304 moments:** headless GPU (checks passed), `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**. Liveness: visible, rAF 121 frames in 2 s, `document.timeline` +2,016 ms in 2,014 ms, a test IntersectionObserver at 14 ms, no lost context (`runs/moments-gpu/attempt-1/liveness.json`).

**Evidence:** `review-round-19/`, with scripts in `focus/` and the runner folders, logs in `runs-log/` and screenshots in `evidence/`.

## Part 1 · Y1–Y9

| # | Verdict | What I saw |
|---|---|---|
| Y1 · purchase total placed once | **PASS** (headless GPU, checks passed) | **My own matrix** (`focus/y1m.mjs`, the sampler armed before the click, every money glyph in every dialog frame), **168 of 168 opens:**<br>• the package (USD 18.00), custom boost (USD 16.30), account (USD 105.00) and shop (USD 3.30, quantity 1.5) reviews;<br>• 390, 768, 1024 and 1440;<br>• normal motion, device-reduced and app-reduced;<br>• 5 opens per cell at 768, including my round-18 cell (package, 768, device-reduced, which moved 40–76 px in 3 of 5 opens on build 21), and 3 per cell elsewhere.<br>**On every open:** the dialog's top is the same from its first visible frame (32 px, or 0 at 390), the total moves 0 px in x and y, focus is in the dialog, and Escape returns focus to the opener (`focus/y1m.jsonl`).<br>**Wallet receipts:** still in all three modes (`x6r.json`). |
| Y2 · supplier settings shift | **PASS** | **Cold-load CLS on `/admin/shop/suppliers` is 0 in 50 of 50 loads:** owner and administrator, at 1440 / 1024 / 768 / 390 phone / 390 plain, 5 loads each (`runs-log/y2.log`).<br>**X2's phone checks still pass at 390 and 767 for both roles:** read-only summary, no publishing, markup, refresh, import or save controls, and no writes. The desktop controls are present at 768 and wider (`admin/supplier-b22/`). |
| Y3 · shop review focus | **PASS** | **16 of 16** (`focus/y3.mjs`): at 390, 768, 1024 and 1440, opened by pointer or keyboard, Escape and Close both return focus to "Review order". The focus ring shows after keyboard use and after Escape; after a pointer Close, `:focus-visible` correctly leaves it off. The money-frame checks on the shop review pass in Y1. |
| Y4 · keyboard retry | **PASS** | **16 of 16** (`focus/y4.mjs`, `focus/y4b.mjs`): `/orders`, `/support`, the wallet balance and wallet activity (its retry is "Refresh activity" inside the "Recent balance activity" disclosure), at 390 and 1440, with one failure and with two.<br>**After a successful keyboard retry,** focus is visible on the first restored item: "View order fa29eecc…", the first conversation, the balance block, or "View receipt" for wallet activity.<br>**After a repeated failure,** focus stays on the retry, then moves to the restored item. It never falls to `<body>`. |
| Y5 · line-start "·" at 390 | **PASS** | **No visible "·" starts a line on 17 routes at 390** (range-measured glyph positions, `focus/ycheck.json`):<br>• booster: earnings list and record `5eed1405…`, `/booster/account/sessions`, calendar, notifications and Today;<br>• admin: booster earnings list and record, `/admin/shop/suppliers`, the order `208636ff` and alerts;<br>• customer: `/account/sessions`, orders, the order `208636ff`, wallet, support and account. |
| Y6 · one jade primary | **PASS** (see Z1) | **At 768, 1024 and 1440, at most one jade fill** on the article editor ("Save article draft"), suppliers (0), admin privacy (0), the admin review ("Publish customer review"), order request ("Prepare quote"), quote ("Preview quote") and work ("Save progress") on the listed orders, payment policy ("Save policy draft"), the listing editor ("Save account listing"), the seller request (0), availability (0), customer privacy ("Download selected category") and the quoted order ("Accept quote").<br>"Remove block N", "Reject customer review", "Reject request" and "Remove skin group N" are transparent with danger text `rgb(255, 143, 128)`.<br>**The review's Reject confirm by keyboard, at 768 and 1440:**<br>• with nothing filled in, Enter on Reject opens no dialog, shows the field errors and focuses the explanation;<br>• with an explanation and a policy chosen, it opens "Reject this review? It won't be published." with focus on its title;<br>• Tab goes to "Keep reviewing", Escape closes it and returns focus to Reject, and nothing was sent.<br>(This also closes the open part of round 15's S3.) |
| Y7 · article editor labels | **PASS** | At four widths: "Draft · Saved revision 1", "Block 1 · Paragraph", "Block 2 · Heading", "Block 3 · Quote", "Block 4 · Code" and "Block 5 · Link". The New block options are sentence case ("Paragraph", "Heading", "Quote", …). No raw lower-case key is shown; the lower-case "paragraph" left in names such as "Insert paragraph block before block 1" is running text. |
| Y8 · seller request money | **PASS** | **On `/admin/discounts/requests/5eed215b…`:** all 12 amounts (17 at 1440, where the change column is shown, e.g. "+USD 28.50" and "−USD 54.49") are champagne `rgb(232, 201, 138)` at 390, 768, 1024 and 1440. "% off" is body colour, and "Listing price + 5% buyer commission" and "10% of listing price" are muted (`evidence/y8-seller-request-*.png`). |
| Y9 · one return on the seller request | **PASS** | **16 of 16** (`focus/y9.mjs`): at four widths, on direct and filtered entry and in the error (503) and recovered states, there is exactly one return: the breadcrumb "Discounts" → `/admin/discounts?tab=requests` (`evidence/y9-*-390.png`). See N-1. |

## Part 2 · Whole-product regression pass

**Results by surface, all on build 22:**

| Surface | Result |
|---|---|
| Customer | **472 views at four widths:** every document 200, cold-load CLS ≤ 0.01, no sideways scroll, no broken image, no console error, and early money in champagne. The only "unavailable" text is the fixture's own states: deletion disabled by policy, and the delivery states of `2beb26da` and `fa29eecc` (`workspaces/b22-customer/`). |
| Booster | **124 views, clean** (`workspaces/b22-booster/`). |
| Pending and failed states | **72 views and 24 recoveries, clean.** The runner flagged the 4 wallet recoveries as "no retry button" because it doesn't open the activity disclosure. Y4's run opens it and passes (`workspaces/b22-states/`). |
| Interactions | **32, under both reduced-motion settings at four widths:** unsent messages are kept; the seller disclosures keep focus inside; the booster path from assignment to pay to wallet works and its tabs are visible and unobscured (`workspaces/b22-interactions/`). |
| Sign-in | **8, customer and booster at four widths:** the challenge is focused, then the right signed-in home is shown (`workspaces/b22-auth/`). |
| Admin inventory | **1,140 view checks, 0 failures** (`admin/inventory-b22/`). |
| Admin roles | **PASS** (`admin/roles-b22/`). |
| Admin article (X7) | **PASS at 390, 767, 768, 1024 and 1440:** the phone notice below 768, the preview reflowing without sideways scroll, and the public article (`admin/article-b22/`). |
| Seller discount (X8) | **PASS** (`admin/discount-b22/`). |
| Supplier settings (X2) | **PASS**, as in Y2. |
| Admin returns (X13) | **The runner flagged 23 rows; my direct checks pass.** The flags are the same selector timeouts as round 18: it waits for old `…&new=1` list links and fixed link indexes.<br>My checks (`focus/x13.mjs`, `focus/x13f.mjs`, at 390 and 1440): all seven families have one contextual return, the breadcrumb, and from a filtered list it keeps the filter (e.g. `/admin/shop?availability=available`, `/admin/support?status=open`).<br>Not duplicate returns: "All booster pay for this order" is a filter, and "Cancel" is the discount editor's form action. |
| Wanted accounts (X4) | **16 of 20 pass:** held and late game reads, pointer and keyboard, ordinary navigation. The 4 "default-filter-history" cases could not run: "Fixture lacks an alternative wanted-game option". That's a fixture precondition, not a product result. |
| Public | **589 observations at four widths, 0 failures, 0 exceptions:** routes, links, rank cases (including invalid-goal focus), review dialogs, fixture prices and the X3 shop refusal. **axe found 0 violations** on its cells (`public/attempt-1-all-all/`). |
| X9 listing refresh | **PASS** (`public/x9-attempt-1/`). |
| WebKit 26.6 | **8 of 8:** attachment help on support and order conversations at 1024 and 390, triage-first and attach-first. Every centre is hit-testable, it opens and closes, and focus returns (`runs/webkit/attempt-1/`). |
| Accessibility | **axe, 6 surfaces × 4 widths: 24 cells, 0 violations.**<br>**Skip link:** the next Tab lands in the content on 8 of 8 shells. |
| Layout shift | **The order records:** 385 cold loads, worst 0.<br>**The review and seller records:** 79 cold loads, worst 0. |
| Admin phone lock | **"268 admin routes at 390 × 844 · Admin phone lock: PASS".** |
| Moments on 5304 (headless GPU, checks passed) | **The payment moment** (`a211eed5…/payment`) and **the completion moment** (`f188c5f3…/progress`), at four widths:<br>• each plays once, and a second visit doesn't replay it (`playing: false`, fill `none`);<br>• "Paid USD 48.00 from your wallet" keeps one position in every frame at each width (y 1086.1 / 1115.7 / 1064.6 / 1035.2);<br>• at 390 the payment moment doesn't play while it sits behind the tab bar (L5).<br>The runner's six receipt rows timed out because their links sit in closed disclosures. `focus/x6r.mjs` opens them and passes, as above. |

**The money rule:** every amount I read comes from the record or the fixture, and none moves after it first shows: the review dialogs, receipts, moments and the seller request.

### Z1 · A second jade button on two orders' Work sections (P3, confirmed independently)

- **Repro:** owner, `/admin/orders/<id>?section=fulfillment`, at 768 and 1440 (`focus/z1.mjs`, `focus/z1.json`). It counts every order on `/admin/orders` (24) × Request, Quote and Work: 144 views, of which 4 have two jade buttons:
  - `3e0d3d09-0de7-4000-8000-000000000100`: "Save progress" and "Open the shared chat";
  - `ff94b1be-0de7-4000-8000-000000000104`: "Start work" and "Open the shared chat".
- **Cause:** "Open the shared chat" is jade wherever the "Shared chat and proof" block shows. It is navigation, not the section's next step.
- **Fix:** as logged in `round-19-fixes.md`: make it secondary, and extend the Y6 probe to every order and section.
- **Severity:** a staff desktop emphasis issue with no effect on data, money, access or state. It doesn't block.

## Notes (not failures)

- **N-1 · The seller request's return reads "Discounts"** but lands on the Seller requests tab. "Seller requests" would match where it goes. Y9's "one way back" holds.
- **N-2 · The seller request's figures** (buyer pays USD 35.50 before and USD 64.00 "if approved", under 50% off) come from the fixture's numbers, not the product's arithmetic. Not judged.
- **N-3 · Runner gaps, not product faults:**
  - my state and moments runners don't open the wallet's closed disclosures;
  - the X13 runner still looks for the old `new=1` list links.

  Both were checked by hand above.
- **Fixture artefacts and owner items** (not judged): "6400 USD · bsc", the "mobile-legends" slug, the `/__review/signin` shortcut on Back, the single wanted game, and the device and screen-reader pass.

## Verdict

Y1–Y9 all pass on build 22. Y1, the round-18 blocker, is closed: in 168 opens, with the sampler started before the click, no purchase total moves after its first visible frame, at any width or motion setting, including the package cell that failed in round 18. The whole-product pass finds no regression: customer, booster, admin, public, WebKit, axe, skip link, layout shift, phone lock and the GPU moments. Z1 is a P3 staff-emphasis issue with no effect on money, state, access or privacy, so it doesn't block agreement.

**AGREE**
