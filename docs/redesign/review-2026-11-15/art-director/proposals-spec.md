# Art director proposals P-1 to P-6: implementation spec

**Author:** art director, 26 November 2026.
**Basis:**
- `review-round-22.md` §4 and `review-round-23.md`;
- the owner's decisions in `owner-decisions.md`, last section: all six proposals adopted; P-3, P-4 and P-5 as worded there; the homepage hero keeps its service links; DESIGN.md is rewritten after build 27;
- source read on build 26 (`main` working tree). Nothing here was changed.

**Rules that do not move:**
- champagne only for money;
- jade only for actions and selection;
- nothing moves near money;
- no ambient loops;
- a visible Pause for anything that moves longer than 5 s;
- no text motion and no scroll-reveal;
- h1 visible at first paint;
- every price and state comes from application data.

No proposal needs a backend, schema or API change.

**Tokens** are the shipped ones in `frontend/app/ui/tokens.css`:
- spacing: `--space-*`;
- type sizes: `--fs-*`, including the shipped `--fs-title`;
- colour: `--canvas`, `--surface-1` to `--surface-3`, `--surface-sunken`, `--line`, `--action`;
- motion: `--dur-value` 320 ms, `--dur-fill` 600 ms, `--ease-out`;
- layout: `--wrap-max` 1312 px, and `--wrap-margin` of 16, 24, 32 and 64 px at 390, 768, 1024 and 1280+.

**One new token** is needed: `--radius-portal: 28px`. The shipped `--radius-aperture` is 12 px, and the owner set 28 px for the portal.

**Grid:** "12 columns" means `grid-template-columns: repeat(12, 1fr)` inside `.wrap`, with gap `--space-6` (24 px) at ≥ 1024. One column is then about 87 px at 1440 and 61 px at 1024.

**Order of work.** P-6 first (it only changes section shells), then P-2, then P-5, P-1 and P-4 together (they share the hero), and P-3 last.

**Asset dependency (P-4 and P-5).** The approved asset-3 master (`docs/brand/playora/redesign-assets-2026-11-15/03-game-thumbnail/masters/mlbb-thumb-master.png`) is 1920 × 1080, with the Mythical Glory emblem composited in its centre at 66% of the frame height.
- **P-5** can use a 21:9 crop of it: 1920 × 823, crop y 128–951; the emblem fits and is a good centre of interest. At the 750 px banner width set in P-5 that is at least 2× on every screen, so it is full quality.
- **P-4** cannot. A centre crop carries a second Mythical Glory emblem behind the hero's coin pair, and any crop that avoids the emblem is under 650 px wide.
- **Asset request 3b, for the `assets-krea` session:** export the emblem-free edited background that already exists (Krea job `4a4b3695-…`, 2752 × 1536, recorded in the asset-3 HANDOVER step 2) as `masters/mlbb-plate-master.png`. From it, make a 1:1 crop of 1536 × 1536 centred on the middle lane, with web files at 960² and 480² (AVIF and WebP). Same encoder settings as asset 3.
- It is the same approved picture without the composited emblem. The parent should confirm with the owner that asset 3's approval covers it.
- **If it is declined or not ready,** P-4 waits and P-1 ships without the portal. Nothing else is blocked.

---

## P-1 · The ladder as the hero

**Builder:** B, with A for the two medallion boxes.

### 1. Routes and files
- `/`
- `frontend/app/home/page.tsx`: hero section, lines 72–117.
- `frontend/app/home/hero-ladder.tsx`: add the focal pair.
- `frontend/app/home/home.css`: `.home-hero` and `.home-climb`.
- `frontend/app/catalog/rank-ladder.tsx` and `rank-ladder.css`: read only. The track and its D2 sizes are unchanged.
- `frontend/app/catalog/medallion-slot.tsx`, `medallion.tsx` and `medallion.css`: the coin boxes move from the track's two endpoints to the pair (A).

### 2. Layout
The interactive track keeps its control, D2 sizes and 84 px pitch, and stays the only input (a native radio group). What is new is a **focal pair** that mirrors the selection: the Now emblem lower left and the Goal emblem upper right, joined by a single jade stroke that rises between them. The pair is `aria-hidden`, because the track's labels already speak the state.

