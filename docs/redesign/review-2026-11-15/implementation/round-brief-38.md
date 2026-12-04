# Round 38 brief · build 41

28 November 2026. A very short round. Build 41 is build 40 plus one fix: the purchase-review link from round 37. Record: `R28-B-build41.md`.

Context: the scanner hotfix SCANNER238 went live today, separately from the redesign. The review build's scanner code is identical to it.

## Build

The review servers were restarted on build 41 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-31ebce26` | `root-Bf1fyo_a` (unchanged) |
| 5302 admin | `manifest-2f04fb97` | `root-D3nbonhS` (unchanged; the admin link is unchanged) |
| 5303 booster | `manifest-ede9a1ca` | `root-C7oQplLL` (unchanged) |

## Part 1 · Re-check

The purchase-review link (impeccable, design-pro, threejs F1, ui-ux-pro-max F-1):
- On `/reviews/{id}` (for example `730280b5…`), "Edit or withdraw from your purchase" links to `/orders/{id}/progress#purchase-review`, with no `?section=`.
- Clicking it lands on Progress with "Your purchase review" scrolled into view, clear of the sticky header. Check at 1440 and 390.
- Opening `/orders/{id}?section=progress#purchase-review` directly (an old bookmark) also ends with the panel in view.
- The staff link on `/admin/reviews/{id}` is unchanged.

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

Everything recorded in rounds 28–37.

## Where to write

Write `<your folder>/review-round-38.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
