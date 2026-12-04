# ui-ux-pro-max · Review round 9 · Round-8 fixes, BT-09 round 1, BT-10a (build 11)

20 November 2026, 14:22–15:50 Tehran.

**Servers:** 5301 (storefront), 5302 (admin) and 5303 (booster), on fixture 8100; 5304 (moments), on fixture 8101. All on `uxpro.localhost`.

**Sign-in:** I used the real sign-in UI once each for the owner on `/admin/login` and the booster on `/booster/login` (email code, then authenticator, both `000000`). After that I used the review shortcut.

**Rules followed:** I started, stopped and restarted nothing, and saved nothing to the shared fixtures. Disabled buttons I tried to click did nothing.

**Method:**
- **Tooling:** Playwright 1.63, Chromium.
- **Moments, headless GPU** (`--use-angle=metal --enable-gpu --ignore-gpu-blocklist`). Each run used a fresh context with the `playora.moment.*` keys cleared. On every animation frame I sampled the card's `data-moment`, `-play` and `-seen`, the "Paid" fill's `clip-path`, both checks' opacity, the ladder fill, the flag keys, and the position, opacity and transform of every money slot.
- **Viewports:** 1440, 1280, 1200, 1199, 1100, 1024, 768, 480, 479, 390 and 320, plus 1440×300 to put the "Paid" step below the fold.
- **Keyboard:** checked. **Reduced motion:** device reduce through `reducedMotion`.

**Evidence:** `review-round-9/` (screenshots, `moments.json`, `fixes.json`, `admin.json`, `admin2.json`, `booster.json`); scripts in `review-round-9/scripts/`.

## 1. Round-8 fixes

| # | Verdict | What I saw |
|---|---|---|
| F1 account actions | **PASS** | All three actions have 0 padding, weight 500 and are 44 px tall; each label's text starts at its box edge.<ul><li>1440, 1280, 1100 and 1024: Refresh and Save share a row (Save 232 px to the right), and Ask is below at the same x.</li><li>768: one row.</li><li>390: Refresh, then Save and Ask.</li><li>320: stacked.</li></ul>`f1-actions-1024.png`, `-390.png`, `-1440.png` |
| F2 account total | **PASS** | `white-space: nowrap`, and one line at every width.<ul><li>"Total" sits above the figure at 1280, 1100 and 1024, and at 390 and 320.</li><li>It sits beside the figure at 1440 and 768.</li></ul>No sideways scroll. The figure stays a type token (30–32 px desktop).<br>`f2-total-1024.png`, `-390.png` |
| F3 one status | **PASS** | One status by the h1 ("● In progress", `data-tone="working"`; "Awaiting payment" `action`; "Completed" `done`). The customer card has no turn chip. The current step label has the track's weight (400 = 400).<br>`f34-208636ff-1440.png` |
| F4 back links and meta | **PASS** | "← Order list" is above the h1 at all four widths. The pill and "Fixed package · Mobile Legends · `208636ff` Copy" sit directly under the h1, inside the header, before its rule. "← Selling" is above the sell h1. |
| F5 latest update | **PASS** | `…0004` shows "In queue → In progress · Kairo started the boost · By Kairo (booster) · 19 Nov, 07:42". |
| F6 leave prompt | **PASS** | It opens a modal `role="alertdialog"` labelled "Leave without saving these changes?", described by "Your saved draft stays. Changes since your last save are lost.", with focus on the heading.<br>**Buttons:** "Stay" is the only jade primary; "Leave without saving" is transparent with rose text (255, 143, 128).<br>**Escape:** closes it and stays on the page with the typed value kept, and focus returns to "← Selling".<br>**Tab:** stays in the dialog; outside it is inert.<br>**Leave:** goes to `/sell`.<br>`f6-leave-1440.png` |
| F7 `/games` count | **PASS** | **After 14:00, stale:** no `game-row-count` in the first HTML, and none on the client at 1440, 480, 479 or 390. Every service label is `nowrap` on one line.<br>**"Open →":** `display: none` at 479 and 390, shown at 480 and 1440.<br>**Clock pinned to 13:30 Tehran:** the client shows " 10+ items", with no wrap at 390.<br>`f7-games-390.png`, `-390-fresh.png`, `-480.png` |
| F8 order links | **PASS** | **`/account`:** no order href with `?section=` or `.data`; Next session links to `/orders/208636ff-…/progress` and lands there.<br>**Old link, cold load:** `?section=progress` redirects to `/orders/…/progress` with no `_routes`. |
| A1 done check | **PASS** (headless GPU) | **1024, 1280 and reduced motion:** the done check is opacity 0 from the first sampled frame (`data-moment` still undecided). It stays 0 through the fill and turns to 1 on the frame the fill ends.<br>It's never shown and then hidden. |
| A2 partly watched moment | **PASS** (headless GPU) | **Payment at 1440×300:** I brought "Paid" into view for 130 ms and scrolled away; no flag. On return the clip restarted from `inset(0 100% …)` ("33.8%" mid-fill), and the flag was written only at the end of the complete fill.<br>**Completed at 1024:** the same, with a 250 ms partial; restarted, and the flag came only after the full fill. |

