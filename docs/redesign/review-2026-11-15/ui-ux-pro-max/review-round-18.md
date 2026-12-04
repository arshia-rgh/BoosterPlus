# UI UX Pro Max · Round 18 · whole-product review of build 21

**OBJECT.**
- **Blocker:** X6 is not closed. The fixed-package purchase total still moves after the review dialog's first visible frame (round 18 finding **Y1**, P2), which breaks the money rule. I reproduced it independently.
- **Passes:** the other fourteen re-checks.
- **New, all P3:** my whole-product pass found two new P3 findings (**Y3**, **Y4**), reported to the coordinator as soon as they reproduced. It also confirmed threejs's **Y2**.

[Round brief](../implementation/round-brief-18.md) · [Fix register X1–X15](../implementation/round-17-fixes.md) · [Round-18 findings Y1–Y7](../implementation/round-18-fixes.md) · [Previous report](review-round-17.md)

## Candidate and conditions

**Build 21, on `uxpro.localhost`.**
- **Manifests:** my identity check matched the brief before any run: storefront and moments `fccca8d0`, admin `1a319a95`, booster `b0ae5f26` (`review-round-18/candidate.mjs`).
- **Browsers:** Chromium 153.0.8010.12, plus WebKit 26.6 for X1.
- **Viewports:** 390 × 844 with touch emulation at DPR 3, 768 × 1024, 1024 × 768, 1440 × 900 at DPR 2. Also 767 at the edit-lock edge for X2, X7 and X8.
- **Motion evidence:** headless GPU (checks passed). Visible, rAF 121 frames in 2.014 s, `document.timeline` +2,016.5 ms, a test IntersectionObserver in 14.6 ms, the coin canvas mounted and not lost. Renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"** (`runs/moments-gpu/attempt-1/liveness.json`).

**Timeline notes:**
- Fixture 8100 restarted at 18:29 Tehran with the admin-conversation handler. The admin inventory (18:23–18:28) saw the old fixture's "unavailable or no access" on order Messages, so I re-ran every order conversation after the restart (below).
- My customer sweep (18:21–18:32) straddled the restart. None of its 471 views landed on sign-in.
- One booster retry probe at 18:29:53 ended on the booster sign-in page because the restart dropped its session. Three later repeats recovered normally.
- My X15 frame sampler finished at 18:50:34, after the coordinator's 18:40 pause request (which reached me late) but before the actual 18:51–18:59 quiet window. Nothing of mine ran inside that window.
- No purchase, payment, supplier change, discount decision, review rejection or Approve was submitted. Fixture writes were limited to my own sign-ins and sign-outs and quote previews.

## X1–X15

