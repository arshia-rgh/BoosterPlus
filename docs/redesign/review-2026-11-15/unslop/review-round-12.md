# Unslop: implementation review, round 12 (build 14)

Scope, from `implementation/round-brief-12.md`:

- Part 1: J1–J7, K1–K8 and the coin items;
- Part 2: re-checks of my round-11 FAILs and notes, plus regressions wherever the fixes reached.

**Interruption.** The first attempt at this round stopped at the usage limit after reading the brief, before anything was checked. That attempt left a placeholder with no verdict. This file replaces it. Every check below was run fresh after the resume, on 21 November between 05:00 and 06:15 Tehran. Servers and fixtures had not been restarted since 03:20.

## How it was checked

- **Servers:** `unslop.localhost`: 5301, 5302, 5303 and 5304 all answered 200.
- **Sign-ins:** maya, owner and booster, through the review shortcut.
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024, and 390×844 (phone emulation, DPR 2).
- **Sweep, Static tier (headless):** 41 routes × 4 widths (164 cold loads, each in a fresh context).
  - Routes: storefront, customer records on 5301 and 5304, admin and booster.
  - Per load: sideways scroll, CLS, jade-filled buttons (selected tabs and the skip link excluded), "·" at a line start, h1s, raw keys and `undefined`/`NaN`, broken images, console errors.
  - The line-start "·" detector was checked first on a forced case: it catches a breaking space before "·" and passes a no-break space.
- **CLS re-measure:** each flagged route got three more cold loads per width.
- **Motion and coins, headless GPU (checks passed):**
  - Playwright Chromium with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`.
  - Renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`.
  - §10 checks on every run: visible; rAF 121–122 in 2 s; `document.timeline` +2,017 ms; a test IntersectionObserver fired at once; 2 coin canvases mounted and `ready`.
  - A first coin run without those flags fell to SwiftShader (software) and was thrown away. Nothing below comes from it.
- **Screenshots:** `screenshots/r12/` (198 files). The `sweep-*` files are the Static tier (headless).

## Part 1

| Item | Verdict |
|---|---|
| J1 false "choosing your booster" | **PASS** |
| J2 admin phone decision forms | **PASS** |
| J3 `/admin/alerts` at 390 | **PASS** |
| J4 `/admin/finance` CLS | **PASS** |
| J5 customer record CLS and phone h1 | **PASS** |
| J6 shop item price colour | **PASS** |
| J7 review actions | **PASS** |
| K1 line-start "·" | **PASS** |
| K2 admin phone cards | **PASS** |
| K3 admin record title | **PASS** (note) |
| K4 admin catalog, shop, record CLS | **PASS** |
| K5 shop delivery record CLS | **PASS** |
| K6 record tabs on phones | **PASS** |
| K7 shop delivery primaries and tiles | **PASS** |
| K8 phone h1 one token smaller | **FAIL, P3** (see N2) |
| Coin: unchanged endpoint during the other's turn | **PASS** |
| Coin: turn ends within 360 ms on its own clock | **PASS** |

### J1: PASS

- **Normal read:** on both 5301 and 5304, `…0004` at 1440 and 390 reads "Kairo is working on your order: 60%", with no "choosing your booster". The 8100 fixture fix is live.
- **Failed read:** the scenario `name=error&endpoint=/fulfillment&status=500` makes the work read fail.
  - The card reads "Progress can't load right now. Refresh the page, or try again in a moment."
  - It never says "choosing your booster".
  - Screenshots: `j1-failed-read-1440.png`, `j1-failed-read-390.png`.
- **B's note (no Refresh button):** accepted. The read retries on its own, and the sentence says what to do.

### J2: PASS

- **At 390:** the submission review and `/admin?view=audit` have:
  - 0 textareas, checkboxes, radios or selects outside search and filters;
  - no Approve, Reject, Resolve, Request or Prepare button;
  - no sideways scroll.
