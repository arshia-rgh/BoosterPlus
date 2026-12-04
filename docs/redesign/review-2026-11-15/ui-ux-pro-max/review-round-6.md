# ui-ux-pro-max: review round 6 (build 8.1, 20 November 2026)

Scope: `implementation/round-brief-6.md`, covering:
- BT-03 `?step=` (last chance);
- BT-04 round 3;
- BT-05 round 2 (hero C, the font, assets 1, 8 and 9);
- BT-06 round 1 (games directory, game hub, boosting list, with assets 1, 2, 3 and 7);
- B's three open points.

This is a read-only review on `uxpro.localhost:5301`, signed in again where a step needed it.

Evidence is in `review-round-6/`, with the raw numbers in `r6.json` and `r6b.json` and the scripts in `review-round-6/scripts/`.

**Evidence labels**
- **Static tier (headless):** plain headless Chromium (Playwright 1.63).
- **Headless GPU (checks passed):** the directory, hub and boosting runs, which counted `getContext("webgl*")` calls.

**Coverage**
- **Viewports:** 1440×900 at 1× and 2×, 1024×768, 768×1024 and 390×844 at DPR 2–3. I added 1280×800 and 360×740 for the hero.
- **Keyboard:** Tab through the hero, hub and boosting list; Enter on a service row; Escape on the Games menu.
- **Reduced motion:** `reducedMotion: "reduce"` on `/`, the hub and the boosting list. No animation longer than 1 ms ran on any of them.

**Owner decisions respected (not failed):**
- The Games menu keeps its 64 × 64 game art; it shows the asset 3 crop (`games-menu-1440.png`).
- `/catalog-assets/` package art is ignored.
- Retired pictures stay in the public folders.

## Verdicts

