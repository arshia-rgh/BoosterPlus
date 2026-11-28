# Art director · round 38 · build 41

28 November 2026. A very short round against `implementation/round-brief-38.md`: the purchase-review link, then a smoke check.

The manifests match the brief:
- 5301 and 5304: `manifest-31ebce26`;
- 5302: `manifest-2f04fb97`;
- 5303: `manifest-ede9a1ca`.

All runs were read-only (GET and HEAD only). No GPU was used. Evidence is in `r38/`: `r38.json`, `review-link-{1440,390}.png`, `bookmark-{1440,390}.png`, `r38-tables.json`, `r38-sections.json`, `r38-weights.json` and the smoke logs.

## Part 1: re-check

| Check | Result | Evidence |
| --- | --- | --- |
| The link | **PASS** | On `/reviews/730280b5…0001`, "Edit or withdraw from your purchase" links to `/orders/f188c5f3…0007/progress#purchase-review`, with no `?section=`. |
| The click lands on the panel | **PASS** | After clicking, the URL is `/orders/…/progress#purchase-review` and the "Progress & sessions" tab is current. "Your purchase review" sits at y 108 at 1440 (the sticky header ends at 65) and at y 97 at 390 (the header ends at 57), so it is clear of the header with room to spare (`review-link-390.png`). |
| The old bookmark | **PASS** | Opening `/orders/…0007?section=progress#purchase-review` directly ends on `/orders/…/progress#purchase-review` with the panel at the same position, at both widths. |
| Staff link | **PASS** | `/admin/reviews/730280b5…` still links "Review original purchase" to `/admin/orders/…?section=fulfillment#purchase-review`. |

## Part 2: smoke

- **Money:** unchanged and champagne: wallet 22 and 23, order 6, discounts 20, quote 3, earnings 6; "Amount due USD 283.50".
- **Jade on state elements:** 0 on all 18 sweep pages.
- **Featured plates (AF2):** unchanged.
- **Rank-up:** in view on load, and one flag is written by the 1.5 s sample; with reduced motion none is written. As in round 37, one first sample taken straight after load came before the flag, which is the same load-timing effect, not a regression.
- **D7 tables:** 60 views, 0 failures.
- **Section sweep:** 52 record tabs, all axe clean.
- **CLS:** 0 on `/admin/jobs?task=` (12 cold loads).
- **Storefront:** the home, hub and `/games` heights are identical to builds 32–40. CLS is 0, apart from the known hub shift.
- **Font weights:** nothing computes above 600 except default `bolder` on `strong`.

**AGREE:** the purchase-review link and the old bookmark both land on the panel, clear of the header. The staff link is unchanged and nothing has regressed.