- **At 1024:** the forms are back: the reason field, 4 decision buttons, and 5 "Resolve recovery" forms.
- **Screenshots:** `j2-390-submission.png`, `j2-390-audit.png`, `j2-1024-*.png`.

### J3: PASS

- **Sideways scroll:** none at any width.
- **Cards at 390:** title, status dot and capitalised status ("Active", "Unsubscribed", "Suppressed"), an 8-character mono reference, and "Last sent …".
- **No full UUID** is in the visible text (`j3-alerts-390.png`).
- **B's note** (a reference, not a name): accepted, because the read has no name.

### J4: PASS

`/admin/finance` cold-load CLS is 0 at all four widths, three loads each (build 13: 0.29–0.39).

### J5 and K5: PASS

The records' cold-load CLS is 0 at four widths:

- `…0003`, `…0003/payment`, `…0004`, `…0006`, `…0009`, `…0010`, `…0011`, `…0001`, `…0012`, `…0016` on 5301;
- `…0007`, `…0005/payment`, `…0009/delivery`, `…0004` on 5304.

`…0003` was re-measured three times per width: 0 each time.

### J6: PASS

- The shop item "USD 1.10" is `rgb(232, 201, 138)` at 1440 and 390.
- That is the champagne the account and package summaries use (`j6-shop-item-390.png`).

### J7: PASS

On `…0007/progress` (5304), at all four widths:

- **Status card:** reads "Your order is finished. See the proof and your review.", with no action. "Leave a review" appears nowhere.
- **Review section:**
  - "Edit and resubmit my review" is the one jade primary;
  - "Withdraw my review" is an outline button with danger text (`rgb(255,143,128)` on transparent).
- **Confirm dialog** (opened from the keyboard):
  - it reads "Withdraw your review? It will no longer be shown.";
  - focus goes to the heading;
  - the safe choice, "Keep my review", is the jade button, and "Withdraw my review" stays danger-outline;
  - Escape closes it and returns focus to the trigger.
- **Screenshots:** `j7-review-actions-1440.png`, `j7-confirm-1440.png`, `j7-0007-top-390.png`.

### K1: PASS

- **Sweep:** 0 line-start "·" across 164 loads, including the 390 h1s, the orders list, the "Pay for" rows on `/account`, admin phone order cards, alerts cards and the shop delivery lines.
- **Example:** at 390 the long titles break as "Legend to Mythic ·" / "25-star climb ·" / "account play" (`sweep-390-5301-…000000000003_payment.png`).

### K2: PASS

At 390 the second line of each card reads "Maya Lestari c0ffee00 · Mythical Glory 60★ · 4 Legend skins · Mobile Legends". The product title is there and the kind is gone (`k2-admin-orders-390.png`).

### K3: PASS (note)

- **What shows:** the record shows "Mythic to Honor · 25-star climb · account play" as its title, and the reference moves to the meta line (`k3-admin-record-1440.png`).
- **The note:** that visible title is an `h2`. The page's only `h1` is a 1 px wide "Order 208636ff".
  - A screen-reader user hears the reference as the page heading, and sighted users see the product.
  - Make the visible title the `h1`, and drop or merge the hidden one.

### K4: PASS

Cold-load CLS is 0 at four widths for `/admin/catalog`, `/admin/shop` and the admin record `…0004`.

### K6: PASS

- **At 390:** the record tabs are one row (69 px tall, as at 1440), with `overflow-x: auto` (scroll width 552 against 358).
- **At 1440:** nothing scrolls.

### K7: PASS

On `…0009/delivery`:

- "View my authorized recipient details" and "View delivery proof in Messages" are outline buttons;
- the Order and Delivery tiles are gone;
- the only fills are the status card's "See delivery" and the selected "Delivery" tab (`k7-delivery-1440.png`).

### K8: FAIL, P3 (N2 below)

### Coins: PASS

Headless GPU (checks passed). Configurator at 1440 DPR 2: Epic → Legend attached, then goal Legend → Mythic. Three runs:

