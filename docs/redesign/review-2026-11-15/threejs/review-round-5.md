# threejs: review round 5 (BT-03 r3 final, BT-04 r2, BT-05 r1), 19 November 2026

Reviewer: threejs. Build 6 on `threejs.localhost:5301` (server restarted 21:31, serving the 20:02 build output; `home-DJ9VIJDj.js`). Judged against `register.md` §5, `owner-answers.md`, plan BT-05 acceptance and §4 note 3 (OA-1), `round-brief-5.md` and `environment.md` §1. The owner decisions listed in the brief (Games menu art, retired pictures, `/catalog-assets/`) are not judged.

**Method.**
- My own Playwright probes and scripts, all in `screenshots/r5/`:
  - home, CLS and LCP: `home.mjs`, `home2.mjs`, `herokb.mjs`, `kb2.mjs`, `js.mjs`;
  - WebGL contexts: `ctx.mjs`;
  - featured prices: `featured.mjs`;
  - phone sheet: `sheet.mjs`;
  - step address: `stepurl.mjs`;
  - card and timezone: `card.mjs`, `tz.mjs`;
  - package pages: `pkg.mjs`;
  - A's scripts as attached: `bt05-scripts/`, rebuilt from `HEAD` plus A's two diffs;
  - the count-up negative test: `money-neg-countup.mjs`.
- Motion and money runs: headless Chromium with the GPU arguments, **headless GPU, checks passed** per A's liveness files and my own runs (ANGLE Metal, Apple M4 Pro).
- CLS, layout and DOM probes need no GPU.
- Viewports: 390, 768, 1024 and 1440, plus 320, 360 and 1280 where noted. Keyboard and reduced motion are covered per item.

## Summary

| Batch | Result |
|---|---|
| BT-03 r3 (final) | Phone sheet **PASS**. Step address **FAIL** on one case (Forward into the review entry), §1.2. Goes to the owner. |
| BT-04 r2 | R-061 card, R-045, package visual, timezone: **PASS**. My configurator CLS condition: **met**. |
| BT-05 r1 | Story and scenes gone from `/`: **PASS**. R-020, R-022–R-028, R-001 (home), R-032/D4/D5/D6, R-033, C-1, R-034, R-036, LCP/CLS: **PASS**. R-035: **FAIL** on one point, the full Geist Mono ASCII font now loads on home (§3.3). |
| Hero price question | **A** (§3.4). |
| Measurement trade | **Acceptable** (§3.5). |
| A's OA-1 lifecycle | **PASS**: re-run on 5301; numeric audit confirmed. |
| A's OA-1 money | Build 6's money behaviour **PASS**. The script **FAILs** one tolerance point: a JavaScript count-up during the first fill passes it (proved, §4.2). |

## 1. BT-03 round 3 (final)

### 1.1 Phone rank sheet at 320 and 360: PASS

`sheet.mjs`, DPR 3, touch, on the configurator and the home hero:

| Width | Cell | Name size | Smallest gap between names | Name outside its cell | Sideways scroll |
|---|---|---|---|---|---|
| 320 | 61 px | 13 px | 6.3 px (Mythical Glory / Mythical Immortal) | none | 0 |
| 360 | 62 px | 14 px | 8.9 px | none | 0 |
| 390 | 68 px | 14 px | 13.7 px | none | 0 |

Names break only at spaces and at the "Grand-/master" soft hyphen. Screenshot: `r5/sheet-320-cfg.png`.

### 1.2 `?step=` address: FAIL on one case

Most cases agree. Checked at 1440 and 768, signed in as Maya:
- Goal has no parameter.
- Continue gives `details`.
- Review order gives `review` with the dialog open.
- Back gives `details` with the dialog closed.
- Escape gives `details`.
- Back to Goal drops the parameter.
- Reload, reload with the dialog open, Back and Forward after a reload, and old `?step=details` and `?step=review` links all show Goal with no parameter and the "Check your restored choices" notice.

**The failing case: Forward into the review entry.**

