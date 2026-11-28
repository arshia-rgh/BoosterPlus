# Release prep step 2 · A: rank-goal and mlbb-catalog e2e specs

Build 31 source, 27 November.

**Changed:**
- the two specs, `frontend/tests/e2e/rank-goal.spec.ts` and `frontend/tests/e2e/mlbb-catalog.spec.ts`;
- after the coordinator's D10 ruling, the D10 fix in `app/catalog/rank-ladder.tsx`, `rank-ladder.css` and `rank-ladder.test.tsx` (see the end).

No fixture or shared helper changed. Nothing is committed.

## How it ran

- **Config:** A's private config, `e2e/playwright.a.config.mjs` in the session scratchpad. It is the repository config, with Playwright's webServer moved to 4175 so B's 4173 stays free. The same two workers, no retries, Chromium, desktop and mobile projects.
- **Fixtures:** both specs start their own Vite fixtures (`live-estimate`, `mlbb-catalog`) on random ports and mock the API in the page. No 8150/8151 fixture is needed.
- **Evidence:** the before and after runs are in `e2e/before.json` and `e2e/after.json`, with the intermediate logs as `run1`–`run4`.

## Counts

| Spec | Before | After |
| --- | --- | --- |
| `rank-goal.spec.ts` | 2 of 52 pass (40 failed, 10 timed out). The 2 passes are "unavailable service…", which passed without checking anything: it looped over rank radio groups that no longer exist. | 58 of 60 before the D10 fix, one failure per project. **60 of 60 with it.** |
| `mlbb-catalog.spec.ts` | 6 of 12 pass. The 6 "linked choices" cases timed out. | **12 of 12 pass** |
| Total | 8 of 64 | **72 of 72** with the D10 fix (`e2e/after-d10.json`) |

`rank-goal` has 4 more cases per project than before:
- the invalid goal now runs at 390 and 1280 (it was 390 only);
- a new D14/D15 test runs at 390 and 1280;
- the unavailable-service case now runs at 390 and 1280 (it was 390 only).

## rank-goal.spec.ts: case mapping (old → new)

Every case runs in both projects. Shared helpers:
- `pickRank`: from 768 the Now/Goal switch and a station on the track; below 768 the From/To row and its rank sheet, picked by click so that choosing the same family also closes the sheet.
- `climb`: the screen-reader list "Your climb" (R-049).
- `emblemCell` / `expectCell`: the shared sprite cell geometry.
- `freeBottom`: now measures the phone bar `.selection-bar` (R-061). The summary card is static below 1024; it was the old target.

