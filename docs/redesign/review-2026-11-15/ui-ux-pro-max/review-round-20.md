# ui-ux-pro-max · Review round 20 · Z1–Z3, N-1 and the closing whole-product pass (build 23)

25 November 2026, Tehran, on build 23: servers 5301–5303 (fixture 8100) and 5304 (fixture 8101), as restarted at 11:20, on `uxpro.localhost`. The served manifests match the brief: storefront and moments `0efe02a9`, admin `d7d8f851`, booster `8701ac0f` (`review-round-20/candidate.mjs`, checked again after the pause). I signed in with the shortcut for Maya, the owner, the administrator and the booster. I started, stopped and restarted no server, edited no source and submitted nothing.

**Interruption:** I paused for the threejs GPU window from 11:31 to 12:04. The customer sweep it interrupted was removed and rerun from scratch.

**Method:** the same as round 19 (`review-round-19.md`): Playwright Chromium 153 and WebKit 26.6; 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024 and 390 × 844 with phone emulation (plus 390 plain and 767 where needed); normal motion, device reduced motion and the app setting.

**The 5304 moments:** headless GPU (checks passed). Renderer **"ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)"**; visible, rAF 121 frames in 2,008 ms, `document.timeline` +2,017 ms, IntersectionObserver at 8 ms, no lost context.

**Evidence:** `review-round-20/`, with scripts in `focus/`, logs in `runs-log/` and screenshots in `evidence/`.

## Part 1 · Z1–Z3 and N-1

| # | Verdict | What I saw |
|---|---|---|
| Z1 · one jade primary on every order | **PASS** | **All 24 orders on `/admin/orders` × Request, Quote and Work, at 768, 1024 and 1440: 216 views, none with more than one jade fill** (`focus/z.mjs`, `focus/z.json`).<br>That includes `3e0d3d09…0100` (Work: "Save progress" only) and `ff94b1be…0104` (Work: "Start work" only). "Open the shared chat" is no longer jade. |
| Z2 · supplier badges | **PASS for the badges; the amount clause fails as AA1 (P3)** | **The badges, on `/admin/shop/suppliers` at four widths:** 6 visible badges, 0 champagne, and no text without an amount is champagne (`evidence/z2-suppliers-1440.png`).<br>**The amounts, at all four widths:** the library rows' 10 amounts ("Supplier unit cost" and "Customer preview": USD 125.00, 24.99, 12.99, 35.50, 89.99 and others) are body white `rgb(238, 243, 236)` in bare `<dd>` elements, with no `.money` span. That breaks Z2's second clause.<br>I found this independently. It's the same as **AA1** in `round-20-fixes.md` (logged by design-taste-frontend), which predates Z2 (`evidence/z2-amounts-1440.png`). "USD Ready" and "USD Standard" are fixture strings, not judged. |
| Z3 · refund headings at 390 | **PASS** | **The Payment section of all 24 admin orders at 390:** no visible "·" starts a line (range-measured glyphs). Both orders with a refund heading are clean:<br>• `1b7f17f9…0014`: "Refund · 12.00 USD · PLAYORA wallet"<br>• `60860a64…`: "Refund · 8.00 USD · PLAYORA wallet"<br>(`evidence/z3-1b7f-payment-390.png`) |
| N-1 · seller-request breadcrumb | **PASS** | The return reads **"Seller requests"** → `/admin/discounts?tab=requests`. That's 16 of 16 at four widths, on direct and filtered entry and in the error and recovered states, and **Y9's one return still holds** (`runs-log/y9.log`).<br>Staff discounts (`/admin/discounts/5eed7903…`) still return to "Discounts" → `/admin/discounts`, which is right for them. |

## Part 2 · Closing whole-product pass

**Every check on build 23:**

