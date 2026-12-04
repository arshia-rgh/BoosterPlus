# Impeccable: review round 5 (BT-03 round 3 final, BT-04 round 2, BT-05 round 1)

19 November 2026. Review servers on `impeccable.localhost` (5301–5303), build 6.
- **Browser.** Headless Chromium with `--use-angle=metal --enable-gpu --ignore-gpu-blocklist`, with a fresh context per case. Liveness held in every timed run.
- **Viewports:** 320, 360, 390×844, 768×1024, 1024×768, 1440×800, 1440×900 and 1920×1080. Reduced motion uses `reducedMotion: "reduce"`.
- **Inputs:** real clicks, key presses and history navigation.
- **Evidence:** `screenshots/r5/` (`r5-bt03.json`, `r5-bt04.json`, `r5b.json`, `r5-home.json` and the PNGs).

**Result: no FAILs.** On the hero-price question I answer **C**; the reason is in §3.1.

| Item | Verdict |
|---|---|
| BT-03 R-049 / D16 phone sheet names (final) | **PASS** |
| BT-03 R-044 `?step=` (final) | **PASS** |
| BT-04 R-061 card from 1440 | **PASS** |
| BT-04 R-045 "Updating…" height | **PASS** |
| BT-04 R-064 package page, one visual | **PASS** |
| BT-04 R-064 timezone, real zones only | **PASS** |
| BT-04 configurator CLS 0 (my round-4 condition) | **PASS**, condition met |
| BT-05 R-001 (home) | **PASS** |
| BT-05 R-020 order | **PASS** |
| BT-05 R-022–R-025, R-027, R-028 (story removed) | **PASS** |
| BT-05 R-032 hero | **PASS** on its acceptance; hero-price answer **C** |
| BT-05 R-033 no text entrance | **PASS** |
| BT-05 R-034 service rows | **PASS** |
| BT-05 R-035 featured | **PASS** |
| BT-05 R-036 24/7 line | **PASS** |
| Owner D4, D5, D6, taste C-1 | **PASS** |
| Measurement trade (initial +41–73 KB against whole page −60%) | **Acceptable** |
| A's OA-1 money and lifecycle retargets | **PASS** |

## 1. BT-03 round 3 (final)

### R-049 / D16 phone sheet names: PASS
At 320, 360 and 390, the **From** rank sheet is a bottom sheet (293–298 px tall).

| Width | Name size | Smallest gap | Any name outside its cell? | Any name split mid-word? |
|---|---|---|---|---|
| 320 | 13 px | 6.3 px | no | no |
| 360 | 14 px | 8.9 px | no | no |
| 390 | 14 px | 13.7 px | no | no |

- The rightmost name ends 10–20 px inside the screen edge (`sheet-320.png`, `sheet-360.png`, `sheet-390.png`).

### R-044 `?step=`: PASS
The same sequence at 1440 and 390:

| Action | Address | Visible |
|---|---|---|
| Open the configurator | none | 1 Goal |
| Continue | `?step=details` | 2 Details |
| Review order | `?step=review` | dialog open |
| Back | `?step=details` | dialog closed |
| Review order, then Escape | `?step=details` | Details |
| Back | none | Goal |
| Forward | `?step=details` | Details |
| Reload | none | Goal, with "Check your restored choices…" |
| An old `?step=review` link, or a bare `?step=details` link | none | Goal, with the same note |

The address and the visible step agree in every state.

## 2. BT-04 round 2

### R-061 card from 1440: PASS
At 1440×800, 1440×900 and 1920×1080:
- **Size:** the card is 452 px, with nothing to scroll and `scrollTop` 0.
- **Order:** "Your boost" and the climb line, estimate (USD 16.30), "Price breakdown", "How pricing works", **Continue** / **Review order**, then a closed "Your selections · N of M".
- **In view:** on Goal (page scrolled 400 px) and on arrival on Details, the figure (y 221–301 and 459–539) and the action (y 445–497 and 683–735) are both inside the card and the viewport (`card-details-1440.png`).
- **Note:** "Our team confirms the final price" sits under the figure rather than in a slot after the action. That's fine as one quiet line; no change needed.

