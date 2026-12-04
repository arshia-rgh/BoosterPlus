# threejs · review round 12 · round-11 re-checks and the final full pass (build 14)

21 November 2026, 05:55–07:10 Tehran. Reviewer: threejs. Read-only review.

**Interruption.** This round started earlier on 21 November and stopped at the usage limit, after the reports were read and before any browser run. An "INCOMPLETE, no verdicts" version of this file stood in the meantime. Once the limit reset, the parent asked for the round to be finished. Every measurement below was taken after the resume. The earlier version held no results, so nothing in it is carried over. `review-round-11.md` is left as it was (its Part 2 still reads `SWEEP_PLACEHOLDER`); the round-11 full pass is done here, on build 14.

**Build and servers**
- Build 14 on all four servers. The medallion chunk is `medallion-ixy9_rhl.js`, the same file A names in "Build 14 results", and it carries `__playoraMedallions.turns()`.
- Fixtures 8100 and 8101 have not been restarted since round 11. I never called `__review/reset`, and I started, stopped and restarted nothing.
- All four ports answered on `threejs.localhost`:

| Port | App | Signed in as |
|---|---|---|
| 5301 | storefront | `maya` where needed; signed out for public pages |
| 5302 | admin | `owner` |
| 5303 | booster | `booster` |
| 5304 | storefront (moments) | `maya` |

**How motion and 3D were measured**
- Headless Chromium on the real GPU, labelled **"headless GPU (checks passed)"**.
- Every GPU run records the `environment.md` §6 checks on its own page. All passed:
  - renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
  - `visible`;
  - rAF 121–122 frames in 2 s;
  - `document.timeline` +1,000 ms (+1,017 ms in the turn runs);
  - the test IntersectionObserver fired.
- The `software` row of the tier matrix runs without GPU flags (SwiftShader) on purpose.
- DOM-only probes (J/K items, CLS sources, focus styles) don't measure motion, so some ran without GPU flags.

**Evidence** is in `threejs/screenshots/r12/`:
- `turn.mjs` → `turn-1440-r1…r4.json`, `turn-1024-r1.json`, `turn-end-*.png`;
- `coins.mjs` → `coins-matrix.json`; `resize.mjs` → `resize.json`; `h2.mjs` → `h2.json`; `rmlive.mjs` (live reduced-motion switch);
- A's and B's checks as run on my hostname: `a-checks.txt`, `shaders-5301.log`, `lifecycle-5301.log`, `money-5301.log`, `money-5304.log`, `phone-lock-5302.log`;
- `probes.mjs` → `probes.json` and `probes/`; `j7.mjs`, `kbcard.mjs`, `moment.mjs` → `moment-*.json`; `m390c.mjs`;
- `cls12.mjs` → `cls12.json`; `cls12b.mjs` and `cls12c.mjs` (staff and customer pages flagged by the sweep); `redir.mjs`; `acct.mjs`;
- `sweep12.mjs` → `sweep12-{storefront,moments,customer,admin,booster}.json` and top-of-page JPEGs in `sweep12-*/`; summariser `ana12.cjs`.

## Part 1 · round-11 items

### Coins and H-R11-1

