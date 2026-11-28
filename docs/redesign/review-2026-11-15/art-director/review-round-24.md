# Art director · round 24 · build 27

26 November 2026. Reviewed build 27 on artdir.localhost. Manifests: 5301/5304 `a6eb4217`, 5302 `bbed0ea0`, 5303 `c9762198`, matching the brief.

**Method.**
- 240 screenshots in `r24/`: public pages at four widths with motion on, plus 1440 and 390 with motion off; customer and admin at four widths; booster at 1440 and 768.
- An acceptance probe (`r24/probe24.json`).
- Focused runs for the hero, the payment page, the package page, the rank-up on 5304, the admin rail, and an AC money sweep.
- All read-only: non-GET requests were aborted, nothing was paid or submitted.
- GPU Chromium (ANGLE Metal). **No timing was measured**, so P-3's 360 ms turn and the §6 checks rest on A's run 6 (`R23-A.md`).

## Verdict

Build 27 is the first build that reads as one designed product rather than a careful system.
- The homepage hero now has a subject. The portal and the pair do what P-1 and P-4 set out to do: the ladder is the picture, and the Now coin breaks the frame.
- The hub banner gives Mobile Legends a face.
- The rank-up is the payoff the completed order lacked.
- AD1 is fixed cleanly.

One thing blocks agreement: **the news list (G-01)**. P-2's plate landed inside the D5 overlay frame, so every news card prints its headline twice and its copy touches the border. The other items are P3.

## Part 1 · Re-checks

### Round-22 fixes (AC1–AC5)

| Item | Result | Evidence |
|---|---|---|
| AC1 wallet activity amounts | **PASS** | All amounts champagne at 1440 and 390: customer wallet 22/22, booster wallet 23/23. |
| AC2 price breakdown lines | **PASS** | `/orders/869e825c…` 6/6, admin quote 3/3, booster earnings 6/6 champagne. |
| AC3 seller discount queue | **PASS** | `/admin/discounts?tab=requests` 20/20 champagne at 1440 and 390; struck figures excluded. |
| AC4 raw admin states | **PASS** | No `Offer:`/`Transfer:` raw state on `/admin/orders/2beb26da…` or `/admin/submissions`. |
| AC5 case checklist | **PASS (not re-reached)** | The help pages I opened render no checklist rows in this fixture state. B's 68/68 stands. |

### Round-23 fixes

| Item | Result | Evidence |
|---|---|---|
| **AD1** payment breakdown | **PASS** | `.order-pay-prices` is one column at every width. Each amount's `top` is the label's −2 px at 1440, 1024, 768 and 390; no label shares a row with another amount. Amounts are champagne and tabular. "Amount due" follows the rule. `c-pay-1440.png`. |
| DP1 false "Selections changed" | **PASS** | No notice on a fresh package load at four widths. |
| DP2 jade status chips | **PASS** | "In progress → Completed" chips are neutral; "New" is muted. `m-done-1440-end.png`. |
| F-02 tab underline | **PASS** | Selected tab is `--text` 600 with the 2 px jade underline; no fill. |
| F-03 one tracker | **PASS** | One `ol.order-steps` on the order record; the purchase stepper is gone. |
| F-04 package composition | **PASS, with G-07** | The h1 leads the left column, the price card is sticky at ≥ 1024, and there is one primary ("Review order"). The first screen has no primary (see G-07). The From/To rows in place of the 80 px ladder (known gap) are acceptable for this build. |
| F-05 FAQ by service | **PASS** | Shown on the hub, boosting and package pages; absent on shop, accounts and news at four widths. |
| F-07 admin rail | **PASS** | The rail divider runs to the footer at 1440 and 768; no stray band. |
| F-08 overview tiles | **PASS** | Labels wrap to two lines, state first, tiles start-aligned. The five identical "Processing · customer withdrawals" tiles on review come from fixture states (`succeeded`, `running`, `failed`, `queued`) that the label maps to "Processing". That is a fixture artefact, not a finding. See note N-5. |
| **F-16** collapsed-rail badges at 768 | **FAIL (P3), G-04** | The one-digit badge is right. The two-digit "12" on Discounts wraps into "1" over "2". `a-rail-768-dpr3.png`. |