| Old case | New case | Kept check | Change and the decision behind it |
| --- | --- | --- | --- |
| staff rank preview keeps full-width controls at 760 / 1051 / 1440 | staff rank preview keeps the ladder at full width at 760 / 1051 / 1440 | Full-width controls in the admin preview; no page overflow | The `.rank-picker-cards` inside `.rank-goal-controls` became the ladder: the track from 768, the From/To rows below. The picker and `.rank-ladder-controls` must span the ladder's width. Epic → Mythical Immortal is chosen and asserted through "Your climb". (R-041, D16) |
| rank cards keep exact selections and accessible layout at 320 / 390 / 640 / 760 / 768 / 1051 / 1280 / 1440 | rank ladder keeps exact selections and accessible layout at the same 8 widths | Exact selection (now Epic V ★0 → Mythical Glory ★60), decoded emblems on the chosen ends, 44 px targets, no overflow, current before goal, axe on `.guided-configuration` | **From 768:** the 10 stations sit in one row in family order, each at least 44 × 44, with the current and goal rings. This replaces the old 2- or 5-row card grids: the ladder is horizontal at every width (R-041).<br>**Below 768:** From sits over To, each row at least 44 px, plus the 12 px mini track. The sheet's columns follow D16 as amended (3 across up to ~411 px, 4 from ~412 px, 5 × 2 from ~520 px), every cell is at least 44 × 44, and every name's text is at least 4 px inside its cell (the §15.8 exception for "Mythical Glory" on a 522–575 px sheet is kept). The sheet gets its own axe scan, Escape closes it, and focus returns to the row. |
| rank family images, selection and native keyboard work | rank family emblems, selection and keyboard work on the track | Ten families in order, each on its own sprite cell; every family selectable; keyboard selection; Tab leaves the group; divisions by keyboard | `ranks-176-v1.webp` became the asset-1 sheets, `ranks-128/256-v2` in AVIF or WebP; the cell is checked by geometry and `data-rank`. Native radios became the track's listbox: one tab stop; arrows, Home and End move focus; Enter chooses; then the switch moves to Goal and announces it (D3). The division `<select>` with ArrowUp became the division stepper's "Raise current division" (R-054). |
| targets below the current rank show why they cannot be chosen | a goal below the current rank is kept, marked and fixable at 390 / 1280 | Ranks below the current one can't be picked, and the reason is shown | The per-card "Pick a rank above your current one" became R-042/R-043:<br>• the goal is kept, with the amber 45° hatch and `data-invalid` ring;<br>• one message, "Your goal must be above Mythic", with its one-press fix, "Set goal to Mythical Honor";<br>• stations below are `aria-disabled` (sheet radios are `disabled` on phones);<br>• the summary leaves the invalid goal out ("Goal rank · Not selected", "No estimate yet");<br>• Continue doesn't advance and moves focus to the message.<br>The fix makes the climb valid. |
| (new) | same-family and stars-only climbs show one line each at 390 / 1280 | – | **D14:** Epic V ★0 → Epic II ★3 gives both rings on one station, one end label and the division ticks `11110`.<br>**D15:** Mythic ★2 → Mythic ★10 gives the bar at 8/24.<br>A goal equal to the current stars is invalid: "…above Mythic, 2 stars". Phones check the From/To rows. |
| all rank cards share one decoded image without further requests at 320 / 1440 | all ladder emblems share one decoded sprite without further requests at 320 / 1440 | Selection works while the sprite is still loading; one sprite request; each emblem on its own cell; offline switching makes no new request; on the track the same elements are kept | The visible emblems are the track's ten stations at 1440, and the sheet's ten cells plus the From row at 320. Hidden lazy images are never loaded, so they aren't counted. |
| server-rendered rank cells work before hydration under production CSP at 390 / 1440 | same name | The real `RankEmblem` rendered on the server, CSP `style-src 'self'`, no inline style, every cell placed by external CSS | The CSS is now `rank-emblem.css`, where the RANKCSP237 cell rules live. The sprite is asset 1's 1280 × 128 sheet (it was 1760 × 176). |
| fixed package rank images keep their cells and responsive proportions at 390 / 1440 | package page ladder keeps its emblem cells and proportions at 390 / 1440 | The published endpoints, each emblem on its own cell, square, 10× wide, clipped; no overflow | `.fixed-ranks` with 96 px emblems became the read-only ladder (§6.11, R-063): From/To rows with the mini track, "Epic V ★0" and "Legend V ★0". Emblems are 56 px in a column of 480 px or more, otherwise 40 px. The test also asserts no listbox and no buttons, since the ladder is read-only. |
| failed emblem leaves labels, star bounds and estimates usable | same name | No emblem image after the failure, labels intact, star bounds shown, the estimate shown | Scoped to the emblems a visitor sees, the From/To rows: no `img`, the fallback glyph shows. The star labels show their bounds, "(0–5)". New: the sheet still names all ten ranks and still chooses. |
| large text and invalid stars remain visible without changing answers | same name | 200% text; "Mythical Immortal has 100 to 10000 stars."; the goal stars label in view and clear of the phone bar; the current stars kept at "3"; no overflow | "Target stars" is now "Goal stars (…)" (R-054/R-055). |
| estimate errors and manual review preserve the rank cards at 390 / 1280 | estimate errors and manual review preserve the chosen ranks at 390 / 1280 | ERROR and MANUAL coupons leave the chosen ranks unchanged | The selection is checked through "Your climb" and the current ring (track) or the From row (phones). |
| review and edit keep the same chosen rank without duplicate inputs | review and edit keep the same chosen ranks without a second ladder | Details shows no rank inputs; Edit returns the same choice | Details shows the one-line recap, "Epic V ★0 → Mythic ★0", and no ladder (R-060). Both "Edit goal" (the recap) and "Edit choices" return to the same climb, with exactly one ladder. |
| unavailable service keeps artwork and disabled selection controls | unavailable service keeps artwork and disables rank selection at 390 / 1280 | Paused: artwork shown, nothing selectable | The old test looped over radio groups that no longer exist, so it passed without checking. **390:** the From/To rows and the stars are disabled, and the emblem shows. **1280:** the Now/Goal radios and the stars are disabled, and clicking or pressing Enter on a station must not change "Your climb". **That last check fails: see the defect below.** |
| enlarged keyboard focus keeps its field label visible without manual scrolling | same name | 200% text: Tab reaches the next goal control and then the goal stars, each in view and clear of the stuck phone bar | It starts on the From row, then reaches the To row (the old "checked target card"), then the goal stars. Up to 12 Tab presses, since the division and stars buttons sit between them. |

## mlbb-catalog.spec.ts: case mapping

The two "preferences" cases (390, 1280) and the "prepared admin imports" case were already passing and are unchanged. The three "MLBB linked choices, actual stars and artwork remain usable" cases (320, 768, 1280) keep every step; three steps changed:

