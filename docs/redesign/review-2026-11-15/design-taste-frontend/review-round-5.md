# design-taste-frontend · Review round 5 (19 November 2026): BT-03 round 3 (final), BT-04 round 2, BT-05 round 1

**What I checked:**
- build 6 on `taste.localhost` 5301, with a fresh fixture;
- against the register, the owner answers (D2, D4–D7, D16, and the round-4 decisions the brief lists as not to be failed), the plan's acceptance criteria and C-1;
- at 1440×900 (DPR 2), 1024×768, 768×1024 and 390×844 (DPR 2), plus 320 and 360 for the rank sheet, and 1440×800 and 1920×1080 for the summary card;
- the keyboard paths, and reduced motion for the hero fill.

**How:** headless Chromium (Playwright 1.63). DOM, style, network and timing measurements; no physical device.

**Evidence:**
- scripts: `measurements/r5-*.mjs`;
- output and screenshots: `r5/` (`config.json`, `updating.json`, `bar-goal.json`, `misc.json`, `home.json`, `home2.json`, the `home-*`, `sheet-*`, `card-*` and `tz-*` PNGs).

## Verdicts

### BT-03 round 3 (final)

| Item | Verdict | Evidence |
|---|---|---|
| R-049 / D16, phone sheet names | **PASS** | <ul><li>**320:** 61 px cells, 13 px names, every name inside its cell, and the smallest gap between neighbouring names is 4.0 px. That meets the agreed ≥ 4; B's figure was 6.3 px.</li><li>**360:** 62 px cells, 14 px names, 8 px gap.</li><li>**390:** 68 px cells, 14 px names, 8 px gap.</li><li>**At all three widths:** no word breaks except "Grand- / master", and no sideways scroll (`r5/sheet-320.png`, `-360.png`, `-390.png`).</li></ul> |
| R-044 `?step=` | **PASS** | At 1440 and 390, the sequence below matches the visible step at every point (`r5/config.json` `step1440`, `step390`).<ol><li>Load: no param, Goal.</li><li>Continue: `?step=details`, "2 Details".</li><li>Review order: `?step=review` with the dialog open.</li><li>Back: `?step=details`, dialog closed.</li><li>Review again, then Escape: `?step=details`.</li><li>Back: no param, Goal.</li><li>Forward: `?step=details`.</li><li>Reload: Goal, no param, with "Check your restored choices…".</li><li>Old `?step=review` link: Goal, param dropped.</li><li>Cold `?step=details` link: Goal, param dropped.</li></ol> |

### BT-04 round 2

| Item | Verdict | Evidence |
|---|---|---|
| R-061 card from 1440 | **PASS** | At 1440×800, 1440×900 and 1920×1080:<ul><li>The card is 452 px with nothing to scroll (`scrollHeight` 450 = `clientHeight`).</li><li>Order: estimate, "Price breakdown", "How pricing works", Continue / Review order, status slot, then a closed "Your selections · N of M".</li><li>With the page scrolled 400 px on Goal, and on arrival on Details, the estimate and the action are both in the viewport and the card's scroll is 0. That includes after I scrolled the card to its end before pressing Continue.</li></ul>Screenshots: `r5/card-details-*.png`. |
| R-045 "Updating…" height | **FAIL (narrow)** | Heights hold everywhere: the card's price block is 194 px and the card 452 px at 1440; the bar is 64 px and its figure 21 px below 1440. But **on Details below 1440 the bar's figure reads "No estimate yet" for the whole update**, while the card on the same page reads "Updating…". On Goal the bar correctly reads "Updating…". See F-1. |
| R-064, package page | **PASS** | On `package_1` and `epic_to_legend` at 1440 and 390, the only visual in `main` is the stage at the top. The two 960 × 96 images are the rank sprite inside it. |
| R-064, time zone | **PASS** | At 1440 and 390:<ul><li>"Mars/Olympus": `aria-invalid="true"` and "Choose a time zone from the list."</li><li>"UTC" and "Asia/Kolkata" clear the error.</li><li>"Review order" with an invalid zone focuses "Your timezone", opens no dialog, sends nothing and stays on `?step=details` (`r5/tz-error-*.png`).</li></ul> |
| Configurator CLS | **PASS** | No layout-shift entry at all, two loads each at 1440, 1024, 768 and 390 (0.019–0.030 on build 5). The 768 condition I set last round is met. |

### BT-05 round 1, the home page

