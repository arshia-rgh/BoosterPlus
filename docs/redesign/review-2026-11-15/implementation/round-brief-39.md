# Round 39 brief · build 42

28 November 2026. A short round. Build 42 is build 41 plus three fixes, all on the purchase-review link: design-pro's two P2s and impeccable's P3. Record: `R28-B-build42.md`, and `R28-B/e2e/changes.md` under "Round 38".

Build 41's full server run passed all 780 desktop browser tests. A full run on build 42 follows.

## Build

The review servers were restarted on build 42 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-ae415a39` | `root-Bf1fyo_a` (unchanged) |
| 5302 admin | `manifest-c2e69890` | `root-D3nbonhS` (unchanged) |
| 5303 booster | `manifest-3e2255e5` | `root-C7oQplLL` (unchanged) |

Admin and booster change because the shared record shell and route-focus code changed.

## Part 1 · Re-checks

1. **Section by order kind (design-pro P2).** "Edit or withdraw from your purchase" on `/reviews/{id}`, and the old `?section=progress#purchase-review` bookmark, land on:
   - boost (`f188c5f3`, `60860a64`): `/orders/{id}/progress#purchase-review`;
   - shop (`54cdc1db`) and account (`2beb26da`): `/orders/{id}/delivery#purchase-review`.

   In each case the right tab is current and the review panel shows, in view, clear of the sticky header. No Overview flash.
2. **No jump on landing (design-pro P2, §11.3).** Cold loads with the hash have CLS ≤ 0.1 at 1440, 1024 and 390 for boost, shop and account orders. B measured 0 on 90 of 90 loads.
3. **Focus (impeccable P3).** After arriving, "Your purchase review" is focused, not the order h1.
4. **Route focus elsewhere (the shared change).** Client navigation to a new path with a `#fragment` now leaves focus to that target, as a browser does. Other route changes still focus the page h1. Spot-check a few normal navigations (h1 focused), and the admin wanted-accounts link to `/games/{slug}/accounts#wanted-accounts`: it should land on the section with focus not lost on body.

## Part 2 · Smoke

Short:
- money unchanged and champagne;
- jade 0;
- AF2 and the moments unchanged;
- D7 passes;
- section sweep clean;
- CLS 0 on the changed routes;
- no weights above 600.

## Known, don't fail

Everything recorded in rounds 28–38.

## Where to write

Write `<your folder>/review-round-39.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
