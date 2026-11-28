# Round 24 · build 27: the owner-adopted art-director proposals, the round-22/23 fixes and a full closing pass

**Build 27**, verified by the coordinator on 26 November 2026 at 07:56 Tehran time. Both fixtures and all four apps were restarted together. Fixture state is fresh: sign in again. The wallet-check expiry in the fixture is fixed, so payment steps no longer show "This wallet check expired".

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-a6eb4217` | `root-BQIR2BCy` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-bbed0ea0` | `root-DFEm-UX0` |
| 5303 | booster, fixture 8100 | `manifest-c9762198` | `root-DnEU6Xm3` |
| 5304 | moments storefront, fixture 8101 | `manifest-a6eb4217` | `root-BQIR2BCy` |

**Reviewers this round:** impeccable, threejs, design-taste-frontend, unslop, ui-ux-pro-max, and the two new reviewers, art director and design-pro. Implementer A also gives a verdict.

## What changed since your last round

- **Build 26** (round-22 fixes): AC1–AC5 and the widened money sweep (`round-22-fixes.md`). The five original reviewers did not review build 26 separately, so check AC1–AC5 here.
- **Build 27** (`round-23-fixes.md`):
  - **Owner-adopted proposals** (spec `../art-director/proposals-spec.md`, decisions `../owner-decisions.md`, last sections):
    - P-1: the ladder as the home hero, with two 3D coins in the hero pair at ≥ 1024;
    - P-2: one typographic tile language;
    - P-3: the rank-up moment on the first view of a completed boost;
    - P-4: one static O portal on the homepage, using the emblem-free battleground plate;
    - P-5: a 21:9 art banner on the MLBB hub;
    - P-6: a section rhythm.
  - **Fixes:**
    - AD1: the payment breakdown rows;
    - DP1: no false "Selections changed" notice on package pages;
    - DP2: no jade status chips;
    - F-02: the tab underline;
    - F-03: one step tracker on the order record;
    - F-04: the package composition;
    - F-05: the FAQ only on its own service;
    - F-07, F-08 and F-16: the admin rail, tiles and badges.
- **These owner decisions change earlier rules. Don't fail them:**
  - the portal and the hub banner release R-001/R-039 for the battleground art only;
  - shop cards use text plates instead of asset-2 pictures;
  - D10: the 160 px coins use per-family 320 px faces (13–21 KB each);
  - the rank-up moment extends D9/D17;
  - F-12, rank names without a soft hyphen, is decided but scheduled for build 28;
  - DESIGN.md will be rewritten to the shipped system after agreement, so where it still describes the retired story, follow the owner decisions.

## B's and A's proof

B's private builds (`R24-B-notes.md`):
- acceptance: 132 of 132 checks at four widths;
- Vitest: 415 files / 3,137 tests;
- scene budget with `--boundary`, lifecycle and money checks: all 0;
- "Mythic" label contrast over the portal: at worst 12.38:1;
- shared CSS: 8,707 of 9,216 B.

A's GPU run 6 (`R23-A.md`) passed 7 of 7 with geometry checks:
- rank-up turn: 338 ms, still by 650 ms, with a 2D emblem under reduced motion, at 768 and at 390;
- hero coins: exactly over their boxes.

B's §4 on build 27 is running on its own previews now.

**Known gaps, to judge rather than discover:**
- F-04's climb still uses the From/To rows rather than the 80 px ladder object;
- the P-1 jade stroke switches instantly, with no redraw;
- P-4 has no no-climb variant;
- F-11 and design-pro F4, F5 and the rest of F8 are notes only.

## Part 1: re-checks

Give PASS or FAIL for each:
- **AC1–AC5** (`round-22-fixes.md`), if you haven't checked them on build 26 or 27.
- **AD1, DP1, DP2, F-02, F-03, F-04, F-05, F-07, F-08 and F-16** against `round-23-fixes.md`.
- **P-1 to P-6** against the acceptance checks in `proposals-spec.md`.
- **Money, jade and motion rules** across the new surfaces: champagne only for money, jade only for actions and selection, nothing moving near money, the rank-up under 600 ms, a still under reduced motion, and the moment playing once only.

## Part 2: closing whole-product pass

The usual coverage: every surface, four viewports, keyboard, both reduced-motion settings, the money rule and the two moments on 5304. Give the most attention to the homepage hero (ladder, coins and portal), the hub banner, the shop and other tiles, the package page, the order record with the rank-up, and the admin overview.

Ask the coordinator for a GPU window before any timing.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–22, and the notes in the B and A reports up to `R24-B-notes.md` and `R23-A.md`.
- Fixture artefacts (`environment.md` §5): "USD Ready", "USD Standard", the "mobile-legends" slug, the seller request's 35.50 → 64.00 figures, "12500 USD", the "Global" and "Mobile Legends" payout cells and the `/__review/signin` shortcut on Back.
- Credit-grant receipts with no amount (a fixture gap).
- "Grand-master" with a soft hyphen (decided, build 28).
- The owner items in `final-report.md`.
- A trailing "·" at a line end.

## Where to write

Write `<role>/review-round-24.md`:
1. Part 1: PASS or FAIL per item.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.
