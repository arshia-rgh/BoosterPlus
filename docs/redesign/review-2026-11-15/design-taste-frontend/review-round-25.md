# Design Taste · round 25 · build 28

**OBJECT** on one item: AE2 (P2). At 768 px the admin rail still clips its count badge.

Everything else holds:
- AE1, AE3 to AE13 and F-12 pass.
- AE11 passes in my GPU window at 1024 × 768, 1366 × 768 and 1440 × 900.
- Every build-27 pass still holds.
- The closing pass found no new defect in the public, customer, staff, admin or booster journeys, or in the two moments.

## Run identity

- **Servers:** 5301–5304 on `taste.localhost`, fixtures 8100/8101. The served manifests match the brief:
  - storefront and moments `manifest-c3375c88` / `root-C75z7t-n`;
  - admin `manifest-48ca3fbf` / `root-BcWdNxpA`;
  - booster `manifest-d84aac8b` / `root-DuDLCrvI`.
- **Sessions:** fresh sign-ins as Maya, owner, admin and Kairo.
- **Browsers:**
  - 2D: headless Chromium 153 with `--disable-gpu`.
  - Motion: Chromium on ANGLE Metal, in my GPU window (14:40:50–14:41:34). I paused for A's and B's windows.
- **Fixture safety:** every check aborted non-GET requests.
- **Evidence:**
  - drivers: `measurements/r25-*.mjs`, with the AE checks in [r25-ae.mjs](measurements/r25-ae.mjs), [r25-ae2-clip.mjs](measurements/r25-ae2-clip.mjs) and [r25-rankup.mjs](measurements/r25-rankup.mjs);
  - outputs: `r25/`.

## Part 1 · Re-checks of the round-24 fixes

| Item | Verdict | Observation |
| --- | --- | --- |
| AE1 · Portal bytes | **PASS** | At 390 and 768 there are no `/artwork/portal/` requests, cold or with Save-Data. At 1024 and 1440 only `mlbb-plate-480.avif` loads. LCP is `home-title` and CLS ≤ 0.0004. |
| AE2 · Rail badges "12" and "99+" | **FAIL (P2)** | See below. Wrapping is fixed, but at 768 the rail nav clips the pill. 1024 is clean. |
| AE3 · Coverless news cards and "More news" | **PASS** | On the list and on the article's "More news" at four widths, the headline appears once, the inset is 0 (the same as shop tiles) and there is no empty band. The coverless plate shows only the category word, large. That reads as intended. |
| AE4 · One primary on the package page | **PASS** | All four packages at 390 and 768, scrolled in 150 px steps: never more than one jade primary on screen. My static check also counts the hidden sticky bar's "Continue". That is a driver artefact, not a product fault. |
| AE5 · No line-start "·" in tile titles | **PASS** | No line-start "·" in titles at 768, 1024 or 1440. The 128-route sweep and the 109-route dots pass both find 0 at line start. The remaining "·" hits are trailing, which the brief allows. |
| AE6 · No jade on state elements | **PASS** | The timeline rule and the "Shown" chip are no longer jade. |
| AE7 · Jade-on-state sweep | **PASS** | The sweep's 49 jade-chrome hits are all `rank-ladder-fill` and `order-step-fill`, the D17 progress fills. There are 0 state elements. |
| AE8 · Featured headline once | **PASS** | No featured title repeats inside its plate. |
| AE9 · Auto-fit plate grid | **PASS** | 1440 boosting: 4 in one row. 1024 boosting (3 + 1) and 768 home/hub (2 + 1) are normal auto-fit wrapping, as the P-2 spec allows (DP7). There are no dead tracks. |
| AE10 · Shop at 390 | **PASS** | One column, 0 marker overlap, no clipped names. |
| AE11 · Rank-up at 1024 × 768 and 1366 × 768 | **PASS** | See the timing below. |
| AE12 · P-6 bands on service pages | **PASS** | Boosting is `SC`; shop, accounts and news are `S`. |
| AE13 · Phone hub LCP, no 1920 below 1024 | **PASS** | No 1920 banner request below 1024. 390 at DPR 2 uses `mlbb-banner-640-*.avif`; 768–1440 use `mlbb-banner-960`. `sizes` is `(min-width: 1024px) 58vw, 100vw`. I take the LCP figures from B (cold 5,820 ms, warm 748 ms); my unthrottled fixture times are not comparable. |
| F-12 · "Grandmaster" whole | **PASS** | No soft hyphens. "Grandmaster" sits on one line at 13 px, 82 px wide. |

### AE2 · rail badge clipped at 768 (P2)

- **Repro:** owner on 5302 `/admin` at 768 × 1024. The rail is collapsed, with the count pill on a nav item.
- **Measurement:**
  - The live "12" pill spans x 36–62. Its scroll container, `nav.admin-rail-nav` (`overflow: auto`), ends at an inner right edge of 56, so 6 px of the pill is hidden.
  - An injected "99+" spans x 36–69 and loses 13 px; it reads "99".
  - The pill itself no longer wraps (scroll width equals client width), which is why my first wrap-only check passed. impeccable found the clip, and my recheck at 768 confirmed it.
  - 1024 is clean.
- **Evidence:** `r25/ae2-12-768.png`, `r25/ae2-99-768.png`, `r25/ae2-99-1024.png`.
- **Fix:** anchor the pill with `inset-inline-end` inside the item so it grows leftward into the icon area, or give the collapsed rail enough inline padding for a 3-digit pill (about 14 px). Setting `overflow-x: visible` on the nav won't help: with `overflow-y: auto`, the browser computes it as `auto`.

