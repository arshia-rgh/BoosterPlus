# Impeccable: review round 13 (the owner's follow-ups L1–L10, build 15)

22 November 2026, build 15. All checks ran after the parent restarted the servers at about 18:06 Tehran. The run started on 21 November and stopped at a usage limit before checking anything; `round-13-status.md` records that.

**Servers on `impeccable.localhost`:**
- 5301 storefront, 5302 admin and 5303 booster, on fixture 8100;
- 5304 moments storefront, on fixture 8101.

All answered (5302 `/` is a 404 by design).

**Sign-in:** `/api/v1/__review/signin` as maya, owner and booster, one fresh context per load.

**Browser:** Playwright Chromium 1.63, new headless mode.
- **L5 and motion runs** used `--use-angle=metal --enable-gpu --ignore-gpu-blocklist` and count as **headless GPU (checks passed)**:
  - renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
  - `visible`, rAF 122 in 2 s;
  - `document.timeline` +1,000 ms;
  - a test IntersectionObserver fired in 0 ms.

**Coverage:**
- **Sweep:** 39 routes at 1440 × 900 (DPR 2), 1024 × 768, 768 × 1024 and 390 × 844 (phone emulation), each with two cold loads, so 312 loads.
- **Per load:** CLS, h1 count and visibility, h1 size, document title, overflow and errors.
- **Targeted checks:** L1, L2, L5–L10. Keyboard order on the record tabs and admin cards. Route focus after client navigation on every L4 record type. The signed-out deep link (4 routes × 4 widths × 4 loads). Reduced motion with the device setting and with Preferences (`playora.motion = reduce`).

**Evidence:**
- Screenshots: `screenshots/r13/`.
- Scripts and data: `r13-evidence/` (`r13-sweep.mjs`, `sweep.json`, `r13-sweep.log`, `r13-items.mjs`, `r13-l5.mjs`, `r13-l9.mjs`, `r13-focus*.mjs`, `r13-rm*.mjs`, `r13-deep.mjs`, `r13-acct.mjs`).

**Result:**
- **Part 1:** all of L1–L10 PASS on what each item set out to fix.
- **Part 2:** one P2 blocks agreement. On every admin record, route focus never reaches the new h1 and ends on `<body>`, because the admin shell remounts on each navigation. The brief asks for "route focus lands on it" on each L4 record, and this fails for all eight admin record types. Booster and customer records pass. There are also two P3s.

---

## Part 1: L1–L10

| # | Item | Verdict |
|---|---|---|
| L1 | Phone order h1 is 24 px and two lines | **PASS** |
| L2 | Step track checks | **PASS** |
| L3 | Cold-load CLS ≤ 0.01 on the listed routes | **PASS** (one unreproduced 0.0147 on `/account`, see note) |
| L4 | Record title is the single h1; document title matches | **PASS** for the h1 and title. Route focus on admin records fails: Part 2, F1. |
| L5 | Payment moment above the phone tab bar | **PASS** |
| L6 | Focus in the phone record tabs and on admin cards | **PASS** |
| L7 | Champagne totals on the list and the record | **PASS** |
| L8 | One jade primary on `…0012` and the submission review | **PASS** |
| L9 | Finance tab row unscrolled on open | **PASS** |
| L10 | Review action order | **PASS** |

### L1: PASS
- **At 390:** the record h1 computes to **24 px** on all 16 of Maya's orders, inside a `min-block-size` of 55.2 px (`2lh`).
  - Long titles such as "Legend to Mythic · 25-star climb · account play" now take two lines, not three.
- **At 768 and 1440:** unchanged at 32 px.
- **CLS:** 0 on `…0003` and `…0004` at all widths.

### L2: PASS
Every step before the current one is checked, and nothing runs ahead of the real state (`data-state`, plus whether the check is displayed):

| Order | State | Track |
|---|---|---|
| `…0003` | awaiting payment | Ordered (current) ✓ · Paid · In progress · Done |
| `…0004` | in progress | Ordered ✓ · Paid ✓ · In progress (current) · Done |
| `…0006` | on hold | the same as `…0004` |
| `…0009` | shop, processing | the same as `…0004` |
| `…0007` | completed | Ordered ✓ · Paid ✓ · **In progress ✓** · Done ✓ (fixes my round-12 N6) |
| `…0008` | shop, completed | Ordered ✓ · Paid ✓ · In progress ✓ · Done ✓ |
| `…0010` | account, completed | Ordered ✓ · Paid ✓ · In progress ✓ · Done ✓ |
| `…0001`, `…0002`, `…0012` | custom, before acceptance | Requested (current) ✓, with the rest unchecked |
| `…0005` | custom, paid | Requested ✓ · Price accepted ✓ · Paid (current) ✓ · Done |
| `…0016` | custom, completed | all ✓ |

Cancelled, rejected and expired orders (`…0013`–`…0015`) have no track. That's B's design and is unit-tested. The fixture has no refunded order, so I relied on B's unit cases for that state.

