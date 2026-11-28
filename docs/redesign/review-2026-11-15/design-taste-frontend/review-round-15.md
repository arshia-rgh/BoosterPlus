# design-taste-frontend · Review round 15, build 18: S1–S8 and regressions (23 November 2026)

**What I checked:** build 18 against `implementation/round-brief-15.md` and `round-14-fixes.md` (S1–S8), with:
- `R15-B-notes.md` and `R15-B.md`;
- the "Don't fail" lists of briefs 8–14.

I didn't read the other reviewers' round-15 files.

**Servers:** all six answered (HTTP 200) after the 17:20 Tehran restart, still on build 18: 5301, 5302, 5303 and 5304 on `taste.localhost`, and fixtures 8100 and 8101. I signed in fresh as Maya, owner and Kairo. Sign-out returns 204.

**Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844. At 390 I used phone emulation (touch and mobile user agent). Keyboard checks used Enter and Escape on the changed controls. Nothing in S1–S8 animates; reduced motion was last confirmed in round 14 on admin navigation.

**Method:** headless Chromium DOM, computed-style, `document.activeElement` and PerformanceObserver measurements.

**Evidence:**
- scripts: `measurements/r15-*.mjs`;
- raw output: `r15/*.json`;
- screenshots: `r15/`.

## Part 1 · S1–S8

| # | Verdict | Evidence |
|---|---|---|
| **S1** finance views by click | **PASS** | See *S1 detail* below. |
| **S2** order sections locked at 390 | **PASS** (to its acceptance; see T1) | See *S2 detail* below. |
| **S3** one jade primary; Reject behind a confirm | **FAIL** (P3, not blocking) | See *S3 detail* below. |
| **S4** review record header | **PASS** | See *S4 detail* below. |
| **S5** "Proposed wallet credit" champagne | **PASS** | On the admin seller payout section (`003b7fd3`), "USD 125.00", "USD 48.00" and "USD 24.99" are `rgb(232, 201, 138)` at all four widths. |
| **S6** alerts date at 390 | **PASS** (note 2) | Every card's date reads whole ("9 Nov, 08:26"). Unnamed rows (`5eedac7d`, `5eed438f`) start flush with the card text, with no leading gap (`r15/crop-s6b-390.png`). |
| **S7** seller price card money | **PASS** | On `/sell/14038786…0006` Overview, "Price and discount": Buyer price "USD 125.00" and Your payout "USD 89.99" are both champagne at all four widths. The discount lines ("15% off until 23 Nov…", "40% off until it sells…") are sentences in body colour, as D1 allows. |
| **S8** `/account` CLS | **PASS** | 12 cold loads at 1440 (DPR 2): all **0**. 6 each at 1024, 768 and 390: all 0. |

### S1 detail

- **View tabs, at 1440 and 390:** every one of the ten tabs, clicked from `/admin/finance`, lands at its clean URL and marks itself current. The tabs are Withdrawals, Deposits, Wallet activity, Refunds (`/cases`), Seller earnings (`/payouts`), Booster earnings, Order payments, Wallet settings, Payment policy and Reconciliation.
- **The rail's Money group:** "Finance" lands at `/admin/finance` (Order payments), and "Refunds" at `/admin/finance/cases`.
- **History:** Back and Forward step between views correctly.
- **The legacy URL:** `/admin/finance?view=deposits` redirects to `/admin/finance/deposits`.
- **Load:** cold-load CLS on `/cases` and `/payouts` is 0 at all widths.

### S2 detail

- **The named orders at 390:** every section of all 24 orders in the list (197 pages) has no editable field and no decision button on page load. That covers the seven named orders: `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876`.
- **What I checked for:** an extended verb list (Issue, Preview, Cancel, Mark, Resume, Save, Set, Change, Start, Take, Record and more) plus any field.
- **What's left:** the only remaining matches are the "Refund history · N records" and "Refund proposal terms" disclosure triggers, which are not decisions.
- **768 and 1440 are unchanged:** the quote editor, "Request clarification / Reject request / Cancel this unpaid order", "Save progress / Change booster", "Start work", "Resume work" and "Take over delivery / Record completed delivery / Mark order failed" all still show (`r15/lock.json`).
- **What it doesn't cover:** editors that open behind an in-page toggle (T1).

### S3 detail

