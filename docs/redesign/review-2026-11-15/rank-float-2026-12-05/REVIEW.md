# Floating rank plate: design review

Reviewer: the design agent that wrote `PROPOSAL.md`. The reviewer does not edit application source.

## Round 1 (5 December 2026)

**Verdict: FAIL.**

The behaviour is built correctly and the picker is untouched. The object does not yet look physical. Nine of the twelve required changes below are value changes to existing rules; all of them were tried in the browser with an injected style sheet (never in source) at 1440, 1100, 768 and 390 and they make the plate read as a lit glass slab.

Reviewed: `http://localhost:5232/` (worktree `feature/interactive-floating-rank-picker`) against `http://localhost:5231/` (main's hero pair), Chromium in the Claude browser pane.

### How this was checked, and its limit

The browser pane was not on screen during the review, so the page ran as a background page: animation frames fall to about one per second and transitions do not progress between screenshots. Motion was therefore checked by reading the properties, timers and animation objects the code creates, by scrubbing paused animations to chosen times, and by screenshots of settled states. **Nobody watched the motion play in real time.** Largest-contentful-paint entries are also not emitted in a hidden page, on either server.

### 1. Visual quality (judged first)

As built at 1440 × 900 the plate reads as a slightly skewed picture with a thin rim. It is not yet a floating object, and it is not at PinkCard's level of polish.

| What | Seen | Why |
|---|---|---|
| Edge (the slab's thickness) | 1–2 px on the right side, nothing on top | 14 px depth × sin 6.8° ≈ 1.7 px. This is my specification's fault, not the build's. |
| Floor shadow and pool | A thin darker band under the bottom edge; the pool cannot be told from the page | Dark on near-black, offset only −19 / +43 px |
| Glare | Not perceptible | An 8 % soft blob that sits on the picture's own gateway light |
| Disc shadows | Even halos | Centred on the discs, so nothing reads as cast by a light |
| Sweep on a chosen rank | A faint flash of about 200 ms | 22 % peak, and `--ease-out` over the whole 600 ms puts the band past centre at 132 ms and nearly invisible by 335 ms |
| Resting pose | Reads as a flat tile | 6.8° / 3° is too little to show a side |

With the values in "Required changes" the plate shows a visible right and top side, a lit top-right chamfer, a soft sheen band across the glass, discs that cast shadows down-left, and a clear ground shadow. That version is distinctly Playora (portal picture, jade stroke, rank discs, no card shape) and is what should ship.

### 2. The 34 criteria

Numbers are CSS pixels as `[x, y, width, height]` unless stated.

**Picker untouched**

| # | Result | Evidence |
|---|---|---|
| 1 | pass | Click, keyboard (ArrowRight moves focus and previews, Enter chooses) and the phone sheet all work as on main. |
| 2 | pass | Pair is `aria-hidden="true"`, has 0 focusable descendants and `pointer-events: none`; `elementFromPoint` at the plate centre returns `.wrap`. |
| 3 | pass | Preview sets `data-preview`; an invalid climb gives one dashed amber line (`rgb(242, 185, 90)`, `6px, 6px`), amber Goal ring, `aria-disabled="true"` on the button and the "Your goal must be above Mythic" message. Stroke pieces: 1 (Epic→Legend), 2 (Grandmaster→Legend), 3 (Master→Legend). |

**The object at rest**

| # | Result | Evidence |
|---|---|---|
| 4 | pass | Server HTML carries the plate with no `style` attribute; the resting transform is rotateX(−3°) rotateY(−6.8°) from CSS alone. Not tested with JavaScript switched off. |
| 5 | pass | 1440: pair [881, 104.5, 480, 480], h1 [64, 97, 746.6, 359], links y 476, actions y 540, label y 612, ladder [64, 665.7, 1297, 244.6]. 1100: pair [693, 140.5, 360, 360], h1 [32, 97, 585.6, 310.9], actions y 491.9, ladder y 617.6. All identical to main. |
| 6 | **fail** | Edge 1–2 px on one side only; shadow and pool barely visible. See section 1. |
| 7 | pass, with the criterion relaxed to ±5 % | 1440: Goal 164.1 × 164.5 (main 160), Now 123.9 × 127.1 (main 128); 1100: Goal 123.1 × 123.4 (120), Now 92.9 × 95.4 (96). Centres within 6 px. The 2.6–3.2 % is the bounding box of a tilted, nearer disc and is acceptable; the coin boxes are still 125 / 99 px in layout, so no larger face file is fetched. With the required pose the Goal disc measures 166.6 × 167.1 (+4.1 %) and Now 122 × 126.4 (−4.7 %), still inside ±5 %. |
| 8 | pass | No Z rotation; the picture's horizon stays level. |
| 9 | pass at the sizes tested | `scrollWidth` equals `clientWidth` at 1440, 1100, 768, 390 and 320. Pool and shadow sit under their siblings (`z-index: -1` inside the isolated wrap). Not every width from 320 to 1920 was tried. |

**Depth**

| # | Result | Evidence |
|---|---|---|
| 10 | pass | Pointer far left (fx −0.904) to upper right of the plate (fx 0.508): Goal moves +9.7 px, Now −2.3 px, the picture 11.9 px the other way. Goal against picture ≈ 21.6 px. |
| 11 | pass | The shade layer is static and the discs slide over it. Weak to the eye until the shade values change. |
| 12 | pass | At both extremes (−1, 1) and (1, −1), magnified ×4, the stroke meets both rings. Deviation 2 (the ramp transform) is accepted. |

**Light**

| # | Result | Evidence |
|---|---|---|
| 13 | **fail** | The glare's opacity (0.41 at rest, 1 toward Goal, 0.31 far bottom-left) and position do change, but the layer cannot be seen. |
| 14 | pass | No light layer covers the discs. |

**Pointer**

| # | Result | Evidence |
|---|---|---|
| 15 | pass | Mouse and pen write `--fx` / `--fy`; tilt stays inside 8° / 6°; the plate centre gives 0 / −0.001. From the headline the horizontal change is under 1°, because the rest pose already faces left; the vertical change carries the response there. |
| 16 | not checked | The transition is `var(--float-dur)` = 320 ms. Smoothness was not watched (hidden pane). |
| 17 | pass | On `pointerleave`: both properties removed, `data-float="rest"`, 0.6 s transition, rest transform restored. The breath starts at the same moment as the return instead of after it; accepted. Deviations 3 and 5 accepted. |
| 18 | pass | Settled, `document.getAnimations()` holds only the scroll-driven header (also on main) and ladder transitions; the hook has no frame loop. |

**State**

| # | Result | Evidence |
|---|---|---|
| 19 | behaviour pass, **appearance fail** | Valid choice by mouse, by Enter and from the phone sheet: `--nx 0.4 / --ny −0.4` for about 180 ms (about 2.8° / 2° reached), one sweep animation created. The sweep is too faint and too quick to see (section 1). |
| 20 | pass | Invalid choice: nod for 183 ms, 0 sweep animations. |
| 21 | pass | Hover or focus preview and page load: no nod, no sweep. |
| 22 | pass | One 4200 ms breath on mount and one after leave, 1 iteration, never looping. The rise was not watched. |

**Touch and small screens**

| # | Result | Evidence |
|---|---|---|
| 23 | partly checked | A synthetic `pointermove` with `pointerType: "touch"` writes nothing. No real touch device; the 1180 × 820 touch emulation was not run. |
| 24 | pass, with required changes 10 and 11 | 768 × 1024: plate 240 at [489, 568.9] beside the actions (deviation 7 accepted); h1, links, label and ladder identical to main; the button stays in the first screen (y 662.9, was 568.9); hero 571.9 → 759.9 tall. The plate's bottom is 16 px above the next band, which cuts its shadow, and at 240 the picture's box (241 × 245.5 ≈ 59 K px²) is larger than the h1 (590.7 × 88.2 ≈ 52 K px²). |
| 25 | pass | 390 × 844: plate 183.3 centred at [103.4, 633.9] after the actions; h1 [16, 89, 358, 138.2], links 247.2, label 327.2, ladder 372.9–545.9, actions 557.9–609.9, all identical to main. No canvases. |
| 26 | pass | 320 × 568: `scrollWidth` 320, plate 150.4 at [84.8, 689.9]. |

**Other modes**

| # | Result | Evidence |
|---|---|---|
| 27 | pass (emulated) | `dir="rtl"` plus `locale-scripts.css` injected, because `/ar` 404s on the dev server: pair at x 64, rest rotateY +6.79°, Goal upper-left, shadow and glare offsets mirrored, `scale: -1 1` on edge, shade, reveal, sweep, stroke and picture, emblems not mirrored, no sideways scroll. Deviation 6 accepted. |
| 28 | pass | `playora.motion = reduce`: rest transform kept, no `--fx` on hover, no `--nx` on click, 0 animations and 0 canvases inside the pair, emblems visible. |
| 29 | **fail (print), forced colours not checked in a browser** | Read from the CSS only. The forced-colours rule is right. The print rule's selector also matches `.home-float-bob`, so the discs and stroke that main prints are hidden. |

**Performance and regressions**

| # | Result | Evidence |
|---|---|---|
| 30 | not checked | No paint or frame recording is possible in a hidden pane. |
| 31 | not checked (LCP); pass (CLS) | No LCP entries on either server. Layout-shift entries are identical on both (0.01 + 0.0195, from header, nav and ladder text while dev fonts load; none from the plate). By area the picture is not the candidate at 1440 or 390, but would be at 768 (see 24). |
| 32 | pass | Both coins `data-medallion="ready"`, canvases 250 / 198 px backing; no `-320` request after rank changes. The new `sizes` value is accepted. A cold-cache load at 768 was not observed. |
| 33 | not checked by me | The coordinator reports stylelint, eslint and 229 tests passing. Budgets need a build, which I may not make. |
| 34 | pass in Chromium | Rounded corners clip cleanly while tilted (×5 corner view). Safari not checked. |

Deviations 1 (edge scale) and 4 (`--z-under`, `--radius-plate`) are accepted; deviation 1's values change in required change 2.

### 3. Required changes

Values 1–9 were checked together in the browser. All colours stay on existing tokens.

1. **Pose and lens** (`home.css`). Rest `--fx: calc(-0.8 * var(--inline-direction))` (keep `--fy: 0.5`); `.home-float-bob { perspective: calc(var(--pair) * 2); }`; in `.home-float` change `-6deg` to `-8deg` and `8deg` to `10deg`. Rest becomes rotateY(−8°) rotateX(−4°).

2. **Edge.** `.home-float-edge { transform: translateZ(calc(var(--pair) * -0.06)) scale(1.03); background: linear-gradient(45deg, var(--surface-sunken) 20%, var(--line) 60%, var(--line-control)); }`

3. **Disc size compensation.** Now: `translateZ(var(--z-now)) scale(0.9708)`. Goal: `translateZ(var(--z-goal)) scale(0.95)`. Criterion 7 is relaxed to ±5 %.

4. **Lit chamfer.** `.home-portal { box-shadow: calc(1px * var(--inline-direction)) -1px 0 0 color-mix(in srgb, var(--text) 34%, transparent); }` (the forced-colours rule already removes box shadows).

5. **Pool.** `.home-float-pool { inset: -26%; background: radial-gradient(closest-side, color-mix(in srgb, var(--surface-3) 90%, transparent), color-mix(in srgb, var(--surface-3) 62%, transparent) 60%, color-mix(in srgb, var(--surface-3) 22%, transparent) 82%, transparent); }`

6. **Floor shadow.** `.home-float-shadow { inset: 6%; background: color-mix(in srgb, var(--surface-sunken) 92%, transparent); box-shadow: 0 0 calc(var(--pair) * 0.12) calc(var(--pair) * 0.03) color-mix(in srgb, var(--surface-sunken) 92%, transparent); translate: calc(var(--pair) * -0.07 * var(--inline-direction)) calc(var(--pair) * 0.13); }`

7. **Disc shadows cast down-left.** `.home-float-shade { background: radial-gradient(circle calc(var(--pair) * 0.17) at 18.33% 83.67%, color-mix(in srgb, var(--surface-sunken) 80%, transparent) 55%, transparent), radial-gradient(circle calc(var(--pair) * 0.21) at 66.33% 35.67%, color-mix(in srgb, var(--surface-sunken) 80%, transparent) 55%, transparent); }`

8. **Corner light.** Add to `.home-float-reveal`, keeping its inset shadow: `background: linear-gradient(225deg, color-mix(in srgb, var(--text) 14%, transparent), transparent 34%);`

9. **Glare becomes a sheen band.** `.home-float-glare { inset: 0 -50%; background: linear-gradient(115deg, transparent 38%, color-mix(in srgb, var(--text) 11%, transparent) 46%, color-mix(in srgb, var(--text) 28%, transparent) 50%, color-mix(in srgb, var(--text) 11%, transparent) 54%, transparent 62%); translate: calc((-1 * var(--inline-direction) - var(--fx) * 14) * 1%) 0; opacity: calc(0.85 + 0.15 * var(--fx) * var(--inline-direction) - 0.15 * var(--fy)); }` and add `.home-float-glare` to the `:dir(rtl) { scale: -1 1 }` list in `app/i18n/locale-scripts.css` (the band's angle must mirror; its translate already uses the direction variable).

10. **Sweep.** Gradient: `linear-gradient(45deg, transparent 45%, color-mix(in srgb, var(--text) 16%, transparent) 48.5%, color-mix(in srgb, var(--text) 42%, transparent) 50%, color-mix(in srgb, var(--text) 16%, transparent) 51.5%, transparent 55%)`. In `usePlateNod`: `duration: 700`, `easing: "cubic-bezier(0.45, 0, 0.55, 1)"`, opacity keyframes 0 → 1 at offset 0.2 → 1 at 0.8 → 0 at 1. Scrubbed at 300 ms and 450 ms this is a clear glint crossing under the discs.

11. **Below 1024 px.** `--pair: min(208px, 47vw)` in the base rule and `--pair: 208px` at 768–1023; add `margin-block-end: calc(var(--pair) * 0.15)` to `.home-pair` below 1024 (at 768 it replaces `margin-block: 0`'s end value). Result at 768: plate [521, 568.9, 208, 208], picture box 209.9 × 215 ≈ 45 K px² (smaller than the h1), 47 px clear above the next band, hero height unchanged (759.1). At 390: 183.3 px plate as now, 43 px clear, the shadow ends inside the hero.

12. **Print.** Change the print selector to `.home-pair [class^="home-float-"]:not(.home-float-bob)` (keeping `.home-portal` hidden and `transform: none`), so the discs and stroke print as on main.

After these: update any test that asserts the old values, re-run stylelint, eslint, the home / design-rule / motion-guard / medallion tests and the home budgets, and send it back for round 2.

### 4. Optional suggestions

- Optional: `--depth: calc(var(--pair) * 0.0217)` so the picture's counter-shift matches the 10° range. Looked fine at rest; the extremes were not checked.
- Optional: on phones the floor shadow's straight left edge is slightly visible; `box-shadow: 0 0 calc(var(--pair) * 0.16) calc(var(--pair) * 0.05) …` with `inset: 10%` below 768 softens it. No visible difference at 1440.
- Optional: start the breath after the 600 ms return rather than with it.

### 5. Not covered in round 1

Motion watched in real time; LCP measurement; forced colours and print in a browser; Safari and Firefox; a real touch device and the 1180 × 820 touch emulation; real `/ar` and the other languages (RTL was emulated on the English page); every width between the five tested; tests and budgets (not run by the reviewer).

## Round 2 (5 December 2026)

**Verdict: PASS, with one required value change (R1) before it is committed.** R1 is a phone size only; I tried it in the browser and it does not need another design round.

All twelve round 1 changes are in the real build and match the values asked for (read in `home.css`, `hero-ladder.tsx` and `locale-scripts.css`, and measured in the browser). The plate now reads as a physical object: a tilted glass slab with a visible side, a lit top and end chamfer, a sheen band across the glass, discs that cast shadows down and toward the start, a ground shadow and a pool of light. It is recognisably Playora (portal picture, jade stroke, rank discs) and is not a card. I would sign it off.

### How this was checked, and its limit

Same as round 1: `show_pane` answered that the session is not open in any window, and frame callbacks ran at about one per second (27 frames in 4 s). **Motion was scrubbed and read, not watched.** Two things were better this time: largest-contentful-paint entries were emitted on some loads, and real pointer moves were sent with the browser's hover tool.

### Criteria that changed

| # | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| 6 | fail | **pass** | 1440, native-size capture: the side shows about 8–10 px on the end edge and a sliver on top; the ground shadow shows below and toward the start; the pool is visible around the plate. Rest transform is rotateX(−4°) rotateY(−8°). |
| 7 | pass (±5 %) | pass | Goal 166.6 × 167.1 (+4.1 %), Now 122 × 126.4 (−4.7 %) at 1440; 124.9 × 125.3 and 91.5 × 94.8 at 1100. |
| 10 | pass | pass | With `--depth` at 0.0217 the picture travels ±10.4 px at 480 against a 19.2 px margin; no picture edge at (1, −1) or (−1, 1). |
| 12 | pass | pass | Stroke meets both rings at (1, −1) and (−1, 1) under the new ±10° / ±8°. |
| 13 | fail | **pass** | The sheen band is visible at rest (opacity 0.655, translate 10.2 %), slides to −15 % at opacity 1 facing the light and to 13 % at 0.55 facing away. |
| 15, 17 | pass | pass | Real hover over the headline wrote `--fx −0.871 / --fy −0.198`; over the plate `0.210 / −0.361`; moving to the header removed both, set `data-float="rest"` and started the breath. |
| 19 | appearance fail | **pass** | Valid choice: nod `--nx −0.4` (Goal) or `0.4` (Now), one 700 ms sweep with the asked easing and keyframes. Scrubbed to 300 ms it is a clear glint crossing under the discs; at 450 ms it has moved on toward Goal. |
| 20 | pass | pass | Invalid choice: nod, no sweep animation. |
| 24 | pass with changes | **pass** | 768 × 1024: plate [521, 568.9, 208, 208], 47 px clear above the next band, shadow inside the hero, hero 759.1 tall (759.9 before), button at y 662.5. LCP entry: H1, size 56,925; the picture's clipped box is 209.9 × 215 ≈ 45,100. |
| 25 | pass | pass, see R1 | 390 × 844: plate 183.3 at [103.4, 633.9], 43 px clear, hero 803.7 tall (+11.5), everything above the plate identical to main. |
| 26 | pass | pass | 320: `scrollWidth` 320, plate 150.4. |
| 27 | pass (emulated) | pass (emulated) | RTL emulated as before: plate at x 64, rotateY mirrored, chamfer on the top and left (`-1px -1px`), sheen `scale: -1 1` with translate −10.2 %, sweep keyframes `30% 30%` → `-30% -30%`; at 300 ms the glint runs from Now (bottom right) toward Goal (top left). No sideways scroll. |
| 28 | pass | pass | Reduced motion: no `--fx` on a pointer move, no `--nx` on a choice, 0 animations, 0 canvases, rest pose kept. |
| 29 | fail (print) | **pass (emulated)** | The page's print rules were copied into a plain style element (not real print media): the portal, pool, shadow and edge are gone; the two discs and the stroke remain, flat. Forced colours was read from the CSS only: the rules are right, and the new chamfer is a box shadow, which that mode removes by itself. |
| 31 | not checked | **pass at 768 and 1440; too close at 390, see R1** | 1440: H1, 261,480. 768: H1, 56,925. 390: H1, 35,046, with the picture's clipped box at 35,042. Layout shift at 1440: 0.01 + 0.0104 + 0.001, all from header, nav, headline and ladder text while dev fonts load; none from the plate. |
| 32 | pass | pass | After Master, Mythical Glory and Mythic: both coins `ready`, no `-320` request, 4 stroke pieces, no console errors. |
| 9 | pass | pass | No sideways scroll at 320, 360, 390, 412, 430, 480, 600, 700, 768, 1024, 1100, 1280, 1440 and 1920. |

Unchanged and still not checked: 16 (smoothness watched), 23 (real touch; the 1180 × 820 touch emulation), 30 (paint recording), 33 (tests and budgets, run by the coordinator only), 34 in Safari.

### Required change

**R1. Phone size.** In `.home-pair` change `--pair: min(208px, 47vw)` to `--pair: min(188px, max(144px, 43vw))` (the 768 rule keeps `208px`), and correct the comment above it.

Why: on main there is no picture below 1024, so the h1 is always the largest paint there. With the plate, the picture's painted box and the English h1 are within 2–4 % of each other from 390 to 600 px wide, and at 390 the one measured entry had the h1 ahead by 4 px² (35,046 against 35,042). Criterion 31 says to reduce the phone size when that happens.

| Width | h1 text | Picture now | Picture with R1 |
|---|---|---|---|
| 320 | 36,552 | 23,592 | about 21,600 (144 px) |
| 360 | 36,552 | 29,858 | about 25,000 |
| 390 | 36,552 (35,046 as LCP) | 35,042 | 29,322 (measured, 167.7 px plate) |
| 412 | 42,225 | 39,106 | about 32,800 |
| 430 | 43,328 | 42,598 | about 35,700 |
| 480 | 46,679 | 45,124 | about 36,900 (188 px) |
| 600 | 46,985 | 45,124 | about 36,900 |
| 700 | 53,105 | 45,124 | about 36,900 |

Areas are px²; the h1 column is the text's own rectangle, which matched the browser's LCP size to within 4 %. With R1 the picture is at least 16 % smaller than the English h1 at every width. Tried at 390 by injection: the plate is 167.7 px, still reads as the same object, 41 px clear above the next band.

After R1, confirm in the build that the LCP element is the h1 at 390 × 844 and 430 × 932 in English, and re-run the checks.

### Answers to the coordinator

- The softer phone floor shadow: not required. At 390 and 768 the shadow reads as a shadow.
- Delaying the breath until after the return: not required.
- `--depth` 0.0217: accepted (see 10).

### Optional

- Optional: the other six languages could not be loaded on the dev server. A short headline (Japanese, Chinese) may be smaller than the picture on phones even with R1. If the owner wants the h1 to be the largest paint there too, measure on a build and reduce `43vw` further, not below 144 px; otherwise record it in DESIGN.md §15.10 beside the existing desktop note.

### Not covered in round 2

Motion watched in real time (scrubbed and read instead); real print media and real forced colours; Safari and Firefox; a real touch device and the 1180 × 820 touch emulation; real `/ar` and the other languages; a paint or frame recording; tests and budgets (not run by the reviewer).

## After round 2 (coordinator, 5 December 2026)

- **R1 applied:** `.home-pair` is `--pair: min(188px, max(144px, 43vw))`; the 768 rule keeps 208 px.
- **Moved, not changed:** the right-to-left mirror of the light layers and the `--z-under` value were first written in `locale-scripts.css` and `tokens.css`, which put the shared stylesheet one byte over its 9 KiB limit (9,217 of 9,216). Both now live in `home.css`; the two shared files are as on `main`.
- **Headless Chromium (Playwright, development server), after R1:** the largest contentful paint is the h1 at 320, 390, 430, 768, 1024, 1280, 1440 and 1920 (390 × 844: 36,803; 430 × 932: 43,524). No sideways scroll and no console errors at any of them. Layout shift is the web font's swap, as on `main`: equal at 768 and 1440, 0.09 against 0.07 at 390, because the plate now moves with the picker.
- **Behaviour, same run:** the pointer follow, the return to rest with one breath, the nod and one sweep on a valid choice, nothing left running when idle except the header's own animation, no hit inside the pair, a touch pointer ignored, reduced motion still with no coins, forced colours and print flat, and the posed plate in the markup with JavaScript off.
- **Not run:** the `tests/e2e` journeys (they need the database fixture), Safari, Firefox, a real touch device, the other six languages.

## Owner feedback after the first commit (5 December 2026)

The owner looked at the preview and said: "the reaction to hover is too much and also make it that hover on it do the reaction, currently wherever the mouse is that will reaction".

- **Only the plate reacts.** The hero is still listened to (the pair takes no pointer events), but the hook now tests the pointer against the plate's footprint and writes `--px`/`--py` (-1…1 across the plate). A pointer anywhere else leaves the CSS pose.
- **Gentler.** `--fx` and `--fy` are the resting pose plus 0.3 of `--px`/`--py`: at most 3° about Y and 2.4° about X from rest (it was up to 18° and 12° of travel). The picture's shift and the sheen follow by the same 0.3.
- **No breath on leaving.** The one breath plays on load only.
- Measured in headless Chromium at 1440 × 900: over the headline rotateY 8° rotateX 4° (rest, nothing written); plate centre the same; top-right corner 5.18° and 1.74°; bottom-left 10.82° and 6.26°; off the plate back to rest with `data-float="rest"`. The nod and the sweep on a chosen rank are unchanged.
- This supersedes proposal criteria 15 to 17 and 22's "on return". The design agent has not reviewed it.

The owner then said: "why it is not strait? it is Crooked", and, on seeing it square, "ok it can be crooked but a little not too much".

- **A small resting tilt.** `--fx` is `-0.3 × direction + 0.3 × --px` and `--fy` is `0.2 + 0.3 × --py`: the plate rests at 3° about Y and 1.6° about X (it was 8° and 4°), and a pointer over it leans it by at most 3° and 2.4° from there. The ground shadow, the pool, the sheen and the discs' shadows are unchanged.
- This supersedes the pose in proposal criteria 4 and 6. The design agent has not reviewed it.