| Step | Address | Visible |
|---|---|---|
| 1. Goal → Continue | `?step=details` | Details |
| 2. Review order | `?step=review` | Details, dialog open |
| 3. Browser **Back** | `?step=details` | Details, dialog closed (correct) |
| 4. Browser **Forward** | **`?step=review`** | **Details (Step 2 highlighted), no dialog** |

- After step 4, Escape does nothing because there is no dialog, and the mismatch stays until Review order is pressed again.
- Back and Forward repeat the same pair.
- The same document and the same valid form are still on screen, so nothing prevents agreement.
- Evidence: `r5/stepurl-out2.txt` and `r5/stepurl-forward-mismatch-1440.png`; the same result at 768 in `r5/stepurl-out.txt`.

**Fix.** In the `popstate` handling of `?step=review` while the dialog is closed:
- if the Details form passes the same checks as "Review order", reopen the review dialog with focus on its heading, as a fresh Review order would;
- otherwise `replaceState` to `?step=details` and show the issues exactly as "Review order" does.

Also, "Review order" pressed while the address already reads `review` should replace the entry, not push a second one.

## 2. BT-04 round 2

| Item | Result | Evidence |
|---|---|---|
| **R-061 from 1440** | **PASS** | `card.mjs`, 1440×900. The card is `position: sticky`, 452 px, and contains no scrolling element. Its order: "Your boost" → the estimate (with its closed "Price breakdown") → "How pricing works" → Continue (on Goal) or Review order (on Details) → the status slot → the closed "Your selections · 10 of 12" (11 of 16 on Details). The estimate and the action are fully in view on Goal (page scrolled 400 px) and on arrival on Details. With nothing to scroll, the card is at scroll 0 by construction. B's `card.txt` covers 1440×800 and 1920×1080. |
| **R-045 "Updating…" height** | **PASS** | B's `card.txt`: price block 194 px and card 452 px from the change to the new figure at 1440, and the same at 1024 and 390. Not re-run. |
| **Package page, one visual** | **PASS** | `pkg.mjs`: on `package_1` and `epic_to_legend`, at 1440 and 390, the only visual over 60 px in `main` is the top stage. Its two 960 px images are the emblem sprite inside it. |
| **Timezone, real IANA zones only** | **PASS** | `tz.mjs`, 1440:<ul><li>"Mars/Olympus", then blur: `aria-invalid="true"` and "Choose a time zone from the list.".</li><li>Review order: focus moves to "Your timezone", no dialog, no POST.</li><li>"Asia/Kolkata" clears the error.</li></ul> |
| **Configurator CLS (my round-4 condition: ≤ 0.005 at 390, 1024 and 1440, no shift in `.configuration-layout`)** | **Met** | `r3/cls-cfg.mjs` on build 6, signed in, two runs each:<ul><li>390: 0.003</li><li>768: 0.0024</li><li>1024: 0.0014</li><li>1440: 0.0007</li></ul>The 51 px form jump is gone; no entry has a source in `.configuration-layout`. What remains is `.header-actions` widening when the wallet chips arrive (the BT-06 carry from round 4). Signed out it is 0, per B. |

## 3. BT-05 round 1: the home page

### 3.1 The scroll story and every scene are gone from `/`: PASS

| Check | Result (390, 768, 1024, 1440; signed out and in) |
|---|---|
| DOM | No `.home-story`, `.story-stage`, `[class*=story]` or `<canvas>`; `window.__playoraScenes` undefined |
| Requests | No `three.*`, `host-`, `scene-*`, `motion-`, `objects-`, `home/scenes`, `home/artwork`, `catalog/scenes`, `/layers/` or poster file. The only image requested is the rank sprite `ranks-176-v1.webp`. |
| WebGL | `getContext` instrumented on `/`, `/terms` and `/games` at 390 and 1440: **0 calls** (`ctx.mjs`). For comparison, the hub calls it, as it should until BT-06. |
| Build | The `routes/home` manifest entry and `home-DJ9VIJDj.js` import no scene module and no `import()` of one. The only "story"-like strings are FAQ text and the `home-payment` card in How buying works. |
| Scrolling top to bottom | The only running animation is the header's `header-edge` (`animation-timeline: scroll(root)`), see the note in §3.2 |

