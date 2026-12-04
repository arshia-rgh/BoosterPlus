# Unslop · round 38 · build 41

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-31ebce26` / `root-Bf1fyo_a`.
- Admin: `manifest-2f04fb97` / `root-D3nbonhS`.
- Booster: `manifest-ede9a1ca` / `root-C7oQplLL`.

**Setup:** scripts `r38.mjs`, then `sweep38`, `ab38`, `jade38`, `done38`, `af2r38`, `d7r38`, `sec38` and `w38`, all in my scratchpad. Read-only, no GPU.

## Part 1: the purchase-review link

**PASS.**
- **Link:** on `/reviews/730280b5-…-001`, at 1440 and 390, "Edit or withdraw from your purchase" links to `/orders/f188c5f3-…/progress#purchase-review`, with no `?section=`. The other three reviews don't offer the link (they're pending, hidden or published without edit rights).
- **Click:** it lands on `/orders/{id}/progress#purchase-review` with "Your purchase review" in view and clear of the sticky header:
  - at 1440: top 108 px, header bottom 65 px;
  - at 390: top 97 px, header bottom 57 px.
- **Old bookmark:** `/orders/{id}?section=progress#purchase-review` is rewritten to `/orders/{id}/progress#purchase-review` and ends at the same position.
- **Staff link:** "Review original purchase" on `/admin/reviews/{id}` still uses `?section=fulfillment#purchase-review`.
- **The rest of `/reviews`:** the only other `?section=` links there are the review record's own tabs (Overview, Accepted policy, History), like the `/sell` record tabs.
- **A gap in round 37:** my customer-link crawl that round didn't include `/reviews/{id}`, which is why it didn't catch this link. I've added it to the routes I check.

## Part 2: smoke

Compared with build 40 (round 37):
- **Sweep:** 528 of 528 loads. 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01. Only the known "Continue" × 2. The only text change is fixture dates on one support thread.
- **Section sweep:** 164 of 164 views clean.
- **Weights:** only the browser-default `strong` and `th` compute above 600.
- **Money:** 1,689 amounts, all champagne. The flags are identical to round 37.
- **Jade:** 0 in 104 loads.
- **AF2, moments and D7 (39 of 39):** unchanged.

## Notes

The recorded follow-ups from rounds 28–37 still stand.

**AGREE:** the purchase-review link is fixed on build 41, and nothing regressed.
