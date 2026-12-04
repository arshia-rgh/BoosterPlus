# ui-ux-pro-max · Review round 8 · BT-06 round 3, BT-07 round 2, BT-08 round 1 (build 10.3)

20 November 2026, 09:08–10:40 Tehran. Servers: storefront 5301 (fixture 8100) for everything except the order moments, and the moments storefront 5304 (fixture 8101) for those. Hostname `uxpro.localhost`. I signed in as Maya with the review shortcut. I didn't start, stop or restart anything. I blocked every non-GET API call during the sell-form checks, so nothing was saved to the shared fixture.

**Method:**
- Playwright 1.63, Chromium.
- The order moments ran in headless Chromium with the GPU on (`--use-angle=metal --enable-gpu --ignore-gpu-blocklist`), labelled **headless GPU** below.
  - Every animation frame was sampled with `requestAnimationFrame`: the ladder's `data-fill` and the computed `clip-path` of the visible fill, the done step's check opacity, `data-moment-seen` and the `playora.moment.*` keys.
  - Each run used a fresh context with the flags cleared.
- Layout shift: a `layout-shift` PerformanceObserver, two cold loads per route and width.
- Viewports: 1440×900, 1280×800, 1200×900, 1199×900, 1100×800, 1024×768, 768×1024 and 390×844, plus 1440×360 to put the ladder below the fold.
- Keyboard: Tab from a fresh load; Enter on Copy; validation focus on the sell page.
- Reduced motion: `reducedMotion: "reduce"`.

**Evidence:** `review-round-8/` (screenshots, `moment-completed*.json`, `bt08-pages.json`, `sell*.json`, `b1–b3.json`). The scripts are in `review-round-8/scripts/`.

## Verdicts

### BT-06 round 3

| Item | Verdict | What I saw |
|---|---|---|
| Featured card rhythm | **PASS** | Card children have 0 margins; the price line is 16 px with 24.8 px leading, the detail lines 14 px with 21.7 px.<br>Heights: home 165 / hub 217 at 1440; 139 / 169 at 768; 131 / 161 at 390. The difference is the hub's extra detail line. Cards in a row are equal height.<br>`featured-1440-hub.png`, `featured-1440-home.png` |
| Game bar, first Tab | **PASS** | The first Tab from a fresh load lands on "Skip to content", with `scrollY` unchanged at 0. Checked on the hub, boosting list and shop, at 1440, 768 and 390.<br>At 390 the bar scrolls only itself: the current "Boosting" sits at x 152–244 and "Shop" at x 231–295. |
| `/games` Shop count in the first HTML | **PASS** | The server HTML contains `Shop<span class="game-row-count"> <span class="mono">10</span>+ items</span>`. |
| No phone strip and no 52 px gap | **PASS** | On the boosting list at 390 the band has no visible rank elements: the text, then "Build a custom boost", with one gap (`band-390-boosting.png`).<br>At 768 the ladder still shows, as intended. |
| `/games` name 24/30, 120 px rows | **PASS** | The name is 24 px / 30 px at every width. Rows are 120 px at 1440, 1024 and 768; the phone row is 231 px, unchanged.<br>`games-1440.png` |
| Hub thumbnail beside the h1 from 768 | **PASS** | From 768 the thumbnail is 160×90 to the left of the h1, with its top equal to the h1 box top (Δ 0 at 1440, 1024 and 768). At 390 it is 112×63 above the h1.<br>`hub-768.png`, `hub-390.png` |

### BT-07 round 2

