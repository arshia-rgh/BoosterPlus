# Unslop: implementation review, round 5 (build 6)

Scope, from `implementation/round-brief-5.md`:

- BT-03 round 3 (final);
- BT-04 round 2;
- BT-05 round 1, the home page, including the hero-price question.

## How it was checked

- **Browser:** Playwright Chromium on the unslop review servers (storefront 5301), labelled **headless GPU (checks passed)**.
- **Viewports:**
  - d: 1440×900, DPR 2, plus 1440×800, 1440×1200 and 1920×1080 for the card and hero;
  - l: 1024×768;
  - t: 768×1024, mobile UA;
  - m: 390×844, DPR 3, plus 320 and 360 for the sheet and hero.
- **Clean state:** each case cleared `localStorage` and `sessionStorage`, keeping only the scenes setting.
- **Fixtures:** configurator cases signed in as maya. Home cases are signed out unless stated.
- **Screenshots:** in `screenshots/r5/`.

## Results

| Item | Verdict |
|---|---|
| BT-03 R-049 / D16, phone sheet at 320 and 360 | PASS |
| BT-03 R-044, `?step=` matches the visible step | PASS |
| BT-04 R-061 card from 1440 | PASS |
| BT-04 R-045 "Updating…" height | PASS |
| BT-04 package page, one visual | PASS |
| BT-04 time zone, real IANA zones only | PASS (two notes) |
| BT-04 configurator CLS | PASS for the form (header residue noted) |
| BT-05 R-001, R-020, R-022 to R-028 | PASS |
| BT-05 R-032 hero, D4, D5, D6, C-1 | PASS on its listed criteria; see the hero answer |
| BT-05 R-033 h1 at first paint | PASS |
| BT-05 R-034 service rows | PASS (counts not verifiable on this fixture) |
| BT-05 R-035 featured | PASS (one note) |
| BT-05 R-036 24/7 line | PASS |
| BT-05 LCP and CLS | PASS |
| BT-05 transfer trade against build 5 | Acceptable |
| BT-05 OA-1 money and lifecycle checks | PASS |
| **Hero-price question** | **C** |

No FAIL this round. BT-03 closes with nothing for the owner.

Money did not move anywhere:
- The configurator's price block kept one height through every update.
- The home page sent **zero** estimate POSTs on load, after a ladder change by mouse and after a change by keyboard, at all sizes.
- No price element appears on the home page.

## BT-03 round 3 (final)

### R-049 / D16, phone rank sheet: PASS

| Width | Name size | Smallest gap between names | Every name inside its cell | Two-line names |
|---|---|---|---|---|
| 320 | 13 px | 6.3 px | yes | Grand-master and the three Mythical names, all breaking between words or at the soft hyphen |
| 360 | 14 px | 8.9 px | yes | same |

- The sheet is 293 px tall at 320 and 298 px at 360.
- There is no sideways scroll.
- **Screenshots:** `r5/sheet-320.png`, `r5/sheet-360.png`.

### R-044, step address: PASS

Run at 1440 and 390, signed in, with a full valid climb.

| Action | Address | Visible state |
|---|---|---|
| Open the page (Goal) | none | Step 1 |
| Continue | `?step=details` | Step 2 |
| Review order | `?step=review` | Details with the dialog open |
| Back | `?step=details` | Dialog closed |
| Review again, then Escape | `?step=details` | Dialog closed |
| Back | none | Goal |
| Forward | `?step=details` | Details |
| Reload | none | Goal, with the "Check your restored choices" note |
| Old `?step=review` link | none | Goal, with the note |
| Direct `?step=details` link | none | Goal, with the note |

The address and the visible step agree in every case.

## BT-04 round 2

### R-061 from 1440: PASS

Checked at 1440×900, 1440×800 and 1920×1080. The page was scrolled 400 px on Goal; I also set the card's own scroll to 200 before pressing Continue.

- **Order:** estimate ("Your boost", the price status, the note, "Price breakdown") → "How pricing works" → Continue or Review order → the status slot → "Your selections · N of M", closed.
- **Height:** the card is 452 px. Its content height equals its visible height (450 / 450), so nothing scrolls inside it.
- **In view:** the estimate and the action are both in view on Goal and on arrival at Details, at all three sizes.
- **Scroll position:** the card is at scroll 0 after the step change.

**Note (not a FAIL).** At 1440×800 the card arrives on Details at y = 374, so its last 26 px fall below the fold: the status slot and the "Your selections" line. The estimate and Review order are in view, which is what the brief asks for.

**Screenshots:** `r5/card-goal-1440.png`, `r5/card-details-1440.png`.

### R-045, "Updating…" height: PASS

- **Setup:** every estimate request was delayed by 2.5 s. I chose "Exactly 100%" on Details and sampled the heights every 150 ms.

| Viewport | Price block | Card or bar |
|---|---|---|
| d | 194 px | 452 px |
| l | 194 px | 444 px |
| m | 157 px | 350 px |

- `data-updating` was present while the request ran.
- The heights were the same before, during and after the update.

