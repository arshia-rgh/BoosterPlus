# design-taste-frontend · Review round 13, build 15: the owner's follow-ups (22 November 2026)

**What I checked:** build 15 against `implementation/round-brief-13.md` and `round-12-fixes.md` (L1–L10), with:
- `R12-B-notes.md` and `R12-B.md`;
- `BT-10b-A.md`, "Round 12 (L5)";
- the "Don't fail" lists of briefs 8–12.

I didn't read the other reviewers' round-13 files.

**Servers:** all six answered (HTTP 200) after the parent's 18:06 Tehran restart: 5301, 5302, 5303 and 5304 on `taste.localhost`, and fixtures 8100 and 8101. I signed in fresh:
- storefront 5301 as Maya;
- admin 5302 as owner;
- booster 5303 as Kairo;
- moments storefront 5304 as Maya.

**Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844. At 390 I used phone emulation (touch and mobile user agent). Reduced motion was checked both ways: the device setting, and the Preferences setting (`playora.motion = "reduce"`).

**Motion evidence for L5: headless GPU (checks passed), per `environment.md` §10.** Recorded in the same run at 390 and at 1440 (`r13/l5.json`):
- `visibilityState` visible;
- rAF 122 frames in 2 s;
- `document.timeline` advanced 1,000 ms in 1 s;
- a test IntersectionObserver fired at once;
- renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.

**Everything else:** headless Chromium DOM, computed-style and PerformanceObserver measurements.

**Evidence:**
- scripts: `measurements/r13-*.mjs`;
- raw output: `r13/*.json`;
- screenshots: `r13/`.

## Part 1 · L1–L10

| # | Verdict | Evidence |
|---|---|---|
| **L1** phone order h1 | **PASS** | At 390 the record h1 computes to **24 px** and takes two lines inside the `2lh` reserve on `…0003` and `…0004`. The same holds for all 16 of Maya's records. At 768, 1024 and 1440 it is unchanged at 32 px, on one line. Cold-load CLS stays 0 (L3 table). |
| **L2** step track | **PASS** | Checks on each state, at all four widths: unpaid `…0003`/`…0011` "Ordered ✓, Paid, In progress, Done"; paid and queued custom `…0005` "Requested ✓, Price accepted ✓, Paid ✓, Done"; in progress `…0004`/`…0009` and on hold `…0006` "Ordered ✓, Paid ✓, In progress, Done"; done `…0007`, `…0008`, `…0010` and `…0016`, all four ✓; needs information and quoted (`…0012`, `…0001`, `…0002`) "Requested ✓" only. Cancelled, rejected and expired orders show no track. No step claims more than the order's state. |
| **L3** cold-load CLS | **PASS** | 16 routes × 4 widths × 2 fresh loads, worst kept (`r13/cls.json`). **Every cell is ≤ 0.0053.** See *L3 detail* below. |
| **L4** record title is the single h1 | **PASS** (notes 1 and 2) | Every record I opened has exactly one h1, and it is the visible title (`h1.record-title`). The 15 records cover the admin order, account listing, shop product, news article, account submission, review (admin and customer), discount, seller request, support conversation (admin and customer), booster assignment, customer sale and customer order. The admin order's document title is "Mythic to Honor · 25-star climb · account play — PLAYORA", the same as its h1; the ref stays in the breadcrumb and the status line. The other records keep their earlier fallback titles. Route focus lands on the h1 in the storefront and booster apps; the admin app is note 1. |
| **L5** payment moment above the phone tab bar | **PASS** | See *L5 detail* below. |
| **L6** focus in the phone record tabs and admin cards | **PASS** | I tabbed through all five tabs at 390 on `…0003` and `…0004`. Every 2 px ring sits fully inside the row (row 8–382 px; rings from 11 to 379 px), "Progress & sessions" included. There is no page sideways scroll. The admin phone card ring on `/admin/alerts` and `/admin/orders` now sits outside the card (`outline-offset` 4 px), so the first glyph has air (`r13/l6-card-admin-alerts-390.png`). |
| **L7** champagne totals | **PASS** | The customer orders list totals and each record's "Accepted total" are `rgb(232, 201, 138)` at all four widths: USD 283.50, 7.99, 20.00, 62.50, 48.00, 36.00, 15.00 and so on. The values are unchanged. See FAIL N1 for one amount the fix didn't reach. |
| **L8** one jade primary | **PASS** | See *L8 detail* below. |
| **L9** finance tab row | **PASS** | At 1440 the row opens unscrolled (`scrollLeft` 0), with "Withdrawals" whole and the current "Order payments" visible. At 1024 and 768 the current tab sits off-screen unscrolled, so the row scrolls to it (317 and 349 px), as the fix specifies. A 32 px edge fade (`mask-image`) shows at whichever end has more tabs (`r13/finance-1024.png`). |
| **L10** review action order | **PASS** | At 390, "Edit and resubmit my review" (primary) sits above "Withdraw my review" (secondary, danger text). From 768, the two sit side by side with the primary on the left (`r13/review-actions-1440.png`). Tab goes from Edit to Withdraw, so the visual and focus orders agree. On B's note: my round-12 note asked for "primary first", and I named the confirm dialog as the model. The dialog's primary is in fact on the left, so B's reading meets the intent: one rule across the form and its confirm. |