| # | Verdict | Evidence |
|---|---|---|
| **Coin turn ≤ 360 ms on its own clock** (threejs N-1, uxpro N-7) | **PASS** | Configurator, 5 rank changes per run: goal Legend → Mythic, Mythic → Mythical Glory, Glory → Mythic (down), keyboard ArrowRight + Enter, current Epic → Grandmaster. Four runs at 1440 × 900 DPR 2 and one at 1024 × 768 (25 turns).<ul><li>`__playoraMedallions.turns()`, start to final frame: **336.5–349.5 ms**, 22–23 frames. Every turn is under 360 ms.</li><li>The copy span (first copy to last) is 320–345 ms. The first copy lands 46–67 ms after the click, including Playwright's click latency.</li><li>The largest frame gap is 18–19 ms; the limit is 50.</li><li>Each change logs exactly one turn, for the endpoint that moved (`goal` or `current`).</li></ul> |
| **The unchanged endpoint draws once** during the other's turn | **PASS** | Across all 25 turns, the endpoint that didn't change has **0 copies** during the other's turn (build 13: 22–23). Only the arriving stop appears in the copy log. That meets "at most one", and matches A's 0. |
| **N-1** no 2D frame at the new stop | **PASS** | 0 frames, in any of the 25 turns, where a selected endpoint showed its flat state. On first load each endpoint copies once (no turn), and there are 0 copies in the 2 s at rest afterwards. |
| **N-2** detach and re-attach on resize | **PASS** | On `/`: narrowing to 1000 and to 1023 leaves 0 canvases, `disposed: true` and 0 geometries, textures and programs. Widening to 1440 and to 1024 gives 2 canvases, 2 ready, 1 copy each and no turn. |
| **N-3** tier matrix | **PASS** | **Coins:** 2 drawn coins, 1 live context and 0 draws at rest on `/`, the package page and the configurator, at 1440 DPR 2 and 1024 DPR 1.<br>**LCP order:** the medallion chunk starts after the last LCP (`/` 44 → 100 ms; package 64 → 107; configurator 116 → after).<br>**No canvas and no gate or medallion chunk:** 1023, 768 touch, 390 touch, 1440 coarse, device reduce, the "Reduce motion" setting, Save-Data and forced colours.<br>**Light (4 GB, 4 cores) and SwiftShader** load only the 1.5 KB gate, which refuses. |
| **H2** context loss (regression check) | **PASS** | Configurator, `/` and the package page at 1440 DPR 2, after `loseContext()`:<ul><li>both copies are `visibility: hidden` with 0 opaque pixels;</li><li>the endpoint boxes against the flat page show **0 changed pixels** of 46,946, 46,946 and 25,088.</li></ul>`restoreContext()` brings both back `ready:visible`. |
| **Live switch to reduced motion** (new this round) | **PASS** | On `/` with coins live:<ul><li>`emulateMedia({reducedMotion: "reduce"})` detaches both coins and disposes the scene: 0 geometries, textures and programs.</li><li>Back to `no-preference` re-attaches them.</li><li>Setting Preferences → "Reduce motion" in a second tab detaches the coins in the first tab without a reload, and they stay off after a reload.</li><li>"Follow device", then a client navigation home, gives 2 ready coins.</li></ul> |
| **H-R11-1** money check | **PASS** | `diff` of `frontend/scripts/check-scene-money.mjs` against the build-13 copy I ran in round 11 (`r11/check-scene-money-as-run-13.mjs`): the **only** changes are `"--disable-gpu-rasterization"` added to the launch arguments and an 8-line comment. Viewports (1024 × 900, 1440 × 900, 1440 × 1200), cadence (14 captures 70 ms apart, 12 after a change), the pixel-identical tolerance and every assertion are byte-identical. WebGL stays on ANGLE Metal: `--use-angle=metal --enable-gpu --ignore-gpu-blocklist` are unchanged, and the shader check, lifecycle and my own GPU runs (with GPU raster) still show both coins on the Full tier. The money check exits 0 on 5301 and on 5304 ("completed moment playing … No motion near money: PASS"). |
| **A's checks on my hostname** | **PASS** | 06:01–06:08 (`a-checks.txt`):<ul><li>shader-link: 5 programs linked, 2 endpoints ready;</li><li>lifecycle with `--admin`/`--booster`: only medallion chunks across 3 rounds; admin has no canvas or scene code on 4 pages, booster none on 2;</li><li>money exit 0 on 5301 and 5304;</li><li>B's phone lock: "81 admin routes at 390 × 844 · Admin phone lock: PASS".</li></ul> |

### J1–J7 (blocking)

