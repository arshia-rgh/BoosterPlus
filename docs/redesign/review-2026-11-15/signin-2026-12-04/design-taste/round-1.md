# Design Taste · split sign-in · round 1 · build 1

**PASS.** P0: 0, P1: 0, P2: 1, P3: 2.

The split reads as one designed page, not a template:
- one flat tone step with a hairline;
- the real wordmark at scale, centred in its half;
- the card unchanged and centred in its own half.

The motion comes from the mark's own construction, plays once and settles at 1,160 ms. Below 64rem the page is today's page.

The one P2 is a phantom page scroll that the split adds on every desktop sign-in. It's a two-line fix, and it should go in before release.

## How I checked

- **Build:** a private scratch build of the current working tree (storefront, admin and booster), served on 127.0.0.1:4517. The review servers 5301–5303 still serve the old `data-layout="card"` build. `frontend/build` was not touched.
- **Session:** mocked as signed out, as in the e2e spec. GET only.
- **Browser:** headless Chromium with `--disable-gpu`. One extra run shows classic scrollbars instead of hiding them.
- **Evidence in this folder:**
  - [r1.mjs](r1.mjs) (geometry, CLS, sticky, motion and motion-off) with its output [out.jsonl](out.jsonl);
  - [sb.mjs](sb.mjs) (classic scrollbars);
  - [strip.png](strip.png) (my own frames at 0, 150, 300, 450, 600, 800, 1,000 and 1,300 ms).
- **Also read:** the build-1 captures, NOTES.md and the diff.

## What passes

| Check | Result |
| --- | --- |
| Split at 1920, 1440, 1280 and 1024, all three portals | The stage fills the inline-start half exactly (0–720 at 1440, 0–512 at 1024). The hairline is at the seam, and the stage is `rgb(3,10,7)` against the `rgb(6,17,13)` ground.<br>The logo is 460, 432, 384 and 307 px wide: on spec. It is centred in its half, and vertically centred in the visible area below the header within ±1 px.<br>The card is centred in the other half. The small mark is hidden, and nothing scrolls sideways. |
| Today's page below 64rem | At 1023, 768 and 390 (phone emulation), on all three portals, the stage is `display: none` and the mark shows. The panel sits at 312/184/32, the same as the live site at those widths. |
| CLS | Customer: 0 at every width. Admin and booster: 0.0013–0.0038. The same values occur at 1023 and 768, where the split is off, so the shift comes from the existing staff card, not this change. |
| Loader | With the session held for 1.5 s, the stage is `wait` with the svg at opacity 0 and only the 4 s failsafe animation pending. Then it is `play`. |
| Motion | Four animations, ending at 480 ms, 600 ms, 1,160 ms and 1,160 ms. Only the mint parts move; the letters are painted at once. The ring locks without wobble, so the arc origins are right (`strip.png`). |
| Motion off | • OS reduced motion: `still`, 0 animations.<br>• Account Reduce motion: `still`, 0.<br>• Forced colours: 0 animations, fills compute to the system colour, the hairline is visible, and the logo draws whole.<br>• "Animated scenes: Off": plays (deviation 1, below). |
| Sticky | Booster and customer at 1440 × 700, scrolled to the bottom: the logo stays centred below the 65 px header. Admin: see deviation 6. |
| RTL | The Arabic capture: the stage is on the right, the wordmark isn't mirrored, and the hairline is at the seam. |
| 200% text | The page collapses to today's single card (capture). |

## The six NOTES.md deviations

1. **"Animated scenes: Off" not read: ACCEPT.**
   - The key can't exist on the admin or pro origins, and reading it puts the scene marker into staff bundles.
   - It is a 1.16 s entrance, not a scene. OS and account reduced motion both stop it (verified).
   - DESIGN.md §6.9 now says the setting governs the 3D stages only, so the record matches the build.
   - Measured: with `playora.scenes=off` the customer stage is `play` with the arcs running.