**Optional notes B took:**
- **Orders meta drops the kind:** "Account purchase · Awaiting payment · Mobile Legends · Ref …" — seen.
- **13 px chips:** seen.
- **No "All orders" on Next session:** seen.
- **N-8 "·" never starts a line:** at 1024 the h1 is three lines with the "·" ending line 1.

**Notes B left:** the record tab pill, the D2 mini track and the two sell error styles. I accept them as notes.

## 2. Order moments (5304)

| Item | Verdict | What I saw (headless GPU) |
|---|---|---|
| Payment fill `…0005/payment` | **PASS** | **1440:** `seen` at 112 ms. The clip goes `inset(0 100%)` → 70.8% → 49.1% → 11.2% → 0.3% → 0 at 446 ms, about 334 ms, ease-out.<br>**Check (D8):** 0 throughout, then 1 on the end frame.<br>**Flag:** written on the end frame.<br>**390 and 768:** identical curves. **1024×768:** "Paid" is below the fold and waits empty, which is correct.<br>**Second visit:** `play` false.<br>`pay1440-300ms.png`, `-600ms.png`, `pay390-700ms.png` |
| Amount never moves | **PASS** | "Paid USD 48.00 from your wallet" kept one position, opacity 1 and `transform: none` in every sampled frame at all widths (one variant per run). |
| Completed fill `…0007/progress` | **PASS** | 600 ms (128 → 729 ms at 1280), monotonic, never full then empty (D17 kept). The check comes at the end. |
| Reduced motion | **PASS** | Payment: the clip jumps 100% → 0 in one frame (106 → 123 ms). Completed: one frame. |

## 3. BT-09 · admin (5302)

