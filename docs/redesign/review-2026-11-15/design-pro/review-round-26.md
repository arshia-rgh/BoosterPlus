# design-pro · review round 26 · build 29

26 November 2026. Read-only review of build 29 on 5301–5304, host `designpro.localhost`. Fixture state was fresh, so I signed in again through the review shortcut in every browser context.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 | `manifest-8868067b` | `root-C75z7t-n.css` |
| 5302 | `manifest-7990e351` | `root-DK6gNX8w.css` |
| 5303 | `manifest-1bdad96a` | `root-DuDLCrvI.css` |
| 5304 | `manifest-8868067b` | `root-C75z7t-n.css` |

All four match `round-brief-26.md`.

**Coverage:**
- **Browser and sizes.** Playwright Chromium at 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900. I added 320, 340, 360, 430, 600, 700, 820, 900, 1000, 1280 × 800 and 1366 × 768 where an item needed them.
- **Reduced motion:** checked on and off.
- **New probes:** `p26a.mjs`–`p26l.mjs`, `p26kb.mjs` (keyboard) and `p26esc.mjs` (Escape), with screenshots in `r26/`.
- **Earlier probes rerun on build 29:**
  - round 24: `r26-re-p24{a,b,c,d,e,g,j,o}.mjs`;
  - round 25: `r26-p25{a,b,e}.mjs`, `p25h.mjs`, `p25m.mjs` (jade sweep), and `p26c2.mjs` / `p26w.mjs` (the two moments; `p25c` and `p25w` copies).
- **Whole-product capture:** `capture26.mjs` + `scan26.mjs`. This is round 25's capture plus the new `/accounts` (all games) route: 304 captures in `r26/cap/` and `r26/cap.jsonl`.
- **Nothing changed.** Nothing was submitted. "Review order" was opened and read, never paid.
  - The only DOM edits were local to my own browser: AF1's badge text set to "2", "12" and "99+".
- **No timing.** The scene code is unchanged from build 28, so I didn't ask for a GPU window. The moment checks look at state and flags only.

## Verdict

**AF1 is fixed cleanly.**
- On the icon rail at 768, and on the collapsed rail at 1024 and 1440, "2" shows as "2", and "12" and "99+" show as "9+".
- Every pill is whole, nothing clips it by even 0.5 px, and the rail never scrolls sideways.
- The full count stays in each link's accessible name.

**AF2 and AF4 pass.** Every round-24 item and every build-27 pass still holds.

**AF3 passes its 768 and 390 acceptance but not its own rule (at least `--space-1` between labels) below 390.**
- In the phone rank sheet, "Grandmaster" isn't centred in its cell.
- It starts at the cell's left edge and overflows only rightward, into "Epic".
- **At 320 the two words overlap by 6 px:** the letters of "Grandmaster" and "Epic" collide (`r26/af3-sheet-320.png`).
- At 340 and 360 they touch (0 and 0.4 px).
- 320 is DESIGN.md's `xs` floor and the WCAG reflow width, and 360 is the most common Android width.
- The root cause is a single alignment rule.

## Part 1 · Re-checks