### R-045 "Updating…" height: PASS
I delayed `/estimate` by 1.5 s and chose "Exactly 100%" on Details, then sampled 10 times over 2 s.

| Width | Card | Price block | Bar |
|---|---|---|---|
| 1440 | 452 | 194 | — |
| 1024 | 444 | 194 | 64 |
| 390 | 350 | 157 | 64 |

Every sample before, during and after "Updating…" held these heights.

### R-064 package page: PASS
- On `package_1` and `epic_to_legend`, at 1440 and 390, the only visual larger than 60×60 in `main` is the stage at the top: 747×467 at 1440 and 358×224 at 390.
- The two 960 px images are the rank sprite inside it.
- The second picture under "What's included" is gone (`package-1440-*.png`).

### R-064 timezone: PASS
At 1024 and 390:
- **Invalid value:** "Mars/Olympus" on blur shows "Choose a time zone from the list." with `aria-invalid="true"`.
- **Review order with it:** focus moves to "Your timezone", no dialog opens, and the address stays `?step=details`.
- **Valid value:** "Asia/Kolkata" clears the error, and **Review order** opens the dialog at `?step=review`.

### Configurator CLS: PASS (my round-4 condition is met)
- CLS is **0** with no layout-shift entry at all, two fresh loads each at 1440, 1024, 768 and 390.
- "Preparing your form…" no longer moves the form.

## 3. BT-05 round 1, the home page

### 3.1 Hero price: I answer **C**
**C: the ladder without the division and stars steppers, and no price element.**

Reasons, measured on build 6:
- **A, as built, pushes the primary off the first screen at three of four widths.** The hero becomes a full Goal step: ladder, "Add your current stars", two division steppers and two stars steppers. **Build this climb** then starts at:
  - y 1014 at 1440×900;
  - y 967 at 1024×768;
  - y 1005 at 390×844.

  It is only in view at 768×1024 (`home-top-1440.png`, `home-top-390.png`). The hero's one job is to start a climb, and its one action is below the fold.
- **The steppers produce nothing on home.** For MLBB the estimate needs region, server and both hour fields, so no price can ever result there.
- **The steppers bring form-validation copy into the hero.** "Add your current stars" appears under the ladder, and on phones the From row reads "Epic V · Add your current stars". On the landing page that reads as an unfinished form, not an invitation.
- **The configurator asks for stars anyway.** PR-3 makes current stars empty and required on Goal, so the visitor enters them exactly once, where they affect the price.
- **B's concern that the hero would "check climbs differently from Goal (no stars)" doesn't hold.** The hero still runs the rank-direction check (R-042/R-043) on the ladder. Stars have nothing to check until they exist, and Goal checks them.
- **B (Where you play plus the two hour fields in the hero)** turns the hero into a second Goal step with even more fields above the fold, which is worse.

**What C needs:**
- In the hero, hide `RankGoalFields`' division and stars rows, their waiting line, and the stars text on the phone From and To rows. Keep the ladder, the example label, **Build this climb** and **Browse packages**.
- "Build this climb" carries the rank pair, plus divisions if you keep the stop's default. The configurator then asks for stars as today.
- Expected result: the hero fits one screen at 1440×900 and 1024×768, with the primary in view.

**If the parent keeps A:** at minimum, move **Build this climb** directly under the ladder, above the steppers, so the action is in the first screen. Also drop the "Add your current stars" line from the hero.

### R-001, R-020, R-022–R-028: PASS
- **No 3D or story:** at 1440, 1024, 768 and 390 there is no `<canvas>`, no `.home-story`, and no request matching `home/scenes`, `home/artwork`, `catalog/scenes`, a scene chunk or three.js.
- **Sticky:** nothing is sticky besides the site header (and the hidden skip link).
- **Order:**
  - hero;
  - "Mobile Legends services";
  - "How buying works" (four steps plus the payment card);
  - featured offers;
  - "Sell your Mobile Legends account";
  - "What buyers say";
  - "Questions";
  - "More games coming: World of Warcraft, League of Legends, VALORANT, Dota 2, Wild Rift."
- **Under `empty`:** featured and reviews drop out, and the coming-games line stays, from the server-rendered catalog (`home-full-1440.png`).
- **No sideways scroll** at any width.