**Residue, not a FAIL.** Every storefront page, `/` included, still loads three small root pieces:
- `gate-*.js` (1,571 B gz), the footer "Animated scenes" control's tier gate. It contains `WebGL2RenderingContext` but creates no context on `/`.
- `ascent-slot-*.js` and `moment-slot-*.js` (under 1 KB each), the storefront-root loaders.

They go with the footer control in BT-10a.

### 3.2 Items

| R / decision | Result | Evidence |
|---|---|---|
| **R-020** order, nothing pinned | **PASS** | h2 order at all four widths: Your current rank (the hero ladder), Mobile Legends services, How buying works, Featured offers, Sell your Mobile Legends account, What buyers say, Questions; then "More games coming: …". `sticky`/`fixed`: only the skip link, the site header and the toast region. Note: the header border is still scroll-linked (`header-edge`), as in my BT-01 note 2; it belongs to the site header and is rebuilt in BT-06 (R-038). |
| R-022–R-028 | **PASS** | Closed by removal (§3.1) |
| **R-001** (home part) | **PASS** | No painting, no `background-image` in `main`, and no `<img>` other than emblem sprite cells; the sell section has no picture |
| **R-032 / D4 / D5 / D6** | **PASS** | h1 "Rank boosts, diamonds and accounts for Mobile Legends." D4: Boosting, Shop, Accounts, News as transparent text links; the only jade fill is "Build this climb"; "Browse packages" is a `standalone-link`. The ladder spans the content width under the h1. h1 lines: 4 at 390 (32 px), 2 at 768 (40.8 px), 3 at 1024 (72.7 px) and 1440 (88 px). At 390 the h1 comes first, then the From/To rows. No price and no "from" line in any state, including `error&endpoint=/catalog/games/mobile-legends/estimate`. **Note for the designers, not a FAIL:** "Build this climb" is below the first screen at 1440×900 (1014–1066), 1280×800, 1024×768 and 390×844, and in view only at 768×1024. The plan does not require it in view, but it bears on the A/B/C question (§3.4). |
| **R-033** h1 at first paint | **PASS** | The h1's opacity is 1 from the first animation frame (20–53 ms), with no animation on it; LCP is the h1 at 40–72 ms in every run |
| **C-1** example climb | **PASS** | It starts on Epic V → Legend V with "Example climb. Pick your own ranks."; after the visitor's change it reads "Your climb". No estimate POST on load or after the change (MLBB cannot price there: option A). |
| Hand-off | **PASS** | After Goal → Mythic and current stars 2, "Build this climb" opens `/games/mobile-legends/boosting/custom` with "We filled in Epic V to Mythic. Change anything below.", current stars 2 and goal stars 0 |
| **Ladder fill** | **PASS** | Normal: `pending` → `initial` at 78 ms → `change` at 728 ms (the 600 ms fill). Reduced motion: `initial` at 78 ms → `change` at 128 ms (instant). The change fill is the same component as on the configurator (302 ms in round 4). |
| Keyboard | **PASS** | Tab order: header, the D4 row, Now/Goal, then the ladder listbox (roving `tabindex`) and the steppers. Arrow keys move along the stops, and Space and Enter choose. Each stop shows a 2 px solid focus ring. Note: the header still repeats the four service links before the D4 row, so there are eight service links before the ladder. That goes away with BT-06 R-038. |
| **R-034** service rows | **PASS** | Whole-card links. After hover the markup is unchanged and there is no transform: no swap and no lift. Boosting shows the emblem pair; Shop, Accounts and News are text only until assets 2 and 7 land. "All games" sits in the section head. Counts were hidden in my runs because the fixture figures are stale (`stale_at` 16:31Z), which is the specified behaviour; the counts themselves are on B's evidence. **For the designers:** after hover I read the Shop row's border as `rgb(238,243,236)` (`--text`), not the jade 40 % B describes; please confirm P-4 visually. |
| **R-035** featured | **FAIL** on one point (§3.3) | No "Featured" badge, "Not reserved" once, and "N remaining" and "Ends in …" from the API in Geist Mono with tabular figures. The featured prices themselves don't move on hover (0 changed frames over 12 captures at 1440; only the card's 140 ms border colour transitions). |
| **R-036** | **PASS** | "Support answers 24/7" once, under Questions; `support_24_7: true` in the published figures |
| LCP / CLS | **PASS** | LCP is the h1 at every width. CLS is 0 signed out at all four widths; signed in 0.0006–0.0036, from the header chips only (BT-06 carry). The emblem images carry `fetchpriority="low"`. |
| "More games coming" | **PASS** on B's evidence | It shows under `rich`. I could not falsify the `empty` case: home's first render is server-side with full data (`environment.md`), so the scenario does not reach it. |

