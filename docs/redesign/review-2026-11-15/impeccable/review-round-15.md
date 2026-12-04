# Impeccable: review round 15 (S1–S8, build 18)

23 November 2026, build 18. The run started after the parent's 17:20 Tehran restart:
- 5301 storefront, 5302 admin and 5303 booster, on fixture 8100;
- 5304, on fixture 8101.

All answered (5302 `/` is a 404 by design). Sign-out returns 204.

**Sign-in:** `/api/v1/__review/signin` as maya, owner and booster, in a fresh browser context per case.

**Browser:** Playwright Chromium 1.63, headless.
- **Motion runs** used the Metal GPU flags (renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`).
- **Phone:** emulation at 390 × 844.

**Coverage:**
- **S1:** every finance view by tab at 1440 and 390, the rail's finance links, Back and forward, and the legacy redirect.
- **S2 and Part 2:** all 49 section routes of the seven named orders, at 390, 768, 1024 and 1440 (196 loads). Per load: CLS, editable fields, decision buttons, jade primaries, the phone note, h1, overflow and errors.
- **S3–S8:** targeted probes and captures.
- **Sign-out:** all three apps at 1440 and 390, including Back and reload.
- **Sweep:** my round-14 routes again (47 routes × 4 widths × 2 cold loads).
- **Reduced motion:** the device setting, and Preferences.

**Evidence:**
- Screenshots: `screenshots/r15/`.
- Scripts, logs and data: `r15-evidence/`:
  - `r15-items.mjs`/`.log`, `r15-s2.mjs`, `r15-s2.log`/`s2.json`;
  - `r15-money.mjs`, `r15-s7b.mjs`, `r15-signout*.mjs`, `r15-cls2.mjs`, `r15-src.mjs`;
  - `r15-sweep.mjs`/`.log`/`sweep.json`.

**Result:**
- **Part 1:** S1, S2, S4, S5, S6, S7 and S8 PASS. S3 passes for Reject request and the Remove buttons, but the account listing editor still shows five jade primaries, so S3's "one jade primary per view" isn't met there (P3).
- **Sign-out:** passes in all three apps.
- **Part 2:** no blocker. Three new P3s:
  - the admin order record's sections other than Overview shift on load at 768 and wider;
  - its Activity section shifts too;
  - the alerts line now breaks inside "Last sent".

---

## Part 1: S1–S8

| # | Item | Verdict |
|---|---|---|
| S1 | Finance views open by click | **PASS** |
| S2 | Admin phone lock on every order section | **PASS** |
| S3 | One jade primary; Reject behind a confirm | **FAIL, P3**: confirm and Remove pass; the listing editor has five primaries |
| S4 | Review record header | **PASS** |
| S5 | Proposed wallet credit in champagne | **PASS** |
| S6 | Alerts date on one line, no leading gap | **PASS** (new label break: P3 N3) |
| S7 | Seller price card money | **PASS** |
| S8 | `/account` cold-load CLS | **PASS** |

### S1: PASS
- **View tabs:** from `/admin/finance`, clicking each of the ten tabs at 1440 and 390 lands on that view at its clean URL. For example `/admin/finance/cases` shows "Refunds", and `/payouts` shows "Seller earnings". In every case:
  - the current tab is marked;
  - the h1 names the view;
  - route focus lands on the h1;
  - there's no `_routes` in any URL.
- **Back and forward:** Back twice gives Payment policy, then Wallet settings; forward gives Payment policy.
- **Legacy:** `/admin/finance?view=deposits&page=2` → `/admin/finance/deposits?page=2`, with other parameters kept.
- **Rail:** from `/admin/orders`, at 1440 and through the menu sheet at 390, Money → Finance and Money → Refunds both land correctly. Those are the only finance links in the rail.
- My round-14 F1 is fixed (`r15-items.log`).

### S2: PASS
- **At 390:** all 49 section routes of `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876` have **0 editable fields** and no decision button.
  - My first pass flagged some sections, but those flags were my own verb list catching the "Request & decisions" tab name and two disclosures ("Refund history", "Accepted … terms").
- **The notice card:** shows where a decision used to be, on Request & decisions, Quote (for the request and quote orders) and Work (for the four fulfillment orders).
- **768 and wider:** unchanged. For example `3cd72184` Work still has "Resume work", "Change booster" and the forecast fields, and `a211eed5` has "Start work".
- **Phone lock check:** I ran `check-admin-phone-lock.mjs` against my host in round 13. B's extended run (265 routes) is in `R15-B.md`. I didn't rerun it.

### S3: FAIL (P3, not blocking)
- **Request & decisions** (`7d8c169a?section=request`, 1440 and 768): passes.
  - "Reject request" is transparent with danger text. "Request clarification" stays the filled primary.
  - With an empty explanation, Enter on Reject doesn't open a dialog; the textarea is marked invalid and focused.
  - With an explanation, Enter opens "Reject this request? · The customer sees your explanation." Focus is on its heading, "Keep reviewing" is the primary, and Tab reaches Keep reviewing. Escape closes it and returns focus to Reject request (`s3-reject-confirm-1440.png`).
  - **Note:** the status banner's "Prepare quote" is also a jade fill on this view, so two jade buttons are on screen (`s3-decisions-top-1440.png`). I read the banner as record-level chrome present on every section, so I don't count it against S3. If the "one primary per view" rule is meant literally, it applies here too.
- **Account listing editor** (`/admin/accounts/5eed3820…?section=details`, 1440 and 768): not met.
  - All seven Remove buttons are now transparent with danger text, which passes.
  - But the view still has **five jade primaries**: "Add skin group", "Mark skin details as not known", "Add account characteristic", "Continue to listing media" and "Save account listing". "Add skin group" and "Mark skin details as not known" sit stacked one above the other (`s3-listing-editor-1440.png`).
  - **Fix:** "Save account listing" stays the one primary. The two Add buttons and "Mark skin details as not known" become secondary. "Continue to listing media" becomes secondary or a quiet next-step link.

### S4: PASS
- **Admin, 1440:** breadcrumb Admin › Reviews › Moderate purchase review, then the eyebrow "Admin workspace", the h1 "Review 730280b5", and a meta line with the full ID and a quiet "Refresh review" (`s4-review-5302-1440.png`).
- **Admin, 390:** a single "← Reviews" back link.
- **Customer:** "← Back to review list", then the eyebrow "My account", the h1 and the meta line with Refresh (`s4-review-5301-1440.png`).
- **One way back** at every width. The other "Reviews" link my probe counted is the sidebar item.
- **Document title:** "Review 730280b5 — PLAYORA".

### S5: PASS
All 21 "Proposed wallet credit · USD …" amounts on the payout sections of six admin submissions are `rgb(232, 201, 138)`, with values unchanged (`s5-payout-1440.png`).

### S6: PASS
- **Date:** at 390 "9 Nov, 08:26" never breaks.
- **Unnamed rows:** the reference starts flush with the text column (0 px; named rows start after the name).
- **No overflow.**
- **But:** the break now falls inside the label: "· Last / sent 9 Nov, 08:26" (`s6-alerts-390.png`). That's N3.

### S7: PASS
On `/sell/14038786…0006`, the "Price and discount" card at 1440, 1024, 768 and 390 (`s7-price-card-*.png`):
- **Buyer price** "USD 125.00" and **Your payout** "USD 89.99" are champagne.
- The amounts inside the two request sentences ("Proposed buyer price: USD 35.50; your payout would be…") stay body colour, per L7's rule for running sentences.

### S8: PASS
`/account` cold-load CLS:
- **0.0000 on all 8 loads at 1440 × 900 DPR 2;**
- 0 on 3 loads each at 1024, 768 and 390.

---

## Part 2: regressions and anything new

### Sign-out: PASS in all three apps

| App | Sign out reached | Request | Lands on |
|---|---|---|---|
| Storefront | from the account menu ("M") at 1440 and 390 | `POST … 204` | `/login` "Sign in to PLAYORA" |
| Admin | from the avatar ("A") | `POST … 204` | `/admin/login` "Sign in to PLAYORA Admin" |
| Booster | from the "K" menu | `POST … 204` | `/booster/login` "Sign in to PLAYORA Pro" |

In every case:
- **After sign-out:** no alert ("The service is unavailable" is gone), no wallet chip, no workspace nav, no admin shell.
- **Back:** never restores a session. The private page's history entry is replaced, so Back lands on the public page or the login page, with no chrome.
- **Reload:** reloading the private URL goes to the login page.

### N1 · P3: the admin order record's sections other than Overview shift on load at 768 and wider
**Repro:** cold load, owner. The shift is intermittent, on 1–2 loads in 3.

| Route | Width | CLS |
|---|---|---|
| `/admin/orders/3cd72184…?section=fulfillment` (also `messages`, `payment`, `history`) | 768 | 0.076 |
| the same | 1024 | 0.046 |
| the same | 1440 | 0.040 |
| `a211eed5…?section=payment` | 768 | 0.067 |
| `a211eed5…` `fulfillment` and `messages` | 768 | 0.022 |

At 390, and on the Overview section, every load reads 0.

**Cause** (`r15-src.mjs`):
- On these sections the record paints before the work read answers.
- At about 108 ms the `section.order-status-banner` grows, from 56 to 61 px on `3cd72184` (its action arrives) and from 56 to 99 px on `a211eed5` (it wraps to two rows).
- That pushes `.record-content` down.
- The Overview section waits for its first work read (K4), so it doesn't shift.

**Status:** these sections weren't in any earlier CLS table, so I can't say whether S2's banner change caused it.

**Fix:** apply K4's wait to every section of a paid boost, not only Overview, or reserve the banner's final height. Then add these routes to B's CLS table.

### N2 · P3: the admin order Activity section shifts on load

**Repro:** cold load, owner.

| Route | 768 | 1024 | 1440 |
|---|---|---|---|
| `869e825c?section=history` | 0.068 | — | 0.032 |
| `cdebd876?section=history` | 0.042 | 0.014 | 0.018 |
| `7d8c169a?section=history` | 0.025 | — | — |

The shift is intermittent.

**Cause:** at about 90 ms a block arrives above the activity list (`catalog-section` and a quiet button move down 140 px), with the banner stable.

**Fix:** paint the Activity section's final structure, or one skeleton, until its read answers, as L3 did for the other staff views.

### N3 · P3: the alerts card at 390 breaks inside "Last sent"
- **Repro:** `/admin/alerts` at 390 (`s6-alerts-390.png`). It reads "Nadia Petrova 5eed819a · Last / sent 9 Nov, 08:26", and the same on every card.
- **Cause:** S6 joined "sent" to the date and the date's parts, but left an ordinary space between "Last" and "sent".
- **Fix:** keep the whole phrase "Last sent 9 Nov, 08:26" together (no-break spaces throughout, or `white-space: nowrap` on that span), so it moves to the next line as one unit.

### Re-checked with no issue
- **Cold-load CLS sweep:** my round-14 routes on build 18 (47 routes × 4 widths × 2 loads, 376 loads) are all ≤ 0.01. The worst is the admin support thread at 1440, 0.0053.
- **That sweep covered:**
  - customer and admin records;
  - `…0002` with its quote;
  - the submission agreement;
  - review records, alerts and booster earnings;
  - booster Today and the booster records;
  - `/account` and `/account/sessions`;
  - the finance views and the other L3 routes.
- **Sweep-wide:** no sideways overflow, no console or HTTP errors, and one visible h1 everywhere.
- **Route focus:** lands on the h1 after every finance view change (S1).
- **Reduced motion:**
  - device setting and Preferences: the moment tokens resolve to `.01ms`, so the moments are instant;
  - no canvas on the moment pages;
  - without reduce, the same moment runs 320 ms, as designed.
- **Money rule:** every amount checked comes from the read, is static, and is champagne where it stands alone. Amounts inside sentences are in body colour.

### Notes (not FAILs)
- **Fixture-looking copy on the seller price card:** "Ready Legend V to Mythic boost" under "Your payout", a payout equal to the buyer price in the first request, and a "Rejected" pill next to "Your account review is approved" on `…0006`. These look like fixture data (`environment.md` §5), so I'm not judging them.
- **The legacy finance redirect** is a full document load, so focus starts on the body there, as on any first load.
- **Carried owner items:** the device, screen-reader and trackpad pass.

---

**AGREE**: the redesign is done, apart from notes. S1 (finance click navigation), S2 (phone lock), S4–S8 and sign-out pass. What remains is P3 and doesn't block: S3's account listing editor still has five jade primaries; N1 (admin order sections shift on load at 768 and wider); N2 (Activity section shift); N3 (alerts line breaks inside "Last sent").