| Item | Verdict | Evidence |
|---|---|---|
| R-001 (home), R-022–R-025, R-027, R-028 | **PASS** | At all four widths: no `<canvas>`, no `.home-story`, no request for scenes, artwork, `three` or a scene chunk, and nothing sticky but the site header (plus the skip link and toast region, which are fixed by design). No painting anywhere on `/`. |
| R-020 order | **PASS** | h1 → "Mobile Legends services" → "How buying works" → "Featured offers" → "Sell your Mobile Legends account" → "What buyers say" → "Questions" → "More games coming: …". Natural heights, nothing pinned. The `empty`-scenario hiding of the coming-games line can't be checked here: the server render of public pages ignores scenarios (environment §5). |
| R-032 hero, D4, D6 | **PASS on its acceptance**; see the hero-price answer | <ul><li>**h1:** "Rank boosts, diamonds and accounts for Mobile Legends." 88 px / 3 lines at 1440, 73 / 3 at 1024, 41 / 2 at 768, 32 / 4 at 390.</li><li>**D4 row:** four muted, underlined text links, 44 px tall, never filled.</li><li>**Hand-off:** "Build this climb" opens the configurator with "We filled in the example climb, Epic V to Legend V…". After a change it reads "We filled in Epic V to Mythic…", and the climb arrives intact.</li><li>**"Browse packages":** a text link to `/games/mobile-legends/boosting`.</li><li>**Ladder:** under the h1 at every width; at 390, the h1 comes first, then the From/To rows.</li><li>**Problem:** the primary is below the first screen at 1440×900, 1024×768 and 390. That is the reason for my answer below.</li></ul> |
| C-1 start state | **PASS** | The ladder starts on Epic V → Legend V, labelled "Example climb. Pick your own ranks.", then "Your climb" after a change. Zero `POST …/estimate` on load and after changes (MLBB can never price here). |
| R-033 | **PASS** | The h1 is at opacity 1 with zero animations in every sampled frame from the first one. |
| Ladder fill | **PASS** | It fills once over 602 ms from `initial` to `change`. Under reduce: 33 ms, two states. Scrolling away and back leaves `change` with no ladder animation. |
| R-034 service rows | **PASS** | <ul><li>Whole-card links.</li><li>Boosting shows the 2D emblem pair; Shop, Accounts and News are text-led.</li><li>Hover: the border goes to jade at 40% (`color(srgb 0.357 0.890 0.627 / 0.4)`) over `border-color 0.14s`, with no transform and no picture swap.</li><li>Focus: a 2 px ring.</li></ul> |
| R-035 featured | **PASS** | No "Featured" badge, the disclaimer once, an auto-fill grid, and "N remaining" / "Ends in" in Geist Mono tabular figures. Prices are champagne with zero animations. |
| R-036 | **PASS** | One line, "Support answers 24/7", from site content. |
| LCP and CLS | **PASS** | The LCP element is `H1.home-title` at 48–56 ms at all four widths; CLS 0. |
| A's OA-1 checks | **PASS** | I read `BT-05-A/final-build6/money.log` and `lifecycle.log`.<ul><li>**Money:** 0 changed frames on money; the hero has no price.</li><li>**Lifecycle:** no scene chunk and no canvas on `/`, `/games` or `/terms`. The hub's memory is identical across three rounds, and after the keep-alive there are 0 canvases with 4 of 4 contexts released.</li><li>**Diffs:** they match the stated audit. Every original limit, viewport and tolerance is kept; only the story-scroll numbers went, with the story itself.</li></ul> |
| Measurement trade | **Acceptable** | See below. |

## The hero-price question: **C**, with one condition

**My answer is C:** the hero keeps the interactive ladder (rank picks, Now / Goal, the example climb and its fill) and "Build this climb", with no division or stars steppers and no price element. **Condition:** when `heroClimbFor()` marks a catalog `priced`, that game may show A's steppers and price slot. No game does today.

**Reasons:**
1. **Option A costs the page its primary action in the first screen, for no payoff.**
   - The steppers add 8 controls under the ladder (division and stars, each side), plus a prompt "Add your current stars". The hero has 12 controls in all.
   - "Build this climb" therefore sits at y = 1014 at 1440×900, y = 967 at 1024×768 and y = 1005 at 390, below the first screen at three of four widths (`r5/home.json`, `r5/home-top-1440.png`, `r5/home-top-390.png`). Only 768×1024 shows it.
   - For MLBB those steppers can never produce a price, because the estimate also needs where you play and two hour fields. So they are form work with no visible result, on a landing page.
2. **The concern about C doesn't hold.**
   - B's note says C would "check climbs differently from Goal (no stars)". But the hand-off carries the rank pair, and the configurator already asks current stars as empty and required (PR-3) and validates divisions and stars on Goal.
   - That is the same path every other hand-off takes. Nothing is checked twice or differently: the hero states the climb, and Goal makes it precise.
3. **B is worse than A.** It turns the hero into a second Goal step, with where you play and two number fields above the fold, on the page that should invite rather than ask.
4. **C also matches the settled rules.** D5 (no "from" line) and Q1 (a price only from a real estimate) both mean that, where the hero can't price, it shouldn't carry price machinery. The condition keeps A's generic priced path for a future game whose catalog can price from the ladder alone.

**Acceptance for C:**
- At 1440×900, 1024×768 and 390×844, "Build this climb" is inside the first screen.
- The hero has no stepper or price slot for MLBB.
- The hand-off still opens Goal with the pair set, and current stars empty and required.