### L3: PASS
- **Listed routes:** cold-load CLS is ≤ 0.01 on every one at four widths, two loads each. That covers:
  - `/account/sessions` and `/account`;
  - the two submission overviews;
  - `/admin/finance`, `/payouts`, `/cases` and `/withdrawals`;
  - `/admin/customers`, `/coupons` and `/team/boosters`;
  - `/admin/support` and the support thread;
  - `/admin/?view=audit`;
  - every record.
- **Largest values:** 0.0053 (admin support thread, 1440) and 0.0115 (admin account listing at 768, not on the L3 list; P3 F3 below).
- **Signed-out deep link:** `/orders`, `/account`, `/privacy` and `/reviews` → `/login` read 0.000–0.002 on every one of 64 loads.
- **Note:** `/account` at 1440 read **0.0147** once: three panels moved down 158 px at 111 ms. 16 more cold loads at 1440 and 1024 all read 0. It's recorded but unreproduced, and I don't count it against L3.

### L4: PASS (h1 and document title)
- **One h1 per record:** every record route has exactly one h1, visible, with `tabindex="-1"`, at 1440 and 390:
  - admin: order (`…0004`, `…0011`), account listing, shop product, news article, both submissions, review, discount, support conversation;
  - booster: assignment;
  - customer: review, support conversation, submission.
- **No hidden second h1:** the hidden "Order 208636ff" box is gone.
- **Document title:**
  - `…0011` reads "Mythical Glory 60★ · 4 Legend skins — PLAYORA";
  - `…0004` reads "Mythic to Honor · 25-star climb · account play — PLAYORA";
  - other records keep their route fallback ("Account listing — PLAYORA", "Moderate purchase review — PLAYORA").
- **Look:** the titles look as they did in round 12 (same size and weight in the screenshots).
- **Route focus:** passes on booster and customer records and fails on admin. That's F1 below.

### L5: PASS (headless GPU, checks passed)
Run on 5304 `…0005/payment`.

At 390 × 844:
- **On load:** the Paid step sits at y = 815–852, under the fixed tab bar (top y = 779).
- **After 2.5 s, without scrolling:** `data-moment-seen` absent, no `playora.moment.*` key.
- **Scrolled to mid-screen** (step at y = 422): seen, the fill plays, and exactly one flag key is written.

At 1440 (no fixed bar):
- the step is at y = 765 inside the 900 px view and plays on load, as before.

### L6: PASS
- **Customer record tabs:** at 390, tabbing through all five on `…0003` and `…0004` keeps every ring (2 px, offset 3 px) inside the row and the screen, with at least 3 px to spare. "Progress & sessions" now scrolls fully into view when focused.
  - Captures: `l6-tab-1…5-*.png`.
- **Admin phone cards:** the ring sits clear of the first glyph, with a visible gap (`l6-admin-card-focus-390.png`).

### L7: PASS
- **List:** totals are `rgb(232, 201, 138)` ("USD 283.50", "USD 7.99", "USD 20.00"…).
- **Record:** every "Accepted total" (`…0003`–`…0016`) is `rgb(232, 201, 138)`.
- **Values:** unchanged.

### L8: PASS
- **`…0012`:**
  - one jade primary, "Update your request";
  - "Reorder with current catalog" and "Revise request" are secondary.
  - B's note: both lead to different tasks, so keeping both is right.
- **Submission review at 1440, 1024 and 768:**
  - one primary, "Prepare sale proposal";
  - "Request account information" and "Approve review pending terms" are secondary;
  - "Reject account submission" is secondary with danger text (`rgb(255, 143, 128)`), last;
  - both Refresh actions are quiet text buttons.
- **Reject confirm** (`l8-reject-confirm-1440.png`):
  - with an empty reason it doesn't open; the textarea is marked invalid and focused, with "Use 1–2,000 characters";
  - with a reason it opens "Reject this account submission? The seller sees your reason.", with "Keep reviewing" as the primary and focus on the dialog title;
  - Escape closes it and returns focus to the Reject button;
  - I didn't confirm, so nothing was sent.
- **Phones:** the decision controls stay hidden.

### L9: PASS
Measured on `nav.admin-view-nav`, the finance tab row (`l9-finance-*.png`):

| Width | Row | Current tab "Order payments" |
|---|---|---|
| 1440 | `scrollLeft` 0, "Withdrawals" fully shown | in view; 15 px of overflow with an end fade |
| 1280 | `scrollLeft` 0 | in view; end fade |
| 1024 | scrolled 317 px | was off-screen, now in view; fades at both edges, so the cut tabs read as scrollable |
| 768 | scrolled 349 px | the same |
| 390 | scrolled 498 px | the same |

### L10: PASS (B's reading accepted)
- **At 390:** "Edit and resubmit my review" (jade) is above "Withdraw my review" (outlined, danger text).
- **At 768 and 1440:** one row, Edit at x 44/324 and Withdraw at x 303/583.
- **Tab order:** Edit, then Withdraw.
- **B's note:** the primary goes first, matching the confirm dialog and the reading order, which meets the intent better than the fix list's "on the right".
- **Withdraw:** still opens its confirm ("Withdraw your review?", focused).

