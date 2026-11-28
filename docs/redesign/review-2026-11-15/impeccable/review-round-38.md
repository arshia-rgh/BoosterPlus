# Round 38 · impeccable · build 41

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest | Root CSS |
|---|---|---|
| 5301, 5304 | `manifest-31ebce26` | `root-Bf1fyo_a` |
| 5302 | `manifest-2f04fb97` | `root-D3nbonhS` |
| 5303 | `manifest-ede9a1ca` | `root-C7oQplLL` |

**Method:**
- Headless Chromium 153. Every non-GET request is aborted, and no GPU is used.
- Evidence is in `impeccable/r38-evidence/`:
  - **Re-check:** `recheck.mjs`, results in `r38/items.jsonl`, screenshots `r38/click-*.png` and `r38/bookmark-*.png`.
  - **Section crawl:** `sections.mjs`.
  - **Smoke:** `weights35.mjs`, `smoke38.mjs` with `pxdiff*.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `cls38.mjs`, `jade-state.mjs`.
  - **Logs:** `logs/`.

## Part 1 · Re-check: the purchase-review link

| Check | Verdict | Evidence |
|---|---|---|
| The link | **PASS** | On `/reviews/730280b5…`, "Edit or withdraw from your purchase" is `/orders/f188c5f3…/progress#purchase-review`, with no `?section=`. |
| Clicking it | **PASS** | At 1440 (click) and 390 (tap) it lands on `…/progress#purchase-review` with "Progress & sessions" current. "Your purchase review" is in view: its heading starts at y 108 (1440) and 97 (390), below the sticky header's bottom (65 and 57). |
| An old bookmark | **PASS** | Opening `/orders/f188c5f3…?section=progress#purchase-review` directly ends on `…/progress#purchase-review` with the panel at the same place, at both widths. The direct path URL is the same. |
| Staff link | **PASS** | On `/admin/reviews/730280b5…`, "Review original purchase" is still `/admin/orders/{id}?section=fulfillment#purchase-review`. |

**Note (P3, not blocking):** after the click, keyboard focus stays on the order's h1 at the top of the page while the view shows the purchase-review panel. A keyboard user who presses Tab continues from the top rather than from the panel they were sent to. Focusing the panel's heading (`tabindex=-1`) after the scroll, as the Payment section does with `focusPayment`, would align focus with the view.

## Part 2 · Smoke

| Area | Result |
|---|---|
| Weights | 346 views across the three apps at 1440 and 390: **0** author-styled text above 600; only the browser-default `strong` at 700 (182), drawn at 600. |
| Section sweep | 352 views: **0** heading-order or landmark-unique failures, **0** look differences. |
| Storefront | Pixel diff against build 39's captures, which also had fresh figures: 10 of 12 pages identical. Home differs only in one 12 px band, the relative review date (fixture text). Against build 40 the differences are the "10+ items" bands reversed: build 40 was captured with stale figures, build 41 with fresh ones. No money is off-colour, 0 page errors. |
| Jade on state elements | 350 views: **0**. |
| AF2 | Unchanged at four widths. |
| Moments on 5304 | 21 of 21 views identical to round 37. |
| D7 tables | 21 views at each of 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 broken words. |
| Layout shift on changed routes | **0** on all 10: `/reviews/{id}`, Progress, both channel URLs and shop delivery, at 390 and 1440. |

## Findings

No P0, P1 or P2.

**P3:** focus stays on the h1 after the purchase-review jump (above).

The recorded follow-ups from rounds 28–37 still stand.

## Verdict

The purchase-review link now goes straight to the panel: from the review page, from an old bookmark and from the direct URL, clear of the sticky header at both widths. The staff link is unchanged and the smoke is clean.

AGREE: build 41 is done, apart from the P3 note on focus after the purchase-review jump.
