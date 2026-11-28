# threejs · review round 37 · build 40

28 November 2026. Reviewer: threejs (Claude session). Read-only. All runs are layout runs: Chromium with the GPU disabled, on `threejs.localhost`. No GPU was used.

**Manifests verified:**
- storefront and moments: `manifest-2e85f476` / `root-Bf1fyo_a`;
- admin: `manifest-18c1fb1b` / `root-D3nbonhS`;
- booster: `manifest-ede9a1ca` / `root-C7oQplLL`.

Evidence is in `threejs/screenshots/r37/`:
- `p37.mjs` (LINKS, RET, STAFF, SWEEP) and `rev.mjs`;
- the full sweep, class scan, `p28`, `p29`, `p30`, `p32` and `p34`.

## Part 1 · Re-checks

| # | Item | Verdict | Measured |
| --- | --- | --- | --- |
| 1 | AK1, shop delivery | **PASS** | On `54cdc1db…/delivery` and `cdebd876…/delivery`, at 390 and 1440, "View delivery proof in Messages" goes to `/orders/{id}/messages?channel=support`. It lands there with Messages as `aria-current="page"` and the chat shown. |
| 2 | Shared chat from Progress | **PASS** | On `208636ff…/progress`, "Open the shared chat" lands on `/orders/{id}/messages?channel=coordination`, with "Shared chat" as `aria-current="true"` and the chat shown. |
| 3 | Customer audience toggle | **PASS** | On `/orders/208636ff…/messages`, the toggles are `/messages?channel=support` and `?channel=coordination`, with no `?section=`. Switching keeps the path. The audience is `true` and the tab is `page`. |
| 4 | Sign-in return with a channel | **PASS** | `?channel=coordination` and `?channel=support` return to that chat. `?channel=bogus`, a duplicated channel, and `%73upport` drop the channel and land on `/messages`. `/help?channel=…` and `/progress?channel=…` drop it. `//evil.example/x`, `https://evil.example/x`, `/orders/../admin`, `…/%2e%2e/admin`, `/admin/orders` and `/booster/orders` all land on `/account`. |
| 5 | Staff links unchanged | **PASS** | Admin and booster order records still use `?section=…`, including admin `?section=messages&channel=…`. |

## F1 · The review record's "Edit or withdraw from your purchase" loses its anchor (P3)

- **Found by my whole-app sweep for customer links carrying `?section=`.** On the storefront there are none. On customer pages, the only ones are the `/sell` seller records and `/reviews/{id}`'s own tabs, which use query sections by design, plus this one link.
- **Repro:** on `/reviews/730280b5…` (390 or 1440), "Edit or withdraw from your purchase" links to `/orders/f188c5f3…?section=progress#purchase-review`.
- **Result:** it lands on `/orders/f188c5f3…/progress` (the right section) but drops `#purchase-review`. The review it should open sits 1,950 px (390) and 1,592 px (1440) down the page, off screen.
- **Fix:** build that link as `/orders/{id}/progress#purchase-review` (the section-path form), or keep the hash when the order normalises `?section=`.
- **Acceptance:** the link lands with `#purchase-review` in view.

## Part 2 · Smoke

- **Full sweep:** 3,012 of 3,012 planned visits, with 0 flags.
- **Money and jade:**
  - Class totals match build 39, except admin 1440 jade 24 → 21 and customer 390 raw 5 → 4. Both are *fewer* hits, not new ones, so I'm not counting them.
  - Money is unchanged and champagne, and jade-on-state is 0.
- **AF2 plates:** identical to round 28.
- **D7:** all 51 table views pass.
- **Section sweep:** 250 tabs, axe-clean.
- **Layout shift:** only the known header/wallet-chip shift.
- **Weights:** 0 author-computed weights above 600.

## Verdict

**OBJECT: F1 (P3).** The review record's "Edit or withdraw from your purchase" lands without its `#purchase-review` anchor. Items 1–5 and the smoke all pass.
