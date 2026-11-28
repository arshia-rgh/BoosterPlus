# threejs · review round 18 · X1–X15 and whole-product pass (build 21)

24 November 2026. Reviewer: threejs (Claude session). Read-only review. Ponytail and the Three.js role skills; no other reviewer's skills.

**Build.** Build 21 on 5301–5304, restarted by the coordinator at 18:17 Tehran with fresh fixtures 8100/8101. Before the first run I confirmed the four listeners started at 18:17:11–12 and that each app serves the brief's manifest: storefront and moments `manifest-fccca8d0.js`, admin `manifest-1a319a95.js`, booster `manifest-b0ae5f26.js`. Every layout script also checks the served manifest on each page (`R17_MANIFESTS=fccca8d0,1a319a95,b0ae5f26`). All runs are mine, from 18:19 onwards, with the reviewer hostname `threejs.localhost`.

**Evidence** is in `threejs/screenshots/r18/`. The round-17 harness (`sweep.mjs`, `checkout.mjs`, `journeys.mjs`, `supplementary.mjs`, `record-followups.mjs`, `wanted.mjs`, `rank-error.mjs`, `reflow.mjs`, `crosscheck.mjs`) was copied unchanged, so each run writes a new attempt folder beside it. New for this round:
- `x18.mjs`: X2, X3, X4, X5, X8, X9, X12, X13 and X15;
- `x2b.mjs`, `x13b.mjs`, `x15b.mjs`: follow-ups;
- `x1c.mjs`, `x1d.mjs`: the order-conversation fixture fault;
- `supcls.mjs`, `supsrc.mjs`: the new supplier shift;
- `clsx.mjs`: the sweep's one-off shifts;
- `moneyframes.mjs`: first-frame money;
- `checkout-money.mjs`: review dialog money styling;
- `signinfocus.mjs`: admin sign-in focus.

Layout runs use Chromium 153 with the GPU disabled. WebKit runs are 26.6 and are labelled as such. Motion and coin evidence is in its own section, with the renderer string.

## Part 1 · X1–X15