### Package page, one visual: PASS

- On `package_1` and `epic_to_legend`, at 1440 and 390, the only visual over 60 × 60 in `main` is the stage at the top: its canvas, plus the rank sprite inside its poster.
- The second picture in "What's included" is gone.
- **Screenshot:** `r5/package-d.png`.

### Time zone: PASS, with two notes

| Value | Result |
|---|---|
| "Mars/Olympus" | `aria-invalid="true"` and "Choose a time zone from the list." |
| "UTC" | accepted |
| "Etc/GMT+3" | accepted |
| "asia/tehran" | accepted |
| empty | no error (optional in this catalog) |

- With "Mars/Olympus", Review order focuses "Your timezone", opens no dialog and keeps `?step=details`.
- "Asia/Kolkata" then opens the dialog at `?step=review`.
- Checked at d and m.

**Note 1: one request is sent.** B's report says Review order "sends nothing" with a bad zone. I see one `POST /api/v1/catalog/games/mobile-legends/validate` on that click. It is a validation read, not an order or an estimate, so it is not a FAIL. Either skip it while the time zone is invalid, or correct the report.

**Note 2: casing.** Lower-case "asia/tehran" is accepted, because `Intl` matches zones without regard to case. Store the canonical spelling: on blur, replace the value with `Intl.DateTimeFormat(undefined, {timeZone: v}).resolvedOptions().timeZone`, so staff never see "asia/tehran".

### Configurator CLS: PASS for the form

Measured over three cold loads per viewport, signed in as maya.

| Viewport | CLS | Source |
|---|---|---|
| d | 0.0007 | `header-actions` |
| l | 0.0014 | `header-actions` |
| t | 0 | — |
| m | 0 | — |

- **Cause of the d and l values:** every shift entry at d and l comes from `header-actions`. The wallet chip arrives about 410 ms after load ("Loading balance…" → "USD 65.61 Cash …") and widens the action group from 194 to 297 px. Nothing inside the configurator shifts, so the "Preparing your form…" fix holds.
- **Known item:** this residue is the signed-in public-header item B already lists for BT-06 (R-038).
- **B's report:** its "no layout-shift entry at all" holds signed out only. It should say so.

## BT-05 round 1, the home page

### What I measured (signed out)

| | 1440×900 | 1024×768 | 768×1024 | 390×844 |
|---|---|---|---|---|
| h1 | 88 px, 3 lines | 73 px, 3 lines | 41 px, 2 lines | 32 px, 4 lines |
| h1 opacity / animations, first three frames | 1 / 0 | 1 / 0 | 1 / 0 | 1 / 0 |
| LCP element | h1, 80 ms | h1, 56 ms | h1, 60 ms | h1, 60 ms |
| CLS | 0 | 0 | 0 | 0 |
| `<canvas>`, `.home-story` | none | none | none | none |
| Scene, story or painting requests | none | none | none | none |
| Image requests | rank sprite only | same | same | same |
| Estimate POSTs, load and full scroll | 0 | 0 | 0 | 0 |
| Sticky or fixed elements | site header, skip link, toast region | same | same | same |
| Sideways scroll | none | none | none | none |
| "Build this climb", top edge | 1014 (below the fold) | 967 (below) | 835 (in view) | 1005 (below) |

Two more hero sizes: at 1440×1200 the primary is in view (top 1066), and at 360×740 it is below the fold (top 1030).

**Screenshots:** `r5/home-{d,l,t,m}.png` (full page) and `r5/home-top-{d,l,t,m}.png`.

### R-001 and R-020 to R-028: PASS

- **No painting.** The home page loads only the rank sprite.
- **No story.** The story is gone, along with its stage, posters and scroll-linked sections.
- **Order:** hero → Mobile Legends services → How buying works → Featured offers → Sell → What buyers say → Questions → "More games coming: World of Warcraft, League of Legends, VALORANT, Dota 2, Wild Rift. See all games". All five come from the catalog, which lists them as published with every service off.
- **Nothing pinned.** Only the header, skip link and toast region are sticky or fixed.

### R-032, D4, D5, D6, C-1: PASS on the listed criteria

- **D6:** the h1 reads "Rank boosts, diamonds and accounts for Mobile Legends.".
- **D4:** the four service links are muted (`rgb(169,189,177)`), underlined, with no background, and all reachable by Tab before the ladder.
- **Primary and secondary:** "Build this climb" is the only jade fill. "Browse packages" is a text link.
- **C-1:** "Example climb. Pick your own ranks." is shown on load. After a keyboard change it reads "Your climb".
  - Focus on Epic, ArrowRight twice, Space: current becomes Mythic, and the mode switches to Goal because the goal is now below the current rank. That is a sensible prompt.
- **D5:** no price and no "from" line, before or after a change.
- **Hand-off:** "Build this climb" opens `/boosting/custom` on Goal with Epic V → Legend V ★0. The notice reads "We filled in the example climb, Epic V to Legend V. Change anything below." (`r5/handoff-d.png`).
- **Layout:** at 768 the h1 takes two lines; at 390 the h1 comes first, then the From/To rows.
- **Fill motion:** the ladder fill is a 320 ms clip-path transition, and 0.01 ms under reduced motion.