| Item | Verdict | What I saw |
|---|---|---|
| Stray "· PLAYORA" caption | **PASS** | I checked four articles, with images loading and with images blocked (images only, no scripts blocked). Each had 0 figures, 0 empty figures, 0 captions starting with "·" and 0 broken images. The image blocks with no picture leave nothing. |
| Shop and accounts lists shifting | **PASS** | CLS is **0** on both cold loads at 1440, 1280, 1024, 768 and 390 for 12 routes: `/`, `/games`, the hub, boosting, shop, both accounts lists, the package, news, the article, the account detail and How it works.<br>That's 120 loads, all 0 (`b2.json`). |
| Package ladder: From and To rows at every width | **PASS** (judged: reads well) | **Rows:** from 768 they are 72 px with a ~40 px emblem, then the label and "Epic V ★0", with no field stroke (transparent border). At 390 they are 56 px. No sideways scroll at any width.<br>**Mini rail:** below the rows, its jade segment sits at the right place on the ten-tier scale. The page names both endpoints, and the price column reads cleanly beside them.<br>`package-ladder-1440.png`, `-1024.png`, `-390.png` |
| "P" tile for a failed account screenshot | **PASS** | **All screenshots failing:** the list cards and the detail show the typographic card, with the rank emblem and "125 heroes · 240 skins". There's no "P" tile and no broken glyph (`accounts-failed-1440.png`, `account-detail-failed-1440.png`).<br>**Only the first screenshot failing:** the label reads "Reviewed screenshot 1 of 2" and nothing is broken (`account-partial-fail-1440.png`). |
| Account-detail secondary actions | **FAIL (F-1)** | The three actions aren't identical, so they don't line up when stacked or wrapped. See F-1. |
| New: account total at 1024 | **FAIL (F-2)** | "USD 105.00" breaks onto two lines. See F-2. |

### BT-08 round 1

| Item | Verdict | What I saw |
|---|---|---|
| **R-075** `/account` | **PASS** | **1440:** the 1072 px layout (inside the 1120 px maximum) has a 699 px main column and a 349 px rail.<br>**1200:** two columns (581 + 291). **1199:** one column, in the order work, rail, then Selling.<br>**Rail:** Your wallet, Next session, Recent messages. Each has content in this fixture.<br>**Pay rows:** "Pay for Legend to Mythic · USD 20.00" and "Pay for Account purchase · USD 283.50" (the account order has no product field, which is allowed).<br>**In-progress rows** are titled by the product. No sideways scroll and CLS 0 at all six widths.<br>`account-1440.png`, `account-1199.png`, `account-390.png` |
| **R-076** `/orders` | **PASS** | **Title:** the product ("Legend to Mythic"); shop and account orders keep "Shop purchase" and "Account purchase", which is allowed.<br>**Meta line:** "Fixed package · Mobile Legends · Ref `a6626d9d`", with only the ref in mono.<br>The jade next-action line is kept ("Check payment instructions").<br>`orders-1440.png`, `orders-390.png` |
| **R-077** order record (…0004, …0007) | **PASS** | **h1:** the product ("Mythic to Honor", "Legend to Mythic") at 32 px / 36.8 px / 600, with CLS 0 on load at every width.<br>**Status pill:** one ("In progress", "Completed"); the banner's "Finished" chip is gone.<br>**Ref and Copy:** the ref is in mono. "Copy" is named "Copy order reference" and is 44×24. Enter copies the full id (read back from the clipboard) and the status line announces "Reference copied." Focus stays on Copy.<br>**Removed:** there's no Refresh button and no "Updated …" line.<br>**Latest update:** From → To chips, the reason at 14 px muted, then "By PLAYORA support · 15 h ago" on 5304. That one has `title`/`aria-label` "19 Nov, 17:43"; older events show the absolute date, per R-006.<br>**Forecast:** "Your booster's schedule changed. We'll confirm a new finish date." on …0004, …0006 and …0007 (Progress section).<br>On …0004, "Awaiting payment → In queue" is the newest event in the order timeline, so it's correct for this fixture. |
| **R-078** played flag | **PASS** (headless GPU) | **In view at load (1440×900, …0007):** `seen` at 104 ms, the fill runs to 704 ms, and the flag is written at 704 ms.<br>**Below the fold (1440×360 and 1024×768):** after 3 s and 4 s the flag is absent and the ladder waits empty. Partly in view for 300 ms: no flag. Scrolled away: still no flag. In full view: the fill plays and the flag is written after 600 ms.<br>**Second visit:** `play` is false and `data-fill="still"`. |
| **R-079** completed-boost moment (5304, …0007) | **PASS** (headless GPU) | **Order of states:** pending, then initial, then change. It never draws full and then empties.<br>**Fill:** `clip-path` goes from `inset(0 44.44% 0 55.56%)` to `inset(0 33.33% 0 55.56%)`, monotonic, over about 600 ms with ease-out. Checked at 1440, 1280, 1024 (after scrolling), 768 and 390; 768 and 390 use the mini rail (607 and 293 px).<br>**D8:** the check stays at opacity 0 during the fill and turns to 1 on the frame after it ends, with no fade.<br>**Reduced motion:** the fill jumps in one frame, at 103 ms then 137 ms.<br>**Placement:** the moment lives in the status card. There's no painting, no moment region and no canvas.<br>`desk1440-400ms.png`, `-700ms.png`, `-2200ms.png`, `p390-*.png`, `reduce1440-1500ms.png` |
| **R-079** payment moment (5304, …0005) | **NOT OBSERVED** | The payment was verified on 19 Nov at 02:13 UTC, so its 24-hour window closed at **05:43 Tehran today**, before this round began. …0005 now has no `data-moment`, its "Paid" step is drawn still, and nothing animates.<br>I didn't use B's 5407 (the brief says 5304 only) and I'm not relabelling A's evidence as mine. **Not a fail.** To verify it, I need a fixture where a payment was verified less than 24 h ago. |
| **D9:** shop and account completion | **PASS** | On 5304, …0008 (shop) and …0010 (account) have no `data-moment` and still check marks. The old completed custom boost …0016 has none either. |
| **R-080** conversation | **PASS** | "Show earlier messages" is a 14 px text button, centred within 7 px, underlined on hover and not underlined at rest.<br>"Send message" is the only filled button. Checked at all six widths. See N-5 on colour.<br>`thread-768.png`, `thread-390.png` |
| **R-081** sell page | **PASS** | **Page:** the form is the page, with the h1 "Sell your Mobile Legends account". No dialog is open and there's no close button.<br>**Stepper:** Account / Photos & video / Review. A deep link `&draft=…&step=media` (and `step=review`) opens with that step `aria-current`.<br>**Leaving:** "← Selling" with unsaved text shows the in-page "Keep your submission drafts?" prompt instead of leaving (`sell-1440-leave.png`; see N-3).<br>**Validation, empty submit:** focus goes to "Account title", there is one message per field, and "6 fields need an answer" shows.<br>**Validation, two missing:** focus goes to the first wrong field ("Collector rank"), with no count.<br>**Numbers:** numeric inputs are 118 px, which is 12.0ch. Labels show no "· 1".<br>The labels "Hero" and "Skin " and the lower-case help are catalog content, so they aren't failed. |
| Order links (10.1) | **FAIL (F-3)** | Clicking an order card from `/orders` lands on `/orders/…0004/progress`, which is correct. The overview's Next session row still uses the old `?section=progress` link and lands on a URL carrying `?_routes=routes%2Forder`. See F-3. |
| Money | **PASS** | No amount moved in any frame I sampled. No money slot sits inside a step or the ladder. The payment-fill part of A's check is covered by A on 5407, not by me (see above). |
| Keyboard | **PASS** | On the order record, Tab goes: skip link, header, rail, then the record. Every stop has a 2 px solid outline. Copy works with Enter. On the sell page, Continue moves focus to the first invalid field. |
| Reduced motion | **PASS** | The completed fill is instant (above). |