| Width | Composition |
|---|---|
| **1440** (≥ 1280) | Hero grid of 12 columns, `min-block-size: calc(100svh - var(--header-h))`, `align-content: center`.<br>**Columns 1–7:** h1 (`--fs-display`, 88 px, `max-inline-size: 14ch`), then the service links (kept, D4 and owner), then the actions ("Build this climb" primary, "Browse packages" link), with gap `--space-6`.<br>**Columns 8–12:** the pair in a 480 × 480 box. Now is 128 px, centred at (96, 336) in the box; Goal is 160 px, centred at (368, 128). The stroke is 2 px `--action`, drawn edge to edge between the rings, `stroke-linecap: round`. The labels "Epic V" and "Legend V" sit under each emblem in `--fs-h3`, weight 600, `--text`.<br>**Row 2, columns 1–12:** the full track as now, with "Example climb. Pick your own ranks." and the Now/Goal switch above it. |
| **1024** | The same, with columns 1–7 and 8–12. The h1 uses `--fs-display` (about 63 px). The pair box is 360 × 360, with Now at 96 and Goal at 120, at the same relative positions. |
| **768** | No pair: as shipped (h1, links, track, actions). The track is wide enough to be the picture at this size. |
| **390** | No pair: as shipped (h1, links, From/To rows, actions). |

The hero's primary action must stay inside the first screen: at 1440 × 900 "Build this climb" ends above y = 900, and at 390 × 844 it stays where it is today. Check with `getBoundingClientRect().bottom`.

### 3. States
- **No climb** (the lead game has no boost service): no pair and no track. The h1 spans columns 1–12, or the P-4 portal takes columns 8–12 on its own.
- **Example climb** (no saved choice): the pair shows the example ranks, identical to the track.
- **Invalid goal** (goal at or below now): the stroke becomes 2 px dashed `--warning`, matching the track's amber state; the Goal ring stays neutral.
- **Missing emblem art:** a neutral 2 px `--line-control` ring with the rank name. The box keeps its size.
- **Reduced motion** (device setting or the Preferences motion setting): the pair is 2D images with no canvas (R-018). Changing a value updates the pair instantly.
- **Motion on:** the stroke redraws over `--dur-value` with `--ease-out` when a value changes, as the track already does. There is no entrance motion.
- **Static tier, Light tier, Save-Data, forced colours:** 2D images. Under forced colours the rings and stroke become `CanvasText`.
- **Full tier:** the two medallion canvases render in the pair boxes (128 and 160 CSS px), loaded after `load` plus idle, never before LCP (R-018). The track's endpoints are then 2D with rings, so there are still exactly two medallions on the page.

### 4. Amendments
- **R-032**, replace the first clause: "Ladder-led hero with a focal Now → Goal pair beside the h1 at ≥ 1024 (P-1); no backdrop except the P-4 portal; …". The rest is unchanged.
- **R-018**, home: "the two medallions render in the hero's focal pair (128 and 160 px) instead of on the track's endpoints."
- **D2:** unchanged for the track. Add: "the home hero's focal pair, outside the track, is 128/160 px at ≥ 1280 and 96/120 px at 1024."
- **D10 (A to measure):** a coin at 160 CSS px needs a face of at least 320 device pixels. If an emblem face then exceeds 60 KB, or the first view exceeds 130 KB, that is an owner decision. The fallback is 2D emblems in the pair.
- **DESIGN.md:** §7.4 (home template) and §12 (responsive) for the rewrite after build 27.

### 6. Acceptance
1. At 1440 × 900 and 1024 × 768, `.home-hero` contains one `[data-hero-pair]` whose Now and Goal boxes measure 128/160 and 96/120 ± 1 px. At 768 and 390 there is none.
2. Changing the track's Now or Goal changes the pair's emblems and labels in the same frame (they are read from the same state). The pair has `aria-hidden="true"`, and the radio group is unchanged in axe.
3. At Full tier, `document.querySelectorAll("canvas.rank-medallion").length === 2`, both inside the pair. Under reduced motion it is 0.
4. "Build this climb" `.bottom` ≤ 900 at 1440 × 900. CLS on a cold load is 0.
5. `check-scene-budget.mjs --boundary` and `check-home-budget.mjs` pass with unchanged limits.

---

## P-2 · One typographic tile language

**Builder:** B.