2. **`wait` hides the logo at every motion setting: ACCEPT.** Under reduced motion the stage is empty during the session check, and the still logo arrives with the card. That is the same "brand arrives with the card" rule the spec states, and it avoids a show, hide and play cycle at hydration. The 4 s no-JavaScript reveal is kept.
3. **`play` gated on `html:not([data-motion="reduce"])`: ACCEPT.** It is safe because `play` is set only after hydration. Verified: account Reduce motion gives `still` and no animations.
4. **Longhand animation properties: ACCEPT.** Verified in the built CSS: all four animations run with the spec's durations, delays and end times.
5. **Full bleed by moving the page padding into `.sign-in-split`: ACCEPT.** The panel geometry at 1023, 768 and 390 equals the live site's on every portal.
6. **Admin frame at 78 px, stuck at 0: ACCEPT, with P3-1.** Before scrolling, the logo is centred below the bar (offset 0). Scrolled, it sits 39 px above the viewport centre (measured −39 at 1440 × 700), which reads naturally because the bar has gone.
7. **Overlay tolerance 10/255 on about 125 edge pixels: ACCEPT.** The path data is the asset's byte for byte. Only edge anti-aliasing differs, because the parts are drawn as separate paths.

(NOTES lists seven items, counting the overlay. I judged them all.)

## Findings

### P2-1 · The split adds a phantom page scroll on every desktop sign-in

- **Where:** `sign-in-gate.css`. `.sign-in-split { min-block-size: calc(100svh - var(--header-h)) }` in the 64rem container query, plus the frame's `block-size: calc(100svh - var(--header-h))`.
- **What happens:**
  - `--header-h` is 64 px, but the storefront and booster headers are 65 px (with their bottom border), and the admin bar is 78 px. So the page is always taller than the window: 1 px on customer and booster, 14 px on admin.
  - This holds even when the card fits: at 1440 × 1200, `scrollHeight − innerHeight` is 1, 14 and 1. Below 64rem it is 0.
  - With classic scrollbars (Windows, Linux, macOS "Always show"), every desktop sign-in shows a scrollbar for a 1 px scroll.
  - Between 1024 and 1039 px, the scrollbar shrinks the container below 64rem. The card stays single, but Chrome's scrollbar ping-pong guard leaves the now-useless scrollbar on screen. Measured at 1030 × 1200: client width 1015, split off, scroll 0, scrollbar shown.
  - With hidden scrollbars, the trackpad still nudges the page 1 px.
- **Fix:**
  - Use the real bar height in both rules: for example `--sign-in-bar: calc(var(--header-h) + 1px)` for the storefront and booster, and `78px` on `.admin-app`, the value the frame already uses there.
  - Then use `min-block-size: calc(100svh - var(--sign-in-bar))` and the same value for the frame's size and sticky offset.
- **Acceptance:** at 1440 × 1200, `scrollHeight − innerHeight` is 0 on all three portals with the split on. At 1440 × 900, the customer page shows no scrollbar with classic scrollbars.

### P3-1 · The admin bar height is a magic number

- **Where:** `sign-in-gate.css`, `.admin-app .sign-in-brand-frame { block-size: calc(100svh - 78px) }`. It duplicates `admin.css`'s `.admin-topbar { min-height: 78px }`.
- **Problem:** if the bar grows, for example the locale select wrapping, the logo drifts off centre silently.
- **Fix:** fold it into the P2-1 variable, with a comment pointing at `admin.css:204`. Even better, have `admin.css` set the variable itself.

### P3-2 · With classic scrollbars, the split starts at a 1039 px window, not 1024

- **Why:** the container query measures the page's content width, which excludes a classic scrollbar. A tall admin or booster card makes the page scroll, so on those systems the split starts at a 1039 px window. Measured: at 1024 × 768 with scrollbars shown, the client width is 1009 and the split is off.
- **Fix:** this follows from the spec's container-query choice and is fine. Record it in DESIGN §6.9 as "from 64rem of page width" rather than implying exactly 1024 px.

## Not covered

WebKit and Safari, real devices, screen readers, a tab-order walk (the e2e suite reports it), and the step-change no-replay (the e2e suite and component tests report it; I didn't re-run them).