### L3 detail

| Route | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| Admin submission review (overview) | 0 | 0 | 0 | 0 |
| `/account/sessions` | 0 | 0 | 0 | 0 |
| Signed-out deep link → `/login?returnTo=…` | 0.0012 | 0.0025 | 0.0010 | 0 |
| `/admin/finance` | 0 | 0 | 0 | 0 |
| `/admin/finance/payouts` | 0 | 0 | 0 | 0 |
| `/admin/finance/cases` | 0 | 0 | 0 | 0 |
| `/admin/finance/withdrawals` | 0 | 0 | 0 | 0 |
| `/admin/reviews/:id` | 0 | 0 | 0 | 0 |
| `/admin/support/:id` | 0.0053 | 0 | 0 | 0 |
| `/admin/support` | 0.0003 | 0.0009 | 0.0008 | 0 |
| `/admin/customers` | 0 | 0 | 0 | 0 |
| `/admin/coupons` | 0 | 0 | 0 | 0 |
| `/admin/team/boosters` | 0 | 0 | 0 | 0 |
| `/admin?view=audit` | 0 | 0 | 0 | 0 |
| `/account` | 0 | 0 | 0 | 0 |
| Admin order record | 0 | 0 | 0 | 0 |

- `/admin/customers` and `/admin/coupons` were my round-12 note 4 (0.015–0.022); they now read 0.
- The one visible shift left is on `/admin/support/:id` at 1440: a "button compact secondary" moving from y 228 to 776 at about 106 ms, 0.0053.

### L5 detail

Measured at 390 on 5304, `…0005/payment`, with the moment flag cleared first:
- **At load:** the Paid step is at y 815, below the fixed tab bar (top at y 779). No fill runs and no `playora.moment.*` flag is written.
- **Scrolled to y 787, 8 px under the bar's top edge, then held 2.6 s:** still no fill and no flag.
- **Scrolled to mid-screen (y 395):** `order-step-fill` and `order-step-check` run within 150 ms, and the flag is written once.
- **Scrolled away and back:** no replay.
- **Money:** 0 animations on any money element.
- **1440 (no bar):** it plays on load as before.
- **Reduced motion, device setting and Preferences setting:** the fill and check run at **0 ms duration**, so the end state appears with no motion (`html[data-motion="reduce"]`).

### L8 detail

- **`…0012`:** "Update your request" is the only jade primary at all four widths. "Reorder with current catalog" and "Revise request" are secondary. B's note that the two lead to different tasks (a new order and the revision form) holds, so keeping both is right.
- **Submission review at 1440, 1024 and 768:**
  - **one primary:** "Prepare sale proposal";
  - **secondary:** "Request account information" and "Approve review pending terms" (body-colour text);
  - **danger:** "Reject account submission", last, in rose text;
  - **quiet:** both Refresh buttons (jade text, no fill).
- **Reject without a reason:** the error "Check the highlighted fields before continuing" appears, focus moves to the reason textarea, and no dialog opens.
- **Reject with a reason:** "Reject this account submission? The seller sees your reason." opens, with "Keep reviewing" as the primary and focus on the dialog heading. Escape closes it and returns focus to the Reject button (`r13/sub-reject-confirm-1440.png`).
- **390:** the phone lock is unchanged: no decision controls, only the two quiet Refresh buttons.

## Part 2 · Regressions on the touched surfaces

I covered:
- **Customer records:** all 16 of Maya's records (overview) at four widths, plus the orders list;
- **h1 audit:** 15 record routes at 1440 (reached by clicking from the list) and at 390;
- **CLS:** the L3 routes;
- **The submission review:** with its Reject confirm;
- **Finance:** the tab row;
- **The review form:** on `…0007/progress`;
- **The payment moment:** on 5304;
- **Keyboard:** the record tab row and the admin cards.

Results:
- no sideways scroll on any page;
- exactly one h1 everywhere;
- no step track that runs ahead of the order;
- every list and record total in champagne.