### 1. Routes and files
| Tile | Routes | Files |
|---|---|---|
| Shop item | `/games/:slug/shop`, shop highlights | `frontend/app/shop/public.tsx` (`ShopResults`, from line 268), `frontend/app/shop/artwork.tsx` (`ShopArtwork`, `amountTile`), `frontend/app/shop/shop.css` |
| Package | `/games/:slug/boosting`, featured rows | `frontend/app/catalog/game-pages.tsx` (`Offerings`, line 424), `catalog/boosting-list.css`, `catalog/package-tile-price.tsx` |
| Account | `/games/:slug/accounts`, `/accounts` | `frontend/app/resale/market.tsx` (`account-card`, from line 197), `resale/account-presentation.css` |
| News | `/games/:slug/news`, article "More news" | `frontend/app/news/news-card.tsx`, `news/news-card.css` |
| Featured or highlight card | home, hub, boosting, shop and accounts highlights | `frontend/app/home/featured.tsx`, `catalog/featured-row.css` |
| Shared | — | `frontend/app/ui/immersive-card.css` |

### 2. Layout
Every tile is the same two-part object: a **plate** on top, then the existing copy (title, price, meta) under it. Only the plate's content changes by kind.
- **Plate box:** aspect `4 / 3` for every kind; `--surface-2` fill; radius `--radius-card` (12 px).
- **No jade rim on plates:** the rim is kept for real art through a portal (P-4, P-5 and the account-detail gallery).
- **Padding:** `--space-4`.
- **Marker:** an optional region marker top left (the shipped flag or globe, 24 px). The kind glyph sits top right: a 20 px icon from `ui/icon-names.json` in `--text-subtle`.

| Kind | Plate content | Glyph |
|---|---|---|
| Diamonds (amount items) | The amount as a numeral: Playora Sans 560, `font-stretch: 118%`, `font-variant-numeric: tabular-nums`, `font-size: clamp(2.5rem, 2rem + 2vw, 3.5rem)`, `--text`. Under it, "Diamonds" in `--fs-small` `--text-muted`. Centred. | `coins` |
| Passes, memberships | The item name in display wide, `--fs-h2`, weight 560, `font-stretch: 112%`, at most 2 lines (`text-wrap: balance`), bottom left. | `ticket` for passes, `identification-badge` for memberships |
| Bundles | Like passes. When the bundle's definition has an amount, the numeral is set above the name in `--fs-h1`. | `package` |
| Packages | The 2D emblem pair (64 px each at ≥ 768, 48 px at 390, with the `arrow-right` icon between), centred. Under it, "Epic II → Mythic" on one line in display wide, `--fs-h3`. | none (the emblems are the glyph) |
| Accounts | The listing's rank emblem at 80 px (64 px at 390) on the left. On the right, the skin count as a numeral in the Diamonds style, with "skins" under it. Shown only when the listing publishes a count; otherwise the emblem is centred. | none |
| News | The headline in `--fs-h3`, weight 600, at most 4 lines, bottom left. The category word sits top left in `--fs-small` `--text-muted`. | `newspaper` for news and patch notes, `books` for guides |
| Featured or highlight | The plate of its underlying kind. Then the existing copy; the struck price, "N remaining" and "Ends in …" are unchanged. | as above |

**Grid** (same for every list):
- 390: one column;
- 768: two columns;
- ≥ 1024: `repeat(auto-fit, minmax(17rem, 1fr))`, at most four across at 1440.
- Gap `--space-6`.
- With fewer items than columns, the tiles share the row's width and leave no dead column (F-09).

**Pictures:**
- Shop item pictures (asset 2) and listing screenshots leave the cards. Listing screenshots stay in the account-detail gallery. The asset-2 files stay on disk, unimported from cards.
- News: **an article with a cover image keeps the D5 overlay card**, which is an owner decision, so the typographic plate applies only to articles without a cover.

### 3. States
- **Loading:** the skeleton is the plate box at 4:3 plus three text lines, in the same grid (no CLS).
- **Missing amount, name or emblem:** fall back down the kinds: amount → name plate; emblem → name plate with the rank name.
- **Unavailable:** the plate's text drops to `--text-subtle` and the copy keeps its "Unavailable" line. No jade, no hover.
- **Hover:** no lift and no zoom on plates (there is no art to zoom). The title gets its underline, as shipped (§15.6 item 32).
- **Reduced motion and forced colours:** nothing moves. Under forced colours the plate gets a 1 px `CanvasText` border and its text uses `CanvasText`.
- **Static tier:** not applicable (no 3D).