## The measurement trade

**Acceptable.** The initial transfer rises 41–73 KB (the ladder chunk, shared with the configurator, plus the rank sprite at `fetchpriority="low"`). In return:
- the whole page falls from 1.1–1.4 MB to 469 KB;
- main-thread time falls from about 2 s to 0.3–0.44 s;
- scene bytes go to 0;
- the LCP is the h1 at about 56 ms, and CLS is 0.

The added bytes don't delay the LCP or shift anything. They also buy the page's main interactive element. C trims part of it (no steppers on the home chunk's first view).

## FAIL details

### F-1 · R-045 (BT-04 round 2): on Details below 1440, the bar says "No estimate yet" while it updates

**Repro:**
1. Open `http://taste.localhost:5301/games/mobile-legends/boosting/custom` at 1024×768 or 390×844.
2. Fill Goal: Epic → Mythic, current ★0, goal ★2, Singapore, "Play on my account", 24 and 72 hours.
3. Press Continue to reach Details.
4. Delay `/estimate` by 1.5 s (Playwright route), then choose the win-rate option "Exactly 100%".

**Viewports:** 1024 and 390. **Evidence:** `r5/updating.json`.

**Observed sequence of the bar figure (`.selection-bar-figure`):**

| Time | Figure |
|---|---|
| 0 ms | "USD 16.30" |
| 424–427 ms | **"No estimate yet"**, with no `data-updating` on it |
| 1,954 ms | "USD 16.30" |

At the same moment the card's slot reads "Updating…". On the **Goal** step the same bar correctly goes "USD 10.00" → "Updating…" (`data-updating="true"`) → "USD 10.15" (`r5/bar-goal.json`). The height holds (21 px), so this is wording, not layout.

**Why it fails:**
- R-045 and PR-5 require the same-height "Updating…" state whenever the estimate is refreshed, and below 1440 the bar is the only visible estimate.
- "No estimate yet" tells a buyer who already has a price that there is none, on the step where they just changed a price-affecting preference.
- A's money check expects old value → `[data-updating]` → new value. The Details bar state would count as an intermediate value, but the check only exercises Goal.

**Fix:**
- Drive the bar from the same estimate state on Details as on Goal, so a pending refresh shows "Updating…" with `data-updating`.
- Extend A's money check with one Details preference change below 1440.

**Acceptance:** on Details at 1024 and 390, a preference change shows "USD x" → "Updating…" → "USD y" in the bar, at one height.

## Notes (not failures)

1. **The card's money slot carries `data-updating="true"` at rest on Details** (`r5/updating.json`, "before" state). That would mislead A's check if it follows that slot. Worth clearing when the slot holds a value.
2. **Hero mode on the example climb.** The Now / Goal switch starts on "Now" even though the example already fills both ends. A visitor's likely first click is a higher rank, which sets their *current* rank: for example Mythic over the example's Legend goal, producing the amber invalid state and its "Set goal to…" fix. It is handled and consistent with the agreed rule. If the parent wants it gentler, "Pick your own ranks" could read "Pick your rank now", so the first click's meaning is stated. Copy, not a blocker.
3. **The time zone accepts "asia/kolkata" in lower case** (the browser treats it as a valid zone). Storing the canonical "Asia/Kolkata" would keep records consistent.
4. **Featured grid at 1440.** Four tracks with three offers leave the fourth empty; correct for `auto-fill`, and nothing to change.
5. **The footer "Animated scenes" control** is still on home; BT-10a, as B notes.
6. **The header Games menu art, retired pictures in public folders, and `/catalog-assets/` on package pages** are owner decisions this round and were not judged.

## One line per item

- BT-03 R-049 / D16 phone sheet: PASS (fits at 320, 360 and 390; smallest gap 4.0 px at 320)
- BT-03 R-044 `?step=`: PASS (Goal none, `details`, `review` only with the dialog, Back closes, reload and old links agree)
- BT-04 R-061 card from 1440: PASS (452 px, estimate and action in view, scroll 0 on step change)
- BT-04 R-045 "Updating…": FAIL, narrow (height holds, but on Details below 1440 the bar reads "No estimate yet" instead of "Updating…")
- BT-04 R-064 package page: PASS (one visual)
- BT-04 R-064 time zone: PASS (invalid zone → inline error, focus, no request)
- BT-04 configurator CLS: PASS (0 at all four widths)
- BT-05 R-001 / R-020 / story items: PASS
- BT-05 R-032 / D4 / D6: PASS on acceptance (primary below the first screen at 1440, 1024 and 390; fixed by answer C)
- BT-05 C-1 start state: PASS
- BT-05 R-033, ladder fill, R-034, R-035, R-036, LCP / CLS: PASS
- BT-05 A's OA-1 checks: PASS
- Hero price: **C** (ladder plus "Build this climb", no steppers or price for catalogs that can't price; A only where `heroClimbFor` marks the catalog priced)
- Measurement trade: acceptable