| Measure | Run 1 | Run 2 | Run 3 | Limit |
|---|---|---|---|---|
| Goal turn on its own clock (`__playoraMedallions.turns()`) | 344.1 ms, 22 frames | 343.6 ms | 344.5 ms | ≤ 360 ms |
| Unchanged ("current") endpoint copies during the turn | 0 | 0 | 0 | ≤ 1 |
| Largest gap between goal copies | 18 ms | 19 ms | 19 ms | 50 ms |
| Frames where the goal box wasn't `ready`, or a copy canvas was hidden | 0 of 49 | 0 | 0 | 0 |
| Copies at rest over 2 s after the turn | 0 | 0 | 0 | 0 |

- **How the copies were counted:** with my own `drawImage` counter on the copy canvases, independent of A's instrumentation.
- **Copy span:** the first copy came 38–51 ms after the click, and the copy span was 335–337 ms. That agrees with A's 346 ms on build 14.

## Part 2: re-checks

### My round-11 FAILs

| Round-11 FAIL | Now |
|---|---|
| 1. `/admin/finance` shift (P2) | Fixed: CLS 0 at four widths |
| 2. Review prompt and Withdraw primary (P2) | Fixed (J7) |
| 3. `/admin/alerts` sideways scroll (P3) | Fixed (J3) |
| 4. Line-start "·" (P3) | Fixed (K1) |
| 5. Admin catalog and shop shifts (P3) | Fixed: CLS 0 |

### My round-11 notes

- **Shop delivery primaries:** fixed (K7).
- **Booster chip and wallet:** unchanged. This is the fixture artefact noted before.
- **Selected tab as a jade pill:** unchanged. This is B's note, not judged.
- **`/admin` overview tile truncation:** unchanged since round 9 (`sweep-390-5302-_admin.png`).

### Reduced motion and keyboard

- **Headless GPU (checks passed),** on `/` and the configurator at four widths.
  - **Control run:** with motion allowed, home has 2 coin canvases at 1440 and 1024, and none at 768 or 390 (the Light tier, by design).
  - The one running animation is `header-edge`, a single-iteration, scroll-linked header line, not a loop.
- **Device `prefers-reduced-motion: reduce`, and the in-app "Reduce motion" setting (`playora.motion=reduce`):**
  - 0 canvases and 0 running animations at every width;
  - `html[data-motion="reduce"]`.
- **Order moments (5304):** both are inside their 24-hour window.
  - `…0007` sets `data-moment="completed"` and `…0005/payment` sets `data-moment="payment"` on the status banner, and each writes its played flag.
  - Money doesn't move: CLS 0 on both pages while the moment runs.
- **Keyboard on `…0007/progress`:** 45 Tab presses. Every stop showed a focus ring, and the order is logical: skip link, header, sidebar, record tabs, review actions, footer.

### New FAILs

#### N1 (P3): the admin submission review jumps on every load, and audit, customers and support shift a little

- **Repro:** owner, cold load of `/admin/submissions/6008cc5b-5b17-4000-8000-000000000002?section=overview`. J2 touched this route.
- **Measured** (three cold loads per width, identical each time):

  | Route | 1440 | 1024 | 768 | 390 |
  |---|---|---|---|---|
  | Submission review | 0.067 | 0.067 | **0.129** | 0 |
  | `/admin?view=audit` | 0.014 | 0 | 0.040 | 0 |
  | `/admin/customers` | 0.012 | 0.015 | 0.021 | 0 |
  | `/admin/support` | 0.009 | 0.008 | 0.046 | 0 |

- **Where the shifts come from:**
  - **Submission review:** at about 90 ms, three `button.compact` decision buttons are painted and then removed (44 px → 0), and a 358–456 px block moves down by about 320 px.
  - **Audit:** a paragraph and an h3 paint and then collapse. This is the same pattern J4 fixed on finance.
  - **Customers:** the data table grows from 303 px to its final height.
  - **Support at 768:** a 47 px disclosure paints and then collapses.
