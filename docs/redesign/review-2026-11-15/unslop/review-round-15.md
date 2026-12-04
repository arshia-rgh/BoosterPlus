# Unslop: implementation review, round 15 (build 18)

Scope, from `implementation/round-brief-15.md`:

- Part 1: S1–S8 against `round-14-fixes.md`;
- Part 2: regressions on the surfaces those fixes touch, including sign-out in all three apps.

An earlier start on this round was cut off before it was written up. Everything below was run fresh after the 17:20 Tehran restart, on build 18.

## How it was checked

- **Servers:** `unslop.localhost`: 5301, 5302, 5303 and 5304 all answered 200.
- **Sign-ins:** maya, owner and booster, through the review shortcut. Sign-out was done through the real UI.
- **Browser:** headless Chromium, with each cold load in a fresh context.
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024, and 390×844 (phone emulation, DPR 2).
- **Reduced motion:** the device setting and the Preferences setting (`playora.motion=reduce`), run on the finance and review paths at 1440 and 390.
- **Screenshots:** `screenshots/r15/`.

## Part 1

| Item | Verdict |
|---|---|
| S1 finance views open by click | **PASS** |
| S2 admin phone lock on order sections | **PASS** |
| S3 one jade primary per view | **FAIL, P3** |
| S4 review record header | **PASS** |
| S5 proposed wallet credit | **PASS** |
| S6 alerts date on one line | **FAIL, P3** |
| S7 seller price card money | **PASS** |
| S8 `/account` cold-load CLS | **PASS** |

### S1: PASS

- **View tabs:** at 1440 and 390, clicking each of the 10 view tabs lands at its clean `/admin/finance/<view>`. The tabs are Withdrawals, Deposits, Wallet activity, Refunds, Seller earnings, Booster earnings, Order payments, Wallet settings, Payment policy and Reconciliation.
  - Each time, the matching tab is `aria-current` and focus is on the h1.
  - No URL carries `?_routes`.
- **Back and Forward:** Back steps through the views in order (policy → wallet-settings), and Forward returns.
- **Rail:** from `/admin/orders`, with the Money group open, "Finance" lands at `/admin/finance` and "Refunds" at `/admin/finance/cases`.
- **Legacy link:** `/admin/finance?view=deposits` redirects to `/admin/finance/deposits` (`s1-finance-deposits-*.png`).
- **Reduced motion:** with both settings, clicking Refunds still lands at `/admin/finance/cases` with focus on the h1, and nothing animates.

### S2: PASS

All 59 routes of the seven named orders were checked (each record and every section link it offers): `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876`.

- **At 390:**
  - no visible input, textarea or select outside the message composers;
  - no decision button (Issue, Preview, Cancel, Mark, Resume, Save, Request clarification, Reject, Start, Change, Take over, Record and the rest);
  - no sideways scroll.
  - The notice card shows on the 9 sections that hold decisions, with the read-only summary (`s2-request-390.png`, `s2-fulfillment-390.png`).
  - Two matches were mine, not the product's: the "Request & decisions" tab and the "Accepted delivery and refund terms" disclosure.
- **At 768:** no notice card shows, and every control is still there: Prepare quote, Add quote line, Preview quote, Request clarification, Reject request, Cancel this unpaid order, Save progress, Start work, Resume work, Change booster, Take over delivery, Record completed delivery and Mark order failed.

### S3: FAIL, P3 (not blocking)

**What's fixed:**

- **"Reject request"** (`7d8c169a…?section=request`, 1440, 1024 and 768) is transparent with danger text.
  - With no explanation, Enter on it opens no dialog and moves focus to the textarea.
  - With an explanation, Enter opens "Reject this request? The customer sees your explanation.", with focus on the heading.
  - "Keep reviewing" is the jade button and "Reject request" is transparent.
  - Escape closes it and returns focus to Reject request (`s3-reject-confirm-1440.png`).
- **All seven Remove buttons** on the account listing editor (`5eed3820`) are transparent with danger text.

**What isn't:** the acceptance asks for "one jade primary per view on both screens", and neither screen has that yet.

- **Account listing editor**, 1440, 1024 and 768, the "Listing details" section: four or five jade fills.
  - "Add skin group" and "Mark skin details as not known", stacked one under the other (`s3-listing-skins-1440.png`).
  - "Add account characteristic".
  - "Continue to listing media".
  - "Save account listing".
  - The two add helpers and "Mark … not known" are row and state helpers. "Save account listing" is the one real primary.
  - "Mark skin details as not known" also sits 3 px left of "Add skin group" above it.
- **Admin order, Request & decisions:** the status banner's "Prepare quote" and the section's "Request clarification" are both jade on the same view (`s3-request-top-1440.png`).
  - L8 settled this pattern on `…0012`: the banner action is the page's one primary, and section buttons go secondary.
  - The fix list asked for Request clarification to stay primary, so the two now compete.

**Fix:**

- **Listing editor:**
  - make "Add skin group", "Mark skin details as not known" and "Add account characteristic" secondary, or quiet with a plus icon, the way rows are added elsewhere;
  - make "Continue to listing media" secondary;
  - leave "Save account listing" as the one fill.