## Failures

### F-1 · Account-detail actions aren't one group of identical buttons (BT-07, P2)

- **Repro:** `/games/mobile-legends/accounts/acc00000-0000-4000-8000-000000000100`, scroll to the actions under the purchase summary. Seen at 1024×768 and 390×844 (stacked) and at 1440×900 (Ask wrapped).
- **What happens:**
  - "Refresh availability & terms" and "Save to favorites" are `.list-text-button`: 16 px inline padding, weight 500.
  - "Ask about this account" is a different element with no class: 0 padding, weight 600.
  - So when the group stacks, Ask's text starts 16 px to the left of the other two (x 606 against 622 at 1024; x 16 against 32 at 390), and it reads heavier.
  - At 1440, the wrapped "Ask" starts under Refresh's box, not its text.
  - Measured identically on all five accounts and all six widths (`b3.json`).
- **Screenshots:** `review-round-8/account-actions-1024.png`, `account-actions-390.png`, `account-actions-1440.png`.
- **Fix:**
  - Render Ask with the same component and class as the other two (`list-text-button`), or give the group's buttons `padding-inline: 0` and one weight (500).
  - Keep the 44 px height and 24 px gap.
  - B's report says "no inline padding". Refresh and Save currently have 16 px.

### F-2 · The account total wraps onto two lines at 1024 (BT-07, P2, money)