- **Why it matters:** the submission review is a decision screen. Its Approve and Reject buttons arrive after the page has already moved once. That is what round 11 objected to on finance, though smaller here.
- **Fix:**
  - Paint the decision area once, at its final position, with the K4 skeleton pattern.
  - Don't render the empty sections on audit or support before their reads answer.
  - Give the customers table its skeleton height.
  - Acceptance: ≤ 0.01 at four widths.
- **Screenshot:** `sweep-768-5302-_admin_submissions_6008cc5b_…_sect.png`.

#### N2 (P3): K8's smaller phone h1 never applies

- **Measured:** at 390 the order record h1 is 32 px, the same as at 1440. The boost titles still take three lines (110 px tall) inside a two-line reservation (`k8-h1-03-390.png`).
- **Cause:** in the same `@layer features`, the font sizes are decided by specificity.
  - B's rule `.page-heading h1:has(+ .page-heading-after)` (0,2,1) sets `font-size: var(--fs-h2)`.
  - It loses to `:is(.workspace-experience, .admin-app) .page-heading:not(.sign-in-panel *) h1` (0,3,1, `ui/workspace.css`), which sets the register-scoped `--fs-h1: 2rem`.
  - Only `min-block-size: 2lh` takes effect, and it computes at 32 px (73.6 px).
- **Effect:** CLS is still 0 because the text is there at first paint, so the reservation does nothing harmful. But the intended step to 24 px, about two lines, never happens.
- **Fix:** raise the K8 selector's specificity (for example, scope it under the same `:is(.workspace-experience …)` prefix), or set `--fs-h1` inside the phone query.

#### N3 (P3): the needs-information record has three jade primaries

- **Repro:** maya, `/orders/76234dd1-…000000000012` at any width.
- **What shows:** "Update your request" in the status card, then "Reorder with current catalog" and "Revise request" side by side under "Requested selections", all filled jade (`full-0012-1440.png`).
- **Why it matters:**
  - "Update your request" and "Revise request" seem to lead to the same task.
  - Reordering is a different, rarer choice.
  - This is the same hierarchy problem J7 and K7 fixed elsewhere.
- **Fix:** keep the status card's "Update your request" as the page's one primary. Make the two section buttons secondary, or drop "Revise request" if it repeats the card's action.

### Notes (not FAILs)

- **Submission review header** (desktop and tablet, `sweep-768-…sect.png`):
  - "Refresh submission" is a filled jade button beside the status pill, so a refresh carries more weight than the record's real next step, "Prepare sale proposal".
  - The identity line "Admin workspace · Account sale 6008cc5b · Awaiting review" repeats the h1 and pill directly above it.
  - "Refresh sale progress" sits about 7 px left of the "Prepare sale proposal" button above it.
  - The four decision buttons (including Reject) are all jade primaries.
- **Review section on `…0007`:**
  - "Review revision history" is a link set as plain white body text, beside the underlined jade "Published customer reviews".
  - The danger "Withdraw" sits above the primary "Edit and resubmit". Putting the primary first, or the two side by side with Withdraw last, would read better.
- **Shop delivery status card:** "See delivery" is a jade button that, on the Delivery tab, points at the section already open.
- **Status card on phones:** under "Latest update" (`…0003`, `…0007` at 390) about 50 px of empty space sits above the From/To cards. At 1440 the ladder fills that space.
- **Fixture:**
  - `/games/mobile-legends/packages/epic-to-legend` returns 404 on this fixture; that's my guessed slug, not a product defect.
  - "For quantity 0.5" on the shop item and "USD 64.00" on a USD 7.99 shop order's delivery line are fixture data.

## Verdict

All seven blocking items (J1–J7) pass on build 14, along with K1–K7 and both coin items, at four widths, with keyboard and both reduced-motion settings. My five round-11 FAILs are fixed.

What remains is P3:

- N1: smaller load shifts on four admin routes, one of them a decision screen;
- N2: K8's type step loses on specificity;
- N3: three primaries on the needs-information record;
- the notes.

None of these is a false state, a money problem or a blocked task, and all can follow.

**AGREE**
