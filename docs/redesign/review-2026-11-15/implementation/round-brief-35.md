# Round 35 brief · build 38

28 November 2026. A very short round. Build 38 is build 37 plus two things:
- the round-34 weights fix;
- one product fix and test-only updates from the build-37 server run.

Records: `R28-B-build38.md`, and `R28-B/e2e/changes.md` under "Round 34: weights between 601 and 999" and "Build 37 server run triage".

## Build

The review servers were restarted on build 38 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-1940ce74` | `root-Bf1fyo_a` (unchanged) |
| 5302 admin | `manifest-687a6a30` | `root-D3nbonhS` (unchanged) |
| 5303 booster | `manifest-4a990c14` | `root-C7oQplLL` (unchanged) |

## Part 1 · Re-checks

1. **Weights (threejs round 34, and the P3 from everyone).**
   - No author CSS computes above 600 in any of the three apps.
   - The only exceptions are the browser defaults: `strong` (`bolder`) and `th` (`bold`). They draw at 600 because the face caps there.
   - Re-check the elements you flagged: `.wallet-disclosure-title`, `.discount-percent`, `.order-card-game`, `.order-state-label`, dt, dd and legend.
   - Nothing looks different.
   - Note: `frontend/build/client/` is a stale 16 October build that no server serves; ignore it.
2. **Completed boost without a climb (new, from the server run).**
   - A completed boost whose order makes no climb (a fixed package) now shows its status card: the h2 "Your order is finished." and its reason.
   - Before this fix, the card was missing entirely.
   - On a completed climb (for example `f188c5f3`), the rank-up block is unchanged.

## Part 2 · Smoke

Short:
- money unchanged and champagne;
- jade-on-state 0;
- AF2 and the moments unchanged;
- D7 tables pass;
- the section sweep is clean;
- CLS 0 on the changed routes.

## Known, don't fail

Everything recorded in rounds 28–34. That includes the `/admin/support/{id}` 0.0053 load shift at 1440.

## Where to write

Write `<your folder>/review-round-35.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