| # | Verdict | Evidence on build 21 |
|---|---|---|
| **X1** | **PASS** | WebKit 26.6 (my run) and Chromium 153 at 1440, 1024, 768 and 390, standalone support `e8c451fd` and order `fa29eecc` conversation, both opening orders:<ul><li>all 35 sampled points on Image limits hit it;</li><li>a real centre click (a tap at 390) opened it.</li></ul>That's 32 cases (`cross-webkit-oG6s10`, `cross-chromium-P2P8i4`). The first order-surface attempt found the fixture fault in N-1. The order rows are from after the coordinator's 18:29 fixture fix; the support rows are unchanged from the first run (`cross-webkit-5smfoz`). |
| **X2** | **PASS** | `/admin/shop/suppliers` for owner and administrator, at 390 and 767 with every disclosure opened:<ul><li>no Manage automation, Save automation, Pause new live purchases, Import private catalog or Refresh catalog now;</li><li>only data reloads and filters remain;</li><li>"Editing needs a larger screen" shows;</li><li>the default markup is still readable in the Connection settings summary.</li></ul>768 and 1440 keep the actions; only the owner gets Pause (`x18-dRRmot/X2.jsonl`, `x2b-*`). The change brought a cold-load shift: Y2 below. |
| **X3** | **PASS** | Every figure X3 named is now `rgb(232, 201, 138)` with tabular figures, and each matches its read (`x18-pGJOok/X3.jsonl`, `supplement-ahJto6`, `checkout-money-*`):<ul><li>Maya's held USD 30.00 and spending credit USD 10.00 (3,000 and 1,000 minor units) at four widths;</li><li>the admin wallet balances;</li><li>booster held and awaiting release;</li><li>the refund headings on `1b7f17f9` and `60860a64`;</li><li>the custom-boost Review estimate, USD 16.00 against `amount_minor` 1600.</li></ul>Ledger rows and sentences stay body text; see N-3. |
| **X4** | **PASS** | Holding the catalog read, from Wanted accounts to Submissions:<ul><li>mouse and Enter both end on Submissions;</li><li>Back returns to `/admin/wanted-accounts?game=mobile-legends`, Forward to Submissions;</li><li>a direct `?game=mobile-legends` load keeps the selection (`wanted-j750Kb`, `x18-pGJOok/X4.jsonl`).</li></ul> |
| **X5** | **PASS** | All 16 Maya orders at 390 and 1440, with the case read held:<ul><li>on `3cd72184` no action shows until the open case arrives, then **Open Help**;</li><li>with a 503 the card says "Help request status couldn't load" and offers Open Help, never the game sign-in;</li><li>the closed histories `1b7f17f9` and `60860a64` and the no-case orders are unchanged by the hold (`x18-pGJOok/X5.jsonl`).</li></ul> |
| **X6** | **FAIL (Y1)** | The original account case holds still: USD 105.00 at 390 in 34 frames from first visibility, 0 px, in all three motion modes (headless GPU (checks passed), `motion-modal-money-as29Wp`). The **custom-boost review at 768 does not**: see Y1 in Part 2. |
| **X7** | **PASS** | Admin article `5eed8606` Preview: the document width equals the viewport at 390, 768, 1024 and 1440. The code sample scrolls inside its own box (client 654 / scroll 766 at 768), with no layout shift (`supplement-ahJto6`, `reflow-t5AqYn`). |
| **X8** | **PASS** | All five seller requests at 390 show "Waiting for review" and the phone notice, with no Approve, Reject or reason field even with Seller consent opened. 768 and 1440 keep Approve discount and Reject (`x18-dRRmot/X8.jsonl`, `cross-phone-bDziiB`). |
| **X9** | **PASS** | On listing `acc00000…0100` at all four widths, a 503 on Refresh availability:<ul><li>keeps the page;</li><li>shows "That didn't go through. Try again." below the sticky header (alert y 285–311, header bottom 57–65);</li><li>focuses a visible "Try account again" and hides the purchase buttons.</li></ul>Retry restores the listing and puts focus on Refresh availability (`x18-pGJOok/X9.jsonl`). An initial-read failure can't be forced: the public SSR page always reads the rich fixture. |
| **X10** | **PASS** | Booster `3cd72184` and `a211eed5` at 390 with readiness held: 0 px movement when Resume work / Start work arrive (`record-followups-KgsMsp/geometry.jsonl`). |
| **X11** | **PASS** | `/privacy` at 768 with the retention read held: the Retention policy control is already in place (y 648), and the request forms stay at y 1016 / 1487 / 1958 before and after. |
| **X12** | **PASS** | Assignments and earnings at 390 and 1440 show Try again after a 503. Keyboard and pointer both reload the list (4 rows, alert gone) and focus the first row (`x18-pGJOok/X12.jsonl`). |
| **X13** | **PASS** | All seven families at 390, 768 and 1440, by direct and filtered entry, show one return. It carries the list's filter (`?status=…` and news and shop `?q=…`), including the seller request's `?tab=requests`. The remaining same-list links are the editor's Cancel, the conversation rail's All conversations and the footer's Messages (`x18-pGJOok/X13.jsonl`, `x13b-*`). |
| **X14** | **PASS** | At all four widths, after equal Epic V endpoints, raising the current rank to Legend V changes the message to "above Legend V" with "Set goal to Legend IV", and the repair clears it (`rank-error-82z8It`). |
| **X15** | **PASS** | At 390, every closing frame of the sheet keeps its own title ("Your goal rank") and only the new choice checked. That held in:<ul><li>default, device-reduced and Preferences-reduced motion;</li><li>pointer and keyboard;</li><li>the original order, current Epic then Goal Mythic, over 17 closing frames.</li></ul>Focus returns to the row, which reads "To Mythic ★0" (`x18-bBTvVQ`, `x15b-*`). |

## Part 2 · whole-product pass

**Route sweep:** all **3,012** route × width × motion visits of the round-17 inventory, 753 per width:
- storefront 300, customer 672, moments 36, admin 1,668, booster 312, and 12 sign-in pages each for admin and booster;
- 408 visits with 6-Tab keyboard samples, 1,453 price samples and 136 representative screenshots.

The summary has **0 flags**: no overflow, broken images, missing h1, page errors, unexpected statuses, staff canvases or scene requests, or settled-price changes. Every tabbed element was visible with a ring (`coverage-summary.json`). The sweep flagged four one-off shifts over 0.01; none reproduced in 10 isolated cold loads each, so they're artefacts of the parallel lanes (`clsx.txt`):
- `/orders/f188c5f3` at 1440, 0.299;
- booster `208636ff` messages at 1440 with the setting on, 0.268;
- `/admin/finance?view=deposits` at 1024, device-reduced, 0.024.