### Proposals (against `proposals-spec.md` §6)

**P-1 · The ladder as the hero: PASS**
1. One `[data-hero-pair]`, with boxes 128/160 at 1440 and 96/120 at 1024; not rendered at 768 or 390.
2. Changing the track changes the pair in the same frame. Selecting Mythic as Now gave "Mythic → Legend V" at +60 ms, and the stroke turned dashed amber for the invalid climb (`home-hero-1440-goal-mythic.png`). `aria-hidden="true"`.
3. Two `canvas.rank-medallion`, both inside the pair; none under reduced motion.
4. "Build this climb" `.bottom` 592 at 1440 × 900. CLS 0 at 1440 and 1024.
5. Budgets: B's run, not repeated.

Known gap: the stroke switches instantly with no redraw. I accept it. It matches the reduced-motion behaviour, and a redraw would be motion beside a figure people read.

**P-2 · One typographic tile language: FAIL, G-01 (P2) and G-02/G-05 (P3)**
1. Plates are 4:3 (1.333) with `--surface-2` and no shadow or outline on all four lists at four widths: pass.
2. No `img` in shop or account tiles except flags, the globe and emblems: pass.
3. No repeated picture: pass.
4. Grid: **fail.** Boosting packages lay 4 items in 3 columns at 1440, so the fourth sits alone, which is F-09's own evidence unchanged. News uses 3 columns at 1440. See G-05.
5. Numerals are Playora Sans 560, 118%, tabular; no champagne plate text: pass.
6. CLS ≤ 0.0014 on lists: pass.

The shop, accounts and boosting tiles are exactly what I hoped for: quiet plates, numerals that carry the product, one language.

**The news cards are broken (G-01).**

