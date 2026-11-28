# Round 36 · impeccable · build 39

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest | Root CSS |
|---|---|---|
| 5301, 5304 | `manifest-432be9ab` | `root-Bf1fyo_a` |
| 5302 | `manifest-bab9e71e` | `root-D3nbonhS` |
| 5303 | `manifest-4a990c14` | `root-C7oQplLL` |

**Method:**
- Headless Chromium 153. Every non-GET request is aborted, and no GPU is used.
- Where the review data can't reach a state, I checked the source or replayed the client navigation, and say so.
- Evidence is in `impeccable/r36-evidence/`:
  - **Items:** `items.mjs`, `dig.mjs` and `r36/items.jsonl`.
  - **Section crawl:** `sections.mjs`.
  - **Smoke:** `weights35.mjs`, `smoke36.mjs` with `pxdiff.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `cls36.mjs`, `jade-state.mjs`.
  - **Logs:** `logs/`.

## Part 1 · Re-checks

| Item | Verdict | Evidence |
|---|---|---|
| 1. Account delivery links | **PASS** (source) | The fixture's account order (`2beb26da`, completed) doesn't show the access links, so I checked `resale/delivery.tsx`. "View account access in chat" / "Ask about account access" use `sectionTo("messages", "support")`, and Help/Payment use `sectionTo(admin ? "payment" : "help")`. `sectionTo` builds on `sectionLocation`, which gives `/orders/{id}/messages?channel=support` on the customer path and keeps `?section=` on staff records.<br>The rendered section links on that order (Messages, Payment, Help) are paths. |
| 2. Messages audience toggle | **PASS** | The admin `fa29eecc` Messages section shows "Retry order support" in this fixture, so I used `208636ff` and `f188c5f3` on admin and customer, at 1440. After choosing either audience, only the section tab ("Messages & proof" / "Messages") has `aria-current="page"` in the record's section nav. The shown audience has `aria-current="true"` in "Order conversation audience". axe `landmark-unique`, `heading-order` and `aria-allowed-attr` are clean (`r36/audience-*.png`). |
| 3. Payment focus | **PASS** (replayed navigation) | Accepting a quote or reserving needs a POST, so I replayed the navigation those flows make (`paymentPage()` / `parts.tsx`: `/orders/{id}/payment` with `state.focusPayment`) client-side.<br>On the unpaid `fa29eecc` at 1440 and 390, focus lands on the "Payment" h2 (`tabindex=-1`, inside its `aria-labelledby` section), so its accessible name is "Payment". On the already-paid `208636ff` there's no checkout block, so nothing takes focus, as expected. |
| 4. "Accepted agreement" | **PASS** | With the disclosure open on `208636ff`, `2beb26da` and `fa29eecc`, at 1440 and 390, there is exactly **one** region named "Accepted agreement" with its h2, and axe `landmark-unique`, `heading-order` and `region` are clean. |
| 5. Shop delivery "Open messages" | **PASS** | `shop/supplier-delivery.tsx` uses `orderSectionPath(id, "messages")`, so customers go to `/orders/{id}/messages`. |
| **Related link, not in the brief** | **FAIL (P2)** | On the completed shop order `54cdc1db`, at 1440 and 390, **"View delivery proof in Messages"** points to `/orders/{id}/delivery?section=messages&channel=support`. Clicking it lands on `/orders/{id}/delivery?channel=support`: the Delivery tab stays current and no chat shows. It's the same defect as item 1, in a second file. `shop/delivery.tsx:417–419` and `559–570` still build `{ pathname: location.pathname, search: "?section=messages&channel=support" }`, which the customer route ignores. It needs the `sectionLocation` treatment that `resale/delivery.tsx` now has; staff records keep `?section=`. Reported to the coordinator. |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Weights | 346 views across the three apps at 1440 and 390: **0** author-styled text above 600. Only the browser-default `strong` at 700 (182), which draws at 600. |
| Section sweep | 356 views: **0** heading-order or landmark-unique failures, **0** look differences. |
| Storefront | Pixel diff against build 38: 10 of 12 pages identical. Home at 1440 and 390 differs only in one 12 px band, the relative review date (fixture text, as in rounds 29 and 33). No money is off-colour, 0 page errors. |
| Jade on state elements | 350 views: **0**. |
| AF2 | Unchanged at four widths. |
| Moments on 5304 | 21 of 21 views identical to round 35. |
| D7 tables | 21, 21 and 20 views at 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 broken words. `/admin/shop/orders` at 1440 was caught mid-load by the sweep; on three fresh loads it has its table, −1 px from the region edge, no scroll, no broken words, sticky at 64 px. |
| Layout shift on changed routes | **0** on all 11: account and shop delivery, order messages, payment and overview at 390 and 1440, and the admin order Messages at 1440. |

## Findings

**P2:** "View delivery proof in Messages" on the customer shop delivery section leaves the buyer on Delivery (`shop/delivery.tsx:417–419, 559–570`). It's the item-1 defect in the shop file.

No other findings. The recorded follow-ups from rounds 28–35 still stand, including the notice-link comma.

## Verdict

The five briefed items pass: 1 in source, 3 by replayed navigation, the rest in the browser. The smoke is clean. But the same section-link defect the round fixed for account delivery is still in shop delivery, on a link a buyer uses to see their delivery proof.

OBJECT: shop/delivery.tsx's "View delivery proof in Messages" must open `/orders/{id}/messages?channel=support` on the customer side, as item 1 now does for accounts.
