# threejs · review round 35 · build 38

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-1940ce74` / `root-Bf1fyo_a`;
- admin: `manifest-687a6a30` / `root-D3nbonhS`;
- booster: `manifest-4a990c14` / `root-C7oQplLL`.

Evidence is in `threejs/screenshots/r35/`:
- `p34.mjs WEIGHT`, with the classifier now treating `th` at 700 as the browser's default `bold`;
- `fin.mjs`: order cards;
- the full sweep, class scan, `p28`, `p29` (CLS), `p30` (D7) and `p32` (TABS).

## Part 1 · Re-checks

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 1 | **Weights** (my round-34 objection) | **PASS** | On every route at 1440, in the storefront, customer, admin and booster groups, **0 elements** have an author-computed weight above 600. Every heavy text node left is the browser default: `strong`/`b` at `bolder` or `th` at `bold` (storefront 8, customer 120, admin 152, booster 58), which the brief allows. My flagged elements (`.wallet-disclosure-title`, `.discount-percent`, `.order-card-game`, `.order-state-label`, `dt`, `dd`, `legend`) no longer appear. "Your order is finished." on completed shop and account orders is 20 px / 600. Class scan totals are unchanged from build 37 on all 17 lanes, so no colour or role change came with the weight change. |
| 2 | **Completed boost without a climb** | **PASS (as far as the fixture reaches)** | The fixture has no completed fixed-package boost, so the exact new case isn't present. On the completed climb `f188c5f3` the rank-up block is unchanged: it's present, with "Mythic ★0 / Your order is finished." in the block. The completed custom boost without a rank-up (`60860a64`) shows the status card: h2 "Your order is finished." at 20 px / 600 with its reason. Completed shop (`54cdc1db`) and account (`2beb26da`) orders show the same card. |

## Part 2 · Smoke

- **Full sweep:** 3,012 of 3,012 planned visits at four viewports and three motion modes, with 0 flags.
- **Money and jade:** class totals are identical to build 37 on all 17 lanes. Money is champagne and jade-on-state is 0.
- **AF2 plates:** identical to round 28.
- **D7:** all 51 table views at 1280–1440 pass.
- **Section sweep:** 258 `?section=` tabs, axe-clean.
- **Layout shift** on the changed routes: 0 at 390. Only the known header/wallet-chip shift appears at 1440 (0.0003–0.0007).

## Verdict

**AGREE.** The weights fix holds in every app (0 author weights above 600), the completed-order cards render, the rank-up block is unchanged, and the smoke found nothing new.