| Item | Verdict | Fresh evidence on build 21 |
| --- | --- | --- |
| X1 · Attachment help | **PASS** | **WebKit 26.6 at 1024 and 390, standalone support and the order conversation, both opening orders:** all 35 sampled points hit Image limits in every case (8 of 8), a centre click opened it, and focus returned on close. The run started at 18:33, after the fixture fix (`runs/webkit/attempt-1/observations.jsonl`, `evidence/x1-webkit-support-1024.png`). |
| X2 · Phone supplier settings | **PASS** | **Owner and admin at 390 and 767:** no Manage automation, editor, markup field, Save automation, refresh, import or pause, and 0 write requests. The remaining phone buttons are reads or disclosure toggles ("Refresh automation", "Reload saved settings", "Refresh supplier catalog · Private import").<br>**At 768 and wider:** the full editor is there, and Pause and Import are owner-only, as intended (`admin/supplier-b21/`, `evidence/x2-supplier-owner-390.png`). See Y2 for the load shift this change brought. |
| X3 · Money figures | **PASS** | **Each named figure matches its own read in champagne, weight 600, tabular:**<br>• Maya's held USD 30.00 and USD 10.00 spending credit<br>• the admin wallet (20 figures)<br>• the booster's USD 89.99 available, 48.00 held and 34.00 awaiting release (= `8999/4800/3400`; the header chip now agrees, which resolves my round-17 limit)<br>• the four net earnings<br>• the customer refund headings on `1b7f17f9` and `60860a64`<br>• the custom estimate (USD 16.30 = fixture `1630`)<br>• the shop review total (USD 3.30 = the quote response for quantity 1.5 of release `5eedd71d`)<br>A mismatched or 503 quote is refused and then recovers (`public/attempt-1-all-all/`, `focus/x3.json`). Note N-1 lists compound labels that are still body white. |
| X4 · Leaving Wanted accounts | **PASS** | **At four widths, every leaving path lands on `/admin/submissions`** with the Submissions heading, rail state and focus, and the history ends in a `pushState` to Submissions. The paths were: pointer and keyboard with the catalog read held, a late read, and an ordinary load. Direct load still selects `?game=mobile-legends`.<br>**Not run:** the same-page alternative-filter case, because the fixture has only one wanted game (`admin/wanted-b21/`). |
| X5 · Action while a case loads | **PASS** | **`3cd72184` (open case):** with the case read normal, held 2.5 s or failed with 503, no frame at 390, 768 or 1440 asked for game sign-in details or showed Open form. The record waits behind its skeleton, then shows "Work is paused while we look into your help request." with Open Help. A 503 says "Help request status couldn't load. Refresh the page…".<br>**Closed `1b7f17f9` and `60860a64`, and no-case `208636ff`:** their correct states showed immediately (`focus/xfocus.json`). |
| X6 · Money in an entering dialog | **FAIL · P2 (Y1)** | **What holds:**<br>• the account listing at four widths, and the shop, custom and wallet receipts at 390, are still from the first frame in all three motion modes, with focus in the dialog and focus returned on Escape (`runs/moments-gpu/attempt-1/X6-summary.json`, `focus/x6r.json`);<br>• the package at 390 held in 8 of 9 opens.<br>**What fails:** at **768 under device reduced motion, the USD 18.00 package total moved in 3 of 5 opens** (y 909.3 → 949 and 873.2 → 949: 40–76 px) as the dialog re-centred. Default motion held in that run. One earlier 390 device-reduced open moved 3 px (809 → 806). This matches impeccable's and design-taste-frontend's Y1 (`focus/y1.mjs`). |
| X7 · Article preview width | **PASS** | **At 768, 1024 and 1440:** the document stays at viewport width. The code sample scrolls inside itself (654 px visible against 766 px of content, `overflow-x: auto`, focusable), with its full text kept.<br>**At 390 and 767:** the editor shows the larger-screen notice.<br>**The public article:** its width equals the viewport at all five sizes (`admin/article-b21/`, `evidence/x7-article-768.png`). |
| X8 · Phone discount decision | **PASS** | **The pending request `5eed215b`:** at 390 and 767 it shows the status, figures and the notice, with no decision control and 0 requests. At 768 and wider, Approve discount, Reject and the seller-reason field are there (Reject was opened and dismissed, never submitted) (`admin/discount-b21/`, `evidence/x8-discount-390.png`). |
| X9 · Listing refresh failure | **PASS** | **Touch and keyboard at 390, mouse at 1440:**<br>• after a failed initial client read or a failed Refresh, the error "That didn't go through. Try again." and "Try account again" are in view and fully hit-testable, not covered by the sticky navigation;<br>• focus is on Try account again after a Refresh, and on the H1 after an initial read;<br>• no purchase controls remain;<br>• retry restores the same listing `acc00000…0100` and release `…1100` (`public/x9-attempt-1/`, `evidence/x9-refresh-failure-390.png`). |
| X10 · Assignment readiness | **PASS** (note N-2) | **Ordinary cold loads:** `3cd72184` and `a211eed5` read CLS 0 at 390 on 5 of 5 loads, and at most 0.0003 at 768 and 1440. The right action arrives each time: Resume work, or Start work plus the pay-agreement review.<br>**With readiness held 2.5 s:** content moves up 33–34 px at 390 when the action arrives (CLS 0.0027–0.0031). The reservation is slightly too tall, but the movement is small and upward (`focus/x10x12.json`). |
| X11 · Privacy controls | **PASS** | **At 390, 768 and 1440, with the retention read normal or held:** "Download selected categories" and "Cancel deletion request" keep the same position (768: y 552 and 1139 in both cases). The retention-policy disclosure opens by keyboard (`focus/xfocus.json`). |
| X12 · Booster list retry | **PASS** | **Assignments and earnings after a 503:** "Try again" is reachable by Tab. Enter, or a click or tap, reloads 4 rows on the same URL and moves focus to the first restored row, at 390 and 1440 (`focus/x10x12.json`, `evidence/x12-earnings-error-390.png`). |
| X13 · Record returns | **PASS** | **Seven families (listing, booster pay, article, shop product, discount, submission, support), entered directly and from filtered lists, at 390 and 1440:** each has one contextual return, the breadcrumb, and it keeps the filter (e.g. `/admin/shop?availability=available`). Enter on it returns to the filtered list.<br>**Links that are not duplicate returns:** the discount editor's "Cancel" is its form action; "All booster pay for this order" filters by order; and "All conversations" heads the conversation switcher.<br>The runner's 11 flagged rows were timeouts on its own selectors (`focus/x13f.mjs`, `admin/returns-b21/`). |
| X14 · Stale rank error | **PASS** | **At four widths:**<br>• equal Epic V endpoints are refused ("above Epic V, 0 stars");<br>• a goal-only edit is valid;<br>• raising the current rank to Legend V gives the fresh "Your goal must be above Legend V";<br>• the Legend IV repair is valid;<br>• the next submission reaches `?step=details` with no differences (`public/attempt-1-all-all/`). |
| X15 · Closing the Goal chooser | **PASS** | **At 390, headless GPU, in default, device-reduced and app-reduced motion:** the sheet heading stays "Your goal rank" for its whole visible life. It never shows "Your current rank" or the Epic highlight, and it closes about 76 ms after Mythic is chosen. Afterwards Mythic ★0 is set, Epic V stays the current rank, and focus is on the To control (`focus/x15c.json`, `evidence/x15-goal-exit-100ms-390.png`). |