What passes:
- **Reject request** on "Request & decisions" is now a danger secondary (transparent, rose text).
- **The Reject request confirm, by keyboard:**
  - without an explanation, Enter keeps the dialog closed and moves focus to the explanation field;
  - with one, it opens "Reject this request? The customer sees your explanation.", with **Keep reviewing** (jade) and "Reject request" (secondary), and focus on the heading;
  - Escape closes it and returns focus to Reject request (`r15/s3-reject-confirm-1440.png`).
- **All seven Remove buttons** on the account listing editor are danger secondaries.

What fails is the acceptance's "**one jade primary per view on both screens**":
- **The account listing editor** (`5eed3820`, 768–1440) still has **five** jade-filled buttons: "Add skin group", "Mark skin details as not known", "Add account characteristic", "Continue to listing media" and "Save account listing".
- **"Request & decisions"** shows two: the status banner's "Prepare quote" and the section's "Request clarification".

**Fix:**
- In the editor, keep "Save account listing" as the one primary. Make the Add and Mark buttons secondary, and "Continue to listing media" quiet or secondary.
- On the request section, follow L8: either the banner's action or the section's decision is primary, not both.

**Why it doesn't block:** the destructive half of my Q2, the reason for the item, is fixed.

### S4 detail

- **Admin `/admin/reviews/730280b5…`:**
  - the breadcrumb is the only way back ("Reviews"; on a phone, "← Reviews");
  - then the eyebrow "Admin workspace", the h1 "Review 730280b5" and a quiet Refresh in the status row.
- **Customer `/reviews/730280b5…`:** "← Back to review list", then "My account", the h1 and a quiet Refresh.
- **Focus and titles:** route focus by Enter lands on the h1 at 1440 and 390 in both apps. The document title stays "Review 730280b5 — PLAYORA".

## Part 2 · Regressions and new findings

**Sign-out, now that the fixture returns 204** (1440 and 390):
- In all three apps, Sign out POSTs `logout` (204) and lands on its own sign-in page (`/admin/login`, `/login`, `/booster/login`, each with `returnTo`). No rail, account navigation, staff or customer name, or wallet chip remains.
- **Back:** after two in-app pages, Back returns to each earlier protected URL, which redirects to sign-in again, with no chrome and no data.
- One caveat: if the fixture's `/__review/signin` URL is in the history, Back lands on it and it signs you in again. That is the fixture's shortcut, not the product.

**Cold-load CLS** at four widths:
- 0 on the account listing editor, the admin seller payout section, the seller price card, admin alerts, `/account`, the admin review and finance `/cases` and `/payouts`;
- 0 on the request, quote and fulfillment sections of the admin order record;
- 0.009 at most on the customer review (1024).

The one exception is U1 below. Nothing scrolls sideways.

### FAILs

| # | Prio | Where | What |
|---|---|---|---|
| T1 | **P2 (blocks)** | Admin, below 768: editors that open from an in-page toggle | Case decisions, refund proposals, booster pay changes and seller offer terms can still be made on a phone. |
| S3 | P3 | Account listing editor; order "Request & decisions" | More than one jade primary (Part 1). |
| U1 | P3 | Admin order `1b7f17f9` (cancelled), "Payment & cases", 768–1440 | Cold-load CLS 0.030 / 0.046 / 0.075. |
| U2 | P3 | Admin alerts cards, 390 | "Last sent" splits across lines. |

**T1 · The phone lock misses editors behind in-page toggles.**

- **What it is:** S2 locked every control that shows on page load. But several staff decisions sit behind a button that expands a panel in place, and those panels are not locked.
- **Repro:** owner on 5302 at 390×844. Each was opened by clicking its visible trigger (`r15/toggles.json`, `r15/togglesweep.json`):

  | Where | Trigger | What becomes live |
  |---|---|---|
  | Order `1b7f17f9` (cancelled) and `60860a64` (completed), `?section=payment` | **Open case** | "Message to the customer", "Staff note", a **Decision** select, **Send reply** and **Send decision** (`r15/opencase-decision-390.png`) |
  | Same section | **Propose another refund** | "Refund source receipt", "**Exact refund amount**", "Refund proposal terms" and a jade **Propose refund** (`r15/toggle-propose_refund_order_1b7f17f9_-390.png`) |
  | Booster pay record `/admin/finance/booster-earnings/5eed1405…`, reached from the order's "Set final pay" link | **Change pay offer** | "**New pay (USD)**", work and pay terms, "Why (the booster sees this)", staff note and **Change pay offer** (`r15/toggle-booster_pay_record-390.png`) |
  | Submission `e6aeee9b`, `?section=agreement` | **Compare offer amounts and timing** | The whole seller-offer editor: arrangement, "**Agreed account base price (USD)**", proceeds basis, fees, handover, dispute and withdrawal terms, payout hours and expiry, plus **Use approved consignment terms** and **Propose exact seller terms** (`r15/offer-compare-390.png`) |
  | Every order's `?section=messages` and `/admin/support/:id` | **Details & actions** | "Save conversation status" and "Save assignment" (lower stakes: conversation triage, not money) |