| Item | Result | Evidence |
|---|---|---|
| **AF1** rail badge | **PASS** | `p26a`, owner signed in, DPR 3. The collapsed rail at 1024 and 1440 was set through its stored preference.<br>• **Badge size and fit.** The real badges are "2" (Activity) and "12" → "9+" (Discounts), and I injected "2", "12" and "99+" into the first badge. At every width each renders on one 16 px line, with the visible text inside the pill: "2" is 16 px wide and "9+" 19.6 px.<br>• **No clipping.** Overflow past any clipping ancestor is **0 px** on every side.<br>• **No sideways scroll.** Rail `scrollWidth` = `clientWidth`: 48/48 at 768 and 56/56 on the collapsed rail at 1024 and 1440.<br>• **Accessible names keep the full count:** "Activity, 2 unread" and "Discounts, 12 seller requests waiting". The badge itself is `aria-hidden`.<br>• **Expanded rail at 1440:** it still shows the full "12" and "99+".<br>• **Look.** The pill still overlaps the icon's top-right corner, and the icon stays recognisable (`r26/af1-768.png`, `af1-1024-col.png`, `af1-1440-col.png`). |
| **AF2** featured plates | **PASS**, with a note | `p26i`, `r26/af2-home-1440.png`, `af2-home-390.png`, `af2-hub-1440.png`, `p26j`:<br>• "Legend to Mythic" shows its Legend → Mythic emblem pair and label, as in the package list.<br>• "Mythical Glory 60★ account" shows its rank emblem.<br>• The title is printed once, under the plate (AE8 holds).<br>• "Weekly Diamond Pass" has no amount in its title, so it keeps the kind word "In-game item" plus the coins glyph. That is the "glyph" face AF2 allows, but see the notes.<br>• The "Featured" badge itself was removed in R-035. There is no badge to sit under, and none is expected. |
| **AF3** "Grandmaster" rows | **FAIL (P2)** below 390. Passes at 390 and 768–1440. | See the AF3 section below. What passes:<br>• one size per row: 13 px below 1000 and 14 px from 1000 up (the 880 px container rule);<br>• one baseline per row (0 px offset);<br>• one line, no U+00AD (F-12 holds);<br>• configurator ladder at 768: 5.0 px to "Master";<br>• phone sheet at 390: 9.4 px to "Epic" and 19 px to "Master". |
| **AF4** P-6 band edges | **PASS**, with a note | `p26b`, `p26g`, `p26h`:<br>• (a) Shop, accounts, news and `/accounts` end their last sunken band **0 px** above the footer rule at all four widths, with no canvas strip. Boosting is sunken band, then the canvas FAQ, then the footer, as P-6 intends.<br>• (b) The padding is symmetric: 48/48 at 390, 64/64 at 768, and 96/96 at 1024 and 1440.<br>• (c) `/accounts` (all games) has its sunken band (`market-band`), with the same padding. Pages are 48–64 px shorter than in build 28, the strip removed. |

### Round-24 items (AE1–AE13, F-12)

| Item | Result | Evidence |
|---|---|---|
| AE1 portal bytes | PASS | `r26-p25e`: no `/artwork/portal/` request at 390 and 768, with or without Save-Data. `mlbb-plate-480.avif` at 1024 and 1440. `r26-re-p24e`: the data-GIF source is below 1024. |
| AE2 → AF1 | PASS | Above. |
| AE3 news tiles | PASS | `r26-p25a`: on the list and on "More news" at four widths, every card is text-led with the title once, `titleInset` 0 and `emptyBelowCopy` 0. |
| AE4 one primary | PASS | `r26-re-p24a`: the package page has one "Continue" and no false notice at four widths. |
| AE5 no line-start "·" | PASS | `p25h`: none on six pages at four widths. |
| AE6, AE7 | PASS | `p25m` jade sweep: 31 routes at 1440 and 390, **0** hits. `r26-re-p24d`: the status chips are neutral. |
| AE8, AE9 | PASS | `p25h`: packages are 4 / 3+1 / 2+2 / 1, shop 4/3/2/1 and accounts 4+1 / 3+2 / 2+2+1 / 1. Featured titles appear once. |
| AE10 shop at 360 and 390 | PASS | `r26-p25b`: one column, 0 px² marker overlap, 0 clipped titles and no horizontal scroll at 360–1440. |
| AE11 rank-up | PASS | `p26c2` on 5304:<br>• At 1024 × 768, 1280 × 800, 1366 × 768 and 1440 × 900 the coin is in view at scroll 0 and writes one `playora.moment.*` key.<br>• Bottom and reload: no medallion, the same single key.<br>• Under reduced motion: no canvas, no flag, the still end state. |
| AE12 → AF4 | PASS | Above. |
| AE13 banner | PASS (requests only) | `r26-p25e`: `mlbb-banner-640` at 390 and `-960` at 768–1440 (DPR 1). The hub banner's ratio is 2.333 with a 12 px radius at four widths (`r26-re-p24g`). |
| F-12 | PASS | One line, no soft hyphen (AF3 above). |

