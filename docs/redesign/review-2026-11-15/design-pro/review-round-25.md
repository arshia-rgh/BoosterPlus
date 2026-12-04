# design-pro · review round 25 · build 28

26 November 2026. Read-only review of build 28 on 5301–5304, host `designpro.localhost`. Fixture state fresh; I signed in through the review shortcut.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 | `manifest-c3375c88` | `root-C75z7t-n.css` |
| 5302 | `manifest-48ca3fbf` | `root-BcWdNxpA.css` |
| 5303 | `manifest-d84aac8b` | `root-DuDLCrvI.css` |
| 5304 | `manifest-c3375c88` | `root-C75z7t-n.css` |

All four match `round-brief-25.md`.

**Coverage:**
- Playwright Chromium (`--use-angle=metal --enable-gpu`) at 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900, plus 360, 820, 900, 1280 × 800, 1366 × 768 and 1920 where an item needed them.
- Reduced motion on and off.
- **Probes:** `p25a.mjs`–`p25s.mjs` (screenshots in `r25/`).
- **Round-24 probes rerun on build 28:** `re-p24*.mjs`.
- **Whole-product capture:** storefront, customer, admin and booster at four widths, plus 390 and 1440 under reduced motion, in `r25/cap/` and `r25/cap.jsonl`.
- **Nothing changed.** Nothing was submitted. "Pay USD 20.00" was read, not pressed. The only DOM edit was local to my own browser (a badge's text set to "99+" for AE2).
- **No timing.** AE11's turn timing and AE13's LCP figures are A's and B's GPU runs; I didn't ask for a window. My AE11 and AE13 checks are state and network only.

## Verdict

Build 28 fixes all three of my blocking items cleanly:
- **AE3:** news cards are plain plate tiles with the headline once.
- **AE10:** the phone shop is one column with the marker clear of every numeral.
- **AE11:** the 1024 × 768 rank-up turns in view on load with one flag.

The P3 items, the jade sweep and every build-27 pass hold.

One P2 item fails its acceptance:
- **AE2:** `nowrap` keeps "12" and "99+" on one line, but the pill now grows rightward out of the collapsed rail's scroll box.
- That box is `overflow-y: auto`, so it also clips sideways.
- At 768, "12" loses the right edge of its pill, "99+" reads "99", and the rail scrolls sideways by 6 px.
- It is a one-rule fix (below).

## Part 1 · Re-checks

### P2 items

| Item | Result | Evidence |
|---|---|---|
| AE1 portal bytes | PASS | `p25e`, cold contexts:<br>• `/` at 390 and 768 makes no `/artwork/portal/` request, with or without `Save-Data: on`.<br>• At 1024 and 1440 it loads `mlbb-plate-480.avif` (DPR 1).<br>• The `<picture>` has a `(max-width: 1023px)` source with a 1×1 data GIF (`re-p24f`). |
| AE2 rail badges at 768 | **FAIL (P2)** | See AE2 below. |
| AE3 coverless news cards and "More news" | PASS | `p25a`, list and article "More news" at four widths (`r25/news-*.png`, `r25/article-*.png`):<br>• every card is a plain plate tile (`plate-card`, no overlay frame);<br>• the plate shows the kind ("Patch notes", "Guides", "Updates"), the title appears once, and the copy starts at the card's left edge like shop and account tiles;<br>• there is no lead span and the empty space below the copy is 0;<br>• at 1440 the list is one row of four and "More news" one row of three. |
| AE10 shop at 390 | PASS | `p25b`:<br>• one column at 360 and 390 (2/3/4 at 768/1024/1440);<br>• 0 px² marker–numeral overlap on every plate at all five widths;<br>• no clipped text in any plate or title. "Weekly Diamond Pass" is whole (`r25/shop-390-top.png`). |
| AE11 rank-up at 1024 × 768 and 1366 × 768 | PASS | `p25c` on `5304/orders/f188c5f3…0007/progress`, fresh context per size:<br>• At 1024 × 768 the coin shows the Mythic face in view at scroll 0 by 250 ms (`r25/rankup-1024x768-t0.png`, `-t3.png`), and exactly one `playora.moment.*` key is written on load.<br>• Scrolling to the bottom, then reloading, gives no medallion and the same single key. The rows below are at their final state (`-bottom.png`, `-reload.png`).<br>• 1366 × 768, 1280 × 800 and 1440 × 900 behave the same.<br>• Under reduced motion there is no canvas and no flag, and the still end state shows. `re-p24j` agrees at 390, 768, 1024 and 1440. |
| AE13 phone hub banner | PASS (requests only) | `p25e`, `p25f`:<br>• below 1024 the hub requests only `mlbb-banner-640` (390) or `-960` (768), never the 1920 file;<br>• ≥ 1024 picks 960 at DPR 1 and 1920 at DPR 2 or 1920 wide;<br>• the rendered width is 755 px at 1440, so that's right.<br>The LCP figures are B's; I didn't time them. |

### P3 items

| Item | Result | Evidence |
|---|---|---|
| AE4 one primary on the package page | PASS | `p25g`, `/packages/legend_to_mythic` scrolled in quarter-screen steps at four widths, signed in:<br>• no screen has two filled jade actions;<br>• some screens have none, which G-07 allows. |
| AE5 no line-start "·" | PASS | `p25h`: 0 headings or tile titles with a wrapped line starting "·" on accounts, boosting, shop, news, hub and home at four widths. |
| AE6 timeline rule | PASS | `p25n`: `.order-timeline li` has a 2 px `rgb(42, 66, 55)` (`--line`) left rule, with no jade. |
| AE7 jade on state | PASS | `wanted-chip[data-state=shown]` border is `rgb(134, 160, 148)`, neutral.<br>My own sweep (`p25m`) covered 16 storefront and customer routes, 10 admin and 5 booster routes at 1440 and 390. Its allowlist is controls, selection, climb, aperture, loader and flow progress, and it found **0** jade colour, fill, border, SVG paint or pseudo-marker hits.<br>The jade "Reported progress" fill on the order record is flow progress, allowed by rule. |
| AE8 featured headline once | PASS | `p25h`: every featured tile on the hub (and home at ≥ 768) shows its title once; the plate shows the kind. |
| AE9 auto-fit plate grid | PASS | `p25h`: packages are 4 across at 1440 (one row), 2 + 2 at 768, and 1 per row at 390. At 1024, 3 + 1 is the auto-fit result with four items, which the ruling accepts. News is 4 across at 1440. |
| AE12 P-6 bands on service pages | PASS, with a note | `p25i`, `p25j`: boosting is sunken then a canvas FAQ; shop, accounts and news are one sunken band, and bottom padding is 48/64/96.<br>But the band's **top** padding is 32 px at every width (see notes). |
| F-12 "Grandmaster" whole | PASS, with a note | `p25k`, `p25l`:<br>• one line, no U+00AD, 13 px with `data-long`, on the home hero track, the boosting ladder (768–1440) and the phone rank sheet (390);<br>• at 768 it sits 2 px from "Master" (see notes). |

### Build-27 passes

| Item | Result | Evidence |
|---|---|---|
| AC1–AC5, AD1 | PASS | `re-p24o`: wallet, customer quote, admin quote, booster order and earnings, discounts queue, admin submission and order, case: all "clean". `re-p24d`: payment breakdown rows align within 2 px at 768–1440. |
| DP1 false "Selections changed" | PASS | `re-p24a`: no notice on a fresh package load at four widths. `re-p24b`: none after an edit following Review order. `re-p24c`: the configurator is clean, and there is no summary on the package page. |
| DP2 neutral status chips | PASS | `re-p24d`: "In queue", "In progress", "Submitted" and "Quoted" are body text on `--surface-2` with `--line-control`. |
| F-02–F-08 | PASS | Tabs are underline-only, with no pill or shadow (`re-p24d`); the customer and admin records have no stepper; FAQ is only on the hub and boosting list (`re-p24g`); the package bar and form hold one primary (AE4). |
| P-1 ladder hero | PASS | `re-p24e`: the pair is 480 at 1440 and 360 at 1024, with two medallion canvases with motion on and none under reduced motion. It is absent at 390 and 768, and `aria-hidden`. |
| P-2 tiles | PASS | With AE3, AE8, AE9 and AE10 in, every list uses the plate tile and the auto-fit grid. |
| P-3 rank-up | PASS | AE11 above. "Mythic ★0" is data (G-06); the block holds no amount and no jade text (`re-p24j`). |
| P-4 portal | PASS | `re-p24e`: 480/360 px, radius 28 px, AVIF and WebP 480/960. |
| P-5 hub banner | PASS | `re-p24g`: 2.333 ratio and 12 px radius at every width; the lead is hidden at 390 (the shipped rule, noted in round 24). |
| P-6 home rhythm | PASS | `re-p24e`, `p25i`: on `/` the bands go sunken, canvas, sunken, canvas, sunken, canvas after the hero, at 48/64/96 px. |

## Part 2 · Closing pass

| Area | Result | Evidence |
|---|---|---|
| Whole-product capture | PASS | `capture25.mjs` + `scan25.mjs`, 342 captures: storefront, customer, admin and booster at 390, 768, 1024 and 1440, plus 390 and 1440 under reduced motion (`r25/cap/`, `r25/cap.jsonl`).<br>• 336 × 200; the 6 × 404 are the intended 404 page, which is also the only page with a console error.<br>• 0 horizontal overflow, 0 stray jade text, 0 uppercase-tracked labels.<br>• 0 amounts outside the money style. Champagne is on non-money text only in the known split "USD" code span on the package, accounts and customer payment pages (unchanged since round 23).<br>• One box-shadow in the whole product: the 2 px canvas-coloured ring around the admin collapsed-rail badge at 768. It is a separator, not elevation, and was there in round 24.<br>• Gradient hits: only the `standalone-link` class-name match, as in round 24.<br>• Small targets 542 (round 24: 547), no new ones. |
| Four viewports | PASS | Every AE item above was checked at 390, 768, 1024 and 1440; AE10 also at 360, AE11 at 1280 × 800 and 1366 × 768, AE13 at 1920. |
| Keyboard | PASS | `p25p`, `p25q`, `p25r`, `p25s`: tabbed through home, hub, shop, news, accounts, the package page, a news article, `/admin` and `/booster`. Tab order follows reading order.<br>• Every stop shows a ring. Plate tiles show it on the whole card through `:focus-within` (`rgb(184, 245, 211)`, 3 px solid; `r25/focus-*.png`); the admin search shows it on `.admin-finder-field`.<br>• No trap. Escape closes the purchase review dialog (`re-p24b`).<br>• Not re-tabbed this round: the configurator sheets and the customer order record (both keyboard-clean in round 24, and build 28 doesn't touch them). |
| Reduced motion | PASS | Under `reduce`: no medallion or story canvas anywhere, the ladder hero is static (P-1), the rank-up shows its still end state with no flag (AE11), and the payment moment shows its end state at once. With motion on, nothing moves except the hero coins and the two moments. |
| Money | PASS | Every amount in the 342 captures is in the money style. Nothing moves near money: the rank-up block holds no amount, and the payment moment's fill is the "paid" step, not the totals. "Pay USD 20.00" on `a6626d9d…/payment` was read, not pressed. |
| Jade | PASS | AE7 sweep (31 routes, 0 hits) plus the capture scan (0 jade text). Jade appears only on controls, selection, the climb visuals, the aperture rim, the loader and flow progress. The "Suggest a time" card's border is the amber "your move" state (`rgb(242, 185, 90)`), not jade or champagne. |
| Moment 1: rank-up (5304) | PASS | AE11 above (`p25c`, `re-p24j`). |
| Moment 2: payment confirmed (5304) | PASS | `p25v`, `p25w` on `/orders/a211eed5…0005/payment`, fresh context per size:<br>• At 1440 and 768 the "paid" step is in view on load, the fill starts and one `playora.moment.*` key is written.<br>• At 1024 × 768 and 390 the step starts below the fold (top 795 and 815), so nothing plays on load. Scrolling it into view starts the fill within 300 ms, and the flag is written once the fill completes. A reload doesn't replay it. This is the R-078 rule ("played only once actually seen"), working as designed.<br>• Under reduced motion the end state shows at once and the flag is written. |
| B's 64 px canvas strip before the footer | Acceptable | On shop, accounts and news the last sunken band ends 64 px above the footer, leaving a canvas strip.<br>• It follows P-6 ("the last section before the footer is canvas") and reads as the footer's top margin, not as an empty band.<br>• I would not change it. The real gap is at the band's top (AE12 note below). |

## AE2 · P2 · The collapsed admin rail clips its count badges at 768

**Repro:**
1. Sign in as owner and open `5302/admin` at 768 × 1024, so the rail is collapsed.
2. Look at the Orders badge "12".
3. Optionally, set a badge's text to "99+" in devtools.

**What happens:**
- The badge no longer wraps (`white-space: nowrap`, the build-28 fix), but it is anchored with `inset-inline-start: calc(50% + var(--icon-md)/2 - 6px)` and grows **rightward**.
- "12" spans x 36–62. The rail nav `.admin-sidebar .admin-rail-nav` has `overflow-y: auto`, which forces `overflow-x: auto`, so it clips at x 56.
- The pill loses its right 6 px, and the nav scrolls sideways (scrollWidth 54 vs clientWidth 48).
- "99+" spans 36–69 and reads "99", which states a wrong count.
- Only the admin rail is affected. The booster and customer rails are fine at every width (`p25t`).

**Evidence:**
- `r25/admin-rail-768.png`
- `p25d` / `p25d2` output: `12 badge=[36,62] … clippedBy=admin-rail-nav right=56 ox=auto`, `99+ badge=[36,69]`
- `p25t`

**Fix (one rule, `shell.css` ~561):** anchor the collapsed badge from the other side, `inset-inline-start: auto; inset-inline-end: <offset>`, so a longer count grows left inside the link. Alternatives:
- give the nav enough inline padding for a three-character pill;
- or cap the collapsed rail at "9+" (the expanded rail keeps the full count).

**Severity:** P2. The badge is cut on one of the four review viewports, and "99+" would show a wrong number.

## Notes (not blocking)

- **AE12, band top padding.** The service-page band's top padding is 32 px at every width, while its bottom follows P-6 (48/64/96). At 1440, a short news list leaves up to 211 px of empty sunken space below the cards, against 32 px above them. Suggest using the P-6 step for the top as well. This is a rhythm note on top of a passing item.
- **F-12 at 768.** "Grandmaster" is whole but sits 2 px from "Master" on the boosting ladder, so the two read as one run ("Master Grandmaster"). Its baseline also sits slightly high. A `column-gap` of 8 px or more on the ladder labels would separate them.
- **AE13 on high-DPR phones.** Below 1024 the banner is 640 w at every DPR, so a DPR 3 phone draws about 1,074 device pixels from a 640 file, which is visibly soft. That's an accepted bytes trade-off, so I'm only flagging it for the owner's device pass.
- **Fixture artefacts, not findings:** random forecast windows, the five identical "Processing · customer withdrawals" tiles, "For quantity 0.5" (R-066), and the "expired" policy wording on the `a6626d9d` payment page (its Pay button is enabled on the fresh fixture).

**OBJECT: AE2 (P2).** Everything else in round 25 passes. I'll agree on build 28 once the collapsed admin rail shows "12" and "99+" whole at 768.
