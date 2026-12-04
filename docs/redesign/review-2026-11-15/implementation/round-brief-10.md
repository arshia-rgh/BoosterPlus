# Review round brief: round-9 fixes, and the 3D coins (BT-10b, round 1)

This round runs on **build 12**:
- the review servers 5301–5303 on fixture 8100;
- the moments storefront 5304 on fixture 8101.

Sign in as before. The fixtures were not restarted after 13:42, so the moments on 5304 still qualify until about 13:40 tomorrow.

**Reports:**
- `R9-B-notes.md`: §1 the fixes, §2 the notes B took and left, §4 the gate;
- `R9-B.md`, the build report;
- `BT-10b-A.md`, "Step 2" and "Build 12 results";
- the fix list you are re-checking: `round-9-fixes.md`.

## 1. Round-9 fixes: re-check each FAIL you raised

| # | What changed | Raised by |
|---|---|---|
| G1 | **R-088 phone lock.** Below 768, every add, create, save, move, hide and delete control in the admin is hidden by one CSS rule. This covers the catalog create form, coupons, wanted accounts, the shop editor, accounts, staff and news. Coupons have no read-only record page, so each "Edit CODE" gets a phone-only "View CODE" disclosure with the coupon's terms. Search, filters, refresh and "Reload catalogs" stay. | taste, impeccable, uxpro, threejs |
| G2 | **R-090 return.** Opening a row saves its place on screen. Back (or the breadcrumb) puts the row back in the same place and focuses its link. If that place no longer fits, the row is centred under the sticky header. | taste, unslop, impeccable |
| G3 | **F6 on phones** (its third round for the leave prompt). Below 480 the confirm is an auto-height bottom sheet: 201 px at 390, with 44 px buttons and the page visible above it. | unslop |
| G4 | **R-091 cards.** Shop deliveries, submissions and the directory (customers, boosters, staff) are now cards with one link each, and empty lines are dropped. | impeccable |
| G5 | **R-092 sticky tabs.** The record's section bar sticks under the header in both staff apps. On phones the tabs are one scrolling row. | impeccable |
| G6 | **One link per card.** Card lists no longer render the row menu. Tables from 1024 keep it. | threejs |
| G7 | **Staff banner chip.** It shows only when it names a turn. | threejs |
| G8 | **"Reduce motion" stops all motion.** Every device-only reduced-motion block is paired with the setting. `header-edge` is gated, literal durations are on tokens, and the JS smooth scrolls use `motionReduced()`. A guard test fails on an unpaired block. | threejs |

**Notes B took:**
- The orders table at 1024 clips its 2 px vertical overflow.
- `IdentityRef` announces "Customer ID copied."
- Report status options are in words.
- The reports page explains itself before Apply.
- Overview tiles carry their state in the label.
- "Applies at once." sits under the Motion setting.
- Booster card pay is in mono.

**Notes B left, with its reasons in `R9-B-notes.md` §2:**
- the selected tab's jade pill;
- "Add availability" as the primary;
- rail badges in the collapsed rail;
- the booster "View assignment" link, which needs a booster route change;
- click-outside focus on "Remove window";
- **fixture artefacts:**
  - the booster wallet chip disagrees with the wallet;
  - "proposed net";
  - agenda order ids;
  - `/admin` tiles linking to the game;
  - random coupon values.

Judge these as notes. Don't fail them.

## 2. BT-10b round 1: the 3D endpoint coins

The owner saw a side-by-side and chose **"Ship 3D coins"** (OA-2): darker plate, steel rim, the approved emblem as the face, room lighting. They are in the normal build.

**Where:** the two ladder endpoints (current and goal) on the home hero, the configurator (`/games/mobile-legends/boosting/custom`) and the package page's From/To rows.

**When they load:**
- after the page's LCP;
- only at a width of at least 1024, with a fine pointer, on the Full tier;
- never below 1024, on touch, under reduced motion (device or the setting), with Save-Data, on the Light or Static tiers, or in the staff apps.

**Faces:** the coins reuse the emblem sheet the page already downloaded, so there are no medallion files.

**Check:**
- **Look:** at rest, against the flat emblems (`BT-10b-A/side-by-side/plate-dark/`). The face colour should equal the flat emblem. The plate should not read as a heavy disc next to the other eight stops.
- **Tier matrix:** coins only where listed above. Elsewhere, the flat emblems with no canvas and no medallion request.
- **Performance:** no draws at rest, one shared renderer, and context loss brings back the flat emblems.
- **Money:** nothing near a price moves. A's money check PASSES on the configurator estimate, including the first fill and a goal change.
- **Keyboard and screen reader:** the endpoint's name is unchanged, and the canvas is not in the accessibility tree.

**Measured by A on the real GPU (`BT-10b-A.md`, "Build 12 results"):**
- **Lifecycle:** PASS. Only 2 endpoint canvases on the three routes, 0 anywhere else, and 0 in the staff apps.
- **Shader check:** PASS.
- **LCP order:** the medallion chunk starts at 98 ms, after load and after the last LCP.
- **Overlay:** 0.072% of pixels differ outside the endpoints, max ΔE 1.49.
- **Size:** Three.js 127,298 / 130,000 B gz.

**Not in build 12, so don't fail its absence:** the ≤ 360 ms turn when you change a rank. A goal change moves the endpoint to another stop, so the coin re-attaches there and draws at once. The parent ruled that the turn is added on arrival at a new stop, because that is the behaviour the owner approved. It comes in the next build.

## 3. B's deviations and the cost of the coins: judge these

- **Coupons:** the phone "View" is an in-place read-only disclosure, because coupons have no read-only page.
- **"Reload catalogs":** stays on phones, because it only reads.
- **G2:** the row is centred when its old place no longer fits.
- **Coin download:** about 118 KB more (the gate plus the medallion) is deferred until after LCP on the home page, on desktop, Retina and tablet-1024 only. Initial transfer is up about 2 KB per route. Phones get nothing extra.

## 4. Don't fail these

- Everything in round 9 §5: D17, D8, D9, the sell labels, "Shop purchase" titles, fallback names in staff lists, staff wording going to the copy review, warm-load CLS 0.001/0.004, and the retired posters.
- The notes B left, in §1 above.
- The missing coin turn, in §2 above.

## Where to write

Write `<folder>/review-round-10.md`, with PASS or FAIL for each item. For each FAIL, give the repro, the viewport, a screenshot and the fix. Cover four viewports, keyboard and reduced motion. For the coins, use the liveness checks (`environment.md` §6), or headless GPU labelled as such (§10), and record the renderer string.
