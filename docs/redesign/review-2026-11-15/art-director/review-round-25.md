# Art director · round 25 · build 28

26 November 2026. Reviewed build 28 on artdir.localhost. Manifests: 5301/5304 `c3375c88`, matching the brief.

**Method.**
- About 230 screenshots in `r25/`:
  - public pages at 1440 and 390, plus 390 with motion off;
  - customer at 1440 and 390, admin at 1440 and 768, booster at 1440 and 390;
  - the four service pages, hub, article and configurator at four widths.
- The round-24 acceptance probe (`r25/probe24.json`) and a round-25 fix probe (`r25/fix25.json`) covering:
  - AE1's network log, cold and with Save-Data;
  - AE13's banner requests;
  - headline counts, copy insets, marker overlap and line-start "·" on every plated tile;
  - band colours.
- Focused runs:
  - the rank-up on 5304 at 1024×768 and 1366×768, with motion on and off, plus reload;
  - the package page's primary button at 390 and 768;
  - the admin rail at 768 and DPR 3;
  - the AC money sweep and the AD1 payment breakdown.
- All read-only: non-GET requests were aborted, nothing was paid or submitted.
- **No timing was measured.** AE11's turn timing rests on A's 5/5 (`R25-A.md`), and AE13's LCP on B's numbers (`R24-B-build28.md` §4).

## Verdict

Build 28 lands the round-24 work well.
- **News list:** it is fixed, not patched. A coverless article is now an honest P-2 tile: the plate names the kind, and the headline sits once underneath.
- **Plate grids:** the shop and package grids finally follow one rule.
- **Rank-up:** it plays where the visitor is looking.

One thing blocks agreement. **AE2 is half fixed.** "12" no longer wraps, but the pill now runs past its scrolling parent and loses its right cap at 768. I reported this at once. Everything else is P3 or a note.

## Part 1 · Re-checks

### P2 items

| Item | Result | Evidence |
|---|---|---|
| **AE1** portal bytes | **PASS** | 0 `/artwork/portal/` requests at 390 and 768, cold and with Save-Data. At 1024 and 1440 the plate (`mlbb-plate-480.avif`) loads once; LCP is `home-title` and CLS is 0 at both. |
| **AE2** rail badges | **FAIL** (P2) | At 768 the text is on one line (`nowrap`), and "2" is whole. But "12" spans x 36–62 while its scrolling parent `.admin-rail-nav` (`overflow: auto`) ends at x 56, so the pill's right 6 px is cut off, cap and border included. "99+" would lose about 14 px. Also visible in `a-overview-768.png`. Evidence: `admin-badge12-768-dpr3.png` and `admin-rail-768-dpr3.png`. Fix below (G-08). |
| **AE3** coverless news cards | **PASS** | On `/news` and an article's "More news" at four widths: each headline appears once. The plate carries the kind ("Patch notes", "Guides", "Updates"). Copy sits at the shop and account inset (0 px from the tile edge, as there). The grid uses `align-items: start`, there is no lead span, and no card has an empty band under its copy. `news-1440.png`, `news-390.png`, `article-*.png`. |
| **AE10** shop at 390 | **PASS** | One column. Marker–numeral overlap is 0 on all 12 plates at four widths. Names wrap ("55 Diamonds · Global") and none are clipped. `shop-first-390.png`. |
| **AE11** rank-up at 1024×768 | **PASS** | On `/orders/f188c5f3…0007/progress` (5304), `.rank-up` is at 299–459 px, in view on load at 1024×768 and at 1366×768. One flag (`playora.moment.…`) is written after the turn, and the coin rests on the Mythic face. On scroll, the From/To rows below show their final state; on reload, nothing replays. With reduced motion the card is still and no flag is written, which I read as intended: nothing has played. `rankup-1024-a/b/scrolled.png`. Timing per A. |
| **AE13** hub banner | **PASS** | 390 requests `mlbb-banner-640-*.avif`, and 768, 1024 and 1440 request the 960 file. No 1920 request below 1024. The banner keeps 2.333 at every width with a 12 px radius, and CLS is at most 0.003. LCP per B: 5,820 ms cold and 748 ms warm, within build 26 +10%. |

### P3 items