### 3.3 R-035 FAIL: home now downloads the full Geist Mono ASCII font

- **What happens.** B's own build-6 measurement (`12-measure-clean.json`) shows `geist-mono-ascii-*.woff2` (12,440 B) loading on `/` at desktop, Retina and 1024. It does not load on build 5 or at the baseline.
- **Why.** `home.css` `.home-offer-meta` sets the whole "7 remaining" / "Ends in 2 days" line in `--font-mono`. `tokens.css` declares the ASCII face globally with `unicode-range: U+0020-007E`, so the letters outside the hex/digit subset (r, m, i, n, g, s, y…) fetch the full file.
- **The rule it breaks.** DESIGN.md §15.1 item 4, accepted by the owner: the full ASCII file loads "only on pages that reveal protected values or recovery codes".
- **Fix.**
  - Set only the figures in mono: `<span class="mono">7</span> remaining` and `Ends in <span class="mono">2</span> days`.
  - Or use Playora Sans with `font-variant-numeric: tabular-nums` for the line.
  - Then confirm that `/` requests only `geist-mono-subset`.

### 3.4 The hero price: A

**I choose A**, for these reasons:
- **The rules decide it.** Q1 says a price comes only from a real estimate, and D5 says no "from" line. The MLBB estimate needs region, server and two hour fields that the hero doesn't ask for, so A is the only option that keeps both rules without adding inputs.
- **B moves the action further down.** It makes the hero a second Goal step: three more required inputs, none about rank, above "Build this climb", which is already below the first screen at 1440×900 and 1024×768 (§3.2). The visitor would fill those fields twice, or the hero would duplicate the configurator's validation and messages.
- **C loses consistency.** It would check climbs differently from Goal (no stars, PR-3), and "Build this climb" could no longer carry stars.
- **A is generic.** `heroClimbFor()` prices in the hero for any catalog whose remaining required fields have defaults, so the hero is not hard-wired against a price.

### 3.5 Measurement trade: acceptable

| Profile | Initial transfer | Whole page | Main-thread busy | Scene bytes | LCP (h1) |
|---|---|---|---|---|---|
| Desktop | 381,032 → 442,594 (+61.6 K) | 1,123,379 → 468,651 (−58 %) | 2,009 → 359 ms | 608,873 → 0 | 64 → 56 ms |
| Retina | 401,178 → 442,594 (+41.4 K) | 1,385,000 → 468,651 (−66 %) | 2,470 → 337 ms | 870,494 → 0 | 48 → 44 ms |
| Tablet 1024 | 369,142 → 442,594 (+73.5 K) | 1,111,489 → 468,651 (−58 %) | 1,968 → 297 ms | 596,983 → 0 | 48 → 44 ms |
| Phone (throttled profile) | 407,461 → 466,617 (+59.2 K) | 709,150 → 468,651 (−34 %) | 845 → 440 ms | 223,620 → 0 | 7,488 → 3,072 ms |