The fourth was the supplier page, which is Y2. The 132 admin conversation visits (11 routes, 4 widths, 3 modes) were rerun after the fixture fix: composer and Attach image are present, with no alert, overflow or error (`msgrerun-2ev5h1`).

**Purchase flows** (`checkout-jHhnsU`, `checkout-money-*`): custom, package, shop and account were taken to the last review dialog at all four widths and in all three modes, 48 cells. The custom/390/device cell timed out once and passed on rerun. Every dialog opened, dismissed with Escape and returned focus. The amounts match the responses:
- custom: USD 16.00 = 1,600;
- package: USD 20.00;
- shop: the quote request and response agree on release `5eedd71d…` and quantity `0.5`, so the review shows **USD 1.10** = 110;
- account: USD 100.00 + 5.00 = **USD 105.00**.

Each review figure is champagne and tabular.

**Customer workspace:**
- The wallet, all orders, the open (`3cd72184`) and closed (`1b7f17f9`, `60860a64`) cases, pending and failed case reads (X5), privacy (X11) and listing refresh recovery (X9) were checked.
- **First visible frame of money:** on 46 page loads, nothing moved after first paint (`moneyframes.txt`). That covered `/account`, the wallet, the orders list, 8 order records and their payment sections, the booster wallet and earnings, the admin wallet and an admin payment section, at 390 and 1440.

**Admin:**
- Every rail module is in the sweep.
- The phone lock (`check-admin-phone-lock.mjs`, which opens toggles in build 21) passes on 268 routes.
- Wanted accounts (X4), the supplier and discount phone records (X2, X8), the tablet article preview (X7), both conversation surfaces (X1) and return links by direct and filtered entry (X13) were all checked.

**Booster:**
- Readiness (X10) and list retry with keyboard recovery (X12) were checked.
- Every wallet and earnings figure on `/booster`, the wallet, earnings and earning `5eed1405` matches the fixture's own minor-unit values at 390 and 1440 (`boostermoney.mjs`).

**Journeys** (`journeys.mjs`):
- sign-in for Maya, owner, administrator and Kairo, including MFA: 48;
- visible rank controls: 48;
- Preferences reduced motion in all three apps: 36;
- empty, slow and error states on client lists: 108;
- list-to-record-and-back navigation: 83, plus 40 work-and-money steps.

None errored. The looser `purchase` journey doesn't fill fields and can't open the shop review at 1024 and 1440, as in round 17 (harness limit). The checkout run above is the purchase evidence.

## Three.js, motion and money

The GPU window ran 18:51–18:59 Tehran. It wasn't fully quiet: the coordinator later reported that unslop's headless CPU browser runs (state checks, shop flow, a 492-load route sweep) continued until 18:59:47. No other GPU work overlapped. I judge that no rerun is needed:
- liveness was unchanged at the start and the end;
- the coin turns match build 20's quiet runs (321–342 ms against 319–346 ms, gaps of at most 20 ms against 17–20 ms, full frame counts);
- X6 is a position measure (0 px over 34 frames, at the full frame rate);
- the moment durations match earlier rounds.