The composition problem is in the hero answer below.

### R-033: PASS

The h1 is at opacity 1 with no animation from the first frames at all four viewports.

### R-034: PASS

- **Rows:** four whole-card `a.home-service-row` links, 110 px tall.
  - Boosting carries the 2D emblem pair.
  - Shop, Accounts and News are text-led, until assets 2 and 7 land.
- **Hover:** the border goes from `rgb(42,66,55)` to jade at 40 % over 140 ms. There is no transform, shadow or picture swap.
- **Focus:** a 2 px ring in `rgb(184,245,211)`.
- **Screenshot:** `r5/services-hover-d.png`.

**Counts not verifiable here.** The fixture's site figures carry `stale_at 16:31Z`, and the review ran at 18:10Z. The page correctly hides stale figures, so no count shows; Shop's floor of 10 would otherwise read "10+ items". Re-check the counts on a fresh fixture.

### R-035: PASS, with one note

- There is no "Featured" badge.
- "Not reserved…" appears once.
- "7 remaining" and "Ends in 2 days" are in Geist Mono with tabular figures.

**Note.** With three offers at 1440, the `auto-fill` grid keeps an empty fourth track, so the row stops short with a blank 300 px gap on the right (`r5/home-d.png`). It reads as a missing card. The plan names `auto-fill`, so this is not a FAIL. `auto-fit` with the same `minmax` would let the three cards share the width and keep the same column count once a fourth offer exists.

### R-036: PASS

"Support answers 24/7" appears once, beside Questions. The site figures report `support_24_7: true`.

### Transfer trade against build 5: acceptable

- **Cost:** a 41–73 KB larger first load, for the ladder code and rank sprite the hero needs.
- **Gain:**
  - the whole page drops by about 650–900 KB on desktop and Retina and by 240 KB on phones;
  - main-thread time falls from about 2 s to under 0.45 s;
  - scene bytes go to 0, CLS stays at 0 and the LCP is the h1.
- **Verdict:** that is the right side of the trade.
- **With option C:** the stepper code would still be needed, because it is shared with Goal; only its rendering moves off home. The figure would barely change.

### OA-1 checks (A): PASS

- **Run logs:** `final-build6/money.log` ends "No motion near money: PASS", exit 0, with 0 changed frames in every window. `lifecycle.log` ends "Scene lifecycle: PASS", exit 0, with 0 canvases after the keep-alive, 4 contexts created and 4 released.
- **Removed numbers in the money-script diff:**
  - only the story-scroll values (90, 50, 400, 60, 30, 1,500, 150) and the date 13;
  - the viewports (1024, 1440, 1200, 900), cadences (14 and 12 × 70 ms), the 2,000 ms settle and the 0-frame tolerance are all still there.
- **Lifecycle-script diff:** only dates changed among its numbers.

## The hero-price question: C

**Answer: C.** Keep the ladder and its Now / Goal switch in the hero, and drop the division and stars steppers there. As in A, there is no price element and no request. "Build this climb" carries the rank pair, and the visitor sets divisions and stars on Goal, where the price appears.

**Why C over A:**

1. **The steppers give nothing back on the home page.**
   - With this catalog the hero can never price (B §1), so four steppers and a required-stars prompt are a form with no result.
   - Goal asks the same questions again, with the price beside them. On a home page that is busywork, and it looks like a checkout fragment.
2. **They push the one primary action out of the first screen at the common sizes.**

   | Size | "Build this climb" top edge | In view? |
   |---|---|---|
   | 1440×900 | 1014 | no |
   | 1024×768 | 967 | no |
   | 390×844 | 1005 | no |
   | 360×740 | 1030 | no |
   | 1440×1200 | 1066 | yes |
   | 768×1024 | 835 | yes |

   - The stepper block is about 260 px tall at 1440 and about 325 px at 390.
   - Without it, the primary lands at roughly y = 750 at 1440×900, 720 at 1024×768 and 680 at 390×844: in view everywhere I measured. These are estimates from the measured block heights.
3. **On phones the hero asks for stars twice.**
   - The From row says "Epic V · Add your current stars", and the next line repeats "Add your current stars".
   - Then four stacked steppers follow (`r5/hero-390.png`).

**On B's objection:** C "would check climbs differently from Goal (no stars)". The hero checks nothing anyway: no estimate is sent, and Goal re-checks the stars it receives. Carrying the pair is the honest hand-off.

**Why not B:** three more required inputs above the fold makes the hero a second Goal step. It would also show the price in two places.

**If the owner keeps A:** I would raise the primary being below the fold at 1440×900, 1024×768 and phones as an R-032 composition defect in the next round.

## Notes for the record (not FAILs)

- B's report should say the configurator CLS of 0 holds signed out. Signed in, the header residue above remains, and it belongs to BT-06.
- The footer still carries the "Animated scenes" control on a page with no scenes. B has already noted this for BT-10a.