| R | Verdict | What I saw |
|---|---|---|
| R-082 sidebar | **PASS** | **Groups (1440 and 1024):** six group buttons (Work, People, Money, Catalog & shop, Content, System), each 32 px with `aria-expanded`. Only the current group is open (Work on `/admin`, System on Reports).<br>**Items and collapse:** items 36 px; "Collapse sidebar" is a 32×32 icon in the header.<br>**768:** the rail is icons only and scrolls (1099/936), with `data-fade-bottom` set.<br>**⌘K:** focuses the "Find a module" input. |
| R-083 `/admin` | **PASS** | **No "Operations overview" h2:** it's now the selected tab label.<br>**Alert:** one, shown when tasks fail ("5 background tasks need attention", with "Inspect and recover tasks →").<br>**Tiles:** whole-tile links with the full text in `title`; labels on one line with an ellipsis; counts 32 px Geist Mono.<br>**Sessions:** absolute with a weekday ("Thu 12 Nov, 17:40").<br>**Quiet queues:** no queue is empty in this fixture, so the disclosure couldn't be seen; not judged.<br>D1 (32 px figures) accepted.<br>`admin-overview-1440.png` |
| R-084 `/admin/content` | **PASS** | **Order:** the h1 comes first.<br>**Editor choice:** a segmented "Editor" group (Homepage pressed).<br>**Primaries:** one ("Save private draft"); "Check current draft" is secondary. |
| R-085 finance | **PASS** | **Chips:** "Needs attention" / "All attempts" (`aria-pressed`).<br>**Rows:** plain "Provider payment …" rows.<br>**Copy:** no customer phrases ("Contact support", "Your checkout", "you paid") in the page text. |
| R-086 reports | **PASS** | Report, From, Until, Status and Search sit on one row at 1440 (3/2/2/2/3), with the help line and "Apply" under them on the right. No preview table showed before Apply in this fixture (`admin-admin-reports-1440.png`). |
| R-087 catalog | **PASS** | Games are a table (Game, Slug, Status, Revision), with the row-covering Game button. The one primary is "Create draft". |
| R-088 phones | **FAIL (F-1)** | The notice card shows. Content has 0 inputs and 0 primaries. But editing controls are still rendered on several editors; see F-1. |
| R-089 / R-091 tables | **PASS** | **At 768 and 390:** `/admin/orders` is a card list in three lines (`Order fa29eecc` and pill / customer ref · kind · game / champagne total · updated), with one link per card plus the "⋯" menu.<br>**Pills:** 0 truncated.<br>`admin-orders-cards-768.png` |
| R-090 orders table | **PASS** | **1440:** no inner vertical or horizontal scroll box, and the `thead th` is sticky at `top: 64px` (still at 64 after scrolling 900 px).<br>**1024:** horizontal region scroll only, the accepted deviation.<br>**Identity:** the ref is a Geist Mono button named "Customer c0ffee00, copy full ID", in tab order. On focus a tooltip shows "Customer ID c0ffee00-0000-…0001".<br>**Return:** see N-1. |
| R-092 staff record | **PASS** | **Admin:** the status shows once in the header (pill, game, "Refresh order"). "Revision 3" and the steps sit in the history section (y ≈ 780). The section tabs are sticky (`record-sticky-context`, at 11 px after scroll). About 450 px of the section shows at 1440×900.<br>**Booster:** status once, a 120 px progress bar with "60%", no ladder, and 411 px under the tabs at 1440.<br>`admin-record-1440.png` |
| R-019 | **PASS** | No canvas, video or WebGL on any staff page I loaded. The booster record has no ladder. |

## 4. BT-09 · booster (5303)

| R | Verdict | What I saw |
|---|---|---|
| R-093 cards | **PASS** | **Link:** one `a.booster-work-link` per card covers the whole card (`elementFromPoint` at three points lands on it); no other links.<br>**Title:** "Rank boost" (the `serviceLabel` fallback, allowed). No `rank_boost` anywhere.<br>**Pay:** plain champagne text ("USD 24.00 agreed"), not a link. |
| R-094 `/booster` | **PASS** | **Columns:** two at 1440 (699 + 349, within 1072) and 1200 (581 + 291); one at 1199, 1024, 768 and 390.<br>**Next session:** one block. No bullets.<br>**"Response needed":** uses the `action` tone with the amber hand icon (242, 185, 90), the same convention as the other "your move" pills (`booster-response-needed.png`). |
| R-095 calendar | **PASS** | **Button:** "Remove window" is 157×40, transparent, with rose text (255, 143, 128) and a neutral border. The calendar has no jade primary in view.<br>**Popover:** `role="alertdialog"` with "Remove this window? Sessions already confirmed stay.", and focus on Keep.<br>**Closing:** Escape and Keep close it and return focus to the button. A click outside closes it. Tab away closes it.<br>**390:** the popover spans 45–357 px.<br>`booster-remove-pop-1440.png`, `-390.png` |
| R-096 wallet and earnings | **PASS** | **Wallet figures:** "Ready to withdraw", "Held until your withdrawal is sent" and "Agreed pay, added when staff release it".<br>**Wallet "How pay works":** a separate staff release; a withdrawal holds at once; held money isn't available; the hold is released if the withdrawal fails.<br>**Earnings:** one line, with "How pay works" adding: "If an order is cancelled, refunded or reassigned, staff set your final pay, up to the amount you agreed, and tell you the amount and why."<br>**Rules:** these match FLOW231 and WALLET221/222. |

## 5. BT-10a

| Item | Verdict | What I saw |
|---|---|---|
| No "Animated scenes" | **PASS** | Not in the footer on `/`, the hub, `/booster/login` or `/admin/login`. 0 canvases, 0 videos. |
| Motion setting | **PASS** | **Pages:** `/account/preferences` and `/booster/account/preferences` have "Follow device" (default, checked) and "Reduce motion".<br>**Reduce:** sets `html[data-motion=reduce]` at once, and `--dur-fill` goes from .6s to .01ms with no reload. It persists across a reload.<br>**Follow device:** clears it.<br>**Device set to reduce:** reduced under both choices. See N-4. |