| Batch | Item | Verdict |
|---|---|---|
| BT-03 | `?step=` around the review dialog (last chance) | **PASS** |
| BT-04 r3 | Details bar shows the old price or "Updating…", never "No estimate yet" | **PASS** |
| BT-05 r2 | Hero C, "Build this climb" in the first screen | **PASS** |
| BT-05 r2 | R-035 home loads only the Geist Mono subset | **PASS** |
| BT-05 r2 | Asset 1 on home (128 at 1×, 256 from 1.5×) | **PASS** |
| BT-05 r2 | Asset 8 share image and `twitter:card` | **PASS** (source and file; tags not observable here, see §2.4) |
| BT-05 r2 | Asset 9 app icons | **PASS** |
| BT-05 r2 | A's money check, featured prices as slots | **PASS** (hooks present; A's logs) |
| BT-05 r2 | Hand-off from hero C keeps PR-3's visible goal 0 | **FAIL** (F-1) |
| BT-06 | R-037 games directory | **PASS**, except F-2 |
| BT-06 | R-037: `/games` loads the full Geist Mono ASCII file | **FAIL** (F-2) |
| BT-06 | R-038 header plus game bar, one underline | **PASS** on section pages. **FAIL** on the hub (F-3) |
| BT-06 | R-039 hub | **PASS** |
| BT-06 | R-040 boosting list | **PASS** |
| BT-06 | R-035 featured offers on the hub and the boosting list | **FAIL** (F-4) |
| BT-06 | Asset 3 thumbnail | **PASS** |
| BT-06 | Asset 2 shop items | **PASS** |
| BT-06 | Asset 7 Accounts card | **PASS** |
| BT-06 | Asset 1 on the boosting band and hub row | **PASS** |
| BT-06 | No 3D anywhere (A) | **PASS** |
| BT-06 | CLS | **PASS** |
| Open point | Phone rank strip in the boosting band | **No strip**; keep text plus the action |
| Open point | Fixed 24 px game name | **Fixed, not fluid** (24/30, or the scale's nearest fixed step) |
| Open point | Signed-in header chips on public pages | **Reserve the slots, as on workspace pages**; not blocking |

## 1. BT-03 `?step=` (last chance): PASS

At 1440 and 390, signed in, with the same result at both widths (`r6.json` → `stepUrl`):

| Path | Address | Dialog | Notes |
|---|---|---|---|
| Load → Continue | `details` | — | |
| Review order | `review` | open, focus on its h2 | |
| Back | `details` | closed | |
| **Forward (threejs's case)** | `review` | **open, focus on its h2** | one fresh `validate` |
| Back, Forward (second round) | `details`, then `review` | closed, then open | one more `validate` |
| Escape | `details` | closed | |
| Forward after Escape | `review` | open | |
| Review order while already on `review` | `review` | open | no extra history entry (`history.length` stays 5) |
| Back, set "Mars/Olympus", **Forward with failing answers** | `details` | closed | "Your timezone: Choose a time zone from the list." named; Forward again stays on `details` |
| Back to Goal, Forward | no param, then `details` | — | |
| Reload on `review` | no param | — | Goal with "Check your restored choices…" |
| Old `?step=review` or `?step=details` link | no param | — | Goal with the note; Back stays on Goal |

The address and the screen never disagree on any path.

**N-1.** After Forward with failing answers, the replaced entry leaves two Details entries in a row. The next Back stays on Details and looks like it did nothing; a second Back reaches Goal. This is B's stated design ("the one behind is the Details entry"). It costs one extra Back in a rare path and never shows a wrong step, so it is not a FAIL.

## 2. BT-04 round 3 and BT-05 round 2

### 2.1 BT-04 Details bar while updating: PASS
I delayed the estimate by 2 s and chose "Exactly 100%" on Details (`r6.json` → `detailsBar`).
- At 390, 768 and 1024 the bar went "USD 16.30" → "Updating…" with `data-updating` → the new figure. It never read "No estimate yet".
- The bar stayed 64 px, and the card 350 / 350 / 444 px.
- At 1440 there is no bar, and the card stays 452 px.
- The only animation running was the 140 ms `background-color` transition on the "Review order" button (`r6b.json` → `updAnim`). None was on a figure.
- Screenshot: `details-bar-updating-390.png`.

### 2.2 Hero C: PASS
`r6.json` → `hero`; `home-top-*.png`.

| Viewport | "Build this climb" ends at | Screen height | In the first screen |
|---|---|---|---|
| 1440 × 900 | 837 | 900 | yes |
| 1280 × 800 | 794 | 800 | yes |
| **1024 × 768** | **758** | 768 | yes |
| 768 × 1024 | 623 | 1024 | yes |
| **390 × 844** | **610** | 844 | yes |
| 360 × 740 | 610 | 740 | yes |

- **Nothing priced in the hero:** 0 spinbuttons, 0 stepper buttons, 0 `data-money-*` elements, no USD text, 0 POSTs.
- **Example label:** "Example climb. Pick your own ranks."
- **CLS and LCP:** CLS 0, and the LCP is the h1 (32–40 ms).

### 2.3 R-035 and asset 1 on home: PASS
- **Fonts:** `/` requests only `playora-sans-latin` and `geist-mono-subset` at every width. The featured line is set in Playora Sans with `tabular-nums`, and only the figures ("7", "2") are mono spans.
- **Emblems:** every `RankEmblem` is a `<picture>` with an AVIF source "ranks-128-v2.avif 1x, ranks-256-v2.avif 2x". The browser picked the 128 sheet at 1× and the 256 sheet at 2× and 3×. Only one sheet is requested per page.

### 2.4 Assets 8 and 9: PASS
- **Asset 8.** `/brand/playora-share-v2.jpg` serves 200, `image/jpeg`, 1200 × 630, 109 KB. `brand/share.ts` emits `og:image` (v2), its type, width, height and alt, and `twitter:card` = `summary_large_image`.
  - **Limit:** the tags are emitted only when an `https` public origin is configured (`publicOrigin()`). The review server is plain `http://uxpro.localhost`, so its HTML has no `og:` or `twitter:` tags on any route. I could not see the rendered tags, only the source and the file. Please check them once on a build served with its `https` origin.
- **Asset 9.**
  - **Head links:** `apple-touch-icon` 180 × 180 and `rel=manifest` → `/site.webmanifest` (200, `application/manifest+json`).
  - **Manifest:** `display: browser` and `theme_color` `#06110D`. Its three icons match their declared sizes: `icon-192` (any), `icon-maskable-192` and `icon-maskable-512` (maskable).
  - **Unchanged:** the favicons (96 px PNG and ICO).

### 2.5 A's money check: PASS
- All three `p.home-offer-price` carry `data-money-slot` and `data-money-card` at every width, and the hero has none.
- A's logs (`BT-06-A.md`, "Featured hooks and the final build") show:
  - the real build 8.1 passes, with 0 changed frames on 3 featured slots at three viewports and on the configurator;
  - the `featured`, `first` and `change` count-up injections fail as intended.
- I did not re-run A's script.

### 2.6 F-1 (P2): after "Build this climb", Goal stars arrive empty instead of PR-3's visible 0

- **Repro:** 1440×900 or 390×844, `/`, press "Build this climb" without changing anything.
- **What you see:** the configurator opens on Goal with "We filled in the example climb, Epic V to Legend V." Both star fields are empty: "Current stars (0–5)" = "" and "Goal stars (0–5)" = "". The goal reads "Legend V", not "Legend V ★0".
- **What a fresh configurator does:** with the same ranks picked by hand, Goal stars show "0" (`r6b.json` → `handoffStars`).
- **Why it matters:** PR-3 says goal stars show a visible 0 by default. Here the visitor has to fill a second field that should already be set, and the hand-off path behaves differently from the page it lands on.
- **Screenshot:** `handoff-1440.png`.
- **Fix:** when `climb-choice.ts` applies the pair, set the goal stars to the goal rank's range minimum (0), exactly as a fresh pick does. Leave current stars empty (PR-3).

## 3. BT-06 round 1

### 3.1 R-037 games directory: PASS, except F-2
Screenshots: `games-1440.png`, `games-390.png`.
- **Row:** the live game is one full-width link (1312 / 960 / 720 / 358 px wide), with no inner links.
- **Contents:**
  - the asset 3 thumbnail, 160 × 90 (112 × 63 on phones, from the 320 × 180 file at 2×), `alt=""`;
  - the name;
  - the services, "Boosting Shop 10+ items Accounts News";
  - "Open →".
- **Height:** 132 px from 768 up (≥ 120) and 232 px at 390.
- **Coming later:** a plain list of the five coming games. There is no "Get notified", correctly, since no alert feature exists.
- **Runtime:** no canvas, 0 WebGL contexts, no scene requests. CLS 0.0002–0.0004, from one tiny shift.

### F-2 (P2): `/games` loads the full Geist Mono ASCII file

- **Repro:** 1440, cold `/games`.
- **What you see:** the page requests `geist-mono-ascii-*.woff2` as well as the subset, because "10+ items" is set in Geist Mono, letters included.
- **Why it fails:** this is the defect fixed on home in round 5. The full printable-ASCII file belongs only on pages that reveal protected values or recovery codes. The hub, boosting list and shop load only Playora Sans (`r6c` output in this file's scripts).
- **Fix:** as on home, put only the figure in a `.mono` span (`<span class="mono">10+</span> items`), with the label in Playora Sans and `tabular-nums`.

### 3.2 R-038 header and game bar
- **PASS on the section pages.** On the boosting list, shop and configurator at ≥ 1024:
  - the header holds the logo, "Games ▾", Help and Sign in;
  - the game bar holds Mobile Legends, Boosting, Shop, Accounts, News and Reviews;
  - only the current section is underlined (`boosting-1440.png`, `shop-1440.png`, `handoff-1440.png`).

### F-3 (P2): the game hub has no game bar
- **Repro:** 1440 or 1024, `/games/mobile-legends`.
- **What you see:** the header only (logo, "Games ▾" underlined, Help, Sign in) and no game bar (`hub-1440.png`).
- **The section pages are different.** Moving hub → Boosting makes the bar appear, and going back makes it vanish. The underline jumps from the header's "Games" to the bar's "Boosting".
- **Reviews can't be reached.** The hub's service rows cover Boosting, Shop, Accounts and News, so the game's **Reviews** section can't be reached from the hub at all: not from the bar, the rows or the footer.
- **Why it fails:** the agreed check is "on every `/games/:slug/*` route at ≥ 1024 there is one header plus one game bar".
- **Fix:** render the same game bar on the hub, with "Mobile Legends" as the current item. On the hub the header's "Games" should then not carry the underline.

### 3.3 R-039 hub: PASS
Screenshots: `hub-*.png`.
- **No painting:** no `<canvas>` and 0 WebGL contexts. The only pictures are the asset 3 thumbnail (160 × 90 above the h1, 112 × 63 on phones) and the Epic → Legend emblem pair on the Boosting row.
- **Service rows:** four whole-row links with no inner links, so there are exactly 4 Tab stops. Enter on Boosting opens `/games/mobile-legends/boosting`.
- **No extra entry points:** no "Explore" and no "Plan a climb".
- **Runtime:** CLS 0 with no entry at all four widths. The LCP is the h1 (the Boosting row's line at 390).
- **Placement:** the spec says a thumbnail "beside the game name"; it sits above it. That reads fine and I don't fail it.

### 3.4 R-040 boosting list: PASS
Screenshots: `boosting-*.png`, `boosting-band-390.png`.
- **No aside.**
- **Band:** a full-width "Custom boost" band with "Pick your current and target rank. See an estimate as you choose."
  - At ≥ 768 it holds the read-only ladder: ten neutral stops with no ring or fill (fill `visibility: hidden`), no focusable control and no endpoint.
  - Its one primary is "Build a custom boost", which opens `/boosting/custom`.
  - At 390 the band is text plus the action.
- **Grid:** 3 columns at 1440 and 1024, 2 at 768, 1 at 390 (measured from card positions).
- **Package cards:** each is one link with one Tab stop. A card holds:
  - its 2D rank pair;
  - three facts (climb with stars, play mode, win rate);
  - the champagne catalog price;
  - "Estimated …h".
- **No package art:** no `/catalog-assets/` request.
- **N-2.** The read-only ladder exposes its ten rank names to screen readers with no role or label. Either give it `role="img"` with the label "Rank ladder, Warrior to Mythical Immortal", or `aria-hidden="true"`, since the action names the task.

### F-4 (P2): featured offers on the hub and the boosting list still have the "Featured" chip and the disclaimer on every card (R-035)
- **Repro:** 1440, `/games/mobile-legends` ("Featured offers") and `/games/mobile-legends/boosting` ("Boosting highlights").
- **What you see:** every card carries a "Featured" chip and its own "Not reserved. Price and availability are confirmed when you continue." (`hub-1440.png`, `boosting-1440.png`).
- **Why it fails:** R-035's "Where" names `/` **and the hub**. Home now has no chip and one disclaimer under the row, so the same offers look different on the two pages.
- **Fix:** use the home featured component on the hub and the boosting list: no chip, the disclaimer once under the row, figures in mono spans and the price as a money slot.

### 3.5 Assets on BT-06 pages: PASS
- **Asset 3:**
  - 160 × 90 on `/games` and the hub (112 × 63 on phones);
  - 64 × 64 in the Games menu (owner);
  - 2× served from the 320 × 180 file;
  - decorative `alt=""`, beside text that names the game.
- **Asset 2:**
  - the Weekly Diamond Pass card shows its picture;
  - diamond packs keep the typed amount ("55 Diamonds"), as R-066 wants;
  - pictures are decorative, so a missing one leaves the typed card (`shop-1440.png`).
- **Asset 7:**
  - the home Accounts row has the 96 × 72 picture, `alt=""`;
  - with the file blocked, the slot is removed and the row stays text-only with no broken glyph (`home-accounts-ok-1440.png`, `home-accounts-failed-1440.png`).
- **Asset 1:** the band and the hub's Boosting row use the 128 sheet at 1× and the 256 sheet at 2×.

### 3.6 No 3D and CLS: PASS
- **No 3D:** `/games`, the hub and the boosting list create 0 WebGL contexts, show no canvas and request no scene code, at all four widths. Home showed the same in §2.2.
- **CLS:** 0 on the hub and boosting list, 0 on `/`, and ≤ 0.0004 on `/games`.
- I did not measure transfer; B's 1.66 MB → 577 KB for the hub's first load is consistent with the page having no scene bytes.

## 4. B's open points: my positions

1. **Compact rank strip in the boosting band on phones: no.**
   - At 358 px, ten emblems get about 35 px each, and the stops would have to drop their names (or wrap them to two lines). That makes the strip illegible decoration.
   - The package cards directly below already show real rank pairs at legible size.
   - The band's job on a phone is to route to the configurator, where the phone From/To rows exist. Keep text plus "Build a custom boost", which is what build 8.1 does.
2. **Fixed 24 px game name: fixed, not fluid.**
   - The name in a directory row is a list label, not a page heading. "Games" is the h1.
   - A fluid 24 → 32 px name makes the rows grow with the viewport (132 px instead of 120), and on wide screens it competes with the h1.
   - Use 24/30 at every width. If the type scale has no 24 px step, use its nearest fixed step rather than the fluid h2 token, and keep the scale at eight sizes.
3. **Signed-in header chips on public pages: reserve their slots, as on workspace pages.**
   - Signed in as `maya` with a slow scenario, `/` and the hub shift 0.0007–0.003, always `header-actions` (`r6.json` → `chips`). That is under 0.05, but it is the one remaining shift on these pages.
   - Fix: apply BT-02's reservation (outline and avatar placeholders at the loaded widths) whenever the session cookie says a session may exist, so a signed-out visitor still sees the plain header.
   - Not blocking; take it with the next header pass.

## 5. One line per item

- BT-03 `?step=` (last chance): PASS. Forward into review reopens the dialog with focus; failing answers on Forward stay on `details` with the issue named; reload and old links land on Goal.
- BT-04 r3 Details bar: PASS. "Updating…" with `data-updating`, never "No estimate yet"; 64 px throughout.
- BT-05 hero C: PASS. "Build this climb" ends at 837 / 758 / 610 inside 900 / 768 / 844; no steppers, price or money hooks.
- BT-05 R-035 font on home: PASS. Only the subset loads.
- BT-05 asset 1: PASS. 128 at 1×, 256 at 2× and 3×.
- BT-05 asset 8: PASS on source and file (1200 × 630, 109 KB); the tags need an `https` origin to render, so check once on such a build.
- BT-05 asset 9: PASS. Touch icon and manifest with three correctly sized icons.
- BT-05 money hooks: PASS.
- BT-05 F-1: FAIL (P2). The hand-off leaves Goal stars empty instead of PR-3's visible 0.
- BT-06 R-037: PASS except F-2. Full-width 132 px rows, 160 × 90 thumbnail, plain coming list.
- BT-06 F-2: FAIL (P2). `/games` loads `geist-mono-ascii` for "10+ items"; set only "10+" in mono.
- BT-06 R-038: PASS on section pages. F-3 FAIL (P2): the hub has no game bar, so the underline jumps and Reviews can't be reached.
- BT-06 R-039: PASS. No painting; 4 whole-row links; Enter opens.
- BT-06 R-040: PASS. No aside, read-only band ladder, 3/3/2/1 grid, whole-card packages. N-2: label or hide the band ladder.
- BT-06 F-4: FAIL (P2). Hub and boosting-list featured cards keep the "Featured" chip and a disclaimer per card (R-035 covers the hub).
- BT-06 assets 1, 2, 3 and 7: PASS, including the text-only fallback.
- BT-06 no 3D and CLS: PASS.
- Open point, phone strip: no strip.
- Open point, game name: fixed 24/30, not fluid.
- Open point, signed-in chips: reserve the slots as on workspace pages; not blocking.

## Addendum (20 November 2026): hub thumbnail placement

**AGREE beside (from 768), above on phones.** It matches the spec's "beside the game name" and the `/games` row, where the same thumbnail already sits beside the name. It also saves about 100 px of height, so the service rows rise in the first screen. Keep it at 160 × 90 and align its top with the top of the h1's capital letters (not the line box), so the 88 px title doesn't float below the picture.