### 4. Amendments
- **Asset 2 use** (owner answer "Approve"): "used on shop detail only, or not at all; cards use typographic plates (P-2)". The parent should note this for the owner, because it narrows an approved asset's use.
- **R-001:** add "typographic plates" to the list of allowed imagery.
- **D5:** unchanged. State explicitly: "overlay applies to articles with a cover; others use the P-2 plate".
- **DESIGN.md:** §6.7 (cards) and §5.5 (aperture: the rim is only for real art).

### 6. Acceptance
1. On the shop, boosting, accounts and news lists at four widths, every tile's plate has an aspect ratio within 4:3 ± 1%, `--surface-2` background and no jade `box-shadow` or `outline`.
2. No `img` inside a shop or account list tile (`.shop-card img`, `.account-card img`), except the flag or globe and emblems.
3. The shop page shows no repeated identical picture (the old chest twice).
4. No grid row at ≥ 1024 has an empty column when it holds fewer items than columns.
5. Every plate numeral computes `font-variant-numeric: tabular-nums`. No plate text is champagne (prices stay in the copy, unchanged).
6. CLS is 0 on cold loads of the four lists at 390 and 1440.

---

## P-3 · The rank-up moment (completed boost)

**Builder:** A for the coin turn and the timing; B for the static card layout.

### 1. Routes and files
- `/orders/:id` (any section) for a **completed boost** order that passes the existing moment eligibility and refund gates (`orders/moment-signals.ts`, D9, D17).
- `frontend/app/orders/order-status-banner.tsx`: the `ladder` slot; the hero block is added above it.
- `frontend/app/orders/moment-slot.tsx`, `orders/moment-runtime.ts` and `orders/order-moment.motion.css` (A).
- `frontend/app/catalog/medallion-slot.tsx`, `medallion.tsx`, `medallion-scene.ts` (`turnMs` 360) and `medallion-loader.ts` (A).

### 2. Layout
Inside the status card, which keeps its R-079 placement:

| Width | Layout |
|---|---|
| **≥ 1024** | A two-column block above the ladder.<br>**Left:** the goal emblem in a 160 × 160 box with a 2 px `--action` ring.<br>**Right** (gap `--space-8`), vertically centred: the rank as data, "Mythic ★0", set in `--fs-h1` display wide, 560, `--text`; under it, "Your order is finished." in `--fs-lead` `--text-muted`; then the existing "See the proof and your review." line.<br>Then the ladder (as shipped) and the step track. |
| **768** | The same, with a 120 px emblem and `--fs-h2`. |
| **390** | Stacked and left-aligned: the emblem at 96 px, then the rank in `--fs-h2`, then the lines, ladder rows and track. |

The rank text is read from the order's target rank, never authored. If the target has no star value, show the rank name only.

### 3. States and choreography
- **First view, Full tier, motion on** (same played-flag rule as R-078):
  - At t = 0, when the card is first in view on a visible page, the goal coin turns once from the starting rank's face to the goal face. This is the shipped `turnMs` = 360 ms with `--ease-out`; the face swaps at half-turn.
  - The ladder fill runs over `--dur-fill` (600 ms) from the same t = 0.
  - The step check appears at 600 ms with no motion (D8).
  - Everything is still by 600 ms. The rank text is static from first paint.
- **Later views, Light and Static tiers, reduced motion, Save-Data:** the 2D goal emblem at the final size, the ladder full, no canvas.
- **Three.js loads only when the moment will play.** On every other view the record loads no scene code.
- **Missing emblem art:** a neutral 2 px ring with the rank name; the layout holds.
- **Forced colours:** the ring is `CanvasText`, and the emblem image stays.
- **Money:** the status card holds no amount. The existing `check-scene-money.mjs` must keep passing unchanged.

### 4. Amendments
- **R-079**, append: "A completed boost's status card leads with the goal emblem (160/120/96 px) and the target rank in display type. On first view at Full tier, the goal medallion turns once (≤ 360 ms) alongside the 600 ms ladder fill; all else still."
- **R-018:** add the order record (completed boost, first view only) to the pages where a medallion may render. Lazily, after the card is in view. One medallion.
- **D9 and D17:** unchanged as gates. D17's "keep as is" on the fill still holds; this adds the emblem block.
- **D10:** the 160 px face is the same work as P-1. A measures the bytes; going over budget is an owner decision, and the fallback is the 2D emblem.
- **DESIGN.md:** §11.2 (the moments).