| Step | Old | New | Decision |
| --- | --- | --- | --- |
| Server and region | Select "Server / usual play location" = `option_13`, then assert the separate "Region" field = `option_4` | Select "Where you play" = `option_13`; assert it shows "Japan" in the "East Asia" group and that no Region field exists | **D13:** one combined question, servers grouped by region; choosing a server stores its region too. The stored region isn't visible in this fixture, and "Check selections" stays disabled until the climb is complete, so no request carries it at this point. The `regionOf` cases in `app/catalog/where-you-play.test.tsx` cover it. |
| Current rank | Check the "Mythical Glory" radio in the "Starting rank / division" group | From 768: the Now switch and the "Mythical Glory" station (ringed current). At 320: the From row, its sheet, "Mythical Glory". "Your climb" reads "Current: Mythical Glory". | R-041, D16 |
| Current stars | "Current stars (required)" | "Current stars (50–99) (required)": the range is in the label. The invalid-on-blur and valid-at-62 checks are unchanged. | R-055 |
| Packages | 4 `.package-card-media` apertures, each image decoded | 4 `.package-card.plate-card` whole-card links, each with a "→" climb label and 2 decoded rank emblems on its plate | **P-2** (one tile language) and R-040, `PackagePlate` |

## Real defect D10 (reported before any change, then fixed by A on ruling)

**A paused service's ladder track still changes answers.** `/games/mobile-legends/boosting/custom?paused=1` at 1280:
- the form's fieldset is disabled, so the Now/Goal radios, the steppers and the stars are disabled;
- the track's stations (`div role="option"`) still answer a click and Enter;
- a click on "Mythic" made the current rank Mythic, and Enter (now in Goal mode) made the goal Mythic.

Below 768 the From/To buttons are correctly disabled.

**Fix (coordinator ruling: "real defect, D10… fix approved, and you write it"):**
- **`rank-ladder.tsx`:** a `disabled` prop, plus a disabled ancestor fieldset read through `useSyncExternalStore` (a MutationObserver on `disabled`). It is checked again on every click and key.
- **While disabled:**
  - every station has `aria-disabled="true"` and `tabindex="-1"`;
  - click, Space, Enter and the fix button do nothing;
  - the Now/Goal switch, the From/To rows and the fix button are `disabled`.
- **`rank-ladder.css`:** `[data-disabled]` stations and mode options at 0.45 opacity with a not-allowed cursor, as the disabled radios in `controls.css`.
- **Unit tests** ("disabled ladder (D10)"): the prop, and a fieldset that locks and then unlocks.
- **The e2e case:** checks all 10 stations disabled and out of the tab order, opacity 0.45, and that click, Space and Enter leave the climb unchanged, with 0 estimate or validate requests.

**Results:**
- rank-goal 60/60 and mlbb-catalog 12/12;
- catalog, orders and home unit tests 826/826;
- A's private production build `manifest-b03ddda5` contains the new JS and CSS.

**Side effect:** the form also disables its fieldset while hydrating and while busy (submitting), so the ladder dims and locks briefly then, exactly as the radios already do. Recorded as D10 in `R28-B/e2e/defects.md`.

## Not covered

- WebKit, Firefox and real devices: Chromium only.
- The server rerun against the real backend, which the coordinator runs.
- The medallion coins are not tested here. These pages run without the Full-tier GPU path, so the 2D emblems show.

## D10 side effect: no dim on load (coordinator's check, 27 November)

The probe is `d10-dim-probe.mjs`. It compares A's private build with D10 (`b03ddda5`, port 5450) against build 31 (`38a9c5d0`, port 5452), with cold loads. B's Playwright suite was loading the Mac at the time.

**Fixture:** A's own fixture on 8150 failed to start (`EADDRINUSE`, kept in `d10-servers/fixture-8150.log`), because 8150 is B's fixture copy. Both of A's storefronts therefore read B's fixture. The probe aborts every non-GET request, so this was read-only, and B's server was left running.

- **Home:** the hero's ladder is in no fieldset, so D10 can never dim it.
- **Server HTML of `/boosting/custom`:** identical in both builds: `<fieldset disabled>`, with no `data-disabled` on the ladder (the store's server snapshot is false). The first paint isn't dimmed.
- **After hydration:** every frame was sampled (custom and home, 390 and 1440, CPU 1× and 4×, in both orders, 32 loads per build). **0 dimmed frames, and the minimum stop opacity is 1.**
  - On the custom page `data-disabled` is added and removed in the same task. Both mutation records arrive together, at 108–415 ms, already back to none, before any frame.
- **LCP and CLS:** CLS is 0 in every load. The LCP gaps follow load order, not build: the first build loaded is slower, and with build 31 loaded first, the D10 build is equal or faster (`d10-dim/` vs `d10-dim-b31first/`). No change from D10.

**Result: the dim never shows, so D10 stays as written.** The "lock without dim during hydration" variant isn't needed.
