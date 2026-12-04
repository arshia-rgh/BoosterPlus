# ui-ux-pro-max: review round 5 (build 6, 19 November 2026)

Scope: `implementation/round-brief-5.md`, covering:
- BT-03 round 3, the final round (phone sheet names; `?step=`);
- BT-04 round 2 (R-061 from 1440, R-045 height, one package visual, timezone, configurator CLS);
- BT-05 round 1 (home page), including the hero-price question (A/B/C) and the transfer trade.

This is a read-only review on `uxpro.localhost` (5301 storefront, 5302 admin), with fresh sign-ins.

Evidence is in `review-round-5/`, with the raw numbers in `r5.json` and `r5b.json` and the scripts in `review-round-5/scripts/`.

**Evidence labels**
- **Static tier (headless):** plain headless Chromium (Playwright 1.63).
- **Headless GPU (checks passed):** the home and motion runs, rAF 122 in 2 s on ANGLE Metal (Apple M4 Pro).

**Coverage**
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024 and 390×844 at DPR 2. I added 1440×800 and 1920×1080 for the card, and 320 and 360 for the sheet.
- **Keyboard:** Tab through the hero and the Goal step; Enter, Escape, browser Back and Forward.
- **Reduced motion:** `reducedMotion: "reduce"`.

**Owner decisions respected (not failed):**
- The header Games menu keeps its 64 × 64 art; I did not assess it.
- Retired pictures stay in the public folders.
- `/catalog-assets/` pictures on packages land in a later batch.

## Verdicts