| Item | Result | Evidence |
|---|---|---|
| **AE4** one primary on package pages | **PASS** | At 390 and 768, with "Review order" on screen, the fixed bar is gone. `package-review-390.png`, `package-review-768.png`. |
| **AE5** line-start "·" | **PASS** | No wrapped line starts with "·" in any plated tile at four widths. The "·" ends the line ("Mythic account ·" / "Collector collection"). `account-grid-1440.png`. |
| **AE6 / AE7** jade on state elements | **PASS** | I trust B's class sweep (58 → 0). My own state and jade-text check on 9 routes at 1440 and 390 finds 0. The timeline chips "In progress → Completed" are neutral (`m-done-1440-end.png`). |
| **AE8** featured headline once | **PASS** (with G-09) | Home and hub plates show the kind ("Boost package", "Account", "In-game item"), and the title prints once. The acceptance is met, but the result is three empty slabs; see G-09. |
| **AE9** auto-fit plate grid | **PASS** | At 1440 the four packages form one row and news forms four columns. At 1024, `auto-fit minmax(17rem, 1fr)` gives 3 tracks for 4 items, so boosting and news show 3 + 1. That is the spec's own grid at that width and not the 1440 defect AE9 fixed; see N-2. |
| **AE12** P-6 bands on service pages | **PASS** | Shop, accounts and news have one sunken band (`rgb(3, 10, 7)`) under the h1. Boosting is sunken, then a canvas FAQ. The hub is unchanged. `boosting-1440.png`, `news-1440.png`. |
| **F-12** "Grandmaster" whole | **PASS** (with G-10) | No soft hyphen anywhere, and one line at 13 px on the ladder (1440/1024/768) and in the phone sheet. It meets the owner's rule, but it crowds its neighbours; see G-10. |

### Build-27 passes still holding

| Item | Result | Evidence |
|---|---|---|
| AC1 wallet amounts | **PASS** | Champagne 22/22 (customer) and 23/23 (booster) at 1440 and 390. |
| AC2 price breakdown lines | **PASS** | Order 6/6, admin quote 3/3, booster earnings 6/6. |
| AC3 seller discount queue | **PASS** | 20/20 champagne. |
| AC4 raw admin states | **PASS** | No raw state on `/admin/submissions` or the admin order. |
| AC5 case checklist | **PASS (not re-reached)** | The fixture renders no checklist rows on the help pages I opened. B's 68/68 stands. |
| AD1 payment breakdown | **PASS** | One column at four widths. Each amount is the label's −2 px, champagne and tabular, then "Amount due USD 283.50". |
| DP1, DP2 | **PASS** | No false "Selections changed"; status chips are neutral. |
| F-02 to F-08 | **PASS** | No regression seen in the captures. F-04's From/To rows are a known gap. |
| F-16 | **FAIL** | This is AE2 again (G-08). |
| P-1 ladder hero | **PASS** | One pair, Epic V → Legend V, with two medallions in the pair (motion on) and still labels with motion off. At ≥ 1024 the Now coin crosses the portal frame. CLS 0, LCP the h1, no overflow. My radio-change check didn't fire, as in round 24, and the code is unchanged since that pass. The instant stroke switch is a known gap. |
| P-2 tile language | **PASS** (with G-09) | 4:3 plates and one plate fill (`rgb(18, 36, 29)`) on shop, boosting, accounts and news at four widths. G-01 is fixed. |
| P-3 rank-up | **PASS** | See AE11. "Mythic ★0" stays (G-06 ruling). |
| P-4 portal | **PASS** | 480 × at 1440 and 360 × at 1024; not rendered and not requested below 1024. No no-climb variant (known gap). |
| P-5 hub banner | **PASS** | See AE13. |
| P-6 section rhythm | **PASS** | Home sections alternate. Service pages follow AE12. B's 64 px strip is judged below. |
| Money, jade and motion rules | **PASS** | Every amount I checked is champagne. Jade appears only on actions, selection, the climb and the user's own progress. Nothing moves near money: the rank-up is the only moment on the order page, and no amount sits in it. |

## Part 2 · Closing whole-product pass

### Findings

**G-08 (P2, blocking): AE2. The admin rail badge is clipped by its own nav at 768.**
- **Repro:** 5302 `/admin` as owner, 768×1024. In "Promotions", "12" at x 36–62; `.admin-rail-nav` ends at x 56 with `overflow: auto`.
- **Evidence:** `r25/admin-badge12-768-dpr3.png`, `r25/a-overview-768.png`.
- **Fix:** keep the pill inside the nav box. Either:
  - give `.admin-rail-nav` at least 8 px `padding-inline-end` at this breakpoint (the rail is 64 px, so there is room); or
  - anchor the badge with `inset-inline-end: 0` (or `-2px`) so it grows leftwards over the icon's corner.

  Then check "2", "12" and "99+" at 768.

