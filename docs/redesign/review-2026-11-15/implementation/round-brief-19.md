# Round 19 · build 22: re-checks of Y1–Y9 and a final whole-product pass

**Build 22**, verified by the coordinator on 24 November 2026 at 21:14 Tehran time. Both fixtures and all four apps were restarted together, so fixture state is fresh: sign in again.

| Server | App | Manifest | Root CSS |
|---|---|---|---|
| 5301 | storefront, fixture 8100 | `manifest-e4dd8120` | `root-DdaTfjsi` |
| 5302 | admin (`/admin`), fixture 8100 | `manifest-38b1cd6f` | `root-C8M28u3l` |
| 5303 | booster, fixture 8100 | `manifest-8701ac0f` | `root-pPNf1ku7` |
| 5304 | moments storefront, fixture 8101 | `manifest-e4dd8120` | `root-DdaTfjsi` |

Each served file matches its build-22 file, and both fixtures answer 200. Fixture 8100 includes the admin order-conversation handler added at 18:29 in round 18. The moments qualify for about 24 hours from the restart.

**Round 18 on build 21** passed 14 of the 15 X items with every reviewer.
- **AGREE:** unslop and A.
- **OBJECT on Y1:** impeccable, threejs, design-taste-frontend and ui-ux-pro-max. Y1 is the purchase-review total moving when the dialog re-centres after its first visible frame.

Build 22 is build 21 plus Y1–Y9 (`round-18-fixes.md`). B's ordered §4 run and every Y1–Y9 acceptance check passed on build 22 itself; see `R19-B.md`.

## Part 1: re-check Y1–Y9 (all five reviewers)

Give PASS or FAIL for each item against its acceptance in `round-18-fixes.md`. For Y1, start the frame sampler before Review order. Cover the package, custom-boost, account and shop reviews at 390, 768, 1024 and 1440, in normal motion and under both reduced-motion settings, with at least 5 opens per cell at 768. Your own round-18 sampler is the reference.

## Part 2: whole-product regression pass

Use the coverage of `round-brief-17.md` and `round-brief-18.md`: every storefront, customer, admin and booster surface, four viewports, keyboard, both reduced-motion settings, the money rule and the two moments on 5304. Pay particular attention to the surfaces Y1–Y9 touched:
- every purchase-review dialog and the other money dialogs;
- supplier settings;
- the shop review's focus return;
- the customer list retries;
- every "·" joined line at 390;
- the screens whose button emphasis changed;
- the article editor;
- the seller discount request.

## Don't fail these

- Everything under "Don't fail" in round briefs 8–18, and the notes in the B and A reports up to `R19-B.md`.
- Fixture artefacts (`environment.md` §5), such as "6400 USD · bsc", the "mobile-legends" slug and the `/__review/signin` shortcut on Back.
- The owner items in `final-report.md`.

## Where to write

Write `<role>/review-round-19.md`:
1. Part 1: PASS or FAIL for Y1–Y9.
2. Part 2: regressions and anything new. Give each FAIL its repro, viewport, evidence and fix, marked P0 to P3, and report a confirmed blocker as soon as it reproduces.

End the file with one line:
- **AGREE:** the redesign is done, apart from notes.
- **OBJECT:** list the FAILs that block agreement.

If you need a quiet GPU window for timing, ask the coordinator, who will confirm the pause with every session before it starts.