| Batch | Item | Verdict |
|---|---|---|
| BT-03 r3 (final) | Phone sheet names at 320 and 360 | **PASS** |
| BT-03 r3 (final) | `?step=` matches the visible step | **PASS** |
| BT-04 r2 | R-061 card from 1440 | **PASS** |
| BT-04 r2 | R-045 "Updating…" holds the height | **PASS** |
| BT-04 r2 | R-064 one package visual | **PASS** |
| BT-04 r2 | R-064 timezone, real IANA zones only | **PASS** (note N-1) |
| BT-04 r2 | Configurator CLS 0 | **PASS** (closes my round-4 condition) |
| BT-05 | R-001 no painting on home | **PASS** |
| BT-05 | R-020 order, nothing pinned | **PASS** |
| BT-05 | R-022 to R-028 story defects (story removed) | **PASS** |
| BT-05 | R-032 ladder-led hero | **PASS**, with the hero-price answer below (C) |
| BT-05 | R-033 no entrance animation | **PASS** |
| BT-05 | R-034 service rows | **PASS** (counts not observed, note N-2) |
| BT-05 | R-035 featured | **PASS** |
| BT-05 | R-036 24/7 line | **PASS** |
| BT-05 | D4 quiet service-link row | **PASS** |
| BT-05 | D5 no "from" line | **PASS** |
| BT-05 | D6 headline | **PASS** |
| BT-05 | C-1 example climb, hand-off | **PASS** |
| BT-05 | Ladder fill 600 / 320 ms, instant under reduce | **PASS** |
| BT-05 | LCP h1, CLS 0 | **PASS** |
| BT-05 | A's OA-1 money and lifecycle retargets | **PASS** |
| BT-05 | Transfer trade (+41–73 KB initial for −60 % whole page) | **Acceptable** |
| BT-05 | Hero-price question | **C** (for catalogs that can't price), reason in §3.2 |

## 1. BT-03 round 3 (final)

### Phone sheet names: PASS
Measured at 320, 360 and 390 (`r5.json` → `sheet`; `sheet-320.png`, `sheet-360.png`, `sheet-390.png`).

| Width | Cell (px) | Name size | Smallest gap between names | Names outside their cell |
|---|---|---|---|---|
| 320 | 61 × 105 | 13 px | 6.3 px | none |
| 360 | 62 × 107 | 14 px | 8.9 px | none |
| 390 | 68 × 107 | 14 px | 13.7 px | none |

- The only break inside a word is "Grand-/master" at its soft hyphen.
- D16's 5 × 2 grid and the 48 px emblems are kept. The bottom sheet sits at 551–844 (320) and 546–844, with no sideways scroll.
- Round 4's 1.8 px collision at 320 is gone.

### `?step=`: PASS
Signed in, at 1440 and 390, with the same result at both widths (`r5.json` → `stepUrl`):

| Action | Address | Visible |
|---|---|---|
| Load | no param | Goal |
| Continue | `?step=details` | Details |
| Review order | `?step=review` | dialog open |
| Back | `?step=details` | dialog closed |
| Review again, then Escape | `?step=details` | dialog closed |
| Back | no param | Goal |
| Forward | `?step=details` | Details |
| Reload | no param | Goal, with "Check your restored choices…" |
| Old `?step=review` link | no param | Goal, with the restored note |
| Cold `?step=details` link | no param | Goal, with the restored note |

The address and the screen never disagree. A reload on Details lands on Goal with the note, not on Details. That is the rule B stated (the page can't show Details until the restored answers are re-checked), and the note says what happened, so it passes.

## 2. BT-04 round 2

### R-061 card from 1440: PASS
At 1440×800, 1440×900 and 1920×1080 (`r5.json` → `card`, `r5b.json` → `cardDetail`; `card-goal-1440.png`, `card-details-1440.png`):
- **Order:** "Your boost" → the estimate (with its collapsed "Price breakdown" row) → "How pricing works" → Continue (or Review order) → the one-line status slot → a closed "Your selections · 10 of 12".
- **Size:** 452 px with nothing to scroll, sticky at 136 px.
- **On Goal** (page scrolled 400 px) **and on arrival on Details:** the estimate and the action are both in view, and the card's scroll is 0. I set its scroll to 200 before pressing Continue; it was 0 on Details.
- **Labels:** "Your selections", once opened, uses the form's words: Current rank, Current stars, Goal rank, Goal stars, Where you play. Opened, the card grows to 748 px and scrolls, which is fine because the visitor asked for it.

### R-045 "Updating…" height: PASS
I delayed the estimate by 1.8 s with a route hook and chose "Exactly 100%" on Details (`r5.json` → `updating`).

| Width | Card | Price block | Bar |
|---|---|---|---|
| 1440 | 452 | 193.8 | none (card only) |
| 1024 | 444 | 193.8 | 64 |
| 390 | 350.2 | 157.4 | 64 |

- Every height stayed the same from the change through "Updating…" to the figure.
- With the request held, the card ran 0 animations (`cardDetail.anims`).

### R-064 one package visual: PASS
On `package_1` and `epic_to_legend`, at 1440 and 390, the only images over 60 px in `main` are the rank-sprite cells inside the top stage. The knight picture is gone (`pkg-*.png`).

### R-064 timezone: PASS
At 1440 and 390 (`r5b.json` → `tz`; `tz-invalid-1440.png`, `tz-invalid-390.png`):
- The field is pre-filled with "Asia/Tehran".
- **"Mars/Olympus":**
  - on blur: `aria-invalid="true"` and "Choose a time zone from the list." added to its description;
  - on Review order: the field is focused, the summary reads "Your timezone: Choose a time zone from the list.", no dialog opens, 0 requests are sent and the address stays `?step=details`.
- **"UTC", "asia/kolkata" and "Asia/Kolkata"** are accepted. Review order then opens the dialog at `?step=review`, with one `validate`.

**N-1 (P2).** A lowercase alias such as "asia/kolkata" is accepted and stored as typed. Normalize it on blur to the canonical "Asia/Kolkata" so staff see one spelling.

### Configurator CLS: PASS
- Two runs each at 1440, 1024, 768 and 390 recorded 0 and no layout-shift entry. Build 5 measured 0.019–0.030.
- With JavaScript off, "Preparing your form…" is `sr-only` and the visible `<noscript>` line "Turn on JavaScript to set up and submit…" remains (`config-nojs-1440.png`). My round-4 condition is met.

## 3. BT-05 round 1: home page

### 3.1 Items

**R-001, R-020, R-022–R-028: PASS**
- **Section order** at every width: hero → "Mobile Legends services" → "How buying works" (four steps) → "Featured offers" → "Sell your Mobile Legends account" → "What buyers say" → "Questions" → "More games coming: World of Warcraft, League of Legends, VALORANT, Dota 2, Wild Rift. See all games" (after Questions).
- **Empty scenario:** featured and reviews disappear, and the rest keeps its order.
- **No story:** 0 `<canvas>`, 0 `.home-story`, and no request for `home/scenes`, `home/artwork`, `catalog/scenes`, a scene chunk or three.js, before or after a full scroll, at all four widths.
- **Nothing pinned:** the only sticky element, before and after scrolling, is `header.site-header`. No sideways scroll.
- **No painting:** the only images are the rank sprite in the hero and the Boosting row.

**R-032 hero: PASS**
- **h1:** "Rank boosts, diamonds and accounts for Mobile Legends." at opacity 1, with 0 animations.

  | Width | Size | Lines |
  |---|---|---|
  | 1440 | 88 px | 3 |
  | 1024 | 72.7 px | 3 |
  | 768 | 40.8 px | 2 (≤ 3) |
  | 390 | 32 px | 4 |

- **Layout:** the ladder stacks under the h1 at every width, with pitch 135 / 100 / 72 px. At 390 the h1 comes first, then the From/To rows.
- **Actions:** "Build this climb" is a jade 52 px link; "Browse packages" is a text link to `/games/mobile-legends/boosting`.
- **Height:** from 1024 the hero is at least one screen (`min-height` 836 px at 1440 and 704 px at 1024).
- **The primary's position** is part of my answer in §3.2.

**R-033: PASS.** The h1 has no animation and is the LCP element. The only running animation on the page is the header's own `header-edge`.

**D4: PASS.** A row of four underlined links, Boosting, Shop, Accounts and News:
- muted `rgb(169,189,177)`, no fill, 44 px tall;
- the first four Tab stops on the page, each with a 2 px focus ring;
- none competes with the primary.

**D5: PASS.** No price and no "from" line in the hero, before or after changing the climb. That holds also with `name=error&endpoint=/catalog/games/mobile-legends/estimate`: no price and no error text. 0 POSTs on load and after a change.

**D6: PASS.** The headline is exactly as decided, with the game name from the catalog.

**C-1 and the hand-off: PASS** at 1440 and 390 (`hero-changed-*.png`, `handoff-*.png`).
- **Start:** "Example climb. Pick your own ranks." with Epic V → Legend V. After a change the label reads "Your climb".
- **Untouched example:** "Build this climb" opens the configurator on Goal with "We filled in the example climb, Epic V to Legend V. Change anything below."
- **After choosing Mythic and ★3:** the notice reads "We filled in Epic V to Mythic. Change anything below.", with the climb "Current: Epic V, 3 stars → Goal: Mythic, 0 stars" carried.

**Keyboard on the hero ladder: PASS.** Order:
1. the four links;
2. the Now/Goal radios;
3. the listbox (roving option);
4. division and stars steppers;
5. Build this climb;
6. Browse packages;
7. All games;
8. the service rows.

Every stop shows a 2 px ring. The disabled "Decrease goal stars" at 0 is skipped.

**Ladder fill: PASS** (headless GPU, `homeMotion`).
- **First fill** on the example: `pending` → `initial`, reaching its end 599 ms after it started, then `change`.
- **Reduced motion:** 17 ms.
- **After load:** no other animation runs except the header edge.

**R-034 service rows: PASS**
- Four whole-card links, 650 × 110 at 1440.
- Boosting shows the 2D emblem pair; Shop, Accounts and News are text cards.
- **Hover:** the border goes from `rgb(42,66,55)` to jade at 40 % over 140 ms, with no picture swap and no transform. Focus shows a 2 px ring.
- **N-2.** No count appeared in this fixture (default and `empty`), so I could not check the "N+" figure against data. The `rich` scenario name isn't recognised by this fixture (it set no scenario). Per-service counts stay unverified.

**R-035 featured: PASS**
- No "Featured" badge.
- One disclaimer: "Not reserved. Price and availability are confirmed when you continue."
- An auto-fill grid of four 316 px columns at 1440.
- "7 remaining" and "Ends in 2 days" in Geist Mono with `tabular-nums`.

**R-036: PASS.** One line, "Support answers 24/7", present under the default and `empty` fixtures, which publish 24/7.

**LCP and CLS: PASS.** CLS 0 after a full scroll at all four widths, with no entry. LCP is the h1 at 52–56 ms (`H1.display.home-title`).

**A's OA-1 retargets: PASS**
- In the build-6 logs, money shows "No motion near money: PASS", with 0 changed frames at 1024×900, 1440×900 and 1440×1200 and no price on the hero. Lifecycle shows "Scene lifecycle: PASS", with `/`, `/games` and `/terms` cold with no scene request or canvas, and 4 contexts created and 4 released.
- **Numeric audit:** I compared the numeric literals in both diffs (`check-scene-money.diff`, `check-scene-lifecycle.diff`). Every removed number is either a comment reference (§6.5, 13 November) or the story's own scroll driver (the `1200 − 30` scroll threshold, the 90 px / 50 ms / 400-step wheel, 1,500 and 150 ms waits). The viewports, cadences (14 × 70 ms and 12 × 70 ms), the 2,000 ms settle and the 0-changed-frame tolerance are unchanged, as A's audit says.

### 3.2 Hero-price question: **C**, for any catalog the hero cannot price

**Answer: C.** Drop the steppers and the price element when the hero cannot price. Keep B's generic priced variant (A with a live estimate) for a catalog whose other required estimate fields all have defaults.

**Why not A as built:**
1. **The steppers cost the first screen and give nothing back.** The hero holds 35 controls, and the stepper block alone is 186 px on desktop and 387 px on the phone. With it, "Build this climb" ends at 1,066 px on a 900 px screen at 1440 and at 1,057 px on an 844 px screen at 390, both below the first screen. Without the block it would end at about 880 px and about 670 px: inside the first screen at both (`r5b.json` → `stepH`, `stepH390`). At 1024×768 the primary stays below the first screen either way; the h1 is 3 lines of 73 px.
2. **The stars entered in the hero change nothing on the hero.** MLBB never prices there, so the visitor types stars for no visible result.
3. **The configurator's Goal step asks for the same values again,** next to the fields that actually unlock a price.
4. **At 390 the hero reads as a form.** "Add your current stars" appears twice, once in the From row and once as the hint, followed by four steppers (`home-top-390.png`).
5. **One clear decision is enough on the home page:** which ranks. The primary carries that decision.

**Why not B:** it turns the hero into a second Goal step, with Where you play and two hour fields above the fold on every width. That is three more inputs plus a price that only appears after all of them, on a page whose job is to route visitors. It also pushes the primary further down, the opposite of what the hero needs.

**On B's objection to C** ("the hero would check climbs differently from Goal, no stars"):
- The family-level ladder still enforces goal above current (R-042), and a same-family pick still selects the next division up (R-052).
- Divisions and stars are then validated on Goal, which already treats current stars as empty and required (PR-3).
- The hand-off notice already says "Change anything below".

So no invalid climb can reach checkout, and the difference is only where stars are asked.

If the five reviewers split, this goes to the owner as the brief says. My answer is C.

### 3.3 Transfer trade: acceptable

**My measurement** at 1440 (`r5b.json` → `homeExtras.initial`): about 456 KB transferred by load, and about 460 KB after a full scroll. Almost everything is now initial, with nothing deferred left to load. The figures match B's 442–467 KB initial and 469 KB whole page.

**Why it is worth it:**
- The whole page fell by about 60 % (1.1–1.4 MB to 469 KB).
- Main-thread time fell from about 2 s to 0.3–0.44 s.
- There are no scene bytes, CLS stays 0, and the LCP is the h1 at about 55 ms.

That is a clear net gain for 41–73 KB more up front.

**Note:** the single largest initial file is the rank sprite `ranks-176-v1.webp`, at 89 KB (`fetchpriority="low"`, so it never becomes the LCP). The approved asset 1 (`ranks-128`, and `ranks-256` only for DPR ≥ 1.5) should cut that in the next build. Please re-measure the initial transfer then.

## 4. One line per item

- BT-03 phone sheet names (final): PASS. 320: 61 px cells, 13 px names, 6.3 px minimum gap; 360: 8.9 px; nothing outside a cell.
- BT-03 `?step=` (final): PASS. No param on Goal, `details` on Details, `review` only with the dialog; Back closes it; reload and old links land on Goal with the note.
- BT-04 R-061 card from 1440: PASS. Estimate → How pricing works → action → status → closed selections; 452 px, nothing to scroll, scroll 0 on each step.
- BT-04 R-045 "Updating…": PASS. Same card, price and bar heights at 1440, 1024 and 390; no animation.
- BT-04 R-064 package visual: PASS. Only the top stage on both packages at 1440 and 390.
- BT-04 R-064 timezone: PASS. "Mars/Olympus" gives an inline error, focus and no dialog or request; real zones accepted. N-1: normalize lowercase aliases.
- BT-04 configurator CLS: PASS. 0 at four widths; the no-JS line stays visible.
- BT-05 R-001 / R-020 / R-022–R-028: PASS. Plain page in R-020 order; no canvas, story or scene requests; only the header is sticky.
- BT-05 R-032: PASS, with the hero-price answer C below.
- BT-05 R-033: PASS. h1 opacity 1, no animation, LCP.
- BT-05 R-034: PASS. Whole-card rows, emblem pair, border-only hover at 140 ms. N-2: counts not observed in this fixture.
- BT-05 R-035: PASS. No badge, one disclaimer, auto-fill grid, mono tabular remaining and end time.
- BT-05 R-036: PASS.
- BT-05 D4 / D5 / D6: PASS.
- BT-05 C-1 and hand-off: PASS. Example labelled; the example or the visitor's pair is carried with the right notice.
- BT-05 ladder fill: PASS. 599 ms first fill, 17 ms under reduced motion.
- BT-05 LCP / CLS: PASS. h1 at about 55 ms, CLS 0.
- BT-05 A's OA-1 money and lifecycle: PASS. Numeric literals audited; all limits and tolerances kept.
- BT-05 transfer trade: acceptable. Re-measure after the asset 1 sprite swap.
- Hero price: **C**. The steppers push "Build this climb" below the first screen at 1440×900 and 390×844 with no price to show; B duplicates Goal.
