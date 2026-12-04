# Round 15 fixes (build 19)

**Round 15 verdicts on build 18:**

| Reviewer | Verdict | Blocking item |
|---|---|---|
| unslop | AGREE | none |
| ui-ux-pro-max | AGREE | none |
| impeccable | AGREE | none |
| design-taste-frontend | OBJECT | P2 T1 (V1, below) |
| threejs | OBJECT | V1 on the refund disclosure of order `3cd72184`. Also confirmed V2, V4 on Overview and the additional V6 below. |

S1, S2 and S4–S8 pass with every reviewer that has reported, and sign-out works in all three apps. S3 and S6 meet their main intent but miss part of their acceptance, which is P3. Repros and screenshots are in `<folder>/review-round-15.md`.

The rules are unchanged:
- no backend, schema or API change;
- no commit, push, deploy or live test;
- no budget change;
- money always from real data, and it never moves.

B owns every item and fixes it in source, with tests. **Don't write into `frontend/build` until the parent says threejs has finished its build-18 sweep.** Then build 19 and run all of §4.

| # | Item | Fix and acceptance | Found by |
|---|---|---|---|
| V1 | **P2, blocks. The admin phone lock misses editors that open from an in-page toggle.** Below 768, these are live once their trigger is clicked:<ul><li>**"Open case"** on an order's Payment & cases section (`1b7f17f9`, `60860a64`): the reply and Decision form, Send reply and Send decision;</li><li>**"Propose another refund"** on the same section: the exact refund amount and Propose refund;</li><li>**"Change pay offer"** on the booster pay record (`/admin/finance/booster-earnings/5eed1405…`): new pay and Change pay offer;</li><li>**"Compare offer amounts and timing"** on a submission's agreement section (`e6aeee9b`, `6008cc5b`): the whole seller-offer editor and Propose exact seller terms.</li></ul> | Mark these four editors as `data-edit-entry`. Below 768, show the phone notice with a read-only state: the case state and last decision, the refund status and amount, the current pay, and the current offer.<br>**Conversation status and assignment** ("Details & actions" on order messages and `/admin/support/:id`) stay usable on phones. They are conversation triage, not money, and conversations already work on phones. Record this in `R16-B-notes.md`.<br>**Extend `check-admin-phone-lock.mjs`:** on each record, click every visible `.disclosure-trigger` and every `aria-expanded="false"` button, then scan again.<br>**Acceptance:**<ul><li>At 390, opening every toggle on `1b7f17f9` and `60860a64` (Payment), the booster pay record `5eed1405…` and submissions `e6aeee9b` and `6008cc5b` (Agreement) shows no editable field and no submit.</li><li>The extended check fails on build 18 and passes on build 19.</li><li>768 and wider are unchanged.</li></ul> | taste T1 |
| V2 | **P3. S3's "one jade primary per view" is not met.** The account listing editor (`5eed3820`, 768 and wider) has five jade buttons: "Add skin group", "Mark skin details as not known", "Add account characteristic", "Continue to listing media" and "Save account listing". The order's "Request & decisions" view shows two: the banner's "Prepare quote" and the section's "Request clarification". | In the editor, "Save account listing" stays the one primary. The Add and Mark buttons become secondary, and "Continue to listing media" quiet or secondary. On "Request & decisions", follow L8: the banner's action or the section's decision is primary, not both.<br>**Acceptance:** one jade primary on each of those views at every width. | taste, unslop, ui-ux-pro-max, impeccable |
| V3 | **P3. The alerts card at 390 breaks between "Last" and "sent"**: "· Last / sent 9 Nov, 08:26". | Keep "Last sent 9 Nov, 08:26" together, as one unit that wraps after the "·" (no-break spaces throughout, or `white-space: nowrap` on that span).<br>**Acceptance:** at 390, no alerts card splits that phrase. | impeccable N3, taste U2, unslop, ui-ux-pro-max N-2 |
| V4 | **P3. The admin order record's sections other than Overview shift on cold load at 768 and wider.** It happens on about 1 or 2 loads in 3, with CLS up to 0.076:<ul><li>`3cd72184` on fulfillment, messages, payment and history;</li><li>`a211eed5` on payment, fulfillment and messages;</li><li>`1b7f17f9` on payment (0.030 to 0.075);</li><li>Activity on `869e825c`, `cdebd876` and `7d8c169a` (up to 0.068).</li></ul>A block about 140 px tall arrives above the section at about 90–115 ms. On Payment & cases these are the case and refund reads. | Use the L3/K4 pattern: one skeleton until the section's reads answer, or reserve the block's height from the first frame. Find the shared cause in the order record shell and fix it once.<br>**Acceptance:** cold-load CLS ≤ 0.01 on every section of those five orders at 768, 1024 and 1440, with at least 3 loads each. Add them to the CLS table. | impeccable N1, N2; taste U1 |
| V5 | **P3. The customer review record sometimes shifts on cold load** (`/reviews/730280b5…`): 0.0139 at 390 on 2 of 7 loads, and smaller at 768 and 1440. This is new in build 18. `section.secondary-workspace` starts 16 px lower and moves up at 79–96 ms. It is likely a slot in S4's new header, for "Try again" or the back link, that is there in the pending frame and then goes. | Paint the header's final structure from the first frame. The "Try again" slot appears only on failure and sits out of the flow otherwise.<br>**Acceptance:** cold-load CLS ≤ 0.01 on the customer and admin review records at four widths, with at least 5 loads each. | ui-ux-pro-max P-1 |

### V6 · Seller submission Overview at 768

Three.js measured the “Before commercial acceptance” panel moving up 110 px on the Maya seller Overview. On `/sell/6008cc5b-5b17-4000-8000-000000000002`, five of 15 cold loads exceeded 0.01 CLS, with a peak of 0.02164. On `/sell/e6aeee9b-5b17-4000-8000-000000000004`, two of ten exceeded 0.01, with a peak of 0.01731. B investigates the shared cause, stabilizes the initial render, and checks both records at 768 × 1024 with the original sample counts or greater. Confirm the content remains usable at the adjacent widths. The source of the moving block was still open at review time. [Three.js report](../threejs/review-round-15.md)

Three.js also reproduced V4 on the Overview of order `3cd72184` at 1024. Include ten cold loads of that URL and keep the 0.01 limit.

**Notes, not required:**
- unslop: the quiet "Refresh review" at 390 keeps its inline padding, so it starts about 13 px in. Drop the padding when it starts a line, as S6 did.
- ui-ux-pro-max N-1: the review record's tabs wrap to two rows at 390.

**Not in this build:** fixture artefacts ("6400 USD · bsc", "Ready Legend V to Mythic boost", and the `/__review/signin` shortcut signing in again on Back) and the empty Google slot on the fixture sign-in pages.

## Re-check (round 16)

All five reviewers give PASS or FAIL for V1–V6 on build 19. They also check for regressions on:
- the admin order record, every section at every width, with every toggle opened;
- the booster pay record and the submission agreement section;
- the account listing editor;
- admin alerts;
- the review records.