The titles keep their earlier look: for example, 32 px / 560 at 1440 and 20.8 px at 390 on the admin records. The long review title ("Review 730280b5-…", the full UUID) wraps to two lines at 390 without overflowing. `/account/sessions` and the signed-out redirect paint with no shift.

### New FAIL

| # | Prio | Where | What |
|---|---|---|---|
| N1 | P3 (not blocking) | Customer quoted order `…0002` (`869e825c`), Overview, "Current quote · revision 1", all widths | The quote's headline price **"USD 62.50" is jade** (`p.package-price`, `rgb(127, 235, 182)`, 25.6 px). |

**N1 · The quote price is in the action colour.**
- **Repro:** Maya on 5301, `/orders/869e825c-0de7-4000-8000-000000000002`, scroll to "Current quote · revision 1" (`r13/quote-0002-price-1440.png`).
- **What's wrong:** every other amount on the customer record, the list and the wallet is now champagne (L7). Jade is reserved for actions and selection. This is the one price the customer is asked to accept, and it reads as a link or a selected state.
- **Is it new?** It is probably older than build 15 (a legacy `.package-price` rule), but it sits on the record L7 was meant to unify, and I hadn't met this record in rounds 11–12.
- **Fix:** give the quote price the same money class or `data-tone="champagne"` as the record's "Accepted total". The value and source stay unchanged.
- **Acceptance:** computed colour `rgb(232, 201, 138)` at all four widths.
- **Also on this record:** two jade primaries, the status card's "Review price" and the quote section's "Accept quote". This is the same pattern L8 resolved on `…0012`. "Accept quote" is the decision, so it could stay the one primary and "Review price" could become secondary. Judge with N1.

### Notes (not failures)

1. **Admin route focus stays on `<body>`.**
   - **What I saw:** after a client-side navigation inside the admin app (list → record by click or Enter, and between ordinary pages such as Orders ↔ Calendar), focus stays on `<body>`. The storefront and booster apps move it to the h1, which carries `tabindex="-1"`.
   - **Cause:** `admin-app/root.tsx` mounts `AccountRouteFocus`, which focuses the first `main h1` as soon as one exists. The pending page header's h1 is then replaced, and focus falls back to the body.
   - **Status:** not an L4 regression. I raised the same thing in BT-02 (my note 4, "R-009, admin route focus"), and it was never changed. But round 13 asks whether route focus lands on the record h1, and in admin it doesn't. I'd fold it into the owner's screen-reader pass.
   - **Fix:** use the shared `RouteFocus` (with its `MutationObserver` re-check and settle timer) in the admin root, as the booster root does.
2. **Customer record document title.** The customer order record's h1 is the product title ("Mythic to Honor · 25-star climb · account play"), but the tab still reads "Order details — PLAYORA". L4 changed the document title only on the admin record. Using the same "<title> — PLAYORA" rule here would make the two agree.
3. **Short titles keep an empty second line on phones.** With the `2lh` reserve, a one-line title such as "Custom rank boost" at 390 leaves a 30 px empty line above the status row. This is the accepted trade for zero shift. Reserving only when the title is long (it's in the loader) would tighten it, but it isn't needed.
4. **The Reject confirm stacks its buttons at 1440.** "Keep reviewing" sits above "Reject account submission" in a narrow popover, while the review's confirm sets its two buttons side by side. The longer label explains it; a slightly wider dialog would keep one layout for every confirm.
5. **Full UUIDs in review titles.** The admin and customer review records title themselves "Review 730280b5-4e7a-4000-8000-000000000001". Now that this is the page's h1 (and wraps to two lines at 390), the 8-character ref used everywhere else ("Review 730280b5") would read better. This predates the round; it is copy, not layout.
6. **The support conversation h1 is 16 px.** The conversation subject is now the page's h1 but keeps its old 16 px look, smaller than the 20–24 px h2s on the same page. B's brief was to keep the look, and B did. Worth a glance in the copy and type review.
7. **Fixture artefacts seen and not failed:** the contract-generated "Order details" on `…0004` (brief 8's list) and the generic shop-order timeline wording.

## Verdict

All ten follow-ups are in and behave as specified at every width, by keyboard and under both reduced-motion settings:
- **L1:** 24 px, two lines;
- **L2:** an honest step track;
- **L3:** CLS ≤ 0.0053 on every listed route;
- **L4:** one visible h1;
- **L5:** no unseen moment behind the tab bar;
- **L6:** whole focus rings;
- **L7:** champagne totals;
- **L8:** one primary, Reject behind a confirm;
- **L9:** an unscrolled finance row;
- **L10:** primary first.

Nothing regressed on the touched surfaces. The one new FAIL is N1, a P3 colour slip on the quote price. It and the notes (admin route focus foremost) can go to the owner's final list without blocking.

**AGREE**
