# threejs · review round 40 · build 43

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-f48641f4` / `root-Bf1fyo_a`;
- admin: `manifest-133662d7` / `root-D3nbonhS`;
- booster: `manifest-c7d54f86` / `root-C7oQplLL`.

Evidence is in `threejs/screenshots/r40/`:
- `rev40.mjs`, `sus.mjs`, `act2.mjs` and `redo.mjs`;
- the full sweep, class scan, `p28`, `p29`, `p30`, `p32` and `p34`.

## Part 1 · Re-checks

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 1 | **AL1, #wanted-accounts** | **PASS** | **Cold** `/games/mobile-legends/accounts#wanted-accounts`, 3 loads each at 390, 1024 and 1440 (9 of 9): the section is in view below the sticky header and game bar (top 136 px under 57 px at 390; 144 px under 65 px at 1024 and 1440). **Focus** is on `section#wanted-accounts`. There's **one** scroll burst. CLS is 0 at 390, 0.0014 at 1024 and 0.0007 at 1440, all from the known `div.header-actions` shift. **By click:** the hub has no direct link, so I went from the hub's Accounts tab to the page's own "#wanted-accounts" link. At all three widths it lands the same way, with focus on the section, one scroll and CLS 0. |
| 2 | #purchase-review unchanged | **PASS** | Cold `?section=progress#purchase-review` at 390, 1024 and 1440 for all four orders. The boosts land on `/progress` and shop and account orders on `/delivery`. The panel sits clear of the header, focus is on h2 "Your purchase review", CLS is 0 and there's **exactly one** scroll burst (12 of 12). |
| 3 | Route focus elsewhere | **PASS** | Client navigation from `/account` to Orders and Wallet focuses h1 "Orders" and "Wallet". A client navigation (pushState plus popstate) to `/account#no-such-target` falls back to h1 "Your account" after the wait. |

**The two mobile-run suspects:**
- **Custom boost "Your goal":** `getByRole("region", { name: /Your goal/ })` finds exactly one visible region at 390, 768, 1024 and 1440. At 320, 360 and 390 it fits with no overflow (doc and region scroll 0) and shows its From/To rows. Nothing wrong seen.
- **Admin shop order "Action" select:** the review fixture has no `combobox` named Action on `/admin/shop/orders`, `/admin/shop`, `/admin/shop/suppliers`, `/admin/orders?kind=shop` or the fulfillment sections of three shop orders, at 768 or 1440. So I can't exercise it here. I'm leaving it to B's triage.

## Part 2 · Smoke

- **Full sweep:** 3,006 of 3,012 visits first time, with 0 flags. The six missing visits timed out waiting for `networkidle` during the network outage (sweep wall time 20:18–22:43). I **reran all six**:
  - customer `/account/security` at 390;
  - storefront `/` and `/games/mobile-legends/accounts` at 390, Animated scenes: Off;
  - admin `/admin/orders/1b7f17f9…` and `60860a64…` fulfillment at 768;
  - admin `3cd72184…` messages at 1440.

  All six load with no console errors, failed requests, overflow or broken images. So the coverage is 3,012 of 3,012.
- **Money and jade:** class totals are identical to build 42 on all 17 lanes. Money is champagne and jade-on-state is 0.
- **AF2 plates:** identical to round 28.
- **D7:** all 51 table views pass.
- **Section sweep:** 250 tabs, axe-clean, with no run errors.
- **Layout shift:** only the known header/wallet-chip shift.
- **Weights:** 0 author-computed weights above 600.

## Verdict

**AGREE.** AL1 lands on the wanted-accounts section with focus, one scroll and no shift, cold and by click, at three widths. #purchase-review and route focus are unchanged, and the smoke (with the six outage visits rerun) found nothing new.