### 6. Acceptance
1. On 5304, `/orders/f188c5f3-0de7-4000-8000-000000000007/progress` at 1440, after clearing `playora.moment.*`:
   - one `canvas.rank-medallion` mounts in the 160 px box;
   - the turn ends ≤ 360 ms after it starts;
   - no animation is running at 650 ms (`document.getAnimations()` on the card, plus the medallion's own idle flag);
   - on reload, 0 animation events and no canvas.
2. The same order at 390 and 768, and at 1440 with reduced motion: no canvas, a 2D emblem at 96, 120 and 160 px, the ladder full.
3. The rank text equals the order's target rank from the order read.
4. A completed shop or account order shows no emblem block (D9). A refunded boost shows none.
5. `check-scene-money.mjs`, `check-scene-lifecycle.mjs` and `check-scene-budget.mjs --boundary` pass, and the admin and booster bundles contain no scene code.
6. All four §6 checks pass in the timing run, which needs a quiet GPU window from the coordinator.

---

## P-4 · One portal on the homepage

**Builder:** B.

### 1. Routes and files
- `/`
- `frontend/app/home/page.tsx`: the hero.
- `frontend/app/home/home.css`.
- A new small component, `frontend/app/home/portal.tsx`. Picture markup follows the existing `GameArtSources` and `ShopArtwork` patterns (AVIF, then WebP).
- Asset: the 3b plate (see the asset dependency at the top), placed under `frontend/public/artwork/portal/`.

### 2. Layout
The portal is the P-1 pair's background:

| Width | Portal |
|---|---|
| **≥ 1280** | A 480 × 480 aperture in columns 8–12, `border-radius: var(--radius-portal)` (28 px), `overflow: hidden`, image `object-fit: cover`.<br>**Rim:** DESIGN §5.5 (`inset 0 0 0 1px rgb(91 227 160 / .6), inset 0 0 0 3px rgb(6 17 13 / .9)`), with one break: a 32 px gap at the top-right corner (about 45°, where the logo's O is cut). Draw it with a `conic-gradient` mask on the rim pseudo-element only; the image is never cut.<br>**The P-1 pair is drawn in front:** the Now emblem sits half outside the bottom-left edge (box offset −48 px, −48 px), and the stroke crosses the rim. That is "the ladder passing in front". The Goal emblem stays inside the top right, clear of the rim break.<br>**Scrim:** a `linear-gradient(to top, rgb(6 17 13 / .7), transparent 45%)` over the image, so both emblem labels pass contrast (≥ 4.5:1 for `--text`, measured). |
| **1024** | A 360 × 360 aperture, with the same pair offsets scaled by 0.75. |
| **768 and 390** | **None.** Beside the h1, a portal would leave the 40 px h1 about 376 px of width, which breaks R-032's three-line limit at 768. On phones the first screen belongs to the h1 and the From/To rows (principle 1). |

The image is decorative (`alt=""`); the h1 carries the meaning.

### 3. States
- **Loading:** the aperture has a fixed size, filled with `--surface-2`, so there is no CLS.
  - `loading="eager"` and `fetchpriority="low"`: it must not take LCP from the h1, which stays the first paint.
  - `decoding="async"`.
- **Missing art** (the image fails or the asset is absent): use the shipped `[data-failed]` aperture pattern (see `ui/error-page.css`), which leaves the `--surface-2` fill and rim. The pair still stands in front.
- **No climb:** the portal stays, without the pair.
- **Reduced motion, Static tier, Save-Data:** no change. It is a static picture and never moves.
- **Forced colours:** the rim becomes a 1 px `CanvasText` border and the image is kept (`forced-color-adjust: none` on the image only).
- **Print:** hidden, per §3.1.

### 4. Amendments
- **R-001 and R-039**, release for this one image only: "except one static portal on `/` (P-4) holding the owner-approved asset-3 plate". The retired story stays retired: no scroll link, no pinning, no WebGL.
- **R-032:** "no backdrop" becomes "no backdrop; one static portal at ≥ 1024 (P-4)".
- **Budget:** reuse the existing hero-artwork ceilings in `scripts/check-home-budget.mjs` (≤ 180 KB AVIF and WebP for the 960² file, ≤ 90 KB for the 480² file) by adding the new file names to the same list. No limit changes. Target ≤ 110 KB AVIF at 960².
- **DESIGN.md:** §1.1 (Portal: one on home), §5.5 (`--radius-portal` and the rim break) and §7.4.

### 6. Acceptance
1. At 1440 × 900, `.home-portal` is 480 × 480 ± 1, `border-radius` is 28 px, and it holds one `picture` with AVIF and WebP sources. It is absent at 768 and 390.
2. At 1440, LCP is still the h1 (PerformanceObserver `largest-contentful-paint` element is `#home-title`), and CLS is 0 on a cold load.
3. The Now emblem's box crosses the portal's bottom-left edge (rect intersection is partial).
4. Label contrast over the scrim is ≥ 4.5:1 at the label's bounding box (sampled from a screenshot).
5. With the image request blocked, the aperture shows `[data-failed]` and the page has no layout shift.
6. `check-home-budget.mjs` passes with the new file names under the unchanged limits.

---

## P-5 · Hub identity: a 21:9 banner

**Builder:** B.

### 1. Routes and files
- `/games/:slug`, hub view only (`hub` in `game-shell.tsx`, line 124).
- `frontend/app/catalog/game-shell.tsx`: the `game-hub-header`, lines 189–212.
- `frontend/app/catalog/game-shell.css`.
- `frontend/app/catalog/game-thumbnail.tsx`: the thumbnail leaves the hub header only. It stays on `/games` rows and in the header's Games menu (A-Q5).
- Asset: a 21:9 crop of the asset-3 master, 1920 × 823 (crop y 128–951), exported as AVIF and WebP at 1920 and 960 wide to `frontend/public/artwork/game-thumbs/` (or `game-banners/`). Asset 3 is approved for this use (owner).

### 2. Layout
The banner sits **beside** the title at ≥ 1024, so the service cards stay in the first screen (principle 1).

| Width | Layout |
|---|---|
| **≥ 1280** | Under the game bar, `padding-block-start: var(--space-8)`.<br>**Columns 1–5:** h1 "Mobile Legends" (`--fs-display`), the lead (`--fs-lead`, `--text-muted`, `max-inline-size: 40ch`) and "Save game to favorites".<br>**Columns 6–12:** the aperture at `aspect-ratio: 21 / 9` (about 750 × 321 at 1440), `border-radius: var(--radius-aperture)` (12 px), with the §5.5 jade rim.<br>"Choose a service" follows at the P-6 rhythm. |
| **1024** | The same 5/7 split (about 560 × 240). |
| **768** | The banner first, at full `.wrap` width (720 × 309), then the h1 (`--fs-h1`) and the lead. |
| **390** | The banner at full width (358 × 153), then the h1 and the lead. |

The cards must stay reachable: at 1440 × 900, the top of the first service card is ≤ 900. Estimate: bar 122 + 32 + 321 banner + section gap ≈ 620.

### 3. States
- **Loading:** a fixed aspect box with `--surface-2` (no CLS); `fetchpriority="high"` is allowed here, because the hub h1 is beside it, not inside it.
- **Missing art, or a game without an approved banner** (every other game): no banner. The header falls back to the shipped layout, with the 160 × 90 thumbnail only if that game has one, else the h1 alone. No empty box.
- **Reduced motion, Static tier, forced colours, print:** as P-4 (static; `CanvasText` border; hidden in print).
- **Paused or unavailable game:** the banner stays and the shipped paused line shows under the lead.

### 4. Amendments
- **R-039**, replace "no painting … licensed game key art only as a thumbnail of at most 160×90 beside the game name" with: "the hub of a game with owner-approved art shows it once, as a 21:9 aperture beside the h1 at ≥ 1024 and above it below 1024 (P-5); no thumbnail on the hub header; thumbnails stay on `/games` rows and the Games menu."
- **R-001:** add the P-5 banner to the allowed imagery.
- **DESIGN.md:** §7.4 (hub template).

### 6. Acceptance
1. At 1440, `.game-hub-banner` has a width-to-height ratio of 2.333 ± 0.01, rim and radius 12 px, and is right of the h1 (`banner.left > h1.right`). At 390 and 768 it is above the h1.
2. No `game-thumbnail` inside `.game-hub-header`. One is still present on `/games` and in the Games menu.
3. At 1440 × 900, the first `.service-row` `.top` ≤ 900. CLS is 0.
4. A game without approved art (the placeholder games on `/games`, if any open) renders the shipped header with no empty box.

---

## P-6 · Section rhythm on discovery pages

**Builder:** B.

### 1. Routes and files
- `/` (`home/page.tsx` and `home/home.css`: `.home-section`, `--space-section`).
- `/games/:slug` hub, `/games/:slug/boosting`, `/shop`, `/accounts` and `/news` (`catalog/game-shell.tsx`, `catalog/game-shell.css` and each list's CSS).
- Ledger pages (orders, wallet, workspaces, admin) are **untouched**: they keep their own register rhythms in `tokens.css` lines 243–264.

### 2. Layout
- Sections after the hero alternate full-bleed bands: **canvas, then sunken, then canvas.**
  - The first section after the hero is `--surface-sunken`.
  - The band is the section element at full viewport width, and its content stays in `.wrap`.
  - The section before the footer is always canvas, so the footer's top rule reads. If the count would end on sunken, the last two sections share canvas.
- **Fixed band padding** (`padding-block`), replacing `clamp(64px, 8vw, 120px)` for World pages only:
  - 390: `--space-12` (48 px);
  - 768: `--space-16` (64 px);
  - ≥ 1024: `--space-24` (96 px).
- **Inside a band:** the heading row to content gap is `--space-8`; heading to intro is `--space-3`.
- **Order on home:**
  - hero (canvas);
  - services (sunken);
  - how buying works (canvas);
  - featured offers (sunken);
  - sell your account (canvas);
  - what buyers say (sunken);
  - questions (canvas);
  - footer.
  - The "more games coming" line belongs to the questions band.
- Cards on a sunken band stay `--surface-1`. Their contrast step to `--surface-sunken` is larger than to `--canvas`, so no border change is needed.

### 3. States
- **A section that is absent** (no featured offers, accounts closed, no reviews) is removed and the alternation is recomputed from what renders. Use CSS `:nth-child` on rendered sections, not fixed classes.
- **Reduced motion and Static tier:** no change (no motion).
- **Forced colours:** bands lose their fill (system `Canvas`), so a 1 px `CanvasText` top border marks each band edge.
- **Print:** no fills.

### 4. Amendments
- **DESIGN.md §4.2** (register rhythms): "World: sections alternate canvas and `--surface-sunken` full-bleed bands with 48/64/96 px padding at 390/768/≥ 1024; Ledger unchanged."
- **§5.3** (surface hierarchy): "`--surface-sunken` is also the World band tone."

### 6. Acceptance
1. On `/` at four widths, the computed `background-color` of consecutive rendered `main > section` elements after the hero alternates between `--surface-sunken` and `--canvas`, starting with sunken and ending with canvas.
2. Band `padding-block` is 48/64/96 px at 390/768/1440.
3. Each band's background spans `document.documentElement.clientWidth` (full bleed) and its content's left edge equals `.wrap`'s.
4. With `scenario=empty`, the remaining sections still alternate with no two adjacent sunken bands.
5. No ledger route changes: the before and after screenshots of `/orders`, `/account/wallet`, `/booster` and `/admin` are identical apart from time text.

---

## Also for build 27 (from round 23, not proposals)

- **F-01 / AD1**, the payment breakdown on the order record (`orders/` `.order-pay-lines.order-pay-prices`): one full-width row per line at every width (label start, amount end, `justify-content: space-between`), with `--space-2` between lines. Then the rule and "Amount due" at `--fs-h3` with the amount in money style.
  - Model it on the Review dialog's breakdown (`orders/purchase-review-dialog.css`), which already does this correctly.
  - **Acceptance:** at 768, 1024 and 1440, each amount's `top` equals its own label's `top` ± 2 px, and no label shares a row with another line's amount.
- F-02 to F-16 stay as written in `review-round-23.md`. F-06 and F-09 are absorbed by P-2, and F-10 by P-2's plate rule applied to the service rows: each service row gets its kind glyph (`package`, `coins`, `identification-badge`, `newspaper`) at 40 px in a 56 px `--surface-2` square. The Boosting row keeps its emblem pair instead of a glyph, and the Accounts row keeps the approved picture (asset 7, owner-approved), so asset 7 stays in use.