- **Request & decisions:** pick one primary. Either the banner's "Prepare quote" goes secondary while this section is open, or "Request clarification" goes secondary and the banner leads, as on `…0012`.

### S4: PASS (closes my round-14 N1)

- **Admin `/admin/reviews/730280b5…`:**
  - one way back: the breadcrumb, or "← Reviews" on a phone;
  - then the "Admin workspace" eyebrow, the h1 "Review 730280b5" and the meta line with the full ID;
  - "Refresh review" is quiet (transparent, jade text) under it, at all four widths (`s4-review-5302-*.png`).
- **Customer `/reviews/730280b5…`:** "← Back to review list", then the h1, then a quiet Refresh.
- **Both:** the document title is "Review 730280b5 — PLAYORA", and nothing scrolls sideways.
- **Focus:** route focus lands on the h1 by keyboard, including under both reduced-motion settings.

### S5: PASS

On the payout section of all six admin submissions that show one, every "Proposed wallet credit" amount is `rgb(232, 201, 138)`, for example USD 35.50, 48.00, 24.99, 64.00, 125.00 and 89.99 (`s5-payout-1440.png`).

### S6: FAIL, P3 (not blocking)

- **Fixed:**
  - the date itself ("9 Nov, 08:26") no longer splits;
  - unnamed rows' references start flush at 0 px.
- **Not fixed:** the line break moved inside the label instead. At 390 the three named rows read "Nadia Petrova 5eed819a · Last" / "sent 9 Nov, 08:26" (also Tom Becker's and the second Nadia Petrova row). See `s6-alerts-390.png`.
  - The acceptance's intent, "the alerts card date stays on one line", isn't met for the reader, because "Last" is stranded at the end of the line.
- **Cause:** the no-break spaces join "sent" to the date, and the date's parts to each other, but not "Last" to "sent".
- **Fix:** a no-break space between "Last" and "sent" too, so "Last sent 9 Nov, 08:26" wraps as one unit after the "·".

### S7: PASS

On `/sell/14038786…0006` (Maya), at all four widths, the "Price and discount" card shows:

- "Buyer price USD 125.00" and "Your payout USD 89.99", both champagne;
- the discount-request amounts, which sit inside sentences ("Proposed buyer price: USD 35.50; your payout would be USD 35.50"), stay body colour as D1 allows (`s7-price-card-1440.png`).

### S8: PASS

`/account` cold-load CLS:

| Width | Loads | CLS each load |
|---|---|---|
| 1440 (DPR 2) | 10 | 0 |
| 1024 | 5 | 0 |
| 768 | 5 | 0 |
| 390 | 5 | 0 |

## Part 2: regressions

### Sign-out in all three apps

The fixture now returns 204.

- **Request and landing:** `POST …/logout` returns **204** in the storefront, admin and booster. Each lands on its own sign-in page ("Sign in to PLAYORA", "… Admin", "… Pro"), with no staff or customer chrome: no sidebar, no wallet chip and no account menu (`signout-*-1440.png`).
- **Phones:** Sign out sits in the account menu ("Account menu" → menuitem "Sign out") for customer and booster, and works the same at 390.
- **Back:** after navigating once (`/account` → `/orders`, `/admin/orders` → `/admin/calendar`, `/booster` → `/booster/orders`), signing out and pressing Back lands on the sign-in page again. No signed-in content or money shows.
- **Fixture state:** reports `customer`, `admin` and `booster` all `null` afterwards.
- **No error:** "The service is unavailable" no longer appears. The only "unavailable" text is "Google sign-in is unavailable right now", which is a fixture limit.

### Other touched surfaces: no regressions

- **Admin finance:** every view, the tabs, the rail, and Back and Forward (as S1).
- **Admin order record:** every section at 390 and 768 (as S2). 1440 and 1024 match 768 on the sections I opened.
- **Review records:** admin and customer (as S4).
- **Account listing editor:** the Remove buttons are as S3, and the Request confirm too.
- **Seller payout, the seller price card and admin alerts:** as S5–S7.
- **Customer `/account`:** as S8.

### Notes (not FAILs)

- **Quiet Refresh indent** (review records, 390): the quiet "Refresh review" keeps its button padding, so its label sits about 13 px in from the left edge of the meta line above it. A quiet button that starts a line could drop its inline padding, the way S6 did for the reference button.
- **Sign-in pages:** about 100 px of empty space sits between the email field and the terms checkbox. That is presumably the slot for the Google button, which the fixture doesn't configure. It predates this round; worth collapsing when Google is unavailable.
- **Fixture data:** "Ready Legend V to Mythic boost" under the payout and "6400 USD · bsc" style offer amounts are fixture artefacts.

## Verdict

S1, S2, S4, S5, S7 and S8 pass at four viewports, with keyboard and both reduced-motion settings. Sign-out is clean in all three apps, and money never moves.

Two P3 items don't fully meet their acceptance, and neither blocks:

- **S3:** extra jade fills on the listing editor, and two primaries on Request & decisions.
- **S6:** "Last" is stranded at the end of the line on named alert rows.

Neither is a false state, a money problem, a focus loss or a blocked task.

**AGREE**
