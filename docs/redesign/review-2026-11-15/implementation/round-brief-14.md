# Review round brief: round-13 re-checks (build 17)

This round runs on **build 17**. Build 16 was never served; build 17 adds M5 and M6 on top of it:
- review servers 5301–5303 on fixture 8100;
- the moments storefront 5304 on fixture 8101.

The parent restarted fixtures and apps together on build 17 on 23 November 2026 at 04:27 Tehran time. Fixture state is reset, so sign in again. The 5304 moments qualify for about 24 hours from the restart.

**Round 13 ended with one blocker, M1:** on admin records, route focus fell to `<body>`.
- **OBJECT:** impeccable and unslop.
- **threejs:** paused, with L4 failing as M1.
- **AGREE:** ui-ux-pro-max and design-taste-frontend.

All five passed the rest of L1–L10. The fixes are in `round-13-fixes.md` (M1–M4).

**Reports:**
- `R13-B-notes.md`: the cause and the fix for M1–M4, and the tests;
- `R14-B-notes.md`: M5 and M6, and anything B changed for build 17;
- `R14-B.md`: §4 on build 17, the CLS table and the focus check. `R13-B.md` (build 16) is superseded.

## Part 1: re-check M1–M6 (all five reviewers)

Give PASS or FAIL for each item against its acceptance in `round-13-fixes.md`, including the "Added for build 17" section.

- **M1: admin route focus.** Open each admin record type from its list, by click and by Enter, at 1440 and 390, and read `document.activeElement`. It should be the record's visible h1. The types are:
  - order;
  - account listing;
  - shop product;
  - news article;
  - submission;
  - review;
  - discount;
  - seller discount request, if reachable;
  - support conversation.

  Also check list-to-list moves from the sidebar, and through the menu sheet at 390. B found the cause was the admin shell remounting while each route re-read the session, and kept the shell mounted. Also check:
  - signing out, or an expired or unauthorized read, still shows no staff chrome;
  - storefront and booster focus is unchanged.
- **M2:** the admin account listing, and the shop product editor (same strip), have cold-load CLS ≤ 0.01 at four widths.
- **M3:** review records (admin and customer) read "Review 730280b5", with the full ID in the meta line and a matching document title.
- **M5 (backend item):** fixed packages show their package name, not "Custom rank boost", on booster Today, the booster assignment record, booster and admin earnings, and the admin order record's Service row. Custom orders still say "Custom rank boost". The backend change is in `backend-fields.md` (23 November section).
- **M6 (backend item):** the admin alerts card and table show the customer's name, with the reference as the fallback. No sideways scroll at 390.
- **M4:** the quoted order's headline price (`…0002`) and seller offer amounts are champagne, with values unchanged.

## Part 2: regressions

Check every surface these fixes touch:
- **admin navigation:** the shell, sidebar, menu sheet, lists and records, plus the sign-in and sign-out boundary;
- the review records;
- the customer and admin order records with a quote;
- the seller submission records;
- the discount strip on the account listing, shop product and catalog package editors;
- booster Today, the booster assignment record, the earnings lists and admin alerts (M5, M6).

**threejs only:** your round-13 Part 2 sweep was invalidated when the build was overwritten. Run it now on build 17, covering the L1–L10 surfaces listed in `round-brief-13.md` Part 2. Your L3 and L5 results from build 15 (taken before 01:57) stand.

Check at four viewports (1440 × 900 DPR 2, 1024 × 768, 768 × 1024, 390 × 844), with the keyboard and with reduced motion (both the device setting and the Preferences setting). Check the money rule throughout.

## Notes B left (judge them; don't fail them without a reason)

- `AccountRouteFocus` stays on the admin root, and `useOwnPageHeading` gains no hand-off from `<body>`. With the remount gone, neither is needed. A hand-off from `<body>` would also steal focus after a click on empty page space.
- While a session read is pending, the admin shell shows its chrome (sidebar, header, staff name) from the last authorized session in this tab, held in memory only. No page data renders until the read answers. A settled read that isn't authorized clears it.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–13, and the notes in `R9-B-notes.md` to `R13-B-notes.md`.
- Fixture artefacts (`environment.md` §5).
- The owner items in `final-report.md`.

## Where to write

Write `<folder>/review-round-14.md`:
1. Part 1: PASS or FAIL for M1–M6.
2. Part 2: regressions and anything new, each FAIL with its repro, viewport, screenshot and fix, marked P0 to P3. Keep notes separate.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.