| # | Verdict | Evidence |
|---|---|---|
| **J1** false "choosing your booster" | **PASS** | Separate context with `scenario?name=error&endpoint=/fulfillment&status=500`, at 1440 and 390:<ul><li>`…0004` (In progress) and `…0005` (In queue) read "Progress can't load right now." and never "choosing your booster";</li><li>the pill is unchanged;</li><li>screenshots `probes/j1-*-390.png`.</li></ul>Control (normal read): "Kairo is working on your order: 60%". B's note (no Refresh button) is judged acceptable: the work read retries on its own. |
| **J2** admin phone decision forms | **PASS** | At 390:<ul><li>`/admin/submissions/6008cc5b…?section=overview` has the notice card, no Approve, Reject, Request or Prepare buttons, 0 textareas and no sideways scroll;</li><li>`/admin/?view=audit` has 0 "Resolve" buttons and 0 decision inputs.</li></ul>At 1440 both forms are there (3 decisions plus a textarea; 5 Resolve plus 10 inputs). The extended phone-lock check passes on 81 routes. `probes/j2-*.png`. |
| **J3** `/admin/alerts` at 390 | **PASS** | `scrollWidth` equals the viewport. Cards show the title, a capitalised status ("Active", "Unsubscribed", "Suppressed"), the 8-character reference and "Last sent". No full UUID is visible; it is only in the tooltip. `probes/j3-alerts-390.png`. |
| **J4** `/admin/finance` CLS | **PASS** | Cold load, two fresh contexts per cell: **0** at 390, 768, 1024 and 1440 (`cls12.json`). |
| **J5** customer record CLS and the phone h1 | **PASS** | Cold-load CLS is **0 at all four widths** on `…0003`, `…0003/payment`, `…0004`, `…0007/progress`, `…0009`, `…0011` and `/orders`. The phone h1 shows the product title on first paint. The size half of the h1 is K8. |
| **J6** shop item price colour | **PASS** | The shop item's "USD 1.10" is `rgb(232, 201, 138)` at 390, 768 and 1440, the money token. |
| **J7** review actions | **PASS** | `…0007/progress` shows "See the proof and your review." with no "Leave a review". "Edit and resubmit my review" is the one jade primary; "Withdraw my review" is transparent with rose text. Clicking it opens "Withdraw your review?" with focus inside and **no request sent**, and Escape returns focus to the button (`j7.mjs`). |

### K1–K8 (same build)

