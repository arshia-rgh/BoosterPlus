# threejs · review round 38 · build 41

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-31ebce26` / `root-Bf1fyo_a`;
- admin: `manifest-2f04fb97` / `root-D3nbonhS`;
- booster: `manifest-ede9a1ca` / `root-C7oQplLL`.

Evidence is in `threejs/screenshots/r38/`:
- `rev38.mjs`;
- the full sweep, class scan, `p28`, `p29`, `p30`, `p32` and `p34`.

## Part 1 · Re-check: the purchase-review link (my round-37 F1)

| Check | Verdict | Measured |
| --- | --- | --- |
| Link target | **PASS** | On `/reviews/730280b5…`, "Edit or withdraw from your purchase" links to `/orders/f188c5f3…/progress#purchase-review`, with no `?section=`. |
| Landing (click) | **PASS** | It lands on `/orders/f188c5f3…/progress#purchase-review`, with "Progress & sessions" as `aria-current="page"`. "Your purchase review" (`#purchase-review`) is in view: top 80 px under a 57 px sticky header at 390, and 88 px under 65 px at 1440, so 23 px clear in both. |
| Old bookmark | **PASS** | Opening `/orders/f188c5f3…?section=progress#purchase-review` directly normalises to `/progress`, keeps the hash and ends with the panel in view at the same positions, at 390 and 1440. So does `/progress#purchase-review`. |
| Staff link | **PASS** | On `/admin/reviews/730280b5…`, "Review original purchase" still goes to `/admin/orders/5eed0a7b…?section=fulfillment#purchase-review`. |

## Part 2 · Smoke

- **Full sweep:** 3,012 of 3,012 planned visits, with 0 flags.
- **Money and jade:** class totals match build 39 on all 17 lanes. Round 37's two small decreases (admin 1440 jade, customer 390 raw) are back to their usual values, so they were run variance, not product changes. Money is champagne and jade-on-state is 0.
- **AF2 plates:** identical to round 28.
- **D7:** all 51 table views pass.
- **Section sweep:** 250 tabs, axe-clean.
- **Layout shift:** only the known items: the header/wallet chip, and the hub "10+ items" line at 1440 (0.0031).
- **Weights:** 0 author-computed weights above 600.

## Verdict

**AGREE.** The purchase-review link now lands on the review, clear of the header, from the link and from an old bookmark. The smoke found nothing new.