- **Repro:** 1024×768, `/games/mobile-legends/accounts/acc00000-0000-4000-8000-000000000100` (also …101 at USD 283.50 and …103 at USD 157.50). Look at "Total" in the purchase summary.
- **What happens:** the 30.24 px total "USD 105.00" breaks into "USD" / "105.00", because its `white-space` is `normal` in the 386 px column. It's one line at 1100 and wider, and at 390.
- **Screenshots:** `review-round-8/account-total-1024.png` (and `account-total-1100.png` for comparison).
- **Fix:**
  - `white-space: nowrap` on the total's money slot (all money values, really), and let its size step down with the column, for example `font-size: clamp(1.5rem, 7cqi, 1.89rem)` with the summary as an inline-size container.
  - Or move "Total" above the value when the summary is narrower than about 420 px.
  - The amount itself must stay static; this is a layout rule only.

### F-3 · The overview's Next session link still uses `?section=`, and the redirect leaks `_routes` into the URL (BT-08, P3)

- **Repro:** 1440×900, signed in as Maya.
  1. Open `/account`.
  2. Click the Next session row ("Fri 20 Nov, 19:13 GMT+7 · Confirmed session"). Its href is `/orders/208636ff-…0004?section=progress`.
  3. The page loads, but the address bar reads `/orders/208636ff-0de7-4000-8000-000000000004/progress?_routes=routes%2Forder`.
  - Order cards on `/orders` link to `/orders/…/progress` directly and are fine.
- **Screenshot:** `review-round-8/section-link-landing.png` (the page is right; the URL is in `sell.json` → `sectionLink.landed`).
- **Fix:**
  - Build the overview's Next session link with the same section-path helper as the order cards (`/orders/:id/progress`).
  - In the order loader's legacy redirect, drop React Router's internal `_routes` search parameter (as well as the `.data` suffix) before building the target. Shared or bookmarked URLs will then be clean.

## Notes (not failures)

- **N-1 · One-frame check flash before a held moment** (headless GPU).
  - **Where:** at 1024×768, 1280×800, 1440×360 and under reduced motion, the first sampled frame of …0007 has `data-moment-play` absent and the done step's check at opacity 1. The next frame sets play and hides the check until the fill ends. At 1440×900 and 768 the first frame already had play.
  - **Effect:** about one frame (~14 ms) of check, gone, then back.
  - **Suggested fix:** keep the done check hidden while the moment is undecided or `pending`, just as the ladder is.
- **N-2 · The completed fill is short on a one-tier climb.** Legend → Mythic fills one gap: about 25 px at 1440 and 33 px on the phone rail. The data is right, but the moment is easy to miss. That's acceptable; no change asked.
- **N-3 · The leave prompt** (`ui/record-drafts.tsx`, unchanged in this build).
  - Its two actions are both jade primaries, including the destructive "Discard drafts and leave".
  - Its question, "Keep your submission drafts?", doesn't map onto "Stay" or "Discard".
  - Suggested fix: make "Stay on submission" the primary and "Discard and leave" a secondary or danger text button, and phrase the heading as "Leave without saving?". This is pre-existing, so it's for BT-10.
- **N-4 · Two error styles in the sell form.** The account-title error has an icon and sits tight under its help. The intake fields' "This field is required." has no icon and a larger gap (`sell-390-empty-submit.png`). Use one.
- **N-5 · Colour of "Show earlier messages".** It is jade, while R-080's text said "muted". It matches the other chat text buttons and is clearly quieter than Send, so I accept it.
- **N-6 · The Next session block's header link reads "All orders",** the same as In progress's. "View order", or no header link (the row already links), would be clearer.
- **N-7 · The back links sit under the h1.** On the order record and the sell page, "← Order list" and "← Selling" sit below the page title. On sell, the link is 10 px above the stepper. Placing the back link above the h1, as on the other record pages, would read in the right order.
- **N-8 · Other things I saw in passing, outside BT-08:**
  - The account h1 at 1024 wraps with "· Collector" at the start of a line (the Segments rule says a "·" never starts a line).
  - …0016 shows "Current delivery estimate: 22 Nov, 02:41 – 20 Nov, 05:51", with the end before the start. That's fixture data, but the UI doesn't guard against it.
  - At 390, the game bar's pinned "Mobile Legends" hides the scrolled "Boosting" with no edge cue.

## Limits

- The payment moment couldn't be observed on 5304 (its window had closed).
- Motion was checked with headless GPU, not a visible window.
- No physical device and no screen reader. Clipboard checks used a granted permission.
