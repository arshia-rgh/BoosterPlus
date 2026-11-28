# ui-ux-pro-max · Review round 13 · The owner's follow-ups (build 15)

22 November 2026, Tehran, on build 15: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101) on `uxpro.localhost`, after the parent's restart at about 18:06. All four answered (5302 gives 404 at `/` by design). I signed in with the shortcut for Maya, the owner and the booster. I started, stopped and restarted nothing, and saved nothing to the fixtures. The Reject confirm was opened and closed with "Keep reviewing"; nothing was sent.

**Method:**
- Playwright Chromium (the repository's install).
- **Layout shift:** cold loads, two fresh contexts per cell (four for the signed-out deep link), with a buffered `layout-shift` observer that records the shifting nodes. Viewports: 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024, 390 × 844 with phone emulation (touch, mobile UA, DPR 3), and 390 × 844 without it.
- **L5:** headless GPU (checks passed), `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`. The run recorded `visibilityState` "visible", rAF 121 frames in 2 s, `document.timeline` +1,017 ms, a test IntersectionObserver firing at 13 ms, and renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**. The payment moment is a CSS fill, so `.moment-region` doesn't mount on that page; that's expected.
- **Also:** keyboard Tab passes, the device reduced-motion setting and the Preferences "Reduce motion" setting, and client navigation from each list into its record to see where route focus lands.

**Evidence:** `review-round-13/` (screenshots, `cls.json`, `probe-rec.json`, `probe2.json`, `moment.json`); scripts in `review-round-13/scripts/`.

## Part 1 · L1–L10

| # | Verdict | What I saw |
|---|---|---|
| L1 phone order h1 | **PASS** | **At 390, on all 16 of Maya's records:** 24 px, two lines, inside the 55.2 px `2lh` reserve. That includes `…0003` "Legend to Mythic · 25-star climb · account play" and `…0004` (`rec-0004-390.png`).<br>**At 1440, 1024 and 768:** unchanged at 32 px.<br>J5's cold-load CLS stays 0 on `…0003`, `…0004` and `…0007/progress` at every width. See note N-1 for the new break inside "25-star". |
| L2 the step track | **PASS** | **Every state, at all four widths** (✓ checked, * current):<br>• unpaid `…0003`: Ordered✓\*<br>• paid custom `…0005`: Requested✓ Price accepted✓ Paid✓\*<br>• in progress `…0004` and `…0009`: Ordered✓ Paid✓ In progress\* (unchecked)<br>• on hold `…0006`: the same<br>• done `…0007`, `…0008`, `…0010` and `…0016`: all four ✓, Done current<br>• cancelled `…0014`, expired `…0015` and rejected `…0013`: no track<br>No step runs ahead of the order's state. |
| L3 cold-load CLS ≤ 0.01 | **PASS** | **Every listed route, at 1440 / 1024 / 768 / 390 phone / 390 plain, two loads each.** The worst cells:<br>• `/support/:id` (customer) 0.0088 at 1440 (other load 0.0013)<br>• `/admin/finance` 0.0057 at 390 plain<br>• `/admin/support/:id` 0.0053 at 1440<br>• `/admin/support` ≤ 0.0022<br>**Both submission overviews, `/admin/finance/payouts`, `/cases`, `/withdrawals`, `/admin/reviews/:id`, `/admin/customers`, `/admin/coupons`, `/admin/team/boosters`, `/admin/?view=audit`, `/account/sessions`, `/account`, `/orders`, `…0012` and the admin order record:** 0 everywhere.<br>**Signed-out deep links** (`/orders/…0004` and `/account/sessions` → `/login?returnTo=…`), four loads per width: 0.0012 / 0.0025 / 0.0010 / 0, identical on each load. The remaining shift is the header actions settling. |
| L4 single h1, document title | **PASS** | **The admin order record:** one h1, "Mythical Glory 60★ · 4 Legend skins", and the document title "Mythical Glory 60★ · 4 Legend skins — PLAYORA". The reference stays in the meta line and the breadcrumb.<br>**Exactly one h1 at 1440 and 390, on a cold load and after client navigation, for:** the admin account listing, shop product, submission, review, discount and support conversation; the booster assignment; the customer support conversation, account submission and order record.<br>**The look is as before** (admin records 32 px / 560 at 1440, 20.8 px at 390; discount 41.6 px; the chat title 16 px).<br>**Route focus** lands on the h1 for the booster assignment, the customer conversation and the customer order. Admin records don't get it (F-1 below, which isn't an L4 regression). |
| L5 payment moment above the tab bar | **PASS** (headless GPU, checks passed) | **5304, `…0005/payment`, 390, the played flag cleared:**<br>• **behind the bar** (step top 815, bar top 779): for 3 s the fill stays at `inset(0 100% 0 0)`, `data-moment-seen` is false and no `playora.moment.*` key is written (`l5-390-behind-bar-a.png`);<br>• **scrolled so the step is mid-screen:** it plays once, the fill runs to `inset(0 0 0 0)` in about 330 ms, and the flag is written at the end (`l5-390-scrolled-b.png`);<br>• **after a reload and scrolling back:** no replay (fill `none`, flag kept).<br>**At 1440:** it plays on load as before.<br>**The money rule:** "Paid USD 48.00 from your wallet" kept one position in every frame (y 1086 on the phone, 1035 at 1440).<br>**Reduced motion:** with the device setting or the Preferences setting, the fill goes straight to its end state with 0 running animations. |
| L6 focus in phone tabs and on admin cards | **PASS** | **Tab through the five record tabs at 390** (`…0007`): every ring (2 px, offset 3 px) is fully inside the row's clip (8–382 px). "Progress & sessions" [192–379] and "Help" [307–379] are fully visible (`l6-tab-*.png`).<br>**Admin alerts card:** the ring now sits outside the text with a clear gap (`l6-card-390.png`). |
| L7 champagne totals | **PASS** | **`/orders` at all four widths:** every list total is `rgb(232, 201, 138)`, e.g. USD 283.50, 7.99, 20.00 and 62.50 (`l7-orders-*.png`).<br>**The record's "Accepted total":** champagne on every record that has one. The values are unchanged. |
| L8 one jade primary | **PASS** | **`…0012`:** one primary, "Update your request". The two section buttons are secondary (`rec-0012-1440.png`).<br>**The submission review at 1440, 1024 and 768:** one primary, "Prepare sale proposal". Request and Approve are secondary; Reject is last, secondary with danger text (`rgb(255, 143, 128)`). Both Refresh actions are quiet (`l8-sub-*.png`).<br>**Reject with an empty reason:** no dialog. The field error "Use 1–2,000 characters." appears and focus moves to the textarea.<br>**Reject with a reason:** an alert dialog, "Reject this account submission? The seller sees your reason.", with focus on its title. "Keep reviewing" is the primary and "Reject account submission" is danger text. Keep reviewing closes it and returns focus to Reject (`l8-reject-dialog-*.png`).<br>**At 390:** the decision form stays hidden (phone lock). |
| L9 the finance tab row | **PASS** | **1440:** `scrollLeft` 0, so "Withdrawals" is fully visible, the current "Order payments" is visible, and "Reconciliation" fades at the right edge (`l9-finance-1440.png`).<br>**1024, 768 and 390:** the current tab is off-screen when unscrolled, so the row centres it (scrollLeft 317, 349 and 498), as B describes. |
| L10 review action order | **PASS** | **On `…0007/progress`:** "Edit and resubmit my review" (jade) comes first.<br>• 1440: Edit x 324, Withdraw x 583, same line<br>• 1024: x 292 / 551<br>• 768: x 44 / 303<br>• 390: Edit at y 2171 above Withdraw at y 2235<br>Withdraw stays behind its confirm.<br>**B's note** (primary first, on the left, matching the confirm dialog) meets the intent. One rule across the dialog and the form, with tab order equal to visual order, is better than the fix list's wording (`l10-review-*.png`). |