### AE11 · rank-up timing (GPU window, 5304, order `f188c5f3`, first view with the played flag cleared)

| Viewport | Coin in view at scroll 0 | Turn | Start after the seen mark | Flags | After scrolling to the rows | Reload |
| --- | --- | --- | --- | --- | --- | --- |
| 1024 × 768 | yes | 351 ms / 22 frames | 0.1 ms | 1 | no replay (1 turn, 1 flag) | 0 canvases, 0 turns |
| 1366 × 768 | yes | 340 ms / 21 frames | 0 ms | 1 | no replay | 0 canvases, 0 turns |
| 1440 × 900 | yes | 339 ms / 21 frames | 0 ms | 1 | no replay | 0 canvases, 0 turns |

- Every turn is within the 360 ms limit, and the whole moment ends well under 600 ms.
- The rank reads "Mythic ★0", which is the data value (G-06).
- **Stills:**
  - 390 (96 px coin) and 768 (120 px) draw no canvas.
  - 1440 with the device setting, 1440 with the site preference, and 1024 with the device setting show a 160 px still coin with no canvas or turn.
  - Under reduced motion the ladder fill and check animations still fire, but `--dur-fill` is 0.01 ms in both reduced modes (`ui/tokens.css`), so they finish at once.

## Build-27 passes: still hold

| Item | Verdict | Observation |
| --- | --- | --- |
| AC1–AC5 | **PASS** | AB1 at four widths: 0 bad money, 0 non-champagne, 0 raw. AB2: four "Seller received" rows, 0 bad. AB3: Maya and booster wallet deltas all styled. AC4: 12 of 12. AC5: 4 of 4. |
| AD1 | **PASS** | 4 of 4. |
| DP1, DP2 | **PASS** | DP1 fresh: 4 of 4. My DP2 driver flags the progress fills, as in round 24, but those are the D17 fills, not a fault. |
| F-02 to F-08 | **PASS** | F-02, F-03, F-05 and F-08 checks pass at every width. F-04 holds through AE4, with its From/To rows a known gap, not a FAIL. |
| P-1 | **PASS** | GPU: two pair coins at 1440 (128 / 160 px) and 1024 (96 / 120 px), each flush to its box. The goal change gives one turn (350 / 337 ms, 21 frames). No canvases under either reduced-motion setting, and no pair at 768 / 390. The stroke still switches instantly (a known gap). |
| P-2 | **PASS** | Plate grids are auto-fit with no dead tracks; money is champagne and tabular. My driver's "duplicate" is the reused `id.svg` region flag. |
| P-3 | **PASS** | As AE11. No rank-up block on any non-completed order (P3-gate). |
| P-4 | **PASS** | One static aperture at ≥ 1024 with the approved art. There is no no-climb variant (a known gap). |
| P-5 | **PASS** | The 21:9 banner on the MLBB hub at four widths. My driver misses the rim because it sits on `::after`. |
| P-6 | **PASS** | The ledger holds on 16 of 16 pages. On single-band service pages, my driver's band-count rule over-flags. |

## Part 2 · Closing whole-product pass

- **Sweep:** 128 routes at 390 and 1440.
  - Overflow 0, line-start dots 0, jade on state 0.
  - The remaining hits are all known non-findings: "Made up of …" running text; struck prices; the fixture "Mythic account · draft"; the authored "Merchant configuration: pending"; split money pieces on `/booster/orders`; and the "12500 USD"-class fixture strings on `/admin/finance`.
- **Cold loads:** 400 route loads; maximum CLS 0.0088, 0 horizontal overflow, 0 console errors.
- **Dots:** 109 routes; 21 have a "·" only at a line end (allowed), and none at a line start.
- **Public lanes:** the sweep, flows and states exit 0 at four widths. Regressions exit 0 at 390 / 768 / 1024. At 1440 the run stops at `rank-error-edits-incomplete`, my driver's known X14 timing artefact (focus reaches the rank message 7–40 ms after my read).
- **Y1, purchase reviews:** custom, package, shop and account reviews pass at four widths (29 flow samples per width), as do both reduced-motion variants of each review (57 samples per width). 0 failures.
- **Y2, supplier page:** owner and admin at 390 / 767 / 768 / 1024 / 1440: 0 layout shift on all five measured steps.
- **Customer:**
  - W1 and the workspace: 0 failures at four widths.
  - W3: the same 4 chat-selector mismatches per width as every round. They come from my driver.
  - Identity passes.
- **Staff:**
  - Admin group: 30 rows with 6 known exceptions; X7 is gone.
  - Booster 16, race 8 and returns 96, all as before.
  - Admin sweep: 104 rows, booster sweep: 21 rows, 0 failed at four widths.
- **Judgement on B's 64 px canvas strip:** on single-band service pages, about 64 px of canvas sits between the sunken band and the footer. It reads as P-6's closing canvas beat, not a gap, and it matches the rhythm of the multi-band pages. Accept.
- **Taste:** the system reads as one product. Jade marks only actions, selection and progress; champagne marks only money; motion is limited to the hero ladder, the pair coins and the two moments. I see no new slop.

**OBJECT:** AE2 (P2). At 768 the admin rail clips the count pill by 6 px, and a "99+" reads "99".
