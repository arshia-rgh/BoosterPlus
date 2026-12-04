# threejs · review round 8 · BT-06 round 3, BT-07 round 2, BT-08 round 1 (build 10.3)

20 November 2026. Reviewer: threejs. Read-only review.

**Setup**
- Servers: 5301 (fixture 8100) and the moments storefront 5304 (fixture 8101), on my own hostname `threejs.localhost`.
- Build: the asset fingerprint is `f7c9ab79c6d17dc43618d726269522fcae028a64` on both 5301 and 5304, the same as A's build-10.3 runs.
- Moments: probed in headless Chromium on the real GPU.
  - Every moment run first records the four `environment.md` §6 checks on a separate page in the same context.
  - Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`.
  - Every run passed, with rAF at 120–122 frames in 2 s, `document.timeline` advancing 1,000 ms, the test IntersectionObserver firing, and the page visible.
  - Labels below are "headless GPU (checks passed)".
- Probes and evidence are in `threejs/screenshots/r8/`:
  - `moment.mjs` logs every animation frame from navigation start (`ts` is the rAF timestamp). It records the card's moment attributes, the computed `clip-path` of the "Paid" segment and the ladder fill, the step check opacity, the `playora.moment.*` keys and the money text.
  - `cast.mjs` screencasts the first 1.5 s and counts lit pixels in the "Done" check per painted frame.
  - Other probes: `ws.mjs`, `conv.mjs`, `sell.mjs`, `sell2.mjs`, `b67.mjs`, `fail8.mjs`, `pkg8.mjs`, `cls8.mjs`, `band8.mjs`, `ph.mjs`, `wide.mjs`, `sweep.mjs`, with JSON and PNG output.
- **Payment window.** When I started (09:08 Tehran), 8101's payment order `…0005` had been updated at 02:13 UTC on 19 November, so its 24-hour window had closed at about 05:43 Tehran.
  - I first checked the payment moment with the browser clock fixed inside the window (Playwright `clock.setFixedTime(2026-11-19T08:00Z)`; timers kept running). Those files are labelled `clock`.
  - After the parent restarted 8101 at 12:01, I re-ran it unclocked. The unclocked runs are `p-1440-unclocked.json` and `p-390-below-unclocked.json`; the verdicts below rest on them.
- I never called `__review/reset` on either fixture.

## Verdicts

### BT-06 round 3

| Item | Verdict | Evidence |
|---|---|---|
| Featured card rhythm | **PASS** | Card heights on home / hub:<ul><li>1440: 165 / 217 px</li><li>1024: 165 / 217 px</li><li>768: 139 / 169 px</li><li>390: 131 / 161 px</li></ul>Every child `h3`/`p` of `.home-offer` has 0 margins; the leading is 26 / 24.8 / 21.7 px everywhere. The difference is the hub's detail line (`b67.json`). |
| Game bar, first Tab | **PASS** | On a fresh load of `/games/mobile-legends/shop`, the first Tab focuses `a.skip-link` "Skip to content" at 1440, 1024, 768 and 390.<br>At 390 the bar overflows: its own scroller is at `scrollLeft` 17 with `scrollY` 0, so only the bar moved. At wider widths it doesn't overflow and doesn't scroll. |
| `/games` Shop count in the first HTML | **PASS** | The `curl` HTML contains `<span class="game-row-count"> <span class="mono">10</span>+ items</span>`. |
| No phone strip, and no 52 px gap | **PASS** | **Home hero at 390:** the From/To rows plus the mini track, with no emblem strip. The ladder ends at y 546 and the actions start at y 558 (`ph-home-390.png`).<br>**Boosting band at 390** (where the 52 px gap was in round 6): the text ends at y 346 and "Build a custom boost" starts at y 366, a 20 px gap; the band's ladder is hidden (`band8-390.png`). |
| `/games` name 24/30, 120 px rows | **PASS** at ≥ 768; see the minor FAIL F-4 at 390 | The name is 24/30 at every width, and the row is 120 px at 1440, 1024 and 768. |
| Hub thumbnail beside the h1 from 768 | **PASS** | **Beside the h1:**<ul><li>1440: thumbnail at x 64, h1 at x 248, both at y 170</li><li>1024: thumbnail at x 32, h1 at x 216</li><li>768: thumbnail at x 24, h1 at x 208</li></ul>**Above the h1 at 390:** a 112 px thumbnail at y 154, h1 at y 229. |

### BT-07 round 2

| Item | Verdict | Evidence |
|---|---|---|
| Stray "· PLAYORA" caption | **PASS** (missing picture); failed picture not testable on the fixture | `season-38-patch-notes` now renders 0 `figure` and 0 `figcaption`, with no "· PLAYORA" at 1440 and 390, where round 7 had the orphan.<br>None of the four fixture articles has a picture that loads (all render 0 figures), so neither a failed picture nor the "text · source" separator can be exercised here. |
| Shop and accounts lists shifting on load | **PASS** | **Cold loads, fresh visitor** (no fixture cookie), at 1440, 1280, 1024, 768 and 390: CLS **0** on the shop, game accounts, article and package pages (`cls8`).<br>**Signed in, or with the fixture's `playora_review` cookie:** at most 0.0014, all from `header-actions` (the stale-cookie case noted in round 7). It is the same on `/`, `/games` and the hub, so it is not list-specific.<br>Round 7 measured 0.038 for shop at 1440 and 0.098 for accounts at 768. |
| Package ladder at 1024–1280 (judge) | **PASS** | **What renders:** the From and To rows at every width.<ul><li>Desktop and 768: 56 px emblems in 72 px rows.</li><li>390: 40 px emblems in 56 px rows.</li><li>No ten-stop track.</li></ul>**Judgement:** the rows read clearly ("From Legend V ★0", "To Mythic ★0"), with no colliding names (`pkg8-1280.png`).<br>**Note:** the 4 px mini track under the rows has no stop ticks or labels. On a desktop column, its jade stub reads like a progress bar at about 60% rather than a position on a ten-rank scale. Consider faint stop ticks, or dropping the mini track where the rows already name both ranks.<br>**Fact check:** the column is 747 px at 1440, but 653 px at 1280 and 541 px at 1024, not 747 at every desktop width as the brief says. This doesn't change the verdict, since the rows show at all widths. |
| Failed account screenshot shows "P" | **PASS** | I aborted `/api/v1/accounts/*/images/0` and `/1`.<ul><li>**List:** the five list cards plus the featured card show the typographic card (emblem, heroes and skins), with 0 broken images and no "P" (`fail8-accounts-1440.png`, `-390.png`).</li><li>**Detail `…0100`:** the gallery drops both, and the remaining screenshot is labelled "Reviewed screenshot 1 of 1" with one thumbnail, no broken image and no "P" (`fail8-account-detail-*.png`).</li></ul> |
| Account-detail secondary actions | **PASS** | Each action is 44 px tall.<ul><li>1440: Refresh and Save on one row (y 921), Ask on the next.</li><li>1024: stacked at x 606.</li><li>768: one row (x 24 / 284 / 482).</li><li>390: stacked at x 16.</li></ul>This matches the brief. |

### BT-08 round 1

| Item | Verdict | Evidence |
|---|---|---|
| **R-075** `/account` | **PASS** | **Columns:** two from 1200, one at 1199.<ul><li>1200: work 581 px at x 272, rail 291 px at x 877.</li><li>1199: one column of 895 px.</li></ul>**Width:** content is 1,072 px between 64 px paddings at 1440, and stays 1,072 at 1920, where the whole shell centres (`ws-account-1920.png`).<br>**Rail:** Your wallet, Next session and Recent messages, each with content. I couldn't empty them on the fixture to check that they hide.<br>**"Pay for" rows:** "Pay for Legend to Mythic · USD 20.00" and "Pay for Account purchase · USD 283.50".<br>**Other checks:** no sideways scroll; CLS 0 at 1440, 1280, 1200, 1199, 1024, 768 and 390. |
| **R-076** `/orders` | **PASS** | **Card:** the title is the product ("Mythic to Honor", "Legend to Mythic"; shop and account orders keep "Shop purchase" and "Account purchase", per the brief). Then kind · game · ref, with the ref `208636ff` in Geist Mono 14 px.<br>**Next action:** the jade line is kept ("View progress and proof", rgb 91 227 160).<br>**CLS:** ≤ 0.0005. |
| **R-077** order record (`…0004`, `…0007`) | **PASS** | **Title:** the h1 is the product at 32 px. It changes in place from "Order details" to "Mythic to Honor" at about 50 ms, with the same top (118 at 1440, 171 at 768, 94 at 390) and CLS 0.<br>**Header:** one status pill.<br>**Ref and Copy:** the ref is in Geist Mono. Copy is a button named "Copy order reference" (24 px tall, the AA minimum). Clicking it put the full UUID on the clipboard and the status line read "Reference copied.".<br>**Removed:** no Refresh and no "Updated …".<br>**Latest update:** From → To chips, the reason, then "By PLAYORA support · 15 h ago". The `<time>` carries `title` and `aria-label` "19 Nov, 17:43" (5304). Events older than a day show the absolute date (5301: "18 Nov, 07:43").<br>**Forecast copy:** not reachable; no fixture order carries a schedule change.<br>**Fixture note:** on 5301 `…0004`, the pill reads "In progress" while Latest update shows "Awaiting payment → In queue". That is the shared fixture's last change, not the code. |
| **R-078** played flag | **FAIL (P2), F-2**; otherwise PASS | **What passes** (headless GPU, checks passed):<ul><li>With the region below the fold, no flag is written at the top: 1440 × 500 and 390 × 600 for both moments, plus 1024 × 768 for completed.</li><li>At 30% of the target in view, still no flag.</li><li>In full view for a short time, then scrolled away: no flag.</li><li>In full view for the duration: the flag is written 600 ms (completed) or 320 ms (payment) after `seen`.</li><li>On a second visit, `play` is false.</li><li>Under reduced motion, the flag is written at once.</li></ul>**What fails:** a customer who saw only part of the fill never sees it again (F-2). |
| **R-079 payment** (`…0005/payment`, 5304) | **PASS** | Headless GPU, checks passed, unclocked after the 12:01 restart:<ul><li>**1440 × 900:** the first card frame already has `payment,play`, with the "Paid" segment held at `inset(0 100% 0 0)`. So there is no full-then-empty, and A's "known limit" didn't appear in any of my runs.</li><li>**The fill:** `order-moment-fill` runs from `seen` at 115 ms to the flag at 432 ms (320 ms), easing from 100% to 0%. The check appears in the frame the fill ends (D8).</li><li>**The amount:** "Paid USD 48.00 from your wallet" is the same text in every frame.</li><li>**390 × 600, below the fold:** held, then plays on scroll.</li><li>**Reduced motion:** instant.</li></ul>The clocked runs before the restart show the same (`m-payment-1440-clock.json`). |
| **R-079 completed** (`…0007/progress`, 5304) | **PASS**, with the minor FAIL F-1 and a design note | Headless GPU, checks passed.<ul><li>**No full-then-empty:** the ladder's first visible frame is `data-fill="pending"` (`inset(0 44.44% 0 55.56%)`, collapsed at Legend) in every run at every viewport.</li><li>**The fill:** at 1440 it runs once over 600 ms (99 → 699 ms) to `inset(0 33.33% 0 55.56%)`, then becomes `change`. The flag is written at 716 ms, and the Done check appears at 733 ms (D8).</li><li>**Below 1200:** rows plus the mini track; the stub fills the same way.</li><li>**Reduced motion:** instant.</li><li>**Second visit:** no play.</li></ul> |
| **R-079** what's gone, and D9 | **PASS** | **Sweep:** I loaded 7 orders with the browser clock 1 h after each update, plus unclocked. The moment sits in `section.order-status-banner` only.<ul><li>0 canvases.</li><li>0 `.moment-region`.</li><li>No moment on the submitted request `…0001` (request moment retired).</li><li>No `data-moment` on the completed shop `…0008` or account `…0010` (D9).</li></ul>**Not testable:** the payment fill "for every kind". No shop or account order on 8101 is both paid and inside its window. |
| **R-080** conversation | **PASS** | **"Show earlier messages":** a transparent 14 px jade text button, 30 px tall. It is centred in `.chat-history` (button centre 961, column centre 968 at 1440; 195/195 at 390), with a visible focus ring (`conv-earlier-1440-focus.png`).<br>**Primary action:** "Send message" is the only filled primary on all four threads at 1440 and 390. |
| **R-081** sell page | **PASS**, with the minor FAIL F-3 | **Page, not a dialog:**<ul><li>a page with h1 "Sell your Mobile Legends account";</li><li>no form dialog (the two `[role=dialog]` found are the header wallet and menu popovers, closed);</li><li>no close button;</li><li>"← Selling" at the top;</li><li>the stepper reads "1 Account · 2 Photos & video · 3 Review", and "Step 1 of 3 · Account" at 390.</li></ul>**Empty "Save and add photos" at 1440, 768 and 390:**<ul><li>focus goes to "Account title", which is invalid and described by its help and error;</li><li>one message per field (6 fields);</li><li>"6 fields need an answer" shows.</li></ul>**Numeric inputs** (Hero, Skin, Matches): 12.0ch, 118 px. No "· 1" on the page.<br>**Leaving:**<ul><li>after typing, "← Selling" (clicked, and by keyboard Enter) stays on the page and shows a confirm panel;</li><li>focus moves to it (`role=alert`);</li><li>"Discard drafts and leave" goes to `/sell`.</li></ul>**CLS:** 0 at 1440 and 768. 0.0142 at 390, from the confirm panel inserted after input. |
| Keyboard | **PASS** | **Tab order:** the first Tab reaches the skip link on game pages. Copy, "Show earlier messages", sell fields, Back and confirm are all reachable by Tab, with visible rings.<br>**Validation:** focus lands on the first wrong field.<br>**Leave confirm:** it takes focus. |
| Money (A's check, and mine) | **PASS** (see "A's checks" below) | **My frame logs:** every amount in the moment cards stays as identical text through both fills ("Paid USD 48.00 from your wallet"), at 1440, 1024, 390, below the fold and under reduced motion. No `data-money-slot` sits inside a step. |

## FAILs

### F-1 · One-frame "Done" check flash before the completed moment (minor, P3)

**What happens.** On a first visit to a completed boost, the status card first renders without a moment, with the "Done" step's check visible (opacity 1). In the next frame the moment latches, and A's rule hides the check (opacity 0) until the 600 ms fill ends. It then reappears.

**Result.** The check shows for one frame, disappears and comes back. This breaks D8's "the check just appears when the fill finishes", the same full-then-empty pattern B fixed for the ladder.

**Repro.**
- 5304, fresh browser context, signed in as Maya, `/orders/f188c5f3-0de7-4000-8000-000000000007/progress`.
- Headless GPU, checks passed.

**Frequency.**
- **Screencast frames at 1440 × 900 (`cast.json`):** the check's 16 × 16 px area has 23 lit pixels in one painted frame at about 69–90 ms, 0 for the next ~640 ms, then 23 again. This happened in **2 of 4 runs** (runs 2 and 4).
- **rAF logs:** the same "no moment, check 1" first frame in 2 of 3 runs at 1440. It also appears at 768 × 1024, 390 × 844, 1440 × 900 under reduced motion, and 1440 × 500 below the fold.

**Screenshots:** `r8/cast-run2-frame2.png` (Done check visible, ladder emblems not yet painted) and `r8/cast-run2-frame3.png` (the next frame: check gone).

**Cause.** The ladder is held by `pending`, but the card's moment attributes are not. `data-moment` and `data-moment-play` arrive only once `decided` latches, so for one render the card has no moment and B's static check shows.

**Fix.** Expose `pending` on the card as well, for example `data-moment="completed" data-moment-play` while `pending`. Or add a `data-moment-pending` attribute that A's CSS treats like `:not([data-moment-seen])`. Then the Done check (and for payment, the "Paid" segment and check) is held from the first render in which the moment is likely. Under reduced motion this is harmless: the hold ends at once.

### F-2 · A partly watched moment is marked played without replaying (P2, R-078)

**What happens.** The fill and the flag use separate visibility rules.

| | Completed | Payment |
|---|---|---|
| Fill starts on | the ladder's own `useFirstView` | `data-moment-seen` |
| Once started, the fill | runs to the end, whether or not the region stays in view | runs to the end, whether or not the region stays in view |

The hook's flag timer restarts when the region leaves the view. On return, it writes the flag after 600 or 320 ms of looking at an already finished fill.

**Repro.** Headless GPU, checks passed; files `r8/c-below.json`, `p-below.json` and `p-390-below-unclocked.json`. On 5304 at 1440 × 500, and for payment also at 390 × 600, with the status card below the fold:
1. Scroll the target fully into view for 300 ms (completed) or 150 ms (payment).
2. Scroll to the top for 1.2 s.
3. Scroll back and stay.

**Frame log for completed:**
- The fill runs from 4630 to 5230 ms, mostly while scrolled away.
- `data-fill` becomes `change`.
- On return there is no replay, and the flag is written at 6797 ms.

**Frame log for payment:** the segment fills from 4617 to 4952 ms; no replay; flag at 6343 ms.

**Result.** The customer saw 300 ms of the fill, or 150 ms of the 320 ms payment fill, and will never see the moment again. That contradicts the brief's "written only after the region has been at least 50% visible for the whole fill", and R-078's purpose.

**Screenshot:** `r8/moment-completed-1440x500-below.png` (the end state after the return).

**Fix.** Make the fill restart when the wait restarts.
- **In `useOrderMoment`:** when `watched()` turns false before `marked`, remove `data-moment-seen`. For payment, that alone re-holds the segment, and the CSS animation replays on the next `show()`.
- **For the completed ladder:** drive the order ladder's fill from the card's `data-moment-seen`, with a CSS animation on the same attribute as the payment segment, instead of the ladder's own `useFirstView`. Or pass a reset key to `ClimbLadder` that the hook bumps when the wait restarts.

Either way the rule becomes "the flag is written only after one uninterrupted, in-view, complete fill".

### F-3 · Leave confirm on the sell page: two equal primaries and an error-red explanation (minor, P3)

**Repro.**
- 5301, signed in as Maya, `/sell/new?slug=mobile-legends`.
- Type in "Account title", then press "← Selling" (click or Enter).
- Seen at 1440 × 900 and 390 × 844.

**What it shows.** A panel above the form: "Keep your submission drafts?"
- **Buttons:** "Stay on submission" and "Discard drafts and leave" are both filled jade (rgb 91 227 160).
- **Body text:** "Your saved draft stays. Leaving discards unsaved account details." is in the error colour (rgb 255 143 128).
- **The copy contradicts itself:** the title asks about keeping drafts, the body says the saved draft stays, and the button says "Discard drafts".

**Screenshots:** `r8/sell-1440-leave.png` and `r8/sell-390-leave-confirm.png`.

**Behaviour:** it asks first, takes focus and leaves correctly, so R-081's behaviour passes.

**Fix.**
- One primary, "Stay on submission". Make "Leave without saving" a secondary or text button.
- Set the body in `--text-muted`, not the error colour.
- Title it to match the action, for example "Leave without saving?", with the body "Your saved draft stays. Unsaved changes to this step are lost."

This is probably the shared record draft boundary, so the fix applies wherever it appears.

### F-4 · `/games` row at 390: "Shop 10+ items" breaks inside the count, and the name wraps (minor, P3)

**Repro:** 5301, `/games`, 390 × 844 (`r8/ph-games-390.png`).

**What happens.**
- The row keeps three columns (thumbnail, name with services, "Open →"), so it is 231 px tall.
- "Mobile Legends" wraps onto two lines at 24/30.
- "Shop 10+" and "items" are on separate lines, so the count is split from its noun.

**Fix.**
- Keep each service label together (`white-space: nowrap` on `.game-row-count`'s parent span).
- Under 500 px, drop the separate "Open →" column (the whole row is the link) or move it under the services. This gives the name and services the width.

The 120 px row stays a desktop and tablet rule. Round 6 measured 232 px at 390 and passed it.

## Design note for the owner (not a FAIL)

**The completed fill is barely visible on an adjacent-rank package.**

**At 1440, `…0007` (Legend → Mythic):**
- The fill spans 106 px between two stop centres.
- The Legend ring (72 px) and the Mythic ring (80 px) cover all but about 31 px of it.
- With the ease-out curve, that 31 px appears between about 38 ms and 87 ms into the 600 ms.

So the visible motion is about 50 ms (3 frames), followed by 500 ms of nothing until the check appears.

**Below 1200:** the mini-track stub is 33 px (390) to 67 px (1024) and fills more visibly.

The code meets the agreed spec ("fills the order's own ladder once over 600 ms"). Whether a completion moment should be this quiet on the full track is for the owner to judge. Multi-rank climbs show more.

## A's checks, run on my hostname

Run on `http://threejs.localhost:5304` (fixture 8101, restarted 12:01) from 12:09 to 12:13 Tehran, using A's working copies of the two scripts (copied as `r8/check-scene-lifecycle-as-run-10.3.mjs` and `r8/check-scene-money-as-run-10.3.mjs`). Logs: `r8/lifecycle-5304.log`, `money-5304.log`, `neg-order-5304.log`, `neg-featured-5304.log`.

| Check | Result |
|---|---|
| **Lifecycle** | **PASS** (exit 0).<ul><li>14 distinct cold routes requested no scene chunk: the public pages plus `/account`, `/orders` and the `…0005` and `…0007` records with their Payment and Progress sections.</li><li>3 rounds of click hops ran.</li><li>After the keep-alive: 0 canvases, 0 WebGL contexts created, 0 lost ("no 3D anywhere").</li></ul> |
| **Money** | **PASS** (exit 0).<ul><li>**Featured rows:** home and the hub (3 slots), plus **boosting, shop and accounts (1 slot each)**, at 1024 × 900, 1440 × 900 and 1440 × 1200, all with 0 changed frames.</li><li>The round-7 coverage gap is closed: the three list rows are now actually watched (they logged "no featured prices" on build 9).</li><li>**Section 4:** "payment moment playing" with "Paid USD 48.00 from your wallet", 0 changed frames over 14 captures at all three viewports. "Completed moment playing" with no amounts in Progress.</li></ul> |
| **Count-up negative `featured`** | Fails as intended (exit 1): 56 intermediate values. Every list row is now caught: boosting 13, shop 15, accounts 14, plus home and the hub. |
| **Count-up negative `order`** | Fails as intended (exit 1): 3 intermediate values, one per viewport (1024 × 900, 1440 × 900, 1440 × 1200).<br>**Note:** each viewport is caught by a single capture ("USD 0.86", "USD 1.83"). That margin is thin: as A says, it depends on the unchanged 14 × 70 ms cadence landing inside the injected 700 ms count. It catches the case today, but a shorter count-up could slip between captures. |
| **My own frame logs** | Consistent with the above: the moment amounts are identical text in every frame (see R-079). |

## One line per item

- BT-06 featured card rhythm: PASS
- BT-06 game bar, first Tab reaches the skip link: PASS
- BT-06 `/games` Shop count in the first HTML: PASS
- BT-06 no phone strip and no 52 px gap: PASS
- BT-06 `/games` name 24/30 with 120 px rows: PASS at 768 and up. FAIL (minor, F-4) at 390: "Shop 10+ / items" splits and the name wraps.
- BT-06 hub thumbnail beside the h1 from 768: PASS
- BT-07 stray "· PLAYORA" caption: PASS for a missing picture. A failed picture and the separator rule can't be tested: no fixture article has a picture.
- BT-07 shop and accounts layout shift: PASS (CLS 0 cold at five widths)
- BT-07 package ladder rows at 1024–1280: PASS (reads well). Note: the unlabelled mini track reads like a progress bar.
- BT-07 failed account screenshot, no "P": PASS
- BT-07 account-detail secondary actions: PASS
- R-075 `/account`: PASS
- R-076 `/orders`: PASS
- R-077 order record: PASS (the forecast copy can't be tested on the fixture)
- R-078 played flag: FAIL (P2, F-2): a partly watched moment finishes off-screen and is marked played without replaying.
- R-079 payment moment: PASS (headless GPU, unclocked after the restart)
- R-079 completed moment: PASS, never full then empty. FAIL (minor, F-1): a one-frame Done check flash before the fill. Design note: a one-rank fill shows about 31 px for about 50 ms at 1440.
- R-079 what's gone, and D9: PASS (the payment fill "for every kind" can't be tested: no paid shop or account order inside its window)
- R-080 conversation: PASS
- R-081 sell page: PASS. FAIL (minor, F-3): the leave confirm has two equal jade primaries and error-red body copy that contradicts itself.
- Keyboard and reduced motion: PASS
- A's lifecycle: PASS. A's money: PASS. Count-up negatives fail as intended (`order` by one capture per viewport).
