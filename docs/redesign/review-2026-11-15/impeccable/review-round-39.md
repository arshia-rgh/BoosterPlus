# Round 39 · impeccable · build 42

**Build checked** (read from the served HTML on 28 November 2026; it matches the brief):

| Server | Manifest | Root CSS |
|---|---|---|
| 5301, 5304 | `manifest-ae415a39` | `root-Bf1fyo_a` |
| 5302 | `manifest-c2e69890` | `root-D3nbonhS` |
| 5303 | `manifest-3e2255e5` | `root-C7oQplLL` |

**Method:**
- Headless Chromium 153. Every non-GET request is aborted, and no GPU is used.
- Evidence is in `impeccable/r39-evidence/`:
  - **Items 1–3:** `recheck.mjs`, results in `r39/items.jsonl`, screenshots `r39/click-*.png`.
  - **Item 4:** `focus.mjs`, results in `r39/focus.jsonl`, screenshot `r39/wanted-land-1440.png`.
  - **Section crawl:** `sections.mjs`.
  - **Smoke:** `weights35.mjs`, `smoke39.mjs` with `pxdiff.mjs`, `af28.mjs`, `d7.mjs`, `workspaces.mjs moments`, `cls39.mjs`, `jade-state.mjs`.
  - **Logs:** `logs/`.

## Part 1 · Re-checks

The fixture has one review per order kind: `730280b5` (boost `f188c5f3`), `c436d51b` (boost `60860a64`), `07336cbf` (shop `54cdc1db`) and `7d031e1c` (account `2beb26da`). Each was checked at 1440, 1024 and 390 three ways: a click (a tap at 390) on "Edit or withdraw from your purchase", the old `?section=progress#purchase-review` bookmark, and five cold loads of the final URL.

| Item | Verdict | Evidence |
|---|---|---|
| 1. Section by order kind | **PASS** | Boost orders end on `/orders/{id}/progress#purchase-review` with "Progress & sessions" current. Shop and account orders end on `/orders/{id}/delivery#purchase-review` with "Delivery" current. That holds in all 36 click, bookmark and cold-load cases.<br>**Panel position:** "Your purchase review" is in view, its heading at y 108–109 (1440, 1024) and 97 (390), below the sticky header's bottom at 65 and 57.<br>**No Overview flash:** a per-frame trace of the current tab shows only the final tab in every case.<br>The review page's own link for shop and account orders still reads `/progress#purchase-review` and is redirected to Delivery without a visible flash. |
| 2. No jump on landing | **PASS** | 60 cold loads (4 orders × 3 widths × 5): layout shift **0** on every one. |
| 3. Focus | **PASS** | After every click, bookmark and cold load, focus is on "Your purchase review", not the order h1. This closes my round-38 P3. |
| 4. Route focus elsewhere | **Normal navigations PASS; the fragment landing FAIL (P3)** | **Normal client navigations:** focus moves to the new page's h1: `/` → Games, hub → shop, account → Wallet, admin → Orders, booster → Activity. Record section tabs focus their section panel, as before.<br>**The wanted-accounts link:** on `/admin/wanted-accounts`, "View on site ↗" (new tab) opens `/games/mobile-legends/accounts#wanted-accounts`. On that load the page **doesn't scroll to the section**: `scrollY` is 0 after 3.5 s, and `#wanted-accounts` is at y 1635 at 1440 and y 3374 at 390. Focus is on body. That's the same as owner, customer and signed out, and in a replayed client navigation with the hash.<br>The section (`resale/wanted.tsx:97`) renders after its data loads, after the browser's native fragment scroll, and nothing scrolls to it afterwards. Body focus after a cold load is the baseline: round 38's direct loads showed the same. So the miss is the scroll; the staff member lands at the top of the right page. Reported to the coordinator. |

## Part 2 · Smoke

| Area | Result |
|---|---|
| Weights | 346 views across the three apps at 1440 and 390: **0** author-styled text above 600; only the browser-default `strong` at 700 (182), drawn at 600. |
| Section sweep | 352 views: **0** heading-order or landmark-unique failures, **0** look differences. |
| Storefront | Pixel diff against build 41: **12 of 12 pages identical**. No money is off-colour, 0 page errors. |
| Jade on state elements | 350 views: **0**. |
| AF2 | Unchanged at four widths. |
| Moments on 5304 | 21 of 21 views identical to round 38. |
| D7 tables | 21 views at each of 1280, 1366 and 1440: 0 spills, 0 page scroll, 0 broken words. |
| Layout shift on changed routes | **0** on the 10 order, review and channel routes at 390 and 1440, plus the 60 purchase-review cold loads above. |

## Findings

No P0, P1 or P2.

**P3:** `/games/{slug}/accounts#wanted-accounts` (the admin "View on site ↗" link) doesn't scroll to the wanted-accounts section, because the section renders after the browser's fragment scroll. The fix is the purchase-review treatment: once the section has rendered, scroll to it and focus it.

The recorded follow-ups from rounds 28–38 still stand.

## Verdict

The purchase-review link is right for every order kind. It lands on the correct section, with the panel in view and focused, and no layout shift in 60 cold loads. Normal route focus is unchanged and the smoke is clean. The one shortfall is the wanted-accounts fragment, which never scrolls into view; it's a staff link that opens a new tab.

AGREE: build 42 is done, apart from the P3 note on the wanted-accounts fragment landing.