**G-09 (P3): featured plates are now empty slabs, and they break "same item, same plate".**
- **What I see:** AE8 removed the repeated title by putting a kind word on a 4:3 plate. On the home page at 390 that is three full-width boxes, about 260 px tall each, with one word apiece: roughly 800 px of nothing in the most commercial section.
- **Why it matters:** the same items already have strong plates elsewhere:
  - "Legend to Mythic, season start" shows Legend → Mythic emblems on the boosting page;
  - the Mythical Glory account shows its emblem and skin numeral on the accounts page;
  - the shop item has its numeral or pass glyph.

  P-2's point was one tile language, and a featured tile should be the same plate the visitor meets on the list.
- **Fix:** render each featured item with its own list plate face (`TilePlate` for package, account and shop as already built). Fall back to the kind word only where no face exists (news without a cover).
- **Evidence:** `r25/home-390-rm.png`, `r25/home-1440.png`.

**G-10 (P3): "Grandmaster" reads into its neighbour.**
- **Where:** on the ladder at 768 it sits about 4 px from "Master" and reads "Master Grandmaster". In the phone sheet it sits about 8 px from "Epic" and reads "Grandmaster Epic".
- **Baseline:** at 13 px against 14 px neighbours, it also sits about 1 px high.
- **Fix:** put the name row on one baseline. Where the column is narrower than the word, also set every name in that row at the micro size, so the long name is not the odd one out and the gap to each neighbour is at least half an em. The owner rule (whole, one line, smaller where needed) stays.
- **Evidence:** `r25/ladder-768-dpr2.png`, `r25/sheet-390.png`.

**B's 64 px canvas strip (AE12) is a P3, not a block.**
- **What I see:** on shop, accounts and news, the sunken band stops about 64 px above the footer rule, and that sliver is canvas, the same tone as the footer. So the page ends sunken band, then a thin lighter strip, then the rule. It reads as a leftover step rather than a decision.
- **Fix:** move the page's bottom padding inside the last band (`padding-block-end` on the band, 0 on the page), so the band meets the footer rule. The hub and boosting already end on a canvas FAQ and are unaffected.
- **Evidence:** `r25/news-1440.png`, `r25/shop-1440.png`.

### Notes (no action needed)

- **N-1:** coverless news plates at 390 are a column of four 4:3 boxes with a kind word. AE3's acceptance is met. If G-09 is taken up, a lower plate ratio for coverless news on phones (16:9) would halve the empty area. That is the owner's taste call, not a defect.
- **N-2:** at 1024, four packages and four news tiles show 3 + 1, which is auto-fit doing its job. If it bothers the owner, cap the tracks so 4 items render 2 + 2 below 1200.
- **N-3:** the five identical "Processing · customer withdrawals" tiles are fixture states. Not judged.
- **N-4:** strengths that hold:
  - the hero pair and portal;
  - the hub banner at every width;
  - the rank-up card at 1440, which now reads as the climb's payoff;
  - the champagne discipline across wallet, payment and earnings;
  - quieter state colours after the jade sweep.

### Coverage

| Surface | Widths | Motion off |
|---|---|---|
| Home, games, hub, boosting, configurator, shop, accounts, news, article, package, shop item, account, how it works, login, 404, contact | 1440, 390 (service pages, hub, article and configurator at all four) | 390 |
| Customer: overview, orders, order, wallet, support, conversation, sell, sell new, favorites, notifications | 1440, 390 | — |
| Admin: overview, orders, order, catalog, finance, news, shop, customers | 1440, 768 | — |
| Booster: today, orders, order, wallet, earnings, calendar | 1440, 390 | — |
| 5304 moments: rank-up (f188c5f3…0007) and completed and cancelled orders | 1440, 1366, 1024, 768, 390 | 1440, 1024 |

Not covered: keyboard paths beyond round 24's (unchanged code), physical devices, Safari, screen readers, timing.

**OBJECT:** AE2 / G-08 (P2: at 768 the admin rail's "12" badge is clipped by `.admin-rail-nav`'s overflow and loses its right cap). G-09, G-10 and the 64 px strip are P3 and don't block.