Contention would show as longer turns, wider gaps or fewer frames, and none appeared. It was a headless GPU run with the checks passing: renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`, visible, rAF 122 in 2 s, `document.timeline` +1,000 ms, IntersectionObserver fired. That held at the start and the end, at every viewport, with 2 endpoint canvases at the three desktop viewports and none at 390 (`gpu/live-start.json`, `gpu/live-end.json`).
- **Shaders:** 5 programs linked, both endpoints ready. **Lifecycle:** admin has no canvas or scene code on 4 pages, booster none on 2. **Money:** "No motion near money: PASS" on 5301 and 5304, with 5304's completed moment playing (`gpu/*.log`).
- **Coin turn:** 10 selections at 1440 and 1024. Each turn takes 321–342 ms over 22–23 frames, with gaps of at most 20 ms. Only the changed endpoint draws, with 0 flat frames, 0 draws at rest, and the money text unchanged (`gpu/turn-*.json`). This matches build 20.
- **Moments on 5304:**
  - eligible payment plays its fill once in about 450 ms;
  - completed boost plays in about 750 ms;
  - with device reduced motion the payment settles in about 150 ms;
  - "Paid USD 48.00 from your wallet" is constant in every frame;
  - second visits show the settled state (`motion-payment-*`, `motion-completed-*`).
- **Ineligible controls on 5304:** the account, shop and Weekly Pass orders (`54cdc1db`, `2beb26da`, `cdebd876` delivery) mount no canvas and run no animation. Only the shared slot loader chunks are requested, as before (`gpu/inelig.txt`).

## FAILs

**Y1 · P2 · blocks: the custom-boost review total moves after its first visible frame (X6 not closed).**
- **Repro:** 768 × 1024, Maya, `/games/mobile-legends/boosting/custom`. Set Epic ★2 → Mythic, pick a location and times, Continue, then Review order. A per-frame sampler starts before the press.
- **Observed:**
  - USD 16.00 is first drawn at (110.5, 272.4);
  - 41–55 ms later it sits at (110.5, 232.6), a **39.8 px** jump;
  - the dialog grows from 880 to 960 px and its top re-centres from 71.8 to 32.
- **How often:** 8 of 15 opens: default 3/5, device-reduced 5/5, Preferences-reduced 1/5 (`screenshots/r18/y1-*/y1.jsonl`, `y1.mjs`).
- **Still:** 1440, 1024 and 390 (2 opens per cell), and the account review at 768 (5 per cell).
- **Correction, added in round 19:** `y1.mjs` never sampled the package (`legend_to_mythic`, `package_1`) or shop totals. Its selector misses their sticky-footer total, so all 99 of those opens logged 0 money frames, and "moved 0" there means "not measured". The custom and account results above were measured and stand. Impeccable's and design-taste's package moves stand on their own evidence. The corrected sampler is `r19/y1b.mjs`.
- **Fix** (as registered): render the whole review body before the dialog's first visible frame, or reserve its final height, so the dialog doesn't re-centre once the total is showing.

**Y2 · P3 · non-blocking: the supplier page shifts on cold load.** This came with X2.
- **Measured:** 5 cold loads per cell for owner and administrator. Up to **0.083 at 768** (9 of 10 over 0.01), 0.048 at 1024 and 0.028 at 1440; 390 reads 0. Build 20 read 0 at 768 (`supcls.txt`).
- **Cause** (`supsrc.mjs`): the 56 px "Loading private supplier catalog…" (`suppliers/library.tsx` 236–240) is replaced at about 88 ms by the 241 px `section.supplier-summary`. That pushes the automation disclosure, which now renders earlier, from y 484 to y 674.
- **Fix:** registered as Y2 (B is fixing it in source).

## Notes (not FAILs)

- **N-1 · fixture (fixed during the round).** Fixture 8100 had no `POST /api/v1/admin/conversations`, so every admin order conversation got the generic id `5eed18a8…` and then 404s. The coordinator added the handler and restarted 8100 at 18:29. X1's order rows and the 132-visit conversation rerun are from after that.
- **N-2 · admin focus after sign-in (pre-existing).** After owner or administrator sign-in, focus sits on the Overview h1 while "Loading your workspace…" shows, then falls to `<body>` once the workspace renders (1440 and 390, `signinfocus.mjs`). Round 17's sign-in rows show the same on build 20. Customer and booster sign-in keep focus. A fix could hand focus to the rendered h1 as M1 does for records.
- **N-3 · money in ledger rows and sentences.** These stay body text:
  - admin wallet activity rows ("+USD 4.37 cash +USD 1.97 spending credit");
  - admin order payment lines ("Customer refund USD 48.00 waiting for approval", "Paid USD 36.00");
  - the customer withdrawals list;
  - booster "Final pay · USD 10.00".

  They match their reads and none moves. X3 named only the standalone figures and kept running copy. DESIGN §846 asks for `--money` in table money columns, so whether these rows count is an owner/design call, not a regression.
- **N-4 · supplier page phone note.** At 390 the "Editing needs a larger screen" note is present (cross-phone tree). My `[data-phone-only]` probe didn't see it because it uses another marker. No action.
- **N-5 · fixture limits.** Public SSR always reads the rich fixture, so X9's initial-read failure can't be forced. A Dota 2 `?game=` load shows "All games" because that game has no catalog.
- **Not covered:** physical devices, real touch and trackpad input, human assistive-technology use and live transactions. All layout evidence is headless Chromium 153, except the X1 WebKit 26.6 rows.

**OBJECT.** Y1 (P2): the custom-boost review total jumps 39.8 px after its first visible frame at 768, on 8 of 15 opens and under both reduced-motion settings. That leaves X6 open and breaks "money never moves". Everything else on build 21 passes. Y2 (P3) and the notes don't block on their own.