### R-032 hero (structure), R-033: PASS
- **h1:** "Rank boosts, diamonds and accounts for Mobile Legends.", at opacity 1 in the first paint. It is the LCP element at 40–184 ms.
  - 1440: 88 px, 3 lines.
  - 1024: 73 px, 3 lines.
  - 768: 41 px, 2 lines.
  - 390: 32 px, 4 lines.
- **D4 service links:** four muted underlined links, `rgb(169,189,177)`, 44 px tall, never filled. They are the first four Tab stops, each with a focus-visible ring.
- **Ladder:** the interactive ladder stacks under the h1 at every width. At 390 it shows the From/To rows.
- **Actions:** **Build this climb** is the jade primary, an `<a>` to the configurator. **Browse packages** is a jade text link.
- **CLS** is 0 at every width.

### Taste C-1 and D5: PASS
- **Start state:** "Example climb. Pick your own ranks." on Epic V → Legend V, with zero estimate POSTs on load.
- **After a change:** the label reads "Your climb". There is still no request and no price, which is correct for option A with this catalog.
- **No "from" line** anywhere on the page.
- **Hand-off:** **Build this climb** opens the configurator with "We filled in Epic V to Mythic. Change anything below." and the climb set.
- **Reduced motion:** no animation runs on the page (`getAnimations()` empty).

### R-034 service rows: PASS
- **Links:** whole-card links with no underline, 110–183 px tall.
- **Boosting:** the 2D Epic → Legend emblem pair.
- **Shop, Accounts, News:** text-led cards.
- **Hover:** the border goes to jade 40% over 140 ms, with no transform and no picture swap.
- **Counts:** under the review fixture, the Shop count is missing, and that is a fixture artefact.
  - The fixture's `/site/figures` has a fixed `stale_at` of 16:31 UTC, which was already past at 18:05 UTC.
  - The app correctly hides stale figures.
  - With the page clock pinned to 16:10 UTC, Shop shows "10+ items" (spoken "At least 10 items"). Boosting (5) and Accounts (1) correctly show none (`service-rows-clock-1440.png`).
  - **For the parent:** the figures `stale_at` needs the same per-request fix the estimate expiry got; otherwise every reviewer sees no counts.

### R-035 featured: PASS
- No badge.
- "Not reserved…" appears once under the row.
- "7 remaining" and "Ends in 2 days" are in Geist Mono with tabular figures.
- The grid uses auto-fill: 4 × 316 px at 1440, one column at 390.

### R-036: PASS
"Support answers 24/7" appears as one line under Questions, backed by `support_24_7: true` in the published figures.

### Measurement trade: acceptable
- **Gains:** the whole page goes from 1.1–1.4 MB to 469 KB, main-thread time from about 2 s to 0.3–0.44 s, and scene bytes to 0. CLS stays 0, and the LCP is the text h1.
- **Cost:** 41–73 KB more initial transfer for a ladder that is the page's main control.
- **With C:** the stepper rows leave the hero, but the shared field module stays in the shared chunk. No budget change is needed either way.

### A's OA-1 retargets: PASS
- **Logs:** `final-build6/money.log` ends "No motion near money: PASS, exit=0", and `lifecycle.log` ends "Scene lifecycle: PASS, exit=0".
- **Diff audit:** I checked the original limits in `check-scene-money.diff`:
  - all three viewports (1024×900, 1440×900, 1440×1200);
  - 14 × 70 ms and 12 × 70 ms captures;
  - the 2,000 ms settle;
  - the `changed > 0` failure.

  All of them remain, now passed to `watch()`. The removed literals are only the story-scroll ones the report names.
- **Lifecycle:** keeps its timings and rounds, and adds cold checks of `/` and `/games`.

## 4. Notes for later batches (not FAILs)
- **Review dialog labels:** it still lists "Region" and "Server / usual play location" separately (B lists this as open).
- **Featured row:** with three offers at 1440 the fourth column is empty. That's fine with auto-fill. If you'd rather not have the gap, `auto-fit` would stretch the cards instead; designer's choice.
- **Footer:** still has "Animated scenes Auto / On / Off" (BT-10a, P-7).