## Whole-product pass (round-17 coverage)

| Surface | What ran on build 21 |
| --- | --- |
| **Public** | 20 routes × 4 widths (76 pages at 200, 4 deliberate 404s), each with one h1 and no sideways scroll. Rank, product, login, link, motion, sweep and state groups.<br>• **Money:** 48 champagne money figures and 0 animations near money, in default and both reduced modes. The 7 white strings were the "No estimate yet" placeholder.<br>• **Purchases:** package, account, custom and shop reviews, with the shop quote compared to the API. |
| **Customer** | **471 direct views (118 paths × 4 widths):** all 200, 0 page errors, no CLS over 0.01. One view hit a transient session 502 from the environment.<br>**States:** 72 rich, slow and error views; 24 recoveries from 503 to 200 (re-checked by hand, all recover); 112 interaction views with unsent drafts kept; real email-code sign-in. |
| **Moments (5304)** | **120 eligibility views (4 widths × 3 motion modes):**<br>• the eligible `a211eed5` (payment) and `f188c5f3` (completion) select their moment and are marked seen;<br>• the 6 ineligible controls (`1b7f17f9`, `2beb26da`, `54cdc1db`, `60860a64`, `7d8c169a`, `a6626d9d`) show none.<br>**On the GPU:** payment ran 21 fill steps and completion 37, with no replay on the second visit and "Paid USD 48.00 from your wallet" in one position, at all four widths. |
| **Admin** | **1,140 views over 284 paths × 4 widths:** one h1 each, 0 sideways scroll, 0 page errors, 0 canvases, and no edit controls at 390.<br>**Other runs:**<br>• phone lock: **268 routes, PASS**;<br>• all 24 orders' conversations re-run after the fixture fix: 96 views, none unavailable (8 generated-customer orders get a fixture 422; note N-3);<br>• cold-load repeats: 385 order loads over 126 order–section–width cells, and 79 review/seller loads, **worst CLS 0**;<br>• supplier settings: Y2 below. |
| **Booster** | 124 views (31 paths × 4 widths), all 200. X10 and X12 above. The wallet and earnings figures match `/booster/wallet` and `/booster/earnings`. |
| **Accessibility** | **axe (WCAG tags), 6 surfaces × 4 widths:** 24 cells, **0 violations**. Contrast was left for manual review on 5 cells, as in round 17.<br>**Skip link:** the next Tab lands in the main content on all 8 checked shells.<br>Keyboard and focus results are in X9, X12, X13 and Y3/Y4. |

