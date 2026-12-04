# design-pro · review round 39 · build 42

28 November 2026. Read-only review of build 42. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-ae415a39`, 5302 `manifest-c2e69890`, 5303 `manifest-3e2255e5`, with all three root stylesheets unchanged.

**Probes:**
- `p39b`: all four reviews, clicked and as old bookmarks, at 1440 and 390 (`r39/link.log`).
- `p39c`: cold-load CLS with the hash, and route focus (`r39/cls-focus.log`).
- `p39d`/`p39e`: the wanted-accounts landing.
- `p39a`: section sweep, 350 views.
- `capture39` + `scan39`: 232 captures.
- `p33af2`, `p27c2`, `p27w`, `p33d7` and `p28m`: AF2, the two moments, D7 and the jade sweep.

## Part 1 · Re-checks

| # | Result | Evidence |
|---|---|---|
| 1 · Section by order kind (my round-38 P2) | **PASS.** At 1440 and 390, by click from `/reviews/{id}` and as the old `?section=progress#purchase-review` bookmark:<br>• boosts `f188c5f3` and `60860a64` end on `/orders/{id}/progress#purchase-review` (Progress current);<br>• shop `54cdc1db` and account `2beb26da` end on `/orders/{id}/delivery#purchase-review` (Delivery current).<br>"Your purchase review" is at y 108–134 (1440) or 97–123 (390): clear of the header, and above the bottom bar. The only URLs visited are `/progress`, then `/delivery` (a replace), so there is no Overview flash. **Note:** for shop and account reviews the link still points at `/progress` and relies on that replace redirect. Linking `/delivery` directly would avoid the extra history step, but the result is correct. | `r39/link.log` |
| 2 · No jump on landing (my round-38 P2) | **PASS.** Cold loads of `/orders/{id}/{progress or delivery}#purchase-review` for boost, shop and account orders, at 1440, 1024 and 390: **CLS 0 on 45 of 45 loads.** The click landings score 0 too. | `r39/cls-focus.log` |
| 3 · Focus (impeccable P3) | **PASS.** After every landing above (16 of 16), the focus is the h2 "Your purchase review" inside the panel, not the order h1. | `r39/link.log` |
| 4 · Route focus elsewhere | **PASS for normal navigations:** hub → Shop, Accounts, News and the orders list → a record all focus the page h1. **FAIL (P3) for the wanted-accounts link.** Admin's "View on site ↗" (`resale/wanted-admin.tsx:401`) opens `/games/mobile-legends/accounts#wanted-accounts` in a new tab. On that full load, anonymous or signed in, at 1440 and 390 and still after 3.8 s, the page stays at **scroll 0**: the section is at y 1,635 (1440) or 3,374 (390) and focus is on **body**. The section's own effect (`resale/wanted.tsx:96–106`: `scrollIntoView` plus `focus` after the list renders) **never runs**. A trace shows no `scrollIntoView` call, no scroll and no focus event. So either the router's `hash` isn't `#wanted-accounts` when `shown` turns true, or the effect isn't mounted. Separately, in the review setup the link is relative to the admin origin, so 5302 answers 404; that's the known missing portal-origin configuration. | `p39d`, `p39e` |

## Part 2 · Smoke

| Check | Result |
|---|---|
| Section sweep | axe `heading-order`, `page-has-heading-one` and `landmark-unique`: **0 violations** on 350 views. Weights: only `<strong>` at the default `bolder`. |
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 41: 0 differences.** |
| Jade, AF2, moments, D7 | Jade 0; 8/8 plates; rank-up and payment the same with motion on and reduced; 48/48 table views. |

**OBJECT: item 4's wanted-accounts landing (P3).** "View on site" from the admin wanted-accounts page opens the storefront accounts page at the top with focus on body, because `wanted.tsx`'s scroll-and-focus effect never fires on that load. The brief asks for that link to land on the section with focus not lost on body. My two round-38 P2s are fixed, and so is impeccable's focus P3, with CLS 0 on all 45 anchor loads. Nothing else moved against build 41.
