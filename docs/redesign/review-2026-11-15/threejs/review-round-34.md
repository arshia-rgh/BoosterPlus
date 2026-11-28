# threejs · review round 34 · build 37

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-194063a1` / `root-Bf1fyo_a`;
- admin: `manifest-c7b707fe` / `root-D3nbonhS`;
- booster: `manifest-b57d7edb` / `root-C7oQplLL`.

Every script checks the served manifest on each page. Evidence is in `threejs/screenshots/r34/`:
- `race-desktop.txt` and `race-mobile.txt`, with one folder per run (`d15nav.mjs`, `d15mob.mjs`);
- `p34.mjs`, `upl.mjs` and `wsrc.mjs`;
- `p32` (ORDERS, TABS);
- the full sweep, class scan, `p28`, `p29` (CLS) and `p30` (D7).

## Part 1 · Re-checks

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 1 | **D15 race (my F1)** | **PASS** | **46 of 46 runs**: 23 at 1440 using the rank ladder, and 23 at 390 using the From/To rank sheets. Each run builds a full climb (Epic V ★2 → Mythic ★0, server, 24/72 h), presses Review order, then "Sign in to continue", and signs in as maya. Every run reached `/login?returnTo=/games/mobile-legends/boosting/custom?step=review`. Every run landed on the custom page with the draft restored ("From Epic V ★2 / To Mythic ★0") and exactly **one** restore notice, and **0** notices after a clean reload. No navigation log contains a `/login?step=…` rewrite; build 36 had one in each of its ~9-in-23 failing runs. **Disallowed returns:** `/orders/{id}/admin`, `/admin/orders` and `//evil.example/x` land on `/account`. **Order-section returns:** help, messages, progress, payment and `?section=help` return to their section. |
| 2 | **Weights** | **FAIL (P3)** | "Your order is finished." on a completed shop order is 20 px / 600, which passes. But on every route at 1440 in all three apps, **author CSS still computes 650 or 750**. The matched rules (CDP) include `.wallet-disclosure-title { font-weight: 650 }` (wallet "Recent top-ups"), `.orders-workspace-list .customer-order-list .order-card-game` → 650, `.discount-percent` → 750 ("Up to 40%" on `/admin/discounts`) and `.order-state-label` → 650. `dd`, `dt`, `legend`, `th` and `strong` elements also compute 650 in the customer, admin and booster apps. The 338 elements at 700 are the browser's default `bolder` on `b`/`strong`/`th`, which the brief allows. **Cause:** B's sweep replaced `700|800|900|bold|bolder` only, so non-round 650/750 slipped through. The served CSS dates from 04:11. The working source no longer contains any 650 or 750 (edited at 04:20, after build 37), so the fix may already be in progress. **Fix:** cap those at 600 and rebuild. **Acceptance:** no author computed weight above 600 on any route. |
| 3 | Wallet activity | **PASS** (labels not exercised) | No entry eyebrow repeats "Wallet activity": it appears once as the h1 and once as the nav link. The fixture has no `legacy_refund` or `legacy_seller_payout` rows (B notes the mock's kinds are generated), so "Refund" and "Account sale proceeds" weren't rendered here. No raw `legacy_` text shows. |
| 4 | Upload-pending Continue | **PASS** | On the custom boost Details step at 1440 and 390, after choosing a PNG for "Current-rank screenshot", both the summary card's and the bar's Continue / Review order become `disabled`. The field says "Finish checking or remove the selected image before continuing." The fixture can't complete an upload ("Upload not yet ready"), so re-enabling after a successful check wasn't exercised. |
| 5 | Conditional fields on Details | **Not exercised** | The fixture's published MLBB form has no "Single hero" preference, which matches the brief's note that MLBB is unaffected. No regression: Details shows its usual fields. |
| 6 | Support "Manage conversation" | **PASS** | At 768 and 1440 it's `h2.section-heading`, 16 px / 600 / 20.8 px, and axe heading-order and landmark-unique are clean. |

## Part 2 · Smoke

- **Full sweep:** 3,012 of 3,012 planned visits at four viewports and three motion modes, with 0 flags.
- **Money and jade:** class scan totals are identical to build 36 on all 17 lanes. Money is champagne and jade-on-state is 0.
- **AF2 plates:** identical to round 28.
- **D7:** all 51 table views at 1280–1440 pass.
- **Layout shift** on the changed routes: 0 at 390. Only the known header/wallet-chip shift appears at 1440.
- **Section sweep:** axe on 258 `?section=` tabs (customer, admin, booster) finds 0 violations. I didn't run a separate look-difference sweep; B's look probe and my class totals are unchanged.

## Verdict

**OBJECT: item 2, weights (P3).** Build 37 still serves author weights of 650 and 750 in all three apps. The working source already looks fixed, so a rebuild should clear it. My F1 race is fixed (46 of 46 on desktop and phone), and every other item passes or is a fixture limit.
