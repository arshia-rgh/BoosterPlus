# Round 37 · impeccable · build 40

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest | Root CSS |
|---|---|---|
| 5301, 5304 | `manifest-2e85f476` | `root-Bf1fyo_a` |
| 5302 | `manifest-18c1fb1b` | `root-D3nbonhS` |
| 5303 | `manifest-ede9a1ca` | `root-C7oQplLL` |

**Method:**
- Headless Chromium 153. Every non-GET request is aborted, and no GPU is used.
- Evidence is in `impeccable/r37-evidence/`:
  - **Items and the customer link sweep:** `items.mjs`, results in `r37/items.jsonl`.
  - **Section crawl:** `sections.mjs`.
  - **Smoke:** `weights35.mjs`, `smoke37.mjs` with `pxdiff.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `cls37.mjs`, `jade-state.mjs`.
  - **Logs:** `logs/`.

## Part 1 · Re-checks

| Item | Verdict | Evidence |
|---|---|---|
| 1. AK1, shop delivery | **PASS** | On `54cdc1db` at 1440 and 390, "View delivery proof in Messages" is `/orders/{id}/messages?channel=support`. Clicking it lands there with the Messages tab current (`aria-current="page"`) and the chat shown.<br>`cdebd876` (delivery processing) doesn't render the link in this fixture. In source, one `sectionLocation` link carries both labels ("View delivery proof in Messages" / "Open order Messages"), `shop/delivery.tsx:567–576`. |
| 2. Shared chat from Progress | **PASS** | On `208636ff/progress` at both widths, "Shared chat" is `/orders/{id}/messages?channel=coordination`. It opens with the Messages tab current, "Shared chat" `aria-current="true"` and the chat shown. |
| 3. Customer audience toggle | **PASS** | On `208636ff/messages`, switching Shared → Private → Shared keeps `/orders/{id}/messages?channel=coordination` or `?channel=support`, never `?section=`. The audience is `aria-current="true"` and the tab `"page"`. axe `landmark-unique`, `aria-allowed-attr` and `heading-order` are clean at 1440 and 390. |
| 4. Sign-in return with a channel | **PASS** | `…/messages?channel=coordination` returns there with the chat shown, and `?channel=support` returns there.<br>**Dropped to the bare path:** `channel=bogus`, a duplicated channel, `%73upport`, and `channel` on help, progress or the bare order.<br>**Sent to `/account`:** `//evil.example/x`, `https://evil.example/`, `/orders/{id}/../../admin`, `/admin/orders/…` and `/booster/orders/…`. |
| 5. Staff links unchanged | **PASS** | The admin order and submission records and `/admin/shop/orders`, and three booster order records, use `?section=…` (4–10 links each) and no customer-style paths. |

**Whole-app sweep (P3, one leftover):** I collected every link on 118 customer pages: public, every customer route, and every order × section. The only `?section=` hrefs are:
- the `/reviews/{id}` and `/sell/{id}` record tabs, which use `?section=` by design and work, per the section crawl;
- one leftover: on `/reviews/{id}`, "Edit or withdraw from your purchase" is `/orders/{id}?section=progress#purchase-review` (`reviews/pages.tsx:795`).

The route redirects that link to `/orders/{id}/progress` with the Progress tab current, but the `#purchase-review` hash is lost. At 1440 and 390 the buyer lands at the top with focus on the h1, and "Your purchase review" is out of view (`r37/review-edit-*.png`). Reported to the coordinator.

## Part 2 · Smoke

| Area | Result |
|---|---|
| Weights | 346 views across the three apps at 1440 and 390: **0** author-styled text above 600; only the browser-default `strong` at 700 (181), drawn at 600. |
| Section sweep | 352 views: **0** heading-order or landmark-unique failures, **0** look differences. |
| Storefront | Pixel diff against build 39: 8 of 12 pages identical. Home and the hub at 390 and 1440 differ only by the Shop card's "10+ items" line, in exactly round 31's bands. The fixture figures went stale at 08:21 UTC and I captured at 08:22 UTC, so the count is hidden by design. No money is off-colour, 0 page errors. |
| Jade on state elements | 350 views: **0**. |
| AF2 | Unchanged at four widths. |
| Moments on 5304 | 21 of 21 views identical to round 36. |
| D7 tables | 21 views at each of 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 broken words. |
| Layout shift on changed routes | **0** on all 10: shop delivery, both channel URLs, Progress and `/reviews/{id}`, at 390 and 1440. |

## Findings

No P0, P1 or P2.

**P3:** the review page's "Edit or withdraw from your purchase" link (`reviews/pages.tsx:795`) still uses `/orders/{id}?section=progress#purchase-review`. The redirect keeps the section but drops the hash, so the buyer lands at the top of Progress rather than at their purchase review.

The recorded follow-ups from rounds 28–36 still stand.

## Verdict

AK1 is fixed; the shared-chat link, the customer audience toggle and the channel-aware sign-in return all work; staff links are unchanged. The smoke is clean. One customer link outside the sweep's reach still uses the old form and loses its anchor, which is minor.

AGREE: build 40 is done, apart from the P3 note on the review page's "Edit or withdraw from your purchase" link.