- **The same toggles at 1440** open the same editors, as they should.
- **Why it blocks:** R-088 again ("below 768 the admin is for reading"), and these are the money-setting decisions:
  - a refund amount;
  - a booster's pay;
  - a seller's agreed price and payout terms;
  - a case decision that can close a dispute.

  It is the same class as H1, J2 and Q1/S2.
- **Why the check passes:** it scans only what is visible on page load. Expanded panels, `aria-expanded` disclosures and in-place forms behind "Open case", "Propose another refund", "Change pay offer" and "Compare offer amounts" are never opened.
- **Is it new?** These editors predate build 18. S2 locked the page-load layer correctly; this is the next layer down.
- **Fix:**
  - Mark these editors as `data-edit-entry`: the case reply and decision form, the refund proposal form, the booster pay change form and the seller offer editor. Below 768, show the phone note with their read-only state (case state and last decision, refund status and amount, current pay, current offer).
  - Decide whether conversation status and assignment stay usable on phones, as conversations do, and record it.
  - In `check-admin-phone-lock.mjs`, click every visible `.disclosure-trigger` and `aria-expanded="false"` button on each record before scanning, then scan again.
- **Acceptance:**
  - at 390, opening every toggle on `1b7f17f9` and `60860a64` (payment), the booster pay record `5eed1405…`, and submissions `e6aeee9b` / `6008cc5b` (agreement) shows no editable field and no submit;
  - the extended check fails on build 18 and passes after the fix;
  - ≥ 768 is unchanged.

**U1 · The cancelled order's "Payment & cases" section jumps on load.**
- **Repro:** owner, cold load of `/admin/orders/1b7f17f9-0de7-4000-8000-000000000014?section=payment`.
- **Measured:** CLS **0.030** at 1440, **0.046** at 1024 and **0.075** at 768 (0 at 390). At about 115 ms, `section.catalog-section.payment-pa…` and `button.case-quiet-button` move: from y 512 to 969 at 768, and collapse elsewhere. Part of the section paints, then the case and refund reads arrive.
- **Fix:** the L3/K4 pattern. One skeleton until the payment, case and refund reads answer, or reserve the case panel's height.
- **Acceptance:** cold-load CLS ≤ 0.01 at four widths, two loads each.

**U2 · Alerts card label splits at 390.**
- **What's wrong:** S6 keeps the date whole, but the break moved into the label: "Nadia Petrova `5eed819a` · Last" / "sent 9 Nov, 08:26" (`r15/crop-s6-390.png`).
- **Fix:** join "Last" and "sent" with a no-break space too, or set `white-space: nowrap` on the whole "· Last sent {date}" unit so it wraps as one.

### Notes (not failures)

1. **"Set final pay" is a link to the booster pay record**, which is correct navigation on a phone. The editor it leads to is part of T1.
2. **S6 note:** the Suppressed row still uses a hand icon where its siblings use dots (my round-12 note), and that's fine.
3. **Withdrawals and seller payouts are read-only at 390** ("Review withdrawal" opens a dialog with no fields or submit; "Review payout" shows conditions only), so they don't belong in T1.
4. **Fixture artefacts seen and not failed:**
   - seller offer amounts such as "6400 USD · bsc";
   - the `/__review/signin` shortcut re-signing on Back;
   - generated alert dates changing between restarts.

## Verdict

S1, S2 (to its acceptance), S4, S5, S6, S7 and S8 pass, and sign-out now works cleanly in all three apps. S3's destructive buttons are fixed, but the screens still carry more than one jade primary (P3).

The admin phone lock still has a second layer to close. Behind "Open case", "Propose another refund", "Change pay offer" and "Compare offer amounts", a staff member on a phone can decide a case, propose a refund amount, change a booster's pay or set a seller's agreed price. That is the R-088 rule this review has held since H1, and these are among the most consequential money actions in the admin.

**OBJECT**: T1 (P2). The admin phone lock misses editors that open from in-page toggles: case decisions, refund proposals, booster pay changes and seller offer terms are live below 768.