| # | Verdict | Evidence |
|---|---|---|
| **K1** no "·" at a line start | **PASS** | A per-character line scan of the order h1, `/orders`, `/account`, "Pay for" rows, admin phone cards and the delivery lines, at 390, 768 and 1440, found no rendered line starting with "·". On the alerts cards the scan hit only the tooltip's hidden text; the rendered card is clean (`probes/j3-alerts-390.png`). |
| **K2** product on admin phone cards | **PASS** | "Order fa29eecc · Awaiting payment · Maya Lestari c0ffee00 · Mythical Glory 60★ · 4 Legend skins …" (`probes/k2-orders-390.png`). |
| **K3** admin record title | **PASS** (visible), see **F4** | The visible heading is the product title, "Mythic to Honor · 25-star climb · account play", with the reference in the status line (`probes/k3-admin-record-1440.png`). The page's only `<h1>` still reads "Order 208636ff", and the title is an `<h2>`: F4. |
| **K4** admin catalog, shop, order record | **PASS** | Cold-load CLS is 0 at four widths on `/admin/catalog`, `/admin/shop` and `/admin/orders/…0004`. |
| **K5** shop delivery record | **PASS** | `…0009/delivery` and `…0010/delivery`: 0 at four widths. |
| **K6** one scrolling tab row on phones | **PASS** | At 390 the record tabs are one row, `scrollWidth` 552 or 461 against 358, `overflow-x: auto`. |
| **K7** shop delivery buttons and tiles | **PASS** | No jade primary in the delivery section ("Refresh delivery" is secondary), and no "Order" or "Delivery" tiles (`sweep12-customer/768-…0009_delivery.jpg`). |
| **K8** phone h1 one token smaller | **FAIL, P3** (B's call, but it doesn't do what B's note says) | See **F1**. At 390 the order h1 is still **32 px** and takes 3 lines for "Mythic to Honor · 25-star climb · account play". The two-line reserve applies; the size step doesn't. |

## Part 2 · final full pass (the whole round-11 Part 2, on build 14)

**Scope**

| Group | Port | Routes | Loads |
|---|---|---|---|
| Public | 5301 | home, `/games`, hub, boosting, configurator, package, shop, shop item, game accounts, account detail, `/accounts`, news, article, How it works, game reviews, `/reviews`, sign-in, contact, terms, privacy, a placeholder game (`/games/dota-2`) and a 404 | 264 |
| Customer, as Maya | 5301 | `/account`, `/orders`, all 16 order records, `…0003/payment`, `…0004/progress`, `…0007/progress`, both delivery sections, support list and thread, `/sell`, `/sell/new`, a sell record, wallet, preferences, settings, security, sessions, favorites, notifications | 420 |
| Moments | 5304 | the payment, completed and request orders | 36 |
| Admin, as owner | 5302 | overview, audit, orders and a record, customers and a wallet, both team pages, media, alerts, content, privacy, accounts and a record, wanted accounts, finance and all 6 sub-views, reports, jobs, reviews and a record, news and a record, shop, shop orders, suppliers, a shop record, catalog, coupons, discounts and a record, submissions and a record, notifications, support and a thread, calendar, preferences, security | 352 |
| Booster | 5303 | Today, orders and three records, calendar, wallet, earnings and a record, notifications, preferences, security | 144 |

- **Viewports:** 1440 × 900 DPR 2, 1024 × 768, 768 × 1024 DPR 2 (touch), 390 × 844 DPR 3 (touch).
- **Motion modes:** default, device reduce and the "Reduce motion" setting. Admin was run with default and the setting.
- **Per load:**
  - canvases, and any scene or 3D request;
  - running animations after load;
  - sideways scroll and the widest element;
  - broken images and console errors;
  - CLS;
  - money-slot text and position, sampled every frame for 1.5 s;
  - h1 count.
- **Keyboard (default mode):** 12 Tabs from the top; each focused element must show a ring and be in view.

**What holds across the whole product (no FAIL)**
- **3D appears only where OA-2 allows.** Canvases are on `/` and the package page (2 coins each), plus the configurator once both endpoints are chosen.
  - No canvas and no scene request on any other page, in any mode.
  - No canvas at 768 or 390.
  - No canvas under device reduce or the setting.
  - 0 canvases and 0 scene requests in all 352 admin and 144 booster loads. A's lifecycle check confirms there is no scene code in either staff bundle.
- **No ambient or decorative motion.**
  - The only running animation anywhere is the site header's scroll-linked edge, `header-edge`: duration `auto`, so it is a scroll timeline, not a loop. It is gone under both reduced-motion modes.
  - Order moments (5304) play once:
    - payment fill about 370 ms at 1440;
    - completed ladder about 630 ms at 390;
    - both instant under device reduce;
    - the played flag waits for the whole fill when the track starts below the fold, and a second visit doesn't replay.
  - Coins: 0 draws at rest everywhere.
- **Money never moves.** Every `[data-money-slot]` on every one of the 1,216 loads (prices, estimates, featured prices, order amounts) showed **one** text-and-position state for the whole 1.5 s window. A's money check passes on 5301 and 5304 (above).
- **Layout.**
  - **0 px of sideways scroll** on every route, at every viewport, in every mode (all 1,216 loads).
  - 0 broken images.
  - The only console errors are the expected 404s on the 404 page.
- **Keyboard.**
  - Every Tab stop shows a ring.
  - The sweep's raw flags were all false positives once checked:
    - the skip link is meant to sit over the header;
    - whole-card links draw the ring on the card through `:has(:focus-visible)`, which I checked on booster, customer and admin cards at 390 (`probes/kb-card-390-*.png`);
    - the admin module search draws a 2 px ring on its wrapper.
  - On the configurator, ArrowRight + Enter on the ladder runs the same single turn as a click (Part 1).
  - The coin canvases are `aria-hidden`, so the endpoint names are unchanged.
- **Reduced motion.** The device setting and the Preferences setting give identical results on every route: same canvases (none), same animations (none), same CLS.

### New FAILs (none blocking)

**F1 · P3 · K8 doesn't apply: the phone order h1 stays 32 px and takes three lines**
- **Repro:** 390 × 844, `/orders/208636ff-…0004` as Maya (also `…0003`).
- **Measured:**
  - h1 computed `font-size: 32px`, line-height 36.8, height 3 lines;
  - `min-block-size` is `73.59px` (2lh), so the reserve applies but the size doesn't;
  - screenshot `screenshots/r12/probes/k8-rec-208636ff-390.png`.
- **Cause:**
  - The K8 rule `.page-heading h1:has(+ .page-heading-after)` (`frontend/app/orders/order-workspace.css`, features layer, specificity 0,2,1) loses to `:is(.workspace-experience, .admin-app) .page-heading:not(.sign-in-panel *) h1 { font-size: var(--fs-h1) }` (`app/ui/workspace.css`, same layer, 0,3,1). That workspace rule also sets `--fs-h1: 2rem`.
  - CLS is still 0, because the title is in place before first paint and the third line sits below the reserve. So this is the K8 type step only, not a J5 regression.
- **Fix:** give the K8 rule the same prefix, e.g. `:is(.workspace-experience) .page-heading:not(.sign-in-panel *) h1:has(+ .page-heading-after)`. Then a 24 px h2-size title fits the two reserved lines.

**F2 · P3 · On phones the payment moment can play, and use up its once-only flag, while the Paid step is under the bottom tab bar**
- **Repro:** 5304, 390 × 844 DPR 3 touch, `/orders/a211eed5-…0005/payment`, fresh browser.
  - Scroll so the "Paid" step's top is at y = 790. The fixed tab bar starts at y = 779, so the step is behind it.
  - Wait 2.5 s: the fill completes and `playora.moment.*` is written.
  - Screenshot `screenshots/r12/probes/moment-payment-390-behindNav.png`: the Requested / Price accepted row is at the bottom edge, and Paid is hidden.
- **Control:** with the step mid-screen (y = 400) it plays and writes the flag as it should (`moment-payment-390-mid.png`).
- **Why it matters:** a phone user scrolling slowly past the bottom 65 px band gives the 320 ms fill time to finish behind the bar. The once-per-order moment is spent unseen. That is the R-078 "played only after it was seen" rule failing on phones.
- **Fix:** give the moment's IntersectionObserver a bottom `rootMargin` equal to the tab bar height (e.g. `0px 0px -64px 0px` when the tab bar is shown), or measure visibility against the area above the tab bar.
- Desktop and tablet (no tab bar) are unaffected.

**F3 · P3 · Desktop pages still shifting on load (not covered by J4/K4)**

Cold loads, two fresh contexts per cell, worst kept (`cls12b.mjs`, `cls12c.mjs`, `redir.mjs`). All are 0 at 768 and 390.

| Page | 1024 | 1440 | What moves |
|---|---|---|---|
| `/account/sessions` (customer) | **0.124** | 0.064 | an `identity-card` is replaced after first paint |
| Signed-out deep link to a private page (`/orders`, `/privacy`, `/reviews`) → sign-in | 0.090 | 0.077 | `site-footer` pops in after the redirect (y0 h0 → 628/714). Intermittent: the same route gave 0.0012 or 0.0769 on different loads. `/login` opened directly is 0. |
| `/admin/finance/payouts` | 0.075 | 0.065 | an `order-detail` disclosure and `staff-refresh` move as the list arrives |
| `/admin/submissions/:id?section=overview` | 0.067 | 0.067 | the decision area (a div and a compact button) inserted |
| `/admin/reviews/:id` | 0.051 | 0.040 | `secondary-workspace` y206 → 118 |
| `/admin/support/:id` | 0.042 | 0.024 | message bubbles |
| `/admin/finance/cases` | 0.028 | 0.019 | heading and paragraph pushed y358 → 738 |
| `/admin/finance/withdrawals` | 0.020 | 0.012 | filter bar and list actions pushed 132 px |
| `/admin/customers` | 0.015 | 0.012 | `data-table` y363 → 327 |
| `/admin/?view=audit` | 0 | 0.014 | |
| `/account` (customer) | 0 | 0–0.015 | rail blocks arrive about 18 ms apart; Next session and Recent messages move 158 px. The same 0.0147 was seen on build 13. |

- **Fix:** same pattern as J4/K4. Paint each view's final structure from the start with a skeleton of the final height, and keep removed placeholders out of the flow.
- **Sign-in redirect:** render the footer in the pending state too, or do the redirect in the loader so the intermediate page never paints.
- Staff and settings pages only; nothing near money moves.

**F4 · P3 · Admin order record: the only h1 is still "Order 208636ff"; the product title is an h2**
- **Repro:** 5302, `/admin/orders/208636ff-…0004`, 1440.
- **Markup:** `<div><h1 tabindex="-1">Order 208636ff</h1></div>`, in a 1 px wide box (478 px tall, one character per line). It isn't seen, but it is the page heading in the accessibility tree.
- The visible "Mythic to Honor · 25-star climb · account play" is an `<h2>`. A screen-reader user jumping to the h1 still hears "Order 208636ff", which is what K3 set out to replace.
- **Fix:** make the `RecordShell` heading the page's `h1`, keeping `tabindex="-1"` for route focus, and remove the hidden one. Or give the hidden h1 the title text.
- K3 passes for what sighted staff see.

## Notes (not FAILs)

- **N-1, turn timing settled.** On its own clock the turn is 336–350 ms over 25 turns at 120 Hz, and the copy span never exceeds 345 ms. My round-11 N-1 (copy span up to 380 ms) is closed.
- **N-2, owner item, unchanged.** Booster Today calls every order "Custom rank boost", including package `208636ff`, which the customer sees as "Mythic to Honor…". The same goes for the admin record's Service row ("Custom rank boost", Type "Fixed package"). This is the owner item in `round-11-fixes.md`; not judged.
- **N-3, fixture artefacts seen and not judged:**
  - the shop order `…0009` shows "Kairo started the boost" and "In queue → In progress" in its Latest update;
  - its delivery line reads USD 64.00 while the admin list shows USD 7.99;
  - "The goal: Mythic · 0★ → …" on the admin record.
- **N-4, Light tier.** The Light tier (768, 390, coarse pointers) now runs no live scene at all: no canvas, and no request beyond the 874 B slot chunk. Light at 4 GB / 4 cores loads the 1.5 KB gate, which refuses. That is consistent with OA-2 (coins Full only) and the retired story scenes.
- **N-5, still open from round 11:** natural trackpad scrolling has no valid evidence (`environment.md` §11). It isn't needed for the coins, which don't scroll-drive, but stays for the owner's device check.

**AGREE.** No blocking FAIL. Every J item passes, K1–K7 pass, and the coins meet the 360 ms single-draw contract on their own clock. H-R11-1 changed only the raster flag. F1–F4 are P3 polish items (K8 type size, a phone-only moment-visibility edge, desktop load shifts on staff and settings pages, and one heading level) and don't block agreement.
