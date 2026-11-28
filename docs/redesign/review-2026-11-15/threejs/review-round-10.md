# threejs · review round 10 · round-9 fixes (G1–G8), BT-10b round 1 (3D endpoint coins), build 12

20 November 2026, 18:10–18:45 Tehran. Reviewer: threejs. Read-only review.

**Build and servers**
- The asset fingerprint is `d11c8a025d56…` on 5301 and 5304.
- All work ran on `threejs.localhost`:

| Port | App | Signed in as |
|---|---|---|
| 5301 | storefront | — |
| 5302 | admin | `owner` |
| 5303 | booster | `booster` |
| 5304 | storefront (moments fixture) | `maya` |

- I never called `__review/reset`.

**How the coins were measured**
- Headless Chromium on the real GPU, labelled "headless GPU (checks passed)".
- Each GPU run records the `environment.md` §6 checks on its own page first:
  - renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)`;
  - `visible`;
  - rAF 120–123 frames in 2 s;
  - `document.timeline` +1,000 ms;
  - the test IntersectionObserver fired.
- All passed.
- The software-renderer case ran deliberately without GPU flags (`SwiftShader`) to check that the gate refuses it.

**Evidence** is in `threejs/screenshots/r10/`:
- `coins.mjs`: the tier matrix, LCP order, contexts and draws.
- `coins2.mjs`: the configurator: accessibility, look, goal change, context loss, live reduce, resize, detach.
- `ctl.mjs`: overlay control.
- `motionset.mjs` and `g8ctl.mjs`: G8.
- `g67.mjs`, `g1*.mjs` and `ret.mjs`: G1, G2, G6 and G7.
- A's scripts as run: `check-*-as-run-12.mjs`.

## 1. Round-9 fixes

| # | Verdict | Evidence |
|---|---|---|
| **G8** "Reduce motion" stops all motion (my F-4) | **PASS** | **Setting on**, device at no-preference, 1440 × 900 (`motionset.json`):<ul><li>"Wanted accounts ↓" jumps (1 distinct `scrollY`);</li><li>the media viewer has `animation: none 0s` and a `0s` image transition, with no running animations;</li><li>`header-edge` has 0 animations;</li><li>a loader ring inserted into the page computes `animation: none`.</li></ul>**Setting off** (control, `g8ctl.mjs`): the same four still animate: the smooth scroll takes 37 frames, the viewer fade and zoom take 0.14 s, `header-edge` runs and the loader ring spins at 2.8 s.<br>**Booster 5303:** the same.<br>**Device reduce:** wins.<br>**Source:** `resale/wanted.tsx` and `support/thread.tsx` now use `motionReduced()`. |
| **G6** one link per card (my F-2) | **PASS** | At 390 and 768 these are card lists:<ul><li>`/admin/orders`;</li><li>shop deliveries, submissions, customers, boosters and staff.</li></ul>**`/admin/orders` cards** hold one link (the order) plus the customer ID's copy button. Every other list holds one control per card.<br>At 1024 they are tables. |
| **G7** staff banner chip (my F-3) | **PASS** | **No chip:** `…0016` (completed) and `…0015` (expired) have no chip.<br>**Turn chips:** "Booster's turn" (`…0004`), "Customer's turn" (`…0011`) and "Your turn" (`…0001`). |
| **G2** return to the row (my N-4) | **PASS** | Back puts the row exactly where it was and focuses its link:<ul><li>1440, row 18: top 467, `scrollY` 684, before and after;</li><li>1440, row 10: 467 / 364;</li><li>1280: 414 / 835.</li></ul>`focused: true` in all three. |
| **G1** phone lock (my F-1) | **FAIL (minor), F-1** | **Fixed:**<ul><li>the catalog's "Create a game draft" form is hidden at 390 (0 × 0);</li><li>coupons and content show the notice with no inputs;</li><li>search, filter and "Reload catalogs" stay.</li></ul>**Still open:**<ul><li>`/admin/shop` shows "New product draft". It opens an **enabled** create form: "Product game", "New product title" and "Create product draft".</li><li>`/admin/discounts` shows "New discount". Its page is locked, but the create control is visible.</li></ul> |

## 2. BT-10b: the 3D endpoint coins

| Item | Verdict | Evidence |
|---|---|---|
| **Tier matrix** | **PASS** | **Coins:**<ul><li>2 `canvas.rank-medallion`, both `data-medallion="ready"`, on `/`, the package page (From/To rows) and the configurator;</li><li>at 1440 × 900 DPR 2 and at 1024 × 768 DPR 1, fine pointer.</li></ul>**No canvas and no medallion chunk on all three routes in these cases:**<ul><li>1023 × 768;</li><li>768 × 1024 touch;</li><li>390 × 844 touch;</li><li>1440 with a coarse pointer;</li><li>device reduced motion;</li><li>the "Reduce motion" setting;</li><li>Save-Data;</li><li>the Light tier (4 GB, 4 cores);</li><li>Static (forced colours);</li><li>a software renderer (SwiftShader).</li></ul>**The gate chunk (1.5 KB gz):**<ul><li>not loaded at all below 1024, on touch, or under either reduced motion;</li><li>loaded for Save-Data, Light, Static and SwiftShader, where it refuses.</li></ul>**Staff apps:** A's lifecycle on 5302/5303 found no canvas and no scene code. |
| **Renderer and context lifecycle** | **PASS** | **Contexts:** each Full page creates 2 WebGL contexts, but only **1 stays live**. The other is the gate's capability probe, released at once. The two endpoint canvases are 2D copy targets (`d2: 2`).<br>**Draws:** 72 for the first frame of both coins, then **0 draws in 2 s at rest**, and 0 again after a goal change.<br>**Memory:** 4 geometries, 3 textures, 5 programs.<br>**Leaving:** a client-side navigation away (to `/contact`) leaves 0 canvases, 0 live contexts and `disposed: true` with everything at 0.<br>**A's lifecycle** (my run): memory identical across 3 rounds; after the keep-alive, 11 contexts created and 11 lost, host disposed. |
| **LCP order** | **PASS** | The medallion chunk starts after both `loadEventEnd` and the last LCP entry:<ul><li>`/`: load 46 ms, LCP 48 ms, `gate` 93, `medallion` 97;</li><li>package: load 107, LCP 104, gate 151, medallion 158;</li><li>configurator: load 78, LCP 136, gate 142, medallion 144.</li></ul>Only the 874 B gz `medallion-slot` chunk loads before LCP, and on every width. |
| **Context loss** | **FAIL (minor), F-2** | `loseContext()`: both endpoints drop `data-medallion` and their `<picture>` turns `visibility: visible`. `restoreContext()`: both are `ready` again.<br>**But** the two 2D copy canvases keep the last coin frame (16,432 of 20,736 and 20,252 of 25,600 pixels opaque) and stay visible on top. So the flat emblem never actually shows (`coins-config-context-lost.png`). |
| **Overlay** (nothing outside the endpoints changes) | **PASS** | Full against a flat page (the "Reduce motion" setting) at the same scroll on the configurator: **0 pixels differ** outside the two endpoint boxes, in both pairs (`ctl.mjs`).<br>My first measurement showed 0.28% on the other eight emblems' edges. That was a capture-timing artefact: two flat captures, and two Full captures, compare at 0 with the same timing. |
| **Look at rest** | **PASS** | The face matches the flat emblem (`coins-config-1440-endpoints-zoom.png` against `flat-config-1440-endpoints-zoom.png`). The dark green plate reads as a quiet disc inside the ring, not a heavy one, next to the eight flat stops. The rim is neutral. |
| **Money near the configurator estimate** | **PASS** (A's check, §3) | **My frame log of a goal change** (Epic V → Mythic): the estimate slots show the same text in every frame. The fixture needs required preferences before it gives an estimate, so the slots read "No estimate yet" before and after. A's money check covers a real estimate. |
| **Keyboard and screen reader** | **PASS** | The ladder's ARIA snapshot is identical with coins and without (1,156 characters, equal). Both canvases are `aria-hidden="true"` with `tabIndex -1`. |
| **Live reduced motion** | **PASS** | **Device reduce mid-page:** both canvases are removed, 0 live contexts, and the flat emblems return. Back to no-preference: the coins return.<br>**Setting from another tab:** `data-motion=reduce` and 0 canvases. |
| **Missing turn** | not judged | Per the brief. |

## 3. A's checks, run on my hostname

**Run:** 18:23–18:27 Tehran, using A's working copies (`r10/check-*-as-run-12.mjs`).

| Check | Result |
|---|---|
| **Shader-link** (`check-medallion-shaders.mjs`, 5301) | **PASS.** Liveness: `visible`, 119 frames in 2 s, timeline 1,000 ms, IntersectionObserver 6 ms, renderer `ANGLE Metal Renderer: Apple M4 Pro`.<br>Endpoints: 2 medallions, 2 ready.<br>Room look: 5 programs, all linked (MeshStandardMaterial ×3, MeshLambertMaterial, MeshBasicMaterial). |
| **Lifecycle** (5301, with `--admin` 5302 and `--booster` 5303) | **PASS.**<ul><li>On the medallion routes, memory is identical across 3 rounds (4 geometries, 3 textures, 5 programs).</li><li>After the keep-alive: 0 canvases, 11 contexts created and 11 lost, host disposed.</li><li>The only scene chunk across 3 rounds is `medallion-B4yS68np.js`.</li><li>Admin (4 pages) and booster (2 pages): no canvas and no scene code.</li></ul> |
| **Money** (5304, the same build, where the coins run at 1024 and 1440) | **PASS** ("No motion near money").<ul><li>**Configurator first fill** ("Updating…" → USD 10.00): 0 changed frames at 1024 × 900, 1440 × 900 and 1440 × 1200.</li><li>**Goal change** (USD 10.00 → 16.00, the change that re-attaches the goal coin): 0 changed frames at all three.</li><li>All featured rows, plus the payment and completed moments: 0 changed frames.</li><li>30 capture sets in all.</li></ul> |

## 4. FAILs

### F-1 · Two admin create controls survive the phone lock (minor, G1 / R-088)

**Repro:** 5302 as owner, 390 × 844 (touch).
- **`/admin/shop`:** "New product draft" is shown (link `?new=1`, 179 × 44 at the top). Tapping it opens an **enabled** form with "Product game", "New product title", "Cancel new product" and "Create product draft". There is no larger-screen notice (`g1-admin-shop-390.png`, `g1-shop-new-390.png`).
- **`/admin/discounts`:** "New discount" is shown (`g1-admin-discounts-390.png`). It leads to `/admin/discounts/new`, which shows the notice with 0 inputs, so only the control is wrong.

**Fix:**
- Add both to G1's rule. The shop's `?new=1` state should show the notice too, like `/admin/discounts/new`.
- To keep this from coming back, base the lock on the role (any `a, button` whose text starts with New/Add/Create) or on a shared `data-editor-action` attribute, rather than on a list of selectors.

### F-2 · Context loss leaves the stale coin frame over the flat emblem (minor, BT-10b)

**Repro:** headless GPU (checks passed), 5301, 1440 × 900 DPR 2, configurator via "Build this climb" (Epic V → Legend V), coins ready. Then:
1. Call `WEBGL_lose_context.loseContext()` on the live context.
2. 400 ms later both endpoints have no `data-medallion`, and the `<picture>` is `visibility: visible`.
3. But `canvas.rank-medallion` is still `visible / opacity 1 / display block`, with 79% of its pixels opaque: the last coin frame.

**Screenshot:** `coins-config-context-lost.png` still shows coins (dark plate behind the emblem) where the flat emblem should be.

**Why it matters:**
- If the context isn't restored, the page keeps a frozen coin image. That is "the last frame", not "the flat emblem".
- The flat emblem now draws underneath, so any transparent part of the coin frame shows the two layers.

**Fix:** hide the copy canvas whenever its endpoint isn't ready:

```css
:not([data-medallion="ready"]) > .rank-medallion { visibility: hidden; }
```

Alternatively, `clearRect` each 2D copy canvas on `webglcontextlost`.

The CSS rule also covers the re-attach gap (see N-1).

## 5. Notes (not FAILs)

- **N-1, re-attach on a goal change (for the arrival-turn build).** When the goal moves to another stop, the frame log shows:
  - 1 canvas for about 17 ms (the new stop shows its flat emblem);
  - then the canvas mounts;
  - then it is `ready` and draws, about 36 ms after the change (10 draws).

  So the new stop shows the flat emblem for about 2 frames, then the coin. It's tiny, but the arrival turn should start from the coin state, not from a flat-to-coin pop.
- **N-2, resize after load.** The tier is decided once per document. A desktop window opened at 1440 and narrowed to 900 keeps both coins drawn (`coins-config-resized-900.png`). That's harmless, but it isn't "never below 1024". Re-run `wideFinePointer()` on a width change and detach under 1024, or accept it.
- **N-3, the gate probe on Save-Data and forced colours.** Under Save-Data and forced colours the gate still downloads (1.5 KB) and creates a WebGL context before refusing. Both answers are known without WebGL, so the loader could refuse before importing the gate, as it already does for width and pointer.
- **N-4, D17, the missing turn and the notes B left:** not judged, per the brief.

## One line per item

- G8 "Reduce motion" stops all motion: PASS (the control run with the setting off still animates)
- G6 one link per card: PASS
- G7 staff banner chip: PASS
- G2 return to the row: PASS (exact place, link focused)
- G1 phone lock: FAIL (minor, F-1): `/admin/shop` "New product draft" opens an enabled create form on phones; "New discount" is still shown
- Coins, tier matrix: PASS (12 configurations × 3 routes)
- Coins, renderer and lifecycle: PASS (1 live context, 0 draws at rest, full dispose)
- Coins, LCP order: PASS
- Coins, context loss: FAIL (minor, F-2): the stale coin frame stays over the flat emblem
- Coins, overlay: PASS (0 px outside the endpoints)
- Coins, look at rest: PASS
- Coins, keyboard and screen reader: PASS (identical ARIA, canvas hidden)
- Coins, live reduced motion (device and setting): PASS
- Money near the estimate (A's check, coins live): PASS
- A's shader and lifecycle checks: PASS