### Build-27 passes

| Item | Result | Evidence |
|---|---|---|
| AC1–AC5, AD1 | PASS | `r26-re-p24o`: wallet, customer quote, admin quote, booster order and earnings, the discounts queue, the admin submission and order, and the case are all "clean". `r26-re-p24d`: the payment rows align. |
| DP1 | PASS | `r26-re-p24a/b/c`: no "Selections changed" notice on load or after an edit following Review order, and no summary on the package page. |
| DP2 | PASS | `r26-re-p24d`: "In queue", "In progress", "Submitted" and "Quoted" are body text on `--surface-2`. |
| F-02–F-08 | PASS | Tabs are underline-only with no shadow, there's no stepper on records, and the FAQ appears only on the hub and boosting list (`r26-re-p24d`, `-g`). |
| P-1 ladder hero | PASS | `r26-re-p24e`:<br>• the pair is 480 at 1440 and 360 at 1024;<br>• two medallion canvases with motion on, none under reduced motion;<br>• absent at 390 and 768, and `aria-hidden`. |
| P-2 to P-6 | PASS | Tiles, rank-up, the 28 px portal, the 21:9 banner, and the home rhythm S, C, S, C, S, C (`r26-re-p24e`, `-g`, `-j`, `p25h`). |

## Part 2 · Closing pass

| Area | Result | Evidence |
|---|---|---|
| Whole-product capture | PASS | `scan26.mjs`, 304 captures: storefront, customer, admin and booster at four widths, plus storefront and customer at 390 and 1440 under reduced motion.<br>• **Status:** 298 × 200 and 6 × 404, all the intended 404 page, which is also the only page with a console error.<br>• **Overflow and labels:** 0 horizontal overflow, 0 stray jade text, 0 uppercase-tracked labels.<br>• **Money:** 0 amounts outside the money style. Champagne on non-money text is only the known split "USD" code span.<br>• **Box-shadow: 0.** The round-25 canvas ring around the collapsed-rail badge is gone with AF1.<br>• **Gradients:** only the `standalone-link` class-name match, as before.<br>• **Small targets:** 400 against 395 on the same routes in build 28. The difference is the signed-in admin rail now counted at 768 (an `a-login` redirect) and the hub at 390/1440 under reduced motion (+1 each). No new control is under 24 px.<br>• **Against build 28:** the only differences are 48–64 px shorter service pages (AF4) and the new `/accounts` row. |
| Four viewports | PASS, except AF3 below 390 | Every item at 390, 768, 1024 and 1440. AF3 also at 320–600 and 700–1024. |
| Keyboard | PASS | `p26kb`, at 1440 and 390, signed in where needed:<br>• **Routes:** home, hub, boosting list, configurator, shop, accounts, `/accounts`, news, the package page, the customer order record, `/account`, `/admin`, `/admin/orders` and `/booster`.<br>• **Rings:** 849 focus stops in all, **0** without a visible ring, and 0 off screen or zero-size. The only "body" stops are the wrap at the end of the page.<br>• **Escape (`p26esc`, 390):** it closes the phone rank sheet with focus back on its row, and the shop filter sheet with focus back on "Filters". It also closes the purchase review dialog (`r26-re-p24b`). |
| Reduced motion | PASS | No medallion or story canvas anywhere, and the ladder hero is static. The rank-up shows its still end state with no flag, and the payment moment shows its end state at once and writes its flag. |
| Money | PASS | Every amount is in the money style. Nothing moves near money: the rank-up holds no amount (`r26-re-p24j`: `money:false`), and the payment fill is the "paid" step. |
| Jade | PASS | `p25m` (31 routes, 0 hits) plus the capture scan (0 jade text). |
| Moment 1: rank-up (5304) | PASS | AE11 above. |
| Moment 2: payment confirmed (5304) | PASS | `p26w`, `/orders/a211eed5…0005/payment`:<br>• At 1024 × 768 and 390 the "paid" step starts below the fold (795, 815) and nothing plays on load.<br>• Once it's scrolled into view, the moment starts within 300 ms and the flag is written once.<br>• A reload doesn't replay it. Same under reduced motion.<br>• Identical to build 28 (R-078). |

