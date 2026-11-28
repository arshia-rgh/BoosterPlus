# Design Taste · round 18 · build 21

**OBJECT on X6 (P2).** Fourteen of the fifteen round-17 findings pass on build 21, and the fresh whole-product pass found no new defect at P0–P2 (one new P3, F2: the supplier page shifts on load). But the custom-boost and package purchase reviews still move the visible total right after the dialog appears: **39.8–46.3 CSS px at 768, under normal motion and both reduced-motion settings**, and 3 px at 1024 and 1440. Every other financial dialog is stationary.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost`, fixtures 8100 and 8101. Served manifests match the brief:
  - storefront and moments `manifest-fccca8d0` / `root-DdaTfjsi.css`;
  - admin `manifest-1a319a95` / `root-C8M28u3l.css`;
  - booster `manifest-b0ae5f26` / `root-pPNf1ku7.css`.
- **Sessions:** fresh sessions as Maya, the new customer, owner, administrator and Kairo.
- **Fixture restart:** the coordinator restarted fixture 8100 at 18:29 to add the missing `POST /api/v1/admin/conversations` handler. Every admin order-conversation result below comes from after that restart; the earlier failures (`5eed18a8…` returned by POST, then 404) are kept as fixture evidence only.
- **Viewports:** 390 × 844 (DPR 2, touch, Pixel 7 user agent), 768 × 1024, 1024 × 768 and 1440 × 900 (DPR 2), plus 767 × 844 for the supplier and phone-lock threshold.
- **Browsers:** headless Chromium 153.0.8010.12 for the 2D runs. WebKit 26.6 is my own run for X1. Motion used headless Chromium on the GPU.
- **GPU window:** I paused all browser runs for threejs's quiet GPU window (18:43–18:59). The admin sweep at 1024 that was cut off is rerun as `a2`, and the cold-load sweep was restarted from the beginning.
- **Evidence:** drivers in `measurements/r18-*.mjs`; outputs in `r18/`.

## The fifteen re-checks

| Item | Verdict | Fresh build-21 observation |
| --- | --- | --- |
| X1 · Support help hit target | **PASS** | WebKit 26.6 and Chromium 153, at 1024 and 390 (touch), on standalone admin support, the order's coordination chat, its private support channel and the shop order's conversation, in both opening orders: **32 of 32 cases**, all **35 of 35** sampled points on Image limits. A trusted centre click opened the help ("Maximum 4,194,304 bytes"), Enter toggled it, and Escape closed attachments with focus back on Attach image. [WebKit and Chromium](r18/x1b/results.json) · [Order surfaces after the fixture fix](r18/x1c/results.json) · [WebKit 1024 capture](r18/x1b/webkit-support-details-first-1024.png) |
| X2 · Phone supplier settings | **PASS** | See *X2 detail* below. |
| X3 · Wallet, earnings, refund and purchase figures | **PASS** (note 3) | See *X3 detail* below. |
| X4 · Leaving Wanted accounts | **PASS** | With the `admin/catalog/games` read held until after the user left, 12 of 12 cases (keyboard, pointer and history at 390, 768, 1024 and 1440) ended on Submissions. Back returned to `/admin/wanted-accounts?game=mobile-legends`, and Forward to Submissions. A direct load still chooses the default game. [Results](r18/x4.json) |
| X5 · Customer action while a case loads | **PASS** | See *X5 detail* below. |
| X6 · Money in an entering dialog | **FAIL (P2)** | See F1 below. Its scope narrowed: the account and shop reviews, the 390 phone reviews and every non-purchase financial dialog are now stationary. |
| X7 · Admin article preview width | **PASS** (note 1) | At 768, 1024 and 1440 the admin preview and the public article have zero document overflow. The code block scrolls inside its own box (654–750 px wide, 766 px of content) and is keyboard-focusable. [Records](r18/staff-admin-all-a1/records.jsonl) |
| X8 · Phone discount decision | **PASS** | On the real pending request `5eed215b…`, at 390 the record keeps its status, dates and seller text read-only, with no Approve, Reject, reason field or final Reject. At 768, 1024 and 1440 all four controls remain. [Records](r18/staff-admin-all-a1/records.jsonl) |
| X9 · Listing refresh failure | **PASS** (note 4) | See *X9 detail* below. |
| X10 · Booster assignment readiness | **PASS** | 16 of 16 normal and delayed reads on `3cd72184` (Resume work) and `a211eed5` (Start work), at all four widths, reserved the action's space. [Records](r18/staff-booster-all-a1/records.jsonl) |
| X11 · Privacy request controls | **PASS** | On `/privacy` the request controls moved **0 px** when the retention policy arrived: five ordinary loads at 768, plus normal and held reads at every width. The returned policy remained reachable. [768 observations](r18/customer-X11-768-a1/observations.jsonl) |
| X12 · Booster list retry | **PASS** | 16 of 16 keyboard and pointer retries after a 503 on the assignments and earnings lists recovered the data on the same page, with focus restored. [Records](r18/staff-booster-all-a1/records.jsonl) |
| X13 · Duplicate record returns | **PASS** (note 2) | See *X13 detail* below. |
| X14 · Stale rank error | **PASS** (note 5) | See *X14 detail* below. |
| X15 · Closing the phone Goal chooser | **PASS** | At 390, under normal motion and both reductions, every sampled frame of the closing sheet kept the heading "Your goal rank" and the group "Goal rank", with Mythic both ringed and checked. Focus was on the opener, and the goal read "To Mythic ★0". [Frames](r18/public-regressions-390-a1/samples.jsonl) · [Settled](r18/public-regressions-390-a1/x15-settled-goal.png) |

### X2 detail

- **Phones:** at 390 and 767, both the owner and the administrator see the supplier settings read-only, with zero visible Manage automation, Refresh catalog, markup, publish, Save, Pause new live purchases or Import controls. This holds before and after trying the disclosures.
- **Desktop (768, 1024, 1440):** both roles can open Manage automation, which enables markup, publish and Save automation. The owner additionally has **Pause new live purchases** and **Import private catalog** once the "Refresh supplier catalog" disclosure is opened.
- **Driver note:** my driver had expected Import outside that disclosure; it is there. Nothing was submitted.

Evidence: [records](r18/staff-admin-all-a1/records.jsonl) · [owner with every disclosure open](r18/x2-owner-all-open-1440.png)

### X3 detail

At 390, 768 and 1440, against the fixture reads, the following are champagne with tabular figures, and the API matched:
- Maya's wallet: available USD 65.61, held USD 30.00 and credit USD 10.00 (`available_minor 6561`, `held_minor 3000`, `promo 1000`);
- the admin view of Maya's wallet;
- Kairo's wallet: USD 89.99 available, USD 48.00 held, USD 34.00 pending (`8999`, `4800`, `3400`);
- the earnings figures ("USD 24.00 agreed net", "USD 10.00 agreed net");
- both refund headings (12.00 USD on `1b7f17f9`, 8.00 USD on `60860a64`);
- the custom-boost estimate "USD 16.30";
- the shop review's "USD 3.30".

Evidence: [all figures](r18/x3.json) · [earnings](r18/crop-x3-earn-1440.png)

### X5 detail

- **The open case:** on Maya's paused order `3cd72184`, Payment and Progress show **Open Help** from the first visible action, with ordinary reads and with the case read held for 2.5 s.
- **While the case read is held:** the status card shows no action and never asks for the game sign-in.
- **A 503 case read:** the card reads "Help request status couldn't load" with Open Help.
- **The other paths:** the closed order `60860a64` reads "Your order is finished", and the order with no case (`a211eed5`) reads "Suggest a time to play", both at about 150 ms.
- **Coverage:** 1440 and 390.

Evidence: [held reads](r18/x5.json) · [driver runs, 30 rows per width](r18/customer-X5-1024-a1/observations.jsonl)

### X9 detail

At all four widths, on the signed-in account listing, Enter on **Refresh availability & terms**:
- **On failure:** the page returns to the top, with the alert "That didn't go through. Try again." visible and hit-testable, and focus on **Try account again**.
- **Retry:** restores the listing and price, with focus back on Refresh.
- **On success:** focus returns to Refresh.
- **The purchase guard:** Continue is absent until data loads.

Evidence: [focus through success and retry](r18/x9.json) · [state geometry](r18/public-states-390-a1/samples.jsonl)

### X13 detail

- **Single breadcrumb:** account listings, booster pay, news, shop products, submissions and seller requests each offer **one** contextual return, the breadcrumb, carrying the list's filter on filtered entry, at 390, 768, 1024 and 1440.
- **The phone notice:** it no longer sits between two links.
- **Coverage:** 60 record visits.

Evidence: [all visits](r18/x13.json)

### X14 detail

- **The fix:** after equal Epic V endpoints, raising the current rank to Legend V replaces the error with "Your goal must be above Legend V" and the repair "Set goal to Legend IV". Epic V is never named again.
- **Next steps:** a second Continue focuses the error panel. The repair produces Legend V → Legend IV, and the next Continue reached Details (validate 200).
- **Coverage:** 1024, 1440, 768 and three 390 runs.

Evidence: [runs](r18/public-x14b-390-2/samples.jsonl) · [1440](r18/public-x14b-1440/samples.jsonl)

## F1 (P2) · The purchase-review total jumps after it appears (X6)

**Measured:** the money sampler starts before the real opener and records every frame from the first visible one. In 10 of 48 purchase-review traces the total's viewport position changes between the first and second visible frames (17 ms apart), while at full opacity:

| Width | Review | First frame → settled | Motion settings |
| --- | --- | --- | --- |
| 768 | Custom boost "USD 16.30" | y 272.4 → 232.6 (**39.8 px**); dialog top 71.8 → 32 | normal, device-reduced, app-reduced (3 of 3 runs) |
| 768 | Package "USD 18.00" | y 938.8 → 949 (**10.2 px**) and 902.7 → 949 (**46.3 px**); dialog top 42.2 / 81.3 → 32 | normal and both reductions |
| 1024 | Package "USD 18.00" | y 696 → 693 (**3 px**) | both reductions |
| 1440 | Package "USD 18.00" | y 828 → 825 (**3 px**) | both reductions |

**What is fixed:**
- the transform entrance is gone (translate 0 px, opacity 1 from the first frame);
- the account review ("USD 105.00" with USD 100.00 and USD 5.00) and the shop review ("USD 3.30", quantity 1.5) are stationary at every width;
- all four reviews are stationary at 390;
- top-up, withdraw, both receipts and the ledger entry hold every figure in place across 34–35 frames at all four widths, normal and reduced, with focus returning to the opener.

**Why it fails:** the dialog paints once at an interim vertical position, then re-centres when its final height lands. The money therefore moves under reduced motion too, where nothing should move, and breaks the owner's rule that money never moves, from its first visible frame.

**Fix:** settle the dialog's height and position before its first visible frame:
- measure the dialog before revealing it; or
- align it to the same top (32 px) from the start; or
- reserve the review body's final height.

**Acceptance:** at 768, 1024 and 1440, under all three motion settings, the custom and package totals show one position from the first visible frame.

**Evidence:** [768 flow traces](r18/public-flows-768-a1/samples.jsonl) · [768 reduction traces](r18/public-regressions-768-a1/samples.jsonl) · [1440 reductions](r18/public-regressions-1440-a1/samples.jsonl) · [Settled 768 dialog](r18/public-regressions-768-a1/custom-review.png) · [Non-purchase dialogs](r18/customer-X6-768-a1/observations.jsonl)

## Whole-product pass

### Public

All 88 route visits (22 routes × 4 widths) had zero horizontal overflow. [Sweep](r18/public-sweep-1440-a1/samples.jsonl)

At every width:
- sign-in, home-to-goal, the custom, package, shop and account reviews, news navigation and the rank-ladder edge cases completed, except the two 768 reviews stopped by F1;
- the matched shop quote (product, release, quantity 1.5, USD 3.30) matched the request and the dialog;
- a mismatched release was refused;
- empty, unknown-record, held, failed and recovered states behaved as listed under X9;
- the phone home kept its hero, rank pickers and actions.

Evidence: [flows](r18/public-flows-1024-a1/samples.jsonl) · [phone home](r18/view-home-390.png)

### Customer

**Workspace:** 64 rows per width across the 25 Maya routes and the new-customer states, with no failure and no overflow. [Workspace](r18/customer-workspace-1440-a1)

**W1:** 21 per width, all passing. [W1](r18/customer-W1-1440-a1)

**W3:** 85–93 passing rows per width. The only failures were:
- the admin order rooms before the 18:29 fixture fix (rechecked under X1);
- the driver's expectation that Maya's room carries the staff button names. Her room has "Details" and inline attachment rules ("JPEG, PNG or WebP, up to 4 MB…") instead of an Image limits toggle, which is a simpler, appropriate customer pattern. [Maya's attachments](r18/w3-maya-support-attach-1024.png)

### Admin and booster

- **Admin:** 104 route paths per width at 390, 768, 1024 and 1440 (1024 and 1440 rerun after the GPU window). The only failure was the pre-fix order conversation. [Admin 1440](r18/staff-admin-1440-a2/evidence.jsonl)
- **Booster:** 21 paths per width, all passing. [Booster](r18/staff-booster-1440-a1/evidence.jsonl)
- **Wallets:** booster wallet and earnings figures matched the fixture.

### Sign-in and identity

All 60 owner, booster and new-customer journey steps completed at four widths:
- empty-submit focus;
- email challenge;
- staff authenticator;
- authenticator setup opened and cancelled.

No security setting was changed. [Results](r18/identity-a1/results.jsonl)

### Cold loading

I ran **380 cold loads** (95 routes × 4 widths) in fresh contexts: the 19 public routes, 22 Maya routes, 6 sections of 6 admin orders, 10 admin modules and records, and 8 booster routes.

**379 of them had CLS ≤ 0.01**, no horizontal overflow, no page errors and no 5xx responses. The exception is the supplier page (F2 below).

[All loads](r18/cls2.jsonl)

## F2 (P3) · The supplier page shifts on load

**Repro:** owner, cold load of `/admin/shop/suppliers` at 768–1440 (`r18/supplier-1024.png`).

**Measured:** at about 95 ms a supplier disclosure (`.supplier-disclosure`) moves down 115–190 px as a block above it arrives. CLS by width, over 4 to 5 loads each:

| Width | CLS | Shifted loads |
| --- | --- | --- |
| 768 | 0.0666–0.0833 | 4 of 5 |
| 1024 | 0.0481 | 5 of 5 |
| 1440 | 0.0275 | 4 of 5 |
| 390 | 0 | — |

This is the page X2 changed.

**Fix:** reserve the arriving block's height, or paint the page behind one skeleton until its reads answer, as L3 and K4 did for the other admin pages.

**Acceptance:** cold-load CLS ≤ 0.01 at four widths, over at least five loads.

[Repeated loads](measurements/r18-supplier-cls.mjs)

### Motion: headless GPU (checks passed)

**Calibration:** 50 document calibrations ran on `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`. Every one was visible, with 121–122 rAF callbacks in 2 s, an advancing document timeline and a test IntersectionObserver responding. [Rotation](r18/rotation-gpu1-0-26/results.jsonl)

**Turns:**
- On the home page and the custom configurator at 1024 and 1440, each goal change turned only that endpoint: 335.8, 337.8, 348.8 and 350.7 ms, 22–23 frames, largest gap 17.7 ms.
- No copies at rest; context loss restored the flat emblems.

**Moments on 5304, all 12 width and motion profiles:**
- **Qualification:** payment (`a211eed5`) and completed boost (`f188c5f3`) qualified.
- **Plays once:** each played once and repeat visits were suppressed.
- **Tab bar:** at 390, with the Paid step under the tab bar (y 789 vs bar 779) or only 26% visible, nothing played and no flag was written.
- **Ineligible control:** the completed account purchase `2beb26da` never got a fill or flag.
- **Money:** 1,248 sampled order frames kept the money still.

## Notes (not failures)

1. **Phone article preview.** At 390 the article preview sits behind the phone lock, so even reading the article is unavailable. A read-only preview could stay visible.
2. **Second links to a list.** The support thread at 1280 and wider keeps the inbox pane's own "All conversations" link beside the breadcrumb, and discount editors keep "Cancel" to the list. Both are different functions, but count as a second stop to the same URL.
3. **Status lines in body colour.** "Final pay · USD 10.00" on booster earnings rows, and "Paid USD 54.00 from your wallet" / "USD 54.00 cash" on Maya's completed payment, are secondary status lines in body colour. The primary figures beside them are champagne.
4. **Focus during a listing refresh.** While a listing refresh is pending, the listing is replaced by "Loading account…" and focus sits on `<body>` for about 1.2 s before returning.
5. **X14 focus under load.** In one 390 run of five, taken while three other browser lanes were running, the first equal-endpoint Continue left focus outside the error. The two isolated 390 repeats were correct.
6. **Fixture limits:**
   - the pre-18:29 admin order conversation handler;
   - every game sharing the slug `mobile-legends`;
   - seller offer amounts such as "1299 USD · bsc";
   - the `/__review/signin` shortcut.
7. **Not covered:** physical devices, a human screen-reader session and natural trackpad scrolling remain owner checks. Purchases and editing stopped before submission.

**OBJECT**: F1 / X6 (P2). The custom-boost and package purchase totals jump 39.8–46.3 px at 768 (and 3 px at 1024/1440) one frame after the review dialog appears, under normal motion and both reduced-motion settings.