---

## Part 2: regressions on the touched surfaces

### F1 · P2 (BLOCKS): on admin, route focus never reaches the page's h1; it lands on `<body>`

**Repro:**
- 5302 as owner, 1440 or 390.
- From any admin list, open a record by mouse or by Enter on the link. Examples:
  - `/admin/orders` → `…0011`;
  - `/admin/reviews` → `730280b5…`;
  - `/admin/submissions` → `6008cc5b…`.
- Then read `document.activeElement`.

**Observed:**
- It's `BODY` on **all eight admin record types**: order, account listing, shop product, news article, submission, review, discount, support conversation.
- The same happens moving between admin lists (`/admin/orders` → Messages).
- The booster assignment and customer review, support, order and submission records do focus their h1 as intended.

**Cause, traced with focus events and a MutationObserver** (`r13-focus2.mjs`, `r13-focus4.mjs`):
1. `RouteFocus` focuses the route h1 ("Order fa29eecc", "Moderate purchase review"…) about 60 ms after the click.
2. 4 ms later the whole `div.admin-body` that contains it is **removed and remounted**, so the focused h1 is detached and focus falls to the body.
3. `RouteFocus` doesn't retry, and `useOwnPageHeading`'s hand-off only works while focus is still on the old h1.
4. In `admin/shell.tsx`, `if (!authorized)` renders a different `admin-entry > admin-body` tree, so a momentary unauthorised render on each navigation, while the session is re-read, remounts the shell.

**Why it blocks:**
- The brief asks that route focus land on each record's h1. L4 kept `tabindex="-1"` for exactly that.
- A keyboard or screen-reader user who opens any admin record hears nothing, and their next Tab restarts at "Skip to content".
- The same remount also resets anything held in the admin body on every navigation.

**Not established:** whether it predates build 15. `ui/route-focus.tsx` is unchanged, and I hadn't tested admin navigation focus in earlier rounds.

**Fix (smallest first):**
1. Keep the admin shell mounted across navigations. Derive `authorized` from the last known session while a re-read is pending, as the storefront frame already does, rather than rendering the `admin-entry` tree.
2. Or make `RouteFocus` recover. If the element it focused is disconnected within its settle window, focus the current `main h1` again.

Option 1 also removes the remount.

**Acceptance:** after opening each of the eight admin record types and one admin list from the sidebar, `document.activeElement` is the visible h1, at 1440 and 390.

### F2 · P3: the admin account listing shifts 0.0115 at 768
- **Repro:** `/admin/accounts/5eed3820…?section=details`, cold load at 768, both loads.
- **What moves:** two blocks move down 72 px at about 93 ms.
- **Status:** not on L3's list, but it's an L4 record, and the other three widths read ≤ 0.01.
- **Fix:** reserve that section's height, as L3 did for the other records.

### F3 · P3: review records use the full UUID as their title
- **Where:** admin and customer `/reviews/730280b5…`, h1 "Review 730280b5-4e7a-4000-8000-000000000001".
- **Why it reads badly:** the other records use an 8-character reference ("Account sale 6008cc5b", "Assignment 208636ff"). It doesn't overflow at 390.
- **Status:** the look is unchanged from build 14 (B's title-look check), so it's not a regression. It's more visible now that it's the page's h1.
- **Fix:** use the 8-character reference, keeping the full ID in the meta line, like the other records.

### Re-checked with no issue
- **Customer order record at four widths:** title, step track, tabs, money colour, the "Progress can't load" state from round 12 and the review section.
- **Orders list:** champagne totals and no line-start "·".
- **Submission review at 1440, 1024 and 768:** one primary and the Reject confirm. Phones show no decision controls.
- **Admin finance and the other L3 routes:** 0 CLS, no overflow, no errors.
- **`/account/sessions`:** 0 CLS at four widths.
- **Signed-out deep links:** land on `/login` ("Sign in to PLAYORA") with no footer jump.
- **Review form on `…0007/progress`:** order and confirm as in L10.
- **Payment moment on 5304:** L5.
- **Sweep-wide:** no console or HTTP errors and no sideways overflow across all 312 loads.
- **Money rule:** every total checked comes from the order read and is static. No moment or animation sits on an amount.

### Notes (not FAILs)
- **Reduced motion:**
  - device setting: under `reduce`, the moment tokens are `--dur-value: .01ms`, so the payment and completed moments are instant;
  - Preferences setting: `data-motion="reduce"` behaves the same;
  - both: no canvas on either moment page;
  - why I mention it: a sampler catches the 0.01 ms animation as "running" for a single frame, so that isn't motion.
- **`/account` 0.0147:** the one-off load under L3.
- **Carried owner items:** booster and admin "Custom rank boost" for packages; the device and screen-reader pass; natural trackpad scrolling.

---

**OBJECT**: blocking on F1 (P2). On all eight admin record types, and on admin list-to-list navigation, route focus lands on the h1 and is then lost to `<body>` when `.admin-body` remounts, so L4's "route focus lands on it" fails for staff. L1–L10 otherwise pass. F2 and F3 are P3 and don't block.