| Area | Result |
|---|---|
| Y1 (lighter) | **96 of 96 still:** package, custom, account and shop reviews, at 390 and 768, in three motion modes. The dialog top is fixed from its first frame, the total moves 0 px, focus starts in the dialog and returns to the opener (`focus/y1m.jsonl`). |
| Y2 | **Supplier settings cold-load CLS is 0 in 50 of 50 loads:** owner and administrator, five widths. X2's phone and 767 checks pass for both roles (`admin/supplier-b23/`). |
| Y3–Y9 | **Still pass:**<br>• Y3 shop focus: 16 of 16.<br>• Y4 keyboard retry: 16 of 16 (wallet activity through "Refresh activity").<br>• Y5: no line-start "·" on 17 routes at 390.<br>• Y6: at most one jade fill on 39 screen checks; destructive actions are danger-secondary.<br>• Y7: sentence-case editor labels.<br>• Y8: all 12 (17 at 1440) seller-request amounts champagne, "% off" in body colour.<br>• Y9: as N-1. |
| Customer | **472 views at four widths:** every page 200, CLS ≤ 0.01, no sideways scroll, no broken image, no console error. |
| Booster | **124 views, clean.** |
| States, interactions, sign-in | **States:** 72 views, 24 pending and 24 recoveries.<br>**Interactions:** 112 views and 32 interactions (both reduced-motion settings).<br>**Sign-in:** 8 of 8 (customer and booster). All clean, and the same as round 19. |
| Admin | **Inventory:** 1,140 view checks, 0 failures.<br>**Roles, article (X7), seller discount (X8) and suppliers (X2):** pass.<br>**Wanted accounts (X4):** 16 of 20. The other 4 can't run: the fixture has only one wanted game.<br>**Phone lock:** "268 admin routes at 390 × 844 · Admin phone lock: PASS". |
| Record returns (X13) | **My direct check passes** (`focus/x13.mjs`, `focus/x13f.mjs`, at 390 and 1440): every family has one contextual return, and from a filtered list it keeps the filter. The runner's 22 flags are the same old selector timeouts as rounds 18 and 19. |
| Public | **589 observations at four widths, 0 failures, 0 exceptions, 0 axe violations.** X9 listing recovery passes. |
| WebKit 26.6 | **8 of 8:** attachment help on support and order conversations at 1024 and 390. |
| Accessibility | **axe:** 24 cells, 0 violations.<br>**Skip link:** the next Tab lands in the content on 8 of 8 shells. |
| Layout shift | **Order records:** 385 cold loads, worst 0.<br>**Review and seller records:** 79 cold loads, worst 0. |
| Moments on 5304 (headless GPU, checks passed) | **The payment and completion moments, at four widths:** each plays once and doesn't replay on a second visit. "Paid USD 48.00 from your wallet" holds one position in every frame (y 1086.1 / 1115.7 / 1064.6 / 1035.2).<br>**Wallet receipts** (`x6r.json`): still from the first frame in three modes, customer and booster, and focus returns to "View receipt". The runner's six receipt rows time out on the closed disclosures, as in round 19. |

**The money rule:** every amount I read comes from the record or the fixture, and none moves after it first shows. The one style gap is AA1 above.

### AA1 · Supplier library amounts not in the money style (P3, confirmed independently)

- **Repro:** owner, `/admin/shop/suppliers`, at 390, 768, 1024 and 1440. The "Supplier unit cost" and "Customer preview" values in the library rows render as plain `<dd>USD 125.00</dd>` in `rgb(238, 243, 236)`.
- **Fix:** as logged in `round-20-fixes.md`: give the two amounts the shared money style. The values don't change, and the fallbacks stay neutral.
- **Severity:** staff desktop and phone styling only, with no effect on values, state, access or privacy. It doesn't block.

## Notes (not failures)

- **N-1 · Order messages under the sweep show "We couldn't reach PLAYORA. … Your text is still here."** My runner blocks the page's own conversation-opening POST (`/api/v1/conversations`) so it writes nothing to the fixture. Build 22 showed the same text, so it isn't a regression.
  - Small copy point: when the user hasn't typed anything, "Your text is still here" doesn't fit. A shorter "Couldn't load this conversation" for the opening read would read better.
- **N-2 · Runner gaps, not product faults** (unchanged from round 19):
  - the X13 runner waits for old list-link patterns;
  - the state and moments runners don't open the wallet's closed disclosures.

  All of these were checked by hand above.
- **Fixture artefacts and owner items** (not judged): "USD Ready" and "USD Standard", "6400 USD · bsc", the "mobile-legends" slug, the single wanted game, the `/__review/signin` shortcut on Back, and the device and screen-reader pass.

## Verdict

Z1, Z3 and N-1 pass on build 23. Z2's badge fix passes. Its amount clause fails as AA1, already logged at P3, a staff-only styling gap with no effect on money values, state, access or privacy. The closing whole-product pass finds no regression on any surface, width, input or motion setting. Y1 and Y2 still hold, and the 5304 moments behave on the real GPU.

**AGREE**