## Findings

| Severity | Item | Status on build 21 |
| --- | --- | --- |
| **P2** | **Y1** · The purchase total moves after the dialog's first frame | **Confirmed independently.** The fixed package at 768, device-reduced: 3 of 5 opens moved 40–76 px. It's intermittent, so the account and shop reviews' clean runs don't prove the shared dialog is fixed. Follow Y1's fix and acceptance in the register. |
| P3 | **Y2** · Supplier settings shift on cold load | **Confirmed independently, slightly wider than threejs's report.** Owner and admin each read 0.0833 at 768 (1 of 5), up to 0.048 at 1024 and 0.025–0.028 at 1440. 390 with phone emulation reads 0, but a 390 window without emulation reads 0.034 on 6 of 10 loads, so it doesn't follow the edit-lock breakpoint (`focus/y2.json`). |
| P3 | **Y3** · Shop review returns focus to Quantity | **Found by me.** Escape or Close moves focus to the Quantity input, not to "Review order", at 390 and 1440, with pointer and keyboard opening. The other reviews and receipts return focus correctly (`evidence/new-shop-focus-after-escape-*.png`). |
| P3 | **Y4** · Customer list retry loses focus | **Found by me.** Orders, Messages and Wallet reload correctly after a 503, but a keyboard retry leaves focus on `<body>`. The booster lists already move it to the first restored row (`focus/recov.mjs`). |

Y5–Y7 (Unslop) were not part of my independent observations, and I don't judge them here.

## Notes (not failures)

- **N-1 · Compound money labels.** These amounts are still body white:
  - "USD 30.00 withdrawal" and "USD 45.00 withdrawal" (withdrawal-request headings);
  - "USD 10.00 remaining of USD 12.00" (the credit grant row);
  - "Final pay · USD 10.00" and "Final pay · USD 36.00" (booster earnings).

  They are label lines, not running sentences. For consistency with X3, the amounts in them could take the money style.
- **N-2 · X10 under a slow read.** At 390 the readiness reservation is about 34 px taller than the action it holds, so content moves up 33–34 px when a delayed read answers (CLS 0.003). Ordinary loads read 0.
- **N-3 · Generated-customer order conversations.** On `3e0d3d09` and seven other orders of the fixture's generated customers, the fixture answers the conversation create with 422 `conversation_invalid`. That's a fixture limit. But the page then says "Review the highlighted conversation issues." while nothing is highlighted. An automatic create that fails would read better as a plain retry message (`evidence/order-422-messages-1440.png`).
- **Fixture and evidence limits:**
  - X4's alternative-filter case couldn't run (one wanted game);
  - the booster Today session range is fixture data;
  - physical devices, natural trackpad scrolling and human assistive-technology checks remain owner items.

**OBJECT** (Y1, P2: the purchase total still moves after the review dialog's first visible frame, so X6 stays open)