## Part 2 · Regressions on the touched surfaces

**No regression found in:**
- the customer record and its tabs at all widths (no sideways scroll; h1, step track and totals as above);
- the orders list;
- the submission review and its Reject confirm;
- admin finance and the other L3 routes;
- `/account/sessions` and the signed-out deep link;
- the review form;
- the payment moment.

The money rule holds throughout.

### F-1 · Admin route focus never reaches the page heading (P3, staff, pre-existing)

- **Repro:** owner at 1440. From `/admin/orders`, focus the first record link and press Enter (likewise `/admin/reviews` → a review). After navigation `document.activeElement` is `BODY`, not the record's h1. Sidebar navigation from Orders to Customers ends the same way.
- **Cause:** `admin-app/root.tsx` uses `AccountRouteFocus` (`app/account/route-focus.tsx`), which calls `focus()` on the first `main h1` without first giving it `tabindex="-1"`, so the call does nothing. On records it finds the concealed route heading during the pending frame, reports success and stops watching, so the record title (which has `tabindex="-1"` since L4) is never focused.
- **Why it matters:**
  - the brief asks that route focus land on each L4 record's h1, and it does for the booster assignment and the customer records but not for the eight admin ones;
  - a staff keyboard or screen-reader user starts each page from the top of the document.
  - It predates build 15 and isn't caused by L4, so it doesn't block.
