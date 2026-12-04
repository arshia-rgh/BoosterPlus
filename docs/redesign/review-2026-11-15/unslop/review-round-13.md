# Unslop: implementation review, round 13 (build 15)

Scope, from `implementation/round-brief-13.md`:

- Part 1: L1–L10 against `round-12-fixes.md`;
- Part 2: regressions on the surfaces those fixes touched.

## How it was checked

- **Servers and sign-ins:**
  - `unslop.localhost`: 5301, 5302, 5303 and 5304 all answered 200.
  - The fixtures and apps were restarted on 22 November at about 18:06 Tehran, so I signed in again as maya, owner and booster.
  - The checks ran after that restart.
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024, and 390×844 (phone emulation, DPR 2).
- **Layout, focus, h1 and CLS checks** ran in headless Chromium. Each cold load used a fresh context.
- **L5 and reduced motion ran headless GPU (checks passed)** with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`.
  - Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.
  - On every run: visible; rAF 122 in 2 s; `document.timeline` +2,017 ms; a test IntersectionObserver fired.
- **h1 audit:** B's `R12-B/scripts/h1-audit.mjs`, run unchanged against my hostname (import path only), over every admin and booster route plus four customer records.
- **Route focus:** keyboard Enter on a list link, then `focusin` events and `document.activeElement` traced for 2.5 s.
- **Screenshots:** `screenshots/r13/`.

## Part 1

| Item | Verdict |
|---|---|
| L1 phone order h1 | **PASS** |
| L2 step track checks | **PASS** |
| L3 cold-load CLS | **PASS** |
| L4 record title as the single h1 | **FAIL, P2** (route focus; see R1) |
| L5 payment moment above the tab bar | **PASS** |
| L6 focus in phone tabs and admin cards | **PASS** |
| L7 champagne totals | **PASS** |
| L8 one jade primary | **PASS** |
| L9 finance tab row | **PASS** |
| L10 review action order | **PASS** |

### L1: PASS

- **At 390:** `…0003` and `…0004` compute 24 px (line height 27.6 px). Each takes two lines, 55 px, inside the 55.2 px `2lh` reserve (`l1-h1-03-390.png`).
- **At 768, 1024 and 1440:** 32 px on one line, unchanged.
- **CLS on both:** 0 at four widths.

### L2: PASS

Read from `ol.order-steps` (✓ = `.order-step-check`, * = current), at 1440 and 390:

| Order | Track |
|---|---|
| `…0007` done (package) | ✓Ordered ✓Paid ✓In progress ✓Done* |
| `…0004` in progress | ✓Ordered ✓Paid · In progress* · Done |
| `…0006` on hold | ✓Ordered ✓Paid · In progress* · Done |
| `…0003` unpaid | ✓Ordered* · Paid · In progress · Done |
| `…0005` paid custom | ✓Requested ✓Price accepted ✓Paid* · Done |
| `…0016` done custom | all four ✓ |
| `…0001`, `…0002`, `…0012` | ✓Requested* only |
| `…0014` cancelled, `…0013` rejected | no track |

No step claims more than the order's state.

### L3: PASS

Two cold loads per width (four for signed-out). Every listed route stays ≤ 0.01 at 1440, 1024, 768 and 390.

- **0 everywhere:**
  - both submission reviews;
  - `/admin/finance` and its `/payouts`, `/cases` and `/withdrawals`;
  - `/admin/reviews/:id`, `/admin/customers`, `/admin/coupons`, `/admin/team/boosters` and `/admin/?view=audit`;
  - the admin order record, catalog and `/admin/shop` (≤ 0.0002);
  - `/account/sessions`, `/account`, `/orders`, the customer records `…0003`, `…0004` and `…0012`, `…0007/progress` and `…0005/payment`.
- **Not quite 0, all within the limit:**
  - `/admin/support/:id`: 0.0053 at 1440;
  - `/admin/support`: ≤ 0.0009;
  - customer `/support/:id`: ≤ 0.0088 at 1440;
  - signed-out deep links (`/orders/…0003`, `/account`, `/orders` → sign-in): ≤ 0.0025.
- Round 12's N1 values (0.067/0.129 on the submission review, 0.014–0.046 elsewhere) are gone.

### L4: FAIL, P2 (R1)

- **h1 count and look: pass.**
  - The h1 audit passes on every route: exactly one visible h1 each.
  - The record title is now the h1: "Mythical Glory 60★ · 4 Legend skins", "Account sale 6008cc5b", "Account listing 5eed3820", "Product 5eed7dc7", "Article 5eed8606", "Season 38 launch", "Review 730280b5…", the conversation subject and "Assignment 208636ff".
  - The admin order's document title reads "Mythical Glory 60★ · 4 Legend skins — PLAYORA".
  - No page scrolls sideways at 390.
- **Route focus, the brief's third check: fails on every admin record.** See R1.

### L5: PASS

Headless GPU (checks passed), 5304, `…0005/payment`, with moment flags cleared:

| Case | Result |
|---|---|
| 390, step at y 815–852 under the bar (top 779) | No play, and no `playora.moment.*` flag after 2.5 s (`l5-behind-bar-390.png`) |
| 390, step scrolled to y 422 | `order-moment-fill` runs. The flag is written once, at about 300 ms. |
| 390, scrolled away and back | Still one flag |
| 1440 | Plays on load, as before |
| 390 with device reduced motion, or the "Reduce motion" setting | Nothing plays behind the bar. Mid-screen, the flag is written at once (motion tokens are instant), with no visible motion. |

Money doesn't move: CLS 0 on `…0005/payment` at four widths.

### L6: PASS

- **Phone record tabs:** at 390 on `…0003`, `…0004` and `…0007/progress`, I tabbed through all five tabs.
  - Every 2 px ring (offset 3 px) sits inside the row (8–382) and the viewport.
  - "Progress & sessions" (ring 192–379) and "Help" (307–379) scroll fully into view.
  - The page never scrolls sideways (`l6-03-*.png`).
- **Admin phone card:** the focus ring wraps the whole card, with about 8 px clear of the first glyph (`l6-admin-card-390.png`).

### L7: PASS

- **Customer `/orders`:** at 1440 and 390, every total ("USD 283.50", "USD 7.99", "USD 20.00", "USD 62.50", "USD 48.00") is `rgb(232, 201, 138)`.
- **Record:** the "Accepted total" on `…0011` is the same colour.

### L8: PASS

- **`…0012`, at four widths:** one primary, "Update your request". The two request buttons are secondary. B's note, keeping both because they lead to different tasks, is accepted.
- **Submission review, at 1440, 1024 and 768:**
  - one primary, "Prepare sale proposal";
  - Request and Approve are outline;
  - Reject is outline with danger text, last;
  - both Refresh actions are quiet text buttons (`l8-submission-768.png`).
- **Reject with an empty reason:** no dialog. The field error shows and focus moves to the textarea.
- **Reject with a reason:** an alert dialog reads "Reject this account submission? The seller sees your reason."
  - Focus goes to the dialog heading.
  - "Keep reviewing" is the jade button, and "Reject account submission" is in danger text.
  - Escape closes it, focus returns to the trigger, and the state stays "Awaiting review" (`l8-reject-confirm-1440.png`).

### L9: PASS

- **1440:** `scrollLeft` 0; the current "Order payments" tab is visible, the first tab is uncut, and the end fade is marked (`data-more-end`).
- **1024, 768 and 390:** the current tab sits off-screen unscrolled, so the row scrolls just enough to show it, with fades marked at both ends (`l9-finance-*.png`).

### L10: PASS

- **From 768:** "Edit and resubmit my review" (jade) is first, with "Withdraw my review" to its right on the same line.
- **At 390:** Edit sits above Withdraw (`l10-review-*.png`).
- **B's note (primary first, on the left):** accepted. It matches the confirm dialog, and the reading order and Tab order agree.

## Part 2: regressions and anything new

### R1 (P2): opening an admin record drops keyboard focus to `<body>`

- **Repro:** owner, 1440 or 390.
  - Open `/admin/orders`, focus "Order fa29eecc" and press Enter.
  - Then check `document.activeElement` 2.5 s later.
- **What happens:**
  - About 80 ms after Enter, route focus moves to the route's placeholder h1 "Order fa29eecc".
  - The record then loads, and its title replaces that h1.
  - Focus is not handed over, so it falls to `<body>`.
- **Where it happens:** the same on every admin record I reached by keyboard. The placeholder h1 named in each pair is where focus first lands:

  | Record | Placeholder h1 → focus |
  |---|---|
  | order | "Order fa29eecc" → body |
  | news | "Article editor" → body |
  | review | "Moderate purchase review" → body |
  | submission | "Review account submission" → body |
  | discount | "Discount" → body |
  | conversation | "Manage conversation" → body |
  | account listing | "Account listing" → body |
  | shop product | "Shop product editor" → body |

- **Where it works:** the same flow hands focus over correctly on the customer and booster records.
  - Booster `/booster/orders/…0004`: "Assigned order" → "Assignment 208636ff".
  - Customer `/reviews/…`: "Purchase review history" → "Review 730280b5…".
  - Customer `/support/…`: focus lands on the h1.
  - Customer `/orders/…`: focus lands on the h1.
- **Not tested:** the seller discount request (`/admin/discounts/requests/:id`); I found no link to one on this fixture.
- **Why it's a regression:** on build 14 the old h1 stayed in the DOM (hidden), so focus stayed inside the record. L4's spec keeps `tabindex="-1"` "for route focus", and the brief asks that route focus land on the new h1.
- **Who it hurts:**
  - A keyboard user's next Tab now starts again at the skip link and header.
  - A screen reader announces nothing for the new page.
  - This hits staff on every record they open from a list.
- **Fix:** in `useOwnPageHeading` (`ui/page-header.tsx`), note route focus on the page heading before it unmounts, and move focus to the record title when that title mounts.
  - The check has to treat focus as handed over if it was on the old h1, or is on `<body>` because that h1 just went.
  - The booster record shows the hand-off working.
  - Add a test where the record's read resolves after route focus has already landed.

### Other touched surfaces: no regressions

- **Customer order record and tabs at four widths:** h1, track, tabs and CLS as above.
- **Orders list:** champagne totals, and no "·" at a line start.
- **Admin submission review:** layout, the single primary and the Reject confirm.
- **Finance and the other L3 routes:** as above.
- **Sign-out deep link:** goes to sign-in, with the footer steady.
- **Review form on `…0007/progress`:** as L10.
- **Payment moment on 5304:** as L5.
- **Record titles:** sizes are unchanged from build 14 (for example admin review and news 20 px, order 32 px). B's title-look diff agrees.

### Notes (not FAILs)

- **Submission review "Review actions" (768):** the wrapped "Reject account submission" row starts about 8 px right of "Request account information" above it (x 121 against 113).
- **Record title sizes still vary:** order, submission, listing and product titles are 32 px; review and news are 20 px; the support conversation is 16 px.
  - This predates L4 and B kept it deliberately.
  - It's worth one size for record titles later.
- **Customer order document title:** still "Order details — PLAYORA" while the h1 is the product title. L4 covered the admin record only. The same "<title> — PLAYORA" rule would help here.
- **Admin review h1:** shows the full 36-character UUID ("Review 730280b5-4e7a-4000-8000-000000000001"). It wraps safely at 390, but an 8-character ref would match the other records.

## Verdict

L1–L3 and L5–L10 pass at four viewports, with keyboard and both reduced-motion settings, and money never moves.

One FAIL blocks: **R1 (P2)**. L4's new admin record h1 doesn't take route focus, so opening any admin record drops keyboard focus to `<body>`. Booster and customer records do this correctly. With R1 fixed and confirmed, I would AGREE.

**OBJECT**