**Accepted.**
- The initial rise is a small price for the rest. Most of it is the 91 KB `ranks-176-v1.webp` sprite (1760×176) the hero ladder needs, at low fetch priority, plus the shared ladder chunks.
- In return, the page is 34–66 % lighter and the main thread about 80 % less busy, there are no scene bytes, CLS is 0 and the LCP is earlier everywhere, by 4.4 s on the phone profile.
- There are no long animation frames on desktop.

**One follow-up when asset 1 lands:** serve the 128 px sheet at DPR < 1.5 and the 256 px sheet only above it. That should recover most of the initial rise on 1× desktops. The ASCII font fix in §3.3 also takes 12 KB off the deferred window.

## 4. A's OA-1 retargeted checks

### 4.1 Lifecycle: PASS

- **Re-run.** I rebuilt the exact BT-05 script (`HEAD` plus `check-scene-lifecycle.diff`, `r5/bt05-scripts/`) and ran it against 5301: **PASS**, exit 0 (`r5/lifecycle-bt05-5301.log`). The result is identical to A's `final-build6/lifecycle.log`:
  - `/games`, `/terms` and `/` request no scene chunk and show no canvas, cold;
  - the hub holds 3 textures, 2 geometries and 2 programs in all 3 rounds;
  - after the keep-alive: 0 canvases, 4 contexts created and 4 released, host disposed.
- **Numeric audit confirmed.** A literal-by-literal diff against `HEAD` shows every original number in the same role: 5,000, 15,000, 20,000, 800, 3 rounds, 12,000, the viewports and the DFG +1. The only new numbers are the `8` in the hash pattern and comment dates.
- **Notes, not FAILs:**
  - **The working file on disk is already in BT-06 mode.** `STAGE_ROUTES = []` plus a new "no context created" rule. Run against build 6 it fails, as expected (`r5/lifecycle-bt06mode-on-build6-5301.log`). Judge that version in BT-06, not here.
  - **For BT-06's mode, widen the name list.** The name pattern misses the Stage plumbing chunks that exist in build 6 (`stage-*`, `ascent-stage-*`, `portal-*`, `moment-wiring-*`), and the content marker misses them too because they don't contain `WebGLRenderer`. Today they never load without `host`/`three`, which are caught, but "no 3D anywhere" should name them, or match `import("./host-` in content. The `rig` and `climb` families no longer exist as chunks (`climb-path` is 2D and correctly not matched).
  - **The boosting-list row checks nothing.** Its stage is never ready in any round, as at the baseline. It goes away in BT-06.

### 4.2 Money: build 6 passes, the script fails one tolerance point