## Failures

### F-1 · R-088: some admin editors still render editing controls below 768 (P2)

- **Repro:** 390×844, signed in as owner.
  - **`/admin/wanted-accounts`:** under the notice card there's "Add wanted account" (a dimmed jade primary). Each of the five cards has Move up, Move down, Edit, Hide and Delete, which makes 25 disabled buttons.
  - **`/admin/coupons`:** "New coupon" (dimmed jade), plus five "Edit PLAYORA10" / "Edit SEASON38" buttons. These are enabled, but clicking them does nothing because the editor region is hidden. They also sit in a bulleted list.
  - **`/admin/catalog`:** the jade "Create draft" primary is still rendered at 390 under the notice.
- **Spec:** the agreed R-088 says "no edit tabs or inputs rendered; card 'Edit' buttons become secondary 'View' links; read-only lists stay usable", with no half lock. Disabled or dead edit controls are the half lock. Content and the other locked regions are correct.
- **Screenshots:** `review-round-9/lock-390-admin-wanted-accounts.png`, `lock-390-admin-coupons.png`, `lock-390-admin-catalog.png`.
- **Fix:**
  - Mark these action groups as `[data-editor-region]`, or hide them under `body[data-editor-locked]`: Add, New coupon, Create draft, Move up/down, Hide and Delete.
  - Render each card's "Edit X" as a secondary "View X" link to the read-only record. Read-only lists and search stay.
  - Server checks are unchanged.

## Notes (not failures)

- **N-1 · Return to the orders list.** After opening row 13 and going back, the row is back in view, but lower: at 1440 its top moved from y 476 to 869 in a 900 px viewport, so it is cut by about 9 px. At 1024 it moved from 410 to 737 of 768. Focus is on `body`, not the row link. Suggested: restore the row to its previous offset, and move focus to its link.
- **N-2 · Identity ref copy.** Enter on the ref button copied (per B's tests), but I saw no "Copied" text in a live region (the only status was "Showing 1–24 of 24 orders"). If the tooltip text changes on copy, it isn't announced. Suggested: a polite "Customer ID copied." like the customer record's Copy.
- **N-3 · Fixture artifacts, not client defects:**
  - The `/admin` tiles and list rows link to `/games/mobile-legends`; the hrefs come from the fixture's operations data.
  - "Next confirmed sessions · In the next 24 hours" lists 4–12 November dates.
  - Every catalog game's slug is "mobile-legends" (the API returns it).
  - Booster Today's "View assignment 5eedee64" uses the agenda's `order_id`, which matches no order, so it lands on "Assignment access changed" (`booster-legacy-link.png`).
  - Earnings shows "USD 32.00 proposed net" with the status "Agreed · awaiting work review"; worth checking against the real earnings states.
- **N-4 · Motion setting and "Save preferences".** The motion radios apply and persist without pressing the page's "Save preferences" button, which the rest of the form needs. That mix can confuse. Suggested: a short "Applies at once" help line under the Motion fieldset, or move Motion out of the saved form.
- **N-5 · Booster card pay** is champagne in Playora Sans; the R-093 summary had it in mono. Minor.
- **N-6 · Staff record title.** The admin record h1 is still "Order d4fccc3d". R-092 doesn't ask for a product title, so this is noted only.

## B's deviations

| Deviation | Verdict |
|---|---|
| D1: 32 px figures | Accepted. They read well at 1440, with one-line labels. |
| F7 at 480 | Accepted. 479 and 390 hide "Open", and 480 shows it; nothing wraps. |
| F2 with no clamp | Accepted. The label moves above the figure and the figure stays on one line. |
| R-090 sideways scroll at 1024–1279 | Accepted. The scroll is inside the table region only, and the header is sticky in it. |

## Limits

- Motion was checked with headless GPU, not a visible window.
- R-083's quiet-queue disclosure couldn't be seen: no queue in this fixture is empty.
- The R-086 preview table didn't show before Apply in this fixture.
- No physical device and no screen reader.
