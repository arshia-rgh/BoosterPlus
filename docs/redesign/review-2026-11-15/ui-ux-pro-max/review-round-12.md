# ui-ux-pro-max · Review round 12 · Round-11 re-checks (build 14)

21 November 2026, Tehran. Servers 5301–5303 (fixture 8100) and 5304 (fixture 8101) on `uxpro.localhost`; all four answered (5302 gives 404 at `/` by design). I signed in with the shortcut for Maya, the owner and the booster. I started, stopped and restarted nothing, and saved nothing to the fixtures. This round was interrupted once by a usage limit before any measurement; `review-round-12-progress.md` records that.

**Method:**
- Playwright Chromium (the repository's install).
- **Layout shift:** cold loads, two fresh browser contexts per cell, each cell measured with a buffered `layout-shift` observer that records the shifting nodes. Five viewports: 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024, 390 × 844 with phone emulation (touch, mobile UA, DPR 3), and 390 × 844 without it. Also once under `scenario=slow&ms=1500`.
- **Motion and coins:** headless GPU (checks passed), `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`. The run recorded `visibilityState` "visible", rAF 122 frames in 2 s, `document.timeline` +1,000 ms, a test IntersectionObserver firing at 0 ms, coin canvases mounted, and renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**.
- **Regression sweep:** my round-11 sweep, re-run on build 14 with the audit view and a submission record added and the decision verbs extended: 67 routes × 4 viewports.
- **Also:** B's `check-admin-phone-lock.mjs` against my host, keyboard Tab passes, the device reduced-motion setting and the Preferences "Reduce motion" setting, and both order moments on 5304.

**Evidence:** `review-round-12/` (screenshots, `cls.json`, `cls-recheck.json`, `probes.json`, `f.json`, `coins/`, `moments.json`, `sweep.json`, `phone-lock.log`); scripts in `review-round-12/scripts/`.

## Part 1 · Round-11 items

| # | Verdict | What I saw |
|---|---|---|
| J1 false "choosing your booster" | **PASS** | **All 16 of Maya's orders, at 1440, 1024, 768 and 390:** I read each record's status card. No paid boost says "We're choosing your booster". For example, `…0004` says "Kairo is working on your order: 60%." and the shop `…0009` says "We're delivering your item."<br>**Work read failing** (`scenario=error&endpoint=/fulfillment&status=500`, `…0004` at 1440): the card says "Progress can't load right now. Refresh the page, or try again in a moment." and keeps the ladder and latest update (`j1-work-error-1440.png`).<br>B's note (no Refresh button, because the read retries every 30 s and on return to the tab) is reasonable. |
| J2 admin phone decision forms | **PASS** | **B's check against my host:** "81 admin routes at 390 × 844 · Admin phone lock: PASS" (`phone-lock.log`).<br>**At 390, the audit view and the submission review:** each shows the notice card "Editing needs a larger screen.", with 0 textareas, checkboxes, radios or selects, no Approve, Reject, Resolve, Request or Prepare, and no sideways scroll.<br>**At 1024:** both forms are there (five Resolve recovery forms; four review decisions).<br>`j2-390_*.png`, `j2-1024_*.png` |
| J3 `/admin/alerts` at 390 | **PASS** | `scrollWidth` equals the viewport at all four widths. Each card shows the title link, the status pill, an 8-character mono reference and "Last sent". The "·" is joined to the reference. Statuses read "Active", "Unsubscribed" and "Suppressed". No visible full UUID.<br>The keyboard focus ring wraps the whole card (`focus-alerts390.png`).<br>B's note (a reference instead of a name, because the read has none) is fine: that needs the backend. |
| J4 `/admin/finance` CLS | **PASS** | **Cold, two loads per cell:** 0 at 1440, 1024, 768 and 390 (phone). 0.0057 at 390 without phone emulation, from the "Updated" refresh line.<br>**Slow network (1.5 s):** 0 at 1440, 0.0057 at 390. |
| J5 customer record CLS and the phone h1 | **PASS** | **Cold, two loads per cell, worst value**, at 1440 / 1024 / 768 / 390 phone / 390 plain:<br>• `…0003`: 0 / 0 / 0 / 0 / 0; `…0003/payment`: 0 / 0 / **0.001** / 0 / **0.0015**<br>• `…0004`: all 0<br>• `…0007` and `…0007/progress`: all 0<br>• `…0009` and `…0009/delivery`: all 0<br>• `…0010` and `…0010/delivery`: all 0<br>• `/orders`: all 0<br>Round 11 measured up to 0.20 on these.<br>**Slow network (1.5 s), 1440 and 390:** `…0004`, `…0007/progress` and `…0009/delivery` read 0. The record waits once behind one three-card skeleton under the h1 (`slow-390_orders_208636ff-…-early.png`), then appears in one pass.<br>The phone h1 reserves two lines (`min-block-size` 73.6 px). See K8 for what is left. |
| J6 shop item price colour | **PASS** | The shop item's "USD 1.10" is `rgb(232, 201, 138)` (champagne) at every width. That matches the package's "USD 18.00" and the account's "USD 105.00" (`j6-shop-1440.png`). |
| J7 review actions | **PASS** | **`…0007`, the status card:** "Your order is finished. See the proof and your review.", with no action. The same holds on `…0008`, `…0010` and `…0016`.<br>**The review section:** "Edit and resubmit my review" is the one jade primary. "Withdraw my review" is a secondary outline with danger text.<br>**The confirm dialog:** it opens with focus on "Withdraw your review?". "Keep my review" is the primary, and Withdraw is the secondary with danger text. Escape closes it and returns focus to "Withdraw my review". This holds at 1440 and as a sheet at 390 (`j7-review-1440.png`, `j7-dialog-390.png`). |
| K1 "·" at line starts | **PASS** | **My line-start detector** checks every visible "·" against the glyph before it. It found none on `/orders`, the record h1, the header, the status card, the "Pay for" rows, the admin cards or the alerts cards, at all four widths.<br>At 390, separators now end a line ("Legend to Mythic ·"), the same as account titles (`k2-admin-orders-390.png`, `rec-0004-390.png`). |
| K2 admin phone cards | **PASS** | The second line reads "Maya Lestari · c0ffee00 · Mythical Glory 60★ · 4 Legend skins · Mobile Legends". That's the product title, not the kind (`k2-admin-orders-390.png`). |
| K3 admin record title | **PASS** (note N-1) | The visible heading is "Mythic to Honor · 25-star climb · account play" at all widths, with the reference in the status line (`k3-admin-record-1440.png`).<br>The page's actual `h1` and the document title still read "Order 208636ff" (see N-1). |
| K4 admin catalog, shop, record | **PASS** | **Cold:** `/admin/catalog` 0 everywhere. `/admin/shop`: 0.0002 at 1440 (one load), 0 elsewhere. The admin record `…0004`: 0 everywhere, and 0 on slow network.<br>Round 11 measured 0.05–0.24 on these. |
| K5 customer shop delivery | **PASS** | `…0009/delivery`: 0 at all widths, and on slow network. |
| K6 record tabs on phones | **PASS** | One row at 390: five tabs in a horizontal scroller (`scrollWidth` 552 against 358, `overflow-x: auto`). Keyboard Tab reaches each tab with a 2 px ring. |
| K7 shop delivery | **PASS** | Refresh delivery and View my authorized recipient details are secondary. The only jade fills are the status card's "See delivery" and the active tab. The Order and Delivery tiles are gone (`k7-delivery-390-crop.png`). |
| K8 long titles at 390 | **FAIL (P3, not blocking)** | **What I saw:** the order record h1 at 390 is still 32 px, so the long titles still take three lines. "Mythic to Honor · 25-star climb · account play" is 110 px against the two reserved lines of 73.6 px; `…0003`, `…0006` and `…0007` are the same (`rec-0004-390.png`).<br>**Cause:** B's rule `.page-heading h1:has(+ .page-heading-after) { font-size: var(--fs-h2) }` (specificity 0,2,1, in `orders/order-workspace.css`) loses to the register rule `:is(.workspace-experience, .admin-app) .page-heading:not(.sign-in-panel *) h1 { font-size: var(--fs-h1) }` (0,3,1, `ui/workspace.css`), which sets `--fs-h1: 2rem`. `min-block-size: 2lh` from the same rule does apply. `--fs-h2` would resolve to 24 px at 390.<br>**Effect today:** no measured shift, because the title is in place before the content arrives. But the two-line reservation is smaller than the title it holds, and the header is 37 px taller than intended.<br>**Fix:** in B's rule, set the variable on the h1 itself, `--fs-h1: var(--fs-h2)`, in place of `font-size`. The register rule reads `var(--fs-h1)`, so a value set on the element wins whatever the selector weight is. |
| The coin turn (threejs N-1, uxpro N-7) | **PASS** (headless GPU, checks passed) | **The turn:** configurator, now Epic and goal Legend. I hooked `drawElements` and `drawArrays` and recorded the active viewport per draw.<br>• Goal → Mythic: **341 ms** from first draw to last (22 frames)<br>• Now → Grandmaster: **345 ms** (23 frames)<br>• Goal → Mythical Honor: **346 ms** (23 frames)<br>All are within 360 ms on their own clock, with no slack used. From the click, the last draw lands at 359–366 ms.<br>**The unchanged endpoint:** drew **0 times** during the other's turn (one viewport size per turn: 160 px for the goal, 144 px for the current).<br>**No 2D flash:** the per-frame state shows the coin moving to the new stop in the same frame the old stop gets its emblem back.<br>**Context loss:** 0 visible coin canvases afterwards, and the endpoint box differs from the flat page by **0 pixels**.<br>**Resize:** 900 px detaches both coins; 1440 re-attaches both as `ready`.<br>**Save-Data, forced colours, 2 GB of memory:** only the 1 KB `medallion-slot` chunk, and 0 canvases.<br>**Home page first load:** 72 draws inside 51 ms, which is not a turn.<br>`coins/coins.json`, `coins/per-viewport.json`, `coins/turn-*.png` |

**Regression checks:**
- **Order moments on 5304 (headless GPU):** the payment fill and the completed ladder fill still play once. "Paid USD 48.00 from your wallet" kept one position in all 180 frames (`moments.json`, `moment-*-1440.png`).
- **Reduced motion, the device setting** (with "Animated scenes" On) **and the Preferences "Reduce motion" setting:** on `/` and the configurator, `html[data-motion=reduce]`, 0 canvases and 0 running animations.
- **Keyboard:** Tab passes on `…0007/progress` (1440), `…0004` (390), `/admin/alerts` (390) and `/admin/finance` (1024). Every stop had a visible 2–3 px ring or a card ring, in visual order, and none was hidden under the sticky header or the bottom bar.

## Part 2 · Re-checks and anything new

### My round-11 FAILs on build 14

| Round 11 | Now |
|---|---|
| F-1 customer record jumps when "Latest update" loads | **Fixed** (J5 above). |
| F-2 `/admin/finance` jumps | **Fixed** (J4). |
| F-3 `/admin/alerts` scrolls sideways at 390 | **Fixed** (J3). |
| F-4 admin lists shift (shop 390, catalog 768) | **Fixed** (K4): 0 cold at all widths. |

**The regression sweep:** 67 routes × 4 widths = 268 loads, across the storefront (public and signed in), admin and booster:
- no sideways scroll anywhere;
- one h1 per page;
- no broken images;
- no leaked `rank_boost`, `undefined`, `NaN`, `null` or `[object Object]`;
- no console errors, apart from the expected 404 on `/does-not-exist`;
- no admin editing or decision verb visible at 390. The one hit was the tab label "Request & decisions" on the admin record, which is navigation.

The 20 × 20 px flags are native checkboxes and radios inside their clickable labels, the same as in round 11. Every warm CLS flag was re-measured cold over two loads (`cls-recheck.json`):

### F-1 · The admin submission review jumps on load (P3, staff, desktop and tablet)

- **Repro:** owner, cold load of `/admin/submissions/6008cc5b-…0002?section=overview`. CLS **0.067 at 1440** (one load of two), **0.067 at 1024** (both loads), **0.129 at 768** (one load of two). 0 at 390, where the form is replaced by the J2 notice.
- **Cause:** about 90 ms after first paint, the "Next step · You / Prepare a sale proposal" panel and the stepper are inserted above the "Review decision" form. That pushes the form down by 312–324 px (shift sources: `div "Review decision…" 542→866`, `button "Approve review pending terms" 789→…`).
- **Why it matters:** this is one of the surfaces J2 touched, the decision buttons are the thing that moves, and 0.129 is past the 0.1 threshold. It's the same class as K4. Round 11's sweep didn't include this route, so it isn't a new regression, just newly measured.
- **Screenshot:** `sweep/1440-5302_admin_submissions_6008cc5b-…_section_overview.png` (settled). The early frame is only the server skeleton.
- **Fix:** render the next-step panel in the same pass as the decision form, or hold the whole overview behind its skeleton until the sale-progress read answers, as K4 did for the admin record.

### Smaller shifts (notes, not failures)

- **`/admin/finance/cases`:** 0.019 at 1440, 0.028 at 1024, 0.035 at 768, and 0.066 at 390 without phone emulation (0 with it). "Outgoing exceptions" moves down 380 px when the cases list arrives. The same values as round 11 (pre-existing); a list skeleton would fix it.
- **`/admin/team/boosters`:** 0.010–0.018 at 1440, 1024 and 768. The table grows as its rows arrive. It was 0.018 at 768 in round 11.
- **`/support/e8c451fd-…0001` at 1440:** 0.011–0.018 (round 11: 0.0013). "Refresh recent conversations" moves down as the conversation list renders. Borderline; worth a skeleton.

### Other observations

- **The admin submission review at 1024 and above has five jade primaries:** Refresh submission, Prepare sale proposal, Request account information, **Reject account submission** and Approve review pending terms. The audit view has seven: Filter audit, Load recovery requests and five Resolve recovery.
  - A destructive "Reject" styled as a primary is the staff-side twin of round 11's J7.
  - "Refresh submission" is jade while "Refresh sale progress" just below is secondary.
  - I didn't press Reject (that would write to the fixture), so I can't say whether it confirms first.
  - P3: desktop staff, unchanged by the fixes.
  - **Fix:** one primary per section (Prepare sale proposal); Request and Approve as secondary; Reject as secondary with danger text behind a confirm; both Refresh actions as quiet buttons.

## Notes (not failures)

- **N-1 · Admin record h1 (K3 follow-on).** The visible heading is the product title, but it's an `h2`. The page's `h1` is a 1 × 478 px visually hidden "Order 208636ff", and the document title and breadcrumb also say "Order 208636ff". A screen-reader user lands on a heading 1 that doesn't match the visible title. Make the visible title the `h1` (and the document title "Mythic to Honor … — PLAYORA"), with the reference kept in the meta line and the breadcrumb.
- **N-2 · Focus ring on admin phone cards.** The `::after` ring on alerts and orders cards at 390 sits on the card's own edge, and the card has no inline padding, so the ring touches the first glyph ("Legend…", "Maya…", "60★"). Visible and compliant, but an offset of 2–4 px would read cleaner (`focus-alerts390.png`, `focus-orders390.png`).
- **N-3 · Admin Privacy** still has one jade "Recheck holds and retention" per request (round 11's N-4). The package page has Continue and Review order, and the account detail at 768 and 390 has two Continue buttons (the inline button and the phone purchase bar). All unchanged from round 11.
- **N-4 · Booster and admin "Custom rank boost" on fixed packages** (the admin record's "Service" field): the owner item, not judged.
- **Fixture artefacts** (not judged): the shop delivery's "Regional upgrade · USD 64.00" against a USD 7.99 order; "For quantity 0.5"; random coupon values and dates.

## Verdict

Part 1: every J item passes (J1–J7), K1–K7 pass, and the coin turn passes. Each J5 cell is ≤ 0.0015, and the coin turn is 341–346 ms with 0 redraws of the other endpoint. K8 fails at P3: its font step-down is overridden by a more specific rule. K8 doesn't block, and the fix list makes it B's call.

Part 2: my four round-11 FAILs are fixed. The one new FAIL is F-1, the admin submission review shifting 0.07–0.13 on desktop load, at P3 (staff, same class as K4). The other items are notes. Nothing I found affects money, order state, privacy or the customer flows.

**AGREE** (the redesign is done, apart from K8, F-1 and the notes above, all P3)