- **Build 6 itself: PASS.** I ran the working-file script (byte-identical to A's diff) against 5301: exit 0 (`r5/money-plain-5301.log`), identical to A's `final-build6/money.log`.
  - Configurator: "Updating…" → USD 10.00, then USD 10.00 → USD 16.00, with 0 changed frames, one height and no animations.
  - Home: no money slot (option A).

**The script: FAIL on its first-fill rule (plan §4 note 3: "the original zero-changed-frame tolerance").**
- **What it does now.**
  - In the first-fill window `allowed` is `null`, so no value is checked.
  - Frames are compared only within groups of the same text.
  - A frame whose text changed while it was being captured is dropped from the comparison.
- **The consequence.** A JavaScript count-up (text rewritten every frame, no CSS or WAAPI animation, so `getAnimations()` is empty) produces only single-frame groups and in-transit frames, so it passes.
- **Proof.** `r5/money-neg-countup.mjs` is the same script plus one init script that counts the configurator figure up from 0.00 to its value over 700 ms. The count-up fired at 523–525 ms, inside the 14-capture window at 1024 and 1440. Result: **PASS, exit 0** (`r5/money-countup-5301.log`).
- **Control.** The same injection on the goal change **is caught**: "USD 2.21 / 5.64 / 9.45 / 12.88 is neither the old nor the new value", exit 1 (`r5/money-countup-change-5301.log`). A's own negative test injected only a CSS opacity pulse, which `getAnimations()` catches anyway.
- **Fix** (a few lines, no new number):
  - give the first-fill `watch` the same value rule as `goalChange`: every sampled text must be empty, `[data-updating]`, or the value `settled()` returns after the window;
  - fail when a slot has more in-transit frames than value changes.

**Coverage notes, not FAILs:**
- **Unhooked amounts on home.** The home part is vacuous on build 6 (0 slots), yet home shows four amounts: the featured prices, `.home-offer-price`, with no `data-money-slot`. The plan's list doesn't name them, but the rule is "no motion on any price or amount".
  - Hook them. Put `data-money-card` on the price row, not the hover card, or limit the ancestor rule to properties that paint inside the slot; otherwise the card's 140 ms border-colour transition trips it.
  - I measured them still: 0 changed frames during hover.
- **1440 × 1200 is nominal.** It now only runs the home part, which sees no money. Add the configurator goal change at 1440 × 1200, which is the original viewport and needs no new number.
- **Audit wording.** The 2,000 ms settle is no longer "after loading home"; it now sits between the first-fill captures and the change. The removed 30 px bottom-edge offset isn't listed. Neither changes a tolerance.

## One line per item

- BT-03 r3 phone sheet 320/360: PASS (6.3 / 8.9 px gaps, every name inside its cell)
- BT-03 r3 `?step=` address: FAIL: Back closes the review dialog, then Forward shows `?step=review` on Details with no dialog (1440 and 768); goes to the owner; fix in §1.2
- BT-04 r2 R-061 card from 1440: PASS (452 px, the right order, nothing scrolls, estimate and action in view on both steps)
- BT-04 r2 R-045 "Updating…" height: PASS (B's evidence)
- BT-04 r2 package page, one visual: PASS
- BT-04 r2 timezone, real IANA zones: PASS
- Configurator CLS condition: met (0.0007–0.003 signed in, header only; 0 signed out)
- BT-05 story and scenes gone from `/`: PASS (no scene request, no canvas, 0 `getContext` calls; only tiny root gate and slot loaders remain, for BT-10a)
- BT-05 R-020, R-022–R-028, R-001 (home): PASS
- BT-05 R-032 / D4 / D5 / D6, R-033, C-1, hand-off, fill, keyboard: PASS (note: "Build this climb" is below the first screen at 1440×900, 1024×768 and 390)
- BT-05 R-034: PASS (please check the hover border colour)
- BT-05 R-035: FAIL: the mono "remaining / Ends in" words pull the 12 KB full Geist Mono ASCII font onto home (DESIGN §15.1 item 4); set only the figures in mono
- BT-05 R-036, LCP/CLS: PASS
- Hero price question: A
- Measurement trade: acceptable (initial +41–73 KB for −34 to −66 % whole page and −80 % main thread; serve the 128 px emblem sheet at 1× when asset 1 lands)
- A's lifecycle check: PASS (re-run on 5301; numbers unchanged; the working file is already in BT-06 mode, so judge it there)
- A's money check: build 6 PASS; script FAIL: a JavaScript count-up in the first fill passes (proved); fix in §4.2; hook the featured prices and use 1440 × 1200 on the configurator

## Addendum (round 2 of the hero-price question): AGREE C

**AGREE C.** C breaks no agreed rule or owner answer:
- Q1 and D5 hold as in A.
- C-1 and the plan's hand-off require "Build this climb" to carry the visitor's chosen *pair*, not stars.
- PR-3 governs the configurator's star fields, which still start current-empty-required and goal-0 there.

My §3.4 objection to C was consistency, not a rule, so I withdraw it. Two conditions:
- **The hand-off carries the rank pair only.** It sets no current stars, so the configurator asks for them (PR-3) and the restored-choices notice names only the ranks.
- **The stepper-less hero ladder keeps the R-042 behaviour and the BT-03 keyboard model.** R-042: the kept goal, the inline message and no jade on an invalid goal.
