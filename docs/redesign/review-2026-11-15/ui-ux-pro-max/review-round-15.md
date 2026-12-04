# ui-ux-pro-max · Review round 15 · Round-14 re-checks (build 18)

23 November 2026, Tehran, on build 18: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), after the parent's restart at 17:20, on `uxpro.localhost`. All four answered (5302 gives 404 at `/` by design). I signed in with the shortcut for Maya, the owner and the booster. I started, stopped and restarted nothing, and edited no source.

**Fixture writes:** signing out of my own sessions in all three apps (the sign-out check). The Reject confirm was opened and closed by keyboard, and nothing was sent.

**Method:**
- Playwright Chromium (the repository's install).
- **S1:** real clicks on every finance view tab and on the rail's finance links, then Back and Forward.
- **S2:** every section of the seven listed orders at 390 and 768, plus B's extended `check-admin-phone-lock.mjs` against my host.
- **Layout shift:** cold loads in fresh contexts (two per cell, five for the re-checks, ten for `/account` at 1440) at 1440 × 900 DPR 2, 1024 × 768, 768 × 1024, 390 × 844 with phone emulation, and 390 × 844 without it.
- **Also:** keyboard on the Reject confirm, and both reduced-motion settings.

Nothing in S1–S8 touches 3D or motion, so no GPU run was needed.

**Evidence:** `review-round-15/` (screenshots, `s1.json`, `s2.json`, `s3to7.json`, `cls-*.json`, `phone-lock.log`); scripts in `review-round-15/scripts/`.

## Part 1 · S1–S8

| # | Verdict | What I saw |
|---|---|---|
| S1 finance views by click | **PASS** | **At 1440 and 390, a click on each of the 10 view tabs** lands at its clean URL (`/admin/finance/withdrawals`, `/deposits`, `/wallet-activity`, `/cases`, `/payouts`, `/booster-earnings`, `/payments`, `/wallet-settings`, `/policy`, `/reconcile`). The current tab and the view's own heading match, and route focus is on the h1.<br>**The rail's Money links** (Finance, Refunds) land at `/admin/finance` and `/admin/finance/cases`, from the sidebar at 1440 and the menu sheet at 390.<br>**Back and Forward:** Back twice goes Payment policy → Wallet settings, and Forward returns to Payment policy.<br>**The legacy form:** `/admin/finance?view=deposits` redirects to `/admin/finance/deposits`; an unknown `?view=` goes to Finance.<br>No `_routes` is left in any URL. |
| S2 admin phone lock on order sections | **PASS** | **At 390, every section** of `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876` (56 section views) has 0 visible text, number or select fields and no decision button. My verb list includes Issue, Preview, Cancel, Mark, Resume, Save, Reject, Request clarification, Start, Change, Take over and Record. No sideways scroll.<br>**The decision sections show the notice card with a read-only summary:**<br>• Request: "Status: Quoted · Latest explanation: Quote issued"<br>• Quote on `869e825c`: "USD 62.50 … Quote acceptance deadline 25 Nov, 17:20"<br>• Quote on `7d8c169a`: "No final quote has been issued."<br>• Fulfillment: "Booster: Kairo"<br>• Shop resolution: the decision note<br>**At 768 nothing changed:** Request clarification, Reject request, Cancel this unpaid order, Add quote line, Preview quote, Save progress, Start work, Resume work, Change booster, Take over delivery, Record completed delivery and Mark order failed are all there.<br>**B's extended check against my host:** "265 admin routes at 390 × 844 · Admin phone lock: PASS".<br>(My own regex also flagged two disclosure labels, "Refund history · 0 records" and "Accepted delivery and refund terms". They are not controls.) |
| S3 destructive actions and one primary | **FAIL (P3, not blocking)**: the destructive part passes, but "one jade primary per view" doesn't | **What passes, at 1440, 1024 and 768:**<br>• "Reject request" is transparent with danger text and border (`rgb(255, 143, 128)`).<br>• **By keyboard:** with an empty explanation, Enter on Reject opens no dialog, shows the field error and focuses the explanation. With one, Enter opens "Reject this request? The customer sees your explanation." with focus on its title. Tab goes to "Keep reviewing" (jade), and Escape closes it and returns focus to Reject request (`s3-reject-dialog-1440.png`).<br>• All six "Remove skin group / characteristic N" buttons on `5eed3820` are outlined danger.<br>**What fails the acceptance** ("one jade primary per view on both screens"):<br>• **The account listing editor** (`/admin/accounts/5eed3820…?section=details`, all widths ≥ 768) still has four jade fills, "Add skin group", "Mark skin details as not known", "Add account characteristic" and "Continue to listing media", plus a dimmed jade "Save account listing" (`s3-listing-prim-1.png`, `s3-listing-prim-4.png`).<br>• **The order's "Request & decisions" view** has two: the status banner's "Prepare quote" and "Request clarification".<br>**Fix:**<br>• Make "Add skin group", "Add account characteristic" and "Mark skin details as not known" secondary. Keep "Continue to listing media" as the one primary, and make "Save account listing" secondary.<br>• On the request view, either make the banner action quiet when the open section has its own primary, or make "Request clarification" secondary.<br>Staff desktop only, with no data or money impact, so it doesn't block. |
| S4 review record header | **PASS** | **Admin**, at all widths: breadcrumb (Admin › Reviews › Moderate purchase review; "← Reviews" at 390), then the eyebrow "Admin workspace", the h1 "Review 730280b5", and the meta row "Mobile Legends · 5/5 · Pending moderation · {full ID}" with a quiet "Refresh review". There is no second back link at 390 any more.<br>**Customer:** "← Back to review list", "My account", the h1, then the meta row with quiet Refresh.<br>The document title stays "Review 730280b5 — PLAYORA", and route focus lands on the h1 (round 14's M1 check). See N-1 for its tabs and P-1 for a small shift. |
| S5 proposed wallet credit | **PASS** | **On the seller payout section of all seven of Maya's submissions and the admin `6008cc5b` payout**, at four widths: every "Proposed wallet credit · USD …" amount is `rgb(232, 201, 138)` (e.g. 35.50, 89.99, 125.00 and 64.00). The values are unchanged. |
| S6 alerts card at 390 | **PASS** | **The date** never breaks inside itself ("sent 9 Nov, 08:26" on one line).<br>**Unnamed rows'** references ("5eedac7d", "5eed438f") start flush with the card text, with no leading gap (`s6-alerts-390-unnamed.png`). See N-2 for "Last / sent". |
| S7 seller price card | **PASS** | **On `/sell/14038786…0006`** at four widths: "Your payout USD 89.99" is `rgb(232, 201, 138)`, and the buyer price is champagne. The amounts inside the request sentences ("Proposed buyer price: USD 35.50; your payout would be USD 35.50.") stay body colour, per L7's running-sentence rule (`s7-0006-390.png`). |
| S8 `/account` CLS | **PASS** | **Cold loads:** 0 on all 10 at 1440 DPR 2, and 0 on all 5 each at 1024, 768, 390 phone and 390 plain. |

## Part 2 · Regressions on the touched surfaces

**Sign-out in all three apps, at 1440 and 390** (through the account menu on phones): `POST …/logout` returns 204, and the app lands on its own sign-in page (`/login`, `/admin/login`, `/booster/login`). No customer, staff or booster name or wallet chip remains, and there is no "service is unavailable". **Back** stays on the sign-in page, and a fresh load of the private page redirects to sign-in with `returnTo` (`signout-*.png`).

**Cold-load CLS on the touched surfaces, two loads per cell:** 0 at every width for:
- the order record's request, quote and fulfillment sections (`7d8c169a`, `869e825c`, `208636ff`, `cdebd876`);
- the admin review, account listing editor and `/sell/…0006`;
- `/sell/…0002?section=payout`;
- admin alerts;
- `/admin/finance/cases`, `/deposits` and `/payouts`.

One 0.049 on `cdebd876?section=fulfillment` at 768 didn't recur in five more loads (all 0).

**Reduced motion, both settings:** finance, the order request section, the admin review, `/account`, the seller price card and alerts have `data-motion="reduce"`, 0 running animations and 0 canvases.

**The money rule:** every amount read comes from the record and doesn't move.

### P-1 · The customer review record shifts on some cold loads (P3, new in build 18)

- **Repro:** Maya, cold load of `/reviews/730280b5-4e7a-4000-8000-000000000001`. Over 12 loads per width: 0.0139 at 390 without phone emulation (2 of 7 loads), 0.0089 at 768 (1 of 5) and 0.0056 at 1440 (1 of 5). The others read 0. Round 14 read 0 at every width.
- **Cause (shift source):** `section.secondary-workspace` starts 16 px lower and moves up at 79–96 ms (`121 → 105` at 1440, `97 → 81` at 390), as its height grows from 27 px to 607–676 px. It lines up with S4's header change: something in the pending frame, most likely the slot that holds "Try again" or the back link, takes 16 px and then goes.
- **Fix:** paint the record header's final structure from the first frame, with the "Try again" slot only on failure and out of the flow otherwise, as L3 did for the other records. Add the route to the CLS table.
- **Severity:** small and intermittent, and only just over the 0.01 line once. It doesn't block.

## Notes (not failures)

- **N-1 · The review record's tabs** ("Overview & moderation", "Accepted policy", "History") still wrap to two rows at 390 (`s4-admin-390.png`). Other staff records use one scrolling row. This was raised in round 13 (N-2) and isn't new.
- **N-2 · The alerts card now breaks between "Last" and "sent"** on named rows at 390 ("· Last / sent 9 Nov, 08:26"). The date is whole as S6 asked, but "Last sent" would read better kept together. Join "Last" and "sent" with a no-break space as well (`s6-alerts-390-crop.png`).
- **N-3 · `/sell/…0006`'s payout card** says "Ready Legend V to Mythic boost" under the payout. That's the fixture's random listing title; not judged.
- **Fixture artefacts and owner items** (not judged): "6400 USD · bsc", the "mobile-legends" slug under every game, and the device and screen-reader pass.

## Verdict

S1, S2, S4, S5, S6, S7 and S8 pass on build 18. Both round-14 blockers (S1 finance navigation, S2 phone lock) are fixed and verified at four widths. Sign-out works in all three apps with the fixture's 204.

S3 passes its destructive-action fix but not its "one jade primary per view" acceptance (the account listing editor and the order request view). P-1 is a small intermittent shift on the customer review record. Both are P3 staff or polish items with no effect on money, order state, access or privacy, so they don't block agreement.

**AGREE**
