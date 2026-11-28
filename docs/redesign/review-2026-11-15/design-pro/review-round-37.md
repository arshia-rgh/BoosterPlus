# design-pro · review round 37 · build 40

28 November 2026. Read-only review of build 40. No GPU and no timing. The manifests match the brief: 5301/5304 `manifest-2e85f476`, 5302 `manifest-18c1fb1b`, 5303 `manifest-ede9a1ca`, with all three root stylesheets unchanged.

**Probes:**
- `p37b`: items 1–5 (`r37/items.log`).
- `p37c`: a 220-page crawl of the customer app for `?section=` links (`r37/section-links.log`).
- `p37d`: the review-to-order link.
- `p37e`: CLS.
- `p37a`: section sweep with weights and axe, 350 views (`r37/sweep.log`).
- `capture37` + `scan37`: 232 captures.
- `p33af2`, `p27c2`, `p27w`, `p33d7` and `p28m`: AF2, the two moments, D7 and the jade sweep.

## Part 1 · Re-checks

| # | Result | Evidence |
|---|---|---|
| 1 · AK1, shop delivery | **PASS** (this was my round-36 objection). On `54cdc1db/delivery` and `cdebd876/delivery`, at 390 and 1440, "View delivery proof in Messages" has `href=/orders/{id}/messages?channel=support`. Clicking it lands there, the Messages tab is `aria-current="page"`, and the chat composer shows. | `r37/items.log` |
| 2 · Shared chat from Progress | **PASS.** On `a211eed5/progress`, "Open the shared chat" opens `/orders/{id}/messages?channel=coordination`. The chat shows, and Messages is the current page. | same |
| 3 · Customer audience toggle | **PASS.** Switching between "Private support" and "Shared chat" keeps `/orders/{id}/messages?channel=…`, with no `?section=`. The shown audience is `aria-current="true"` and the tab `"page"`, at both widths. | same |
| 4 · Sign-in return with a channel | **PASS.** Signed in, `/login?returnTo=…`:<br>• `messages?channel=coordination` and `messages?channel=support` return exactly.<br>• `channel=bogus`, a duplicated channel and `%73upport` are dropped, landing on `/messages`.<br>• `help?channel=…` and `progress?channel=…` drop the channel.<br>• `//evil.test`, `https://evil.test/x`, `../` traversal, `/admin/orders` and `/booster` all go to `/account`. | same |
| 5 · Staff links | **PASS.** The admin order records (`fa29eecc`, `cdebd876`) and the booster order record (`a211eed5`) still link sections as `?section=…`. | same |
| Whole-app sweep | **PASS for orders.** A 220-page crawl of the signed-in customer app (orders, sell, support, reviews, account) found no `/orders/{id}?section=` link, except the one note below. The 70 `?section=` hits are `/sell/{id}` and `/reviews/{id}` record tabs, whose routes use query sections by design, and they render correctly. | `r37/section-links.log` |

**Note (P3, not blocking).** On each customer review record (`/reviews/{id}`), "Edit or withdraw from your purchase" links to `/orders/{id}?section=progress#purchase-review`.
- The order route redirects this to `/orders/{id}/progress`, the right section, but **drops `#purchase-review`**.
- So the page opens at the top while the review editor is 1,592 px down (1440) or 1,950 px down (390).
- Linking `/orders/{id}/progress#purchase-review` directly (as `orderSectionPath` plus the hash), or keeping the hash through the redirect, would land on the editor.

## Part 2 · Smoke

| Check | Result |
|---|---|
| Section sweep | axe `heading-order`, `page-has-heading-one` and `landmark-unique`: **0 violations** on 350 views. Weights: only `<strong>` at the default `bolder`; nothing else is above 600. |
| Captures | 232: 228 × 200 and 4 × 404 (the intended page). 0 overflow, 0 jade text, 0 money outside champagne, 0 shadows, 0 uppercase. **Against build 39: 0 differences.** |
| CLS | 0 in 3 of 3 cold loads at 390 and 1440 on account and shop Delivery, the customer shared chat (`?channel=coordination`) and the admin order's Messages. |
| Jade, AF2, moments, D7 | Jade 0; 8/8 plates; rank-up and payment the same with motion on and reduced; 48/48 table views. |

**AGREE:** AK1 and the whole-app sweep fix my round-36 objection, the channel-aware sign-in return is strict, staff links are unchanged, and nothing moved against build 39. The review-to-order anchor is a P3 note.
