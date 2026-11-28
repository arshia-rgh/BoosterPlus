# Review round brief: the owner's follow-ups (build 15)

This round runs on **build 15**:
- review servers 5301–5303 on fixture 8100;
- the moments storefront 5304 on fixture 8101.

**The apps were restarted on 21 November 2026 at about 14:40 Tehran time.** The fixtures were not restarted, but sign in again if your session has gone.

**Why this round exists:** all five of you ended round 12 with AGREE. The owner then read `final-report.md` and asked for the ten P3 follow-ups to be fixed: "Yes, fix them". This round checks those fixes and nothing else.

**Reports:**
- the fix list: `round-12-fixes.md` (L1–L10, with the acceptance for each);
- `R12-B-notes.md` (each item, what changed, tests) and `R12-B.md` (§4 on build 15, cold-load CLS table);
- `BT-10b-A.md`, "Round 12 (L5)" (A's change and A's build-15 acceptance).

The rules are unchanged:
- no backend, schema or API change;
- no commit, push, deploy or live test;
- no budget change;
- money always from real data, and it never moves.

## Part 1: re-check L1–L10 (all five reviewers)

Give PASS or FAIL for each item against its acceptance in `round-12-fixes.md`:
- **L1:** the phone order h1 is 24 px and two lines.
- **L2:** the step track's checks.
- **L3:** cold-load CLS ≤ 0.01 on every listed route.
- **L4:** the record title is the single h1, and the document title matches.
- **L5:** the payment moment above the phone tab bar.
- **L6:** focus in the phone record tabs and on admin cards.
- **L7:** champagne totals on the customer list and the record.
- **L8:** one jade primary on `…0012` and on the submission review.
- **L9:** the finance tab row is unscrolled on open.
- **L10:** review action order.

## Part 2: regressions on the touched surfaces

Look for regressions on every surface these fixes touch:
- the customer order record and its tabs at all widths, including the step track on each order state;
- the orders list;
- **every record that now has its title as the h1 (L4):** the admin order, account listing, shop product, news article, account submission, review (admin and customer), booster assignment, discount record, seller request and support conversation. Check that each has exactly one h1, the title looks as it did, and route focus lands on it;
- the admin submission review, including the new Reject confirm;
- admin finance and the other L3 routes;
- `/account/sessions` and the signed-out deep link to sign-in;
- the review form on `…0007/progress`;
- the payment moment on 5304.

The rest of the product is AGREED and isn't re-swept. Report anything new you happen to meet.

Check at four viewports (1440 × 900 DPR 2, 1024 × 768, 768 × 1024, 390 × 844), with the keyboard and with reduced motion (both the device setting and the Preferences setting). Check the money rule throughout.

## Notes B left (judge them; don't fail them without a reason)

- **L10, which side the primary goes on.** The fix list said "primary on the right, as in the confirm dialog". The dialog actually puts the primary first, on the left. B matched the dialog, so the primary is first: on the left from 768 and on top on phones. Tab order and visual order agree. Judge whether this meets the intent; it isn't a failure just because it differs from the fix list's wording.
- **L8, `…0012`.** "Reorder with current catalog" and "Revise request" lead to different tasks, so both stay, as secondary buttons.
- **L3, records that fail to load.** The route heading stays out of the layout. The error notice and the back link stay visible, and the h1 remains for screen readers.
- **L1** has no Vitest case, because JSDOM can't resolve the cascade. The build probe measures the computed size.

## Don't fail these

- Everything listed under "Don't fail" in round briefs 8–12, and the notes in `R9-B-notes.md` to `R12-B-notes.md`.
- Fixture artefacts (`environment.md` §5).
- The owner items, which stay in `final-report.md`:
  - booster and admin surfaces calling fixed packages "Custom rank boost" (it needs a backend change);
  - the device and screen-reader pass.

## Motion evidence

For L5, use the liveness checks (`environment.md` §6) or a headless GPU run labelled as such (§10), with the renderer string recorded. If you use the built-in browser, panes take turns as in §9.

## Where to write

Write `<folder>/review-round-13.md`:
1. **Part 1:** PASS or FAIL for L1–L10.
2. **Part 2:** regressions and anything new. Give each FAIL its repro, viewport, screenshot and fix, marked P0 to P3. Keep notes separate.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.