## AF3 · P2 · "Grandmaster" overlaps or touches "Epic" in the phone rank sheet below 390

**Repro:**
1. Open `5301/games/mobile-legends/boosting/custom` at 320 × 700 (touch).
2. Tap the goal rank row (`.rank-ladder-row`, the last one) to open "Your goal rank".
3. Look at the first row: Warrior, Elite, Master, Grandmaster, Epic.

**What happens** (`p26d`, `p26e`, `p26l`):
- **The cells are even.** The grid is `repeat(5, minmax(0, 1fr))`, and every name is 13 px with `text-align: center`.
- **"Grandmaster" isn't centred.** At 320 its cell is x 190–251, but its text runs x 192–275: it starts at the cell's left edge and spills **24 px rightward only**. Its emblem is off-centre with it (centre 233, against the cell centre 220.5). In practice R-050 ("it spills evenly into the space beside it") doesn't hold.
- **"Epic" sits at x 268–295**, so the two words overlap by **6 px** and the letters collide (`r26/af3-sheet-320.png`).

| Width | Gap to "Epic" |
|---|---|
| 320 | **−6 px** |
| 340 | **0 px** |
| 360 | **0.4 px** |
| 390 | 9.4 px |
| 430 | 21.4 px |

The cause is that the overflowing grid content falls back to start alignment. CSS "safe" alignment does this when an item is wider than its area.

**Fix (one rule, `catalog/rank-ladder.css` around the sheet cell):** centre the long name unsafely, so it spills evenly on both sides, by adding `justify-self: unsafe center` to `.rank-sheet-name[data-long]`, or `justify-items: unsafe center` to `.rank-sheet-cell`.
- **At 360 and above** that alone gives at least 4 px on both sides: about 4.2 px to "Master" and 13 px to "Epic".
- **At 320 (no column gap):** even centring leaves about −1 px to "Master". So below the 320 container, either keep `column-gap: var(--space-1)` rather than 0, or drop the row one step (12 px: "Grandmaster" 76 px → about 3.5 px each side).

**Severity: P2.**
- Text collides at DESIGN.md's `xs` floor and the WCAG reflow width.
- It reads as one word at the most common Android width.
- It's the defect AF3 was raised to fix, and AF3's own rule asks for at least `--space-1` between labels.

## Notes (not blocking)

- **AF3 on the 768 boosting list ladder.** "Grandmaster" is centred there, but the list ladder is 18 px narrower than the configurator's (654 against 672 px). "Master" is 3.2 px away, just under `--space-1`; the configurator ladder at 768 has 5.0 px. In a desktop browser with a classic 15 px scrollbar the ladder narrows further. Moving the 880 px micro-size threshold up, or adding 2 px of label padding, would clear it. It's P3 on its own, and the AF3 alignment fix doesn't change it.
- **AF2, "In-game item".** A shop item without an amount in its title keeps the kind word and coins glyph. On the phone homepage that leaves one 270 px plate holding two words. Its shop-list plate shows the item's name. Because AE8 forbids repeating the title, the kind word is the specified result. If the art director wants more, the item's region badge from the list plate could join the glyph.
- **AF4 on the 1440 news page.** With symmetric 96/96 padding and the old page padding moved inside the band, a four-article list now has about 211 px of sunken space below "Showing 4 articles" and 95 px above the first card. The band meets the footer rule cleanly, so this is the specified result. With more articles it disappears.
- **AE13 on high-DPR phones:** unchanged, an accepted trade-off.
- **Fixture artefacts, not findings:** the same ones as in round 25.

**OBJECT: AF3 (P2).** "Grandmaster" overlaps "Epic" in the phone rank sheet at 320 and touches it at 340–360, because the long name overflows only rightward. Everything else in round 26 passes, including AF1. I'll agree on build 29 plus the one-rule centring fix, once the sheet keeps at least `--space-1` between labels from 320 up.
