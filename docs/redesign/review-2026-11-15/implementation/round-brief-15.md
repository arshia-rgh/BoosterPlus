# Review round brief: round-14 re-checks (build 18)

This round runs on **build 18**:
- review servers 5301–5303 on fixture 8100;
- the moments storefront 5304 on fixture 8101.

The parent restarted fixtures and apps together on build 18 on 23 November 2026 at 17:20 Tehran time (after the 14:41 start was lost to the usage limit and app restart). Fixture state is reset, so sign in again. The 5304 moments qualify for about 24 hours from the restart.

**Round 14 on build 17** passed M1–M6 with all five reviewers:
- **AGREE:** ui-ux-pro-max, unslop and threejs.
- **OBJECT:** impeccable (finance click navigation, S1) and design-taste-frontend (the admin phone lock on order sections, S2).

Both blockers predate build 17. The fixes are in `round-14-fixes.md` (S1–S8).

**Reports:**
- `R15-B-notes.md`: the cause and the fix for each item, and the tests;
- `R15-B.md`: §4 on build 18, the CLS table and the phone-lock check.

**Fixture change:** sign-out (`POST /auth/portals/{portal}/logout`) now returns 204, as the contract says. Before this it returned 200, and Sign out showed "The service is unavailable" in all three apps. That was a fixture fault, not a product one.

## Part 1: re-check S1–S8 (all five reviewers)

Give PASS or FAIL for each item against its acceptance in `round-14-fixes.md`:
- **S1:** every admin finance view opens by click, from its view tab and from the rail, at its clean `/admin/finance/<view>` URL. Back and forward work, and the legacy `?view=` redirect still works.
- **S2:** at 390, every section of `7d8c169a`, `869e825c`, `76234dd1`, `208636ff`, `a211eed5`, `3cd72184` and `cdebd876` has no editable field or decision button, and shows the notice card and a read-only summary. 768 and wider are unchanged.
- **S3:** one jade primary on the admin order's "Request & decisions" and on the account listing editor. "Reject request" is behind a confirm.
- **S4:** the review record header has one back link, then the eyebrow and h1, with Refresh in the meta row.
- **S5:** "Proposed wallet credit" on seller payout is champagne.
- **S6:** the alerts card date stays on one line at 390, with no leading gap on unnamed rows.
- **S7:** every money value on the seller "Price and discount" card follows D1.
- **S8:** `/account` at 1440 has cold-load CLS ≤ 0.01 over at least 5 loads, and at the other widths.

## Part 2: regressions

Check every surface these fixes touch:
- admin finance: every view, the rail, the tabs, and Back and forward;
- the admin order record in every section, at every width;
- the review records (admin and customer);
- the account listing editor and the seller submission records;
- seller payout and the seller price card;
- admin alerts;
- the customer account overview;
- **sign-out in all three apps**, now that the fixture returns 204: no staff or customer chrome afterwards, and Back doesn't restore the session.

Check at four viewports (1440 × 900 DPR 2, 1024 × 768, 768 × 1024, 390 × 844), with the keyboard and with reduced motion (both the device setting and the Preferences setting). Check the money rule throughout.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–14, and the notes in `R9-B-notes.md` to `R15-B-notes.md`.
- Fixture artefacts (`environment.md` §5). These include the seller offer amount "6400 USD · bsc" and the slug "mobile-legends" under every game.
- The owner items in `final-report.md`.

## Where to write

Write `<folder>/review-round-15.md`:
1. Part 1: PASS or FAIL for S1–S8.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, screenshot and fix, marked P0 to P3. Keep notes separate.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.
