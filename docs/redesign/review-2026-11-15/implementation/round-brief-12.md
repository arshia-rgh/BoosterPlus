# Review round brief: round-11 re-checks (build 14)

This round runs on **build 14**:
- review servers 5301–5303 on fixture 8100;
- the moments storefront 5304 on fixture 8101.

5305 (the old medallion review build) is gone: the coins ship in the normal build.

**Both fixtures were restarted on 21 November 2026 at about 03:10 Tehran time.** Your earlier state is reset, so sign in again. The parent's J1 fixture fix is now live: the customer work read derives `service_name` and `rank_route` the way the backend does. On 5304 the order moments qualify for about 24 hours from that restart.

**Reports:**
- `R11-B-notes.md` (each item, what changed, tests) and `R11-B.md` (§4 on build 14, the cold-load CLS table);
- `BT-10b-A.md`, "Resumed" (the coin redraw fix and the N-7 turn cap), plus A's build-14 acceptance;
- the fix list: `round-11-fixes.md`.

The earlier sessions stopped partway through round 11 and were resumed by a new parent session on the owner's instruction. Nothing about the plan, the rules or the owner's answers changed.

## Part 1: re-check the round-11 items (all five reviewers)

Give PASS or FAIL for each item against its spec in `round-11-fixes.md`.
- **J1–J7** (blocking): false "choosing your booster"; admin phone decision forms; `/admin/alerts` at 390; `/admin/finance` CLS; customer record CLS and the phone h1; shop item price colour; review actions.
- **K1–K8** (same build).
- **Coins:** the unchanged endpoint draws once during the other's turn, and the turn ends within 360 ms on its own clock (threejs N-1, uxpro N-7).

**Re-check anything the fixes touched as well:**
- customer order record and its sections at all widths;
- the shop delivery record;
- admin finance, catalog, shop, alerts, submissions and audit;
- every surface that shows an order title (lists, h1, "Pay for" rows, admin cards and record heading).

**Notes B left (judge, don't fail without a reason):**
- the "Progress can't load right now" line has no Refresh button, because the work read retries every 30 s and on return to the tab;
- the alerts card shows a customer reference, not a name, because the alerts read has no name (that would need the backend);
- K8 is B's call: the phone order h1 is one type token smaller and reserves two lines.

## Part 2: the final full pass

- **threejs:** your round-11 Part 2 was never written (the file still holds `SWEEP_PLACEHOLDER`). Do the whole round-11 final full pass now on build 14, as `round-brief-11.md` Part 2 describes. Write it in this round's file, not the old one.
- **The other four:** you did the full pass in round 11. Re-check your own round-11 FAILs and notes on build 14, and look for regressions anywhere the fixes reached. A full second sweep isn't required; report anything new you meet.

Check every item at four viewports (1440 × 900 DPR 2, 1024 × 768, 768 × 1024, 390 × 844), with keyboard and reduced motion (the device setting and the Preferences setting). Check the money rule throughout: prices, totals and order states always come from real data and never move.

## Don't fail these

- Everything listed under "Don't fail" in round briefs 8, 9, 10 and 11.
- The notes B left in `R9-B-notes.md`, `R10-B-notes.md` and `R11-B-notes.md`.
- Fixture artefacts (`environment.md` §5).
- The owner item in `round-11-fixes.md`: booster surfaces calling fixed packages "Custom rank boost". It needs a backend change and goes to the owner's final report.

## Motion evidence

Use the liveness checks (`environment.md` §6), or a headless GPU run labelled as such (§10) with the four checks and the renderer string recorded. Panes take turns as in §9 if you use the built-in browser for motion.

## Where to write

Write `<folder>/review-round-12.md`:
1. **Part 1:** PASS or FAIL for J1–J7, K1–K8 and the coin items.
2. **Part 2:** for threejs, the full pass; for the others, re-checks and anything new. Give each FAIL its repro, viewport, screenshot and fix, marked P0 to P3. Keep notes separate.

End the file with one line: **AGREE** (the redesign is done, apart from notes) or **OBJECT** (with the FAILs that block agreement).
