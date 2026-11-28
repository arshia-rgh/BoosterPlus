# Unslop · round 39 · build 42

**Build:** I checked the served manifests at the start, and all match the brief:
- Storefront and moments: `manifest-ae415a39` / `root-Bf1fyo_a`.
- Admin: `manifest-c2e69890` / `root-D3nbonhS`.
- Booster: `manifest-3e2255e5` / `root-C7oQplLL`.

**Setup:** scripts `r39.mjs`, `r39b.mjs`, `r39c.mjs`, `r39d.mjs`, then `sweep39`, `ab39`, `jade39`, `done39`, `af2r39`, `d7r39`, `sec39` and `w39`, all in my scratchpad. Read-only, no GPU.

## Part 1: re-checks

| # | Check | Verdict | Evidence |
|---|---|---|---|
| 1 | Section by order kind | **PASS** | I opened the old bookmark `/orders/{id}?section=progress#purchase-review` cold, 4 times per order at each of 1440, 1024 and 390 (48 loads). It lands on:<br>• boosts `f188c5f3` and `60860a64`: `/orders/{id}/progress#purchase-review`, current tab "Progress & sessions";<br>• shop `54cdc1db` and account `2beb26da`: `/orders/{id}/delivery#purchase-review`, current tab "Delivery".<br>"Your purchase review" is in view and clear of the sticky header in 48 of 48 loads: top 108 against a 65 px header at 1440 and 1024, and 97 against 57 at 390.<br>A per-frame log of the record's current tab shows only the final tab, so there's no Overview flash. The same holds for 6 clicks from `/reviews/…001` (1440 and 390). |
| 2 | No jump on landing | **PASS** | CLS 0 on all 48 cold loads, and 0 on the clicks. |
| 3 | Focus | **PASS** | After every landing and click, focus is on the H2 "Your purchase review", not the order h1. |
| 4 | Route focus elsewhere | **Normal navigations PASS.** The wanted-accounts landing **fails** (AL1). | Client navigation from `/account` to Orders, Wallet and Messages, and from the hub to Accounts, focuses each page's h1.<br>**AL1:** the admin "View on site ↗" link (`Anchor`, new tab) points to `/games/{slug}/accounts#wanted-accounts`. On a cold load of that URL at 1440 and 390, the page stays at the top (`scrollY` 0, with the section 1,635 / 3,374 px down) and focus is on body. The section renders client-side after data, so it's not in the server HTML for the browser to scroll to, and `RouteFocus` skips the first load.<br>The coordinator already tracks this as AL1 (P2), fixed for build 43.<br>Also, in this review setup the relative link resolves to the admin host (5302), where `/games/…` is "Page not found". In production, `Anchor`'s portal rewriting should send it to the storefront; that isn't verifiable here. |

## Part 2: smoke

Compared with build 41 (round 38):
- **Sweep:** 528 of 528 loads. 0 status errors, 0 overflow, 0 broken images, 0 raw keys, 0 page errors, 0 line-start "·", 0 CLS above 0.01. Only the known "Continue" × 2. No text or h1 changes.
- **Section sweep:** 164 of 164 views clean.
- **Weights:** only the browser-default `strong` and `th` compute above 600.
- **Money:** 1,689 amounts, all champagne. The flags are identical to round 38.
- **Jade:** 0 in 104 loads.
- **AF2, moments and D7 (39 of 39):** unchanged.

## Notes

The recorded follow-ups from rounds 28–38 still stand.

**OBJECT:** AL1 (P2) only. The wanted-accounts `#fragment` landing stays at the top of the page with focus on body. It's already being fixed for build 43. Every purchase-review fix (items 1–3) and the normal route focus pass, and nothing regressed.