**P-3 · The rank-up moment: PASS (timing from A's run 6)**
1. At 1440 on 5304 after clearing `playora.moment.*`:
   - one canvas in the 160 px box;
   - no running animation 3 s after load;
   - on reload, no canvas and 0 animations.
2. At 768 (120 px) and 390 (96 px), and at 1440 with reduced motion (160 px): no canvas; a still emblem; the ladder full.
3. The rank text equals the order's target. It reads "Mythic ★0", see G-06.
4. Completed shop (`54cdc1db`) and account (`2beb26da`) orders, and the cancelled/refunded boost (`1b7f17f9`), show no emblem block.
5–6. Budgets and §6 timing: B's and A's runs, not repeated. No GPU window requested.

**P-4 · The portal: PASS at ≥ 1024, G-03 (P3) below that**
1. At 1440: 480 × 480, radius 28 px, one `picture` (AVIF source; WebP through the `img`). The rim break sits at the top-right corner (`portal-rim-1440-dpr2.png`).
   - At 768 and 390 the portal isn't shown, but it is still rendered at `display: none`, and **`mlbb-plate-480.avif` (56.6 KB) downloads anyway**. See G-03.
2. LCP is `#home-title` at 1440 and 1024; CLS 0.
3. The Now emblem crosses the portal's bottom-left edge.
4. Labels: B measured ≥ 12.38:1. The Legend V label on its dark backing reads cleanly.
5. Image blocked: `[data-failed]`, CLS 0, a clean `--surface-2` aperture with the rim (`home-hero-1440-portal-failed.png`).
6. Budget: B's run.

Known gap, no no-climb variant: accepted, since the variant isn't reachable today.

**P-5 · Hub banner: PASS**
1. Ratio 2.333 at all widths, radius 12 px, rim. At 1440 and 1024 the banner sits right of the h1 (621 > 597; 442 > 418); at 768 and 390 it sits above the h1.
2. No `game-thumbnail` in the hub header.
3. The first `.service-row` top is 758 at 1440 × 900.
4. CLS ≤ 0.0031.

**P-6 · Section rhythm: PASS**
1. Home bands after the hero alternate sunken (`rgb(3,10,7)`) and canvas, ending canvas, at four widths.
2. Padding is 96/64/48 px at 1440/768/390.
3. Bands are full bleed (width = `clientWidth`).
4. Empty scenario not run.
5. Ledger pages unchanged by eye.

### Money, jade and motion on the new surfaces: PASS
- **Money:** no plate, pair, portal or rank-up text is champagne. Prices stay in the copy and are champagne. The rank-up card holds no amount.
- **Jade:**
  - the pair stroke and the rank-up and ladder goal rings mark selection or the reached goal;
  - the banner and portal rims are the approved §5.5 aperture rim;
  - no jade status text remains.
- **Motion:**
  - nothing moves near money;
  - the hero coins rest after load;
  - the rank-up plays once per order (no canvas or animation on reload) and is still under reduced motion and below 1024.

## Part 2 · Findings

### G-01 · P2 · blocking · News cards: duplicated headline, unpadded copy, empty lead (P-2 regression)
- **Repro:** `/games/mobile-legends/news` at 390, 768, 1024 and 1440 (no article in the fixture has a cover).
- **Evidence:**
  - `r24/news-1440.png`, `news-390.png`, `news-first-1024.png`;
  - reported to the coordinator when it reproduced.
- **What's wrong:**
  1. Every card prints its headline twice: in the plate (`.tile-plate-headline`) and again as `.immersive-title` under it.
  2. The title and meta under the plate sit flush against the card's left border, with no inline padding: the D5 overlay frame's copy rules now apply to in-flow copy.
  3. At ≥ 1024 the lead card is a plate of about 730 × 550 px holding one line of text in its bottom corner.
  4. The second card stretches to the lead's height, leaving a black void under its meta.
- **Cause:** `news/news-card.tsx:77` puts the `TilePlate` inside the `.news-card.immersive-card` frame. The `data-lead` and `immersive-*` rules in `news-card.css` assume a cover image under an overlay.
- **Fix:**
  - A news card **without a cover** renders the plain tile used by shop and accounts: plate, then copy, with no overlay frame and no card border.
  - Its headline lives in the plate only. The copy keeps the date and read time, and the link's accessible name stays the title.
  - Plated cards take no lead span (or the lead keeps the plate at 4:3), and the grid aligns items to the start.
  - Cards **with a cover** keep the D5 overlay unchanged.
  - The spec wording ("the existing copy under the plate") caused the duplication. I own that and amend it here: for news, the plate replaces the title.
- **Acceptance:**
  - at four widths, each headline appears once per card;
  - copy left edge equals the plate's left edge;
  - no card is taller than its own plate plus copy;
  - no plate is wider than 4:3 allows for its column.

### G-02 · P3 · The plate repeats the title on featured offers
- **Where:** homepage "Featured offers" (all three cards at 1440: "Legend to Mythic, season start", "Mythical Glory 60★ account", "Weekly Diamond Pass"). B noted the offers carry no rank or region, so the plate falls back to the name. The title then prints twice, a large one in the plate and a small one under it.
- **Fix:** when a plate would fall back to the item's name and the copy already shows that name, the plate shows the kind glyph at 48 px, centred, `--text-subtle`, and no text. Passes and memberships, whose plate *is* the name, keep the name in the plate and drop it from the copy, as in G-01.

### G-03 · P3 · The portal image downloads where it is hidden
- **Repro:** `/` at 390 or 768. The network shows `mlbb-plate-480.avif`, 56,604 B, though `.home-portal` is `display: none`. `hero2.mjs` output.
- **Fix:** render `HomePortal` only at ≥ 1024. Or keep the markup and give the `img` `loading="lazy"`: Chromium and Firefox don't fetch lazy images that are not rendered, and the hero at ≥ 1024 still loads it at once.
- **Acceptance:** no `mlbb-plate` request at 390 or 768; unchanged at 1024 and 1440.

### G-04 · P3 · F-16 two-digit badge wraps
- **Repro:** admin at 768, collapsed rail, Discounts ("12 seller requests waiting"). The badge shows "1" above "2". `a-rail-768-dpr3.png`.
- **Fix:** `white-space: nowrap`, `min-inline-size: 16px`, `padding-inline: 4px`, pill radius, so "12" and "99+" grow sideways from the icon's top-right corner.

### G-05 · P3 · Tile grids don't follow the spec's grid (F-09 still visible)
- **Repro:** `/games/mobile-legends/boosting` at 1440: 4 packages in 3 columns, the fourth alone (`boosting-1440.png`). News also uses 3 columns at 1440.
- **Spec:** `repeat(auto-fit, minmax(17rem, 1fr))`, up to four across at 1440, which puts the four packages in one row.
- **Fix:** use the shared `plate-grid` for packages (and for news after G-01).
- **Notes:** accounts' 5-in-4 orphan at 1440 is unavoidable with four across; leave it. At 1024 (three across) a 4-item list will orphan by design.

### G-06 · P3 · "Mythic ★0" as the payoff line
- **Where:** the rank-up card on `f188c5f3` at every width. The display line reads "Mythic ★0", and the ladder labels repeat "★0".
- **Why it matters:** this is the moment the customer reached Mythic, yet zero stars set at 48 px reads as "nothing". The homepage pair says just "Mythic".
- **Fix:** in the rank-up display line, show the star count only when it is above 0 ("Mythic"; "Mythical Honor ★25"). Leave the ladder labels as they are. This is a presentation rule for one line, but it touches how ranks are named (R-049 family), so the coordinator should rule on it.

### G-07 · P3 · Package page: the first screen has no primary
- **Repro:** `/games/mobile-legends/packages/package_1` at 1440 and 1024. The sticky card's "Continue" is secondary (outlined). The page's one primary, "Review order", is about 1,000 px down, inside the form (`package-1440-first.png`, `package-1440-full.png`).
- **Fix:** keep one primary, but put it in the price card. The card's button becomes the primary "Review order", submitting the delivery form (`form="…"`; validation focuses the first missing field). The in-form button is removed at ≥ 1024. Below 1024 the card isn't sticky, so the form's button stays.
- This is what F-04 asked for. It isn't blocking.

### Notes (no change required)
- **N-1 · Hero labels said three times.** At 1440 "Epic V" and "Legend V" appear in the pair, as "Epic"/"Legend" on the track, and again as "Epic V"/"Legend V" under the track, all within 400 px. When the pair is shown (≥ 1024), the row under the track could go, since the pair now names the ends. This is for the DESIGN.md rewrite.
- **N-2 · Hub service rows at 390.** The Boosting row stacks its emblem pair above the title, while the Shop row sets its glyph to the left. Two structures sit in one list (`hub-top-390.png`).
- **N-3 · "25-/star climb" at 390.** The authored package name breaks at its hyphen in the order title. This is catalog text; a non-breaking hyphen in the name would hold it.
- **N-4 · Completed custom boost `60860a64`** shows no rank-up block. I read this as owner decision 4's eligibility rule (data must establish the climb). If custom answers do carry both ranks, it should get the block.
- **N-5 · Overview tile labels.** `operations/overview.tsx` maps every non-`pending` state to "Processing". That matches the API if the API only sends `pending`/`processing`. If it can send `failed`, that state should read "Failed".
- **N-6 · Strengths to keep:**
  - the portal's rim break and the coin crossing the frame;
  - the banner's crop;
  - the numerals as product;
  - the rank-up's 160 px emblem with the rank set in display type;
  - the payment card, which now reads top to bottom like the Review dialog;
  - no horizontal overflow on any of the 240 captures.

## Coverage

| Surface | 1440 | 1024 | 768 | 390 | Motion off |
|---|---|---|---|---|---|
| Public (home, games, hub, boosting, configurator, shop, accounts, news, item, package, account, article, how it works, login, contact, 404) | ✓ | ✓ | ✓ | ✓ | 1440, 390 |
| Customer (overview, orders, order, payment, wallet, support, sell, favorites, notifications) | ✓ | ✓ | ✓ | ✓ | — |
| Admin (overview, orders, order, catalog, finance, news, shop, customers, discounts) | ✓ | ✓ | ✓ | ✓ | — |
| Booster (today, orders, order, wallet, earnings, calendar) | ✓ | — | ✓ | — | — |
| Moments on 5304 (rank-up first view and reload) | ✓ | ✓ | ✓ | ✓ | 1440 |

Not done: timing (needs a GPU window; A's run 6 accepted), the P-6 empty scenario, and keyboard beyond the hero track.

**OBJECT:** G-01 (P2, the news list: every card repeats its headline and its copy touches the card border at all four widths). G-02 to G-07 are P3 and don't block.