- **Evidence:** `probe2.json` (`clientNav.focus` on each admin record); `scripts/focus.mjs`.
- **Fix:** use the shared `RouteFocus` (`ui/route-focus.tsx`, already used by the storefront and booster roots) in the admin root, which sets `tabindex="-1"` and keeps watching until a heading takes focus. Or give `AccountRouteFocus` the same `tabindex` line and retry until it focuses something.

## Notes (not failures)

- **N-1 · "25-star" splits at 390.** At 24 px, "Mythic to Honor · 25-star climb · account play" breaks as "Mythic to Honor · 25-" / "star climb · account play" (`rec-0004-390.png`); `…0003` and `…0007` break the same way. A non-breaking hyphen in the climb label (U+2011), or `joinSeparators` keeping "N-star" together, would keep the number with its unit.
- **N-2 · The admin review record's title is a full UUID**: "Review 730280b5-4e7a-4000-8000-000000000001", which wraps over two lines at 390 and is now the h1 a screen reader announces (`l4-390_admin_reviews.png`). The 8-character reference with copy, as elsewhere, would read better. Its section tabs also wrap to two rows at 390 (`overflow-x: visible; flex-wrap: wrap`), while the admin order, the submission and the booster records use one scrolling row.
- **N-3 · Document titles stay generic** on records whose read has no `title` ("Account listing — PLAYORA", "Discount — PLAYORA", "Moderate purchase review — PLAYORA"). The customer order record's tab reads "Order details — PLAYORA" while its h1 is the product. That's within L4's stated fallback, but the customer tab title could use the product too.
- **N-4 · The admin account listing record shifts 0.0115 at 768** (both loads) and 0.0033 at 1440: the "Public account title" and description fields move down 72 px at about 90 ms. It isn't an L3 route, and it's just over the 0.01 line.
- **N-5 · The booster record's tab row** at 390 overflows by 2 px (376 against 374), leaving a scroller with almost nothing to scroll.
- **N-6 · `…0002` (quoted)** has two jade fills, the status card's "Review price" and the quote's "Accept quote". This screen wasn't in L8 and isn't new.
- **Owner items** (not judged): "Custom rank boost" on booster and admin fixed packages; the device and screen-reader pass.

## Verdict

L1–L10 all pass on build 15. Each was measured at four widths, and L5 on the real GPU with the liveness checks recorded. I found no regression on the touched surfaces. The one new FAIL, F-1 (admin route focus), predates this build, is P3 and doesn't block. The rest are notes.

**AGREE**
