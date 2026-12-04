**PASS** — 0 P0, 0 P1, 0 P2, 3 P3

# Art director · split sign-in · round 1 · build 1

4 December 2026. Reviewed against `SPEC.md`:
- the captures in `build-1/` (all three portals at 1440, 1024, 900 and 390; Arabic; 200% text; the admin authenticator step; the filmstrip);
- `build-1/NOTES.md`;
- the diff of `frontend/app/identity`, `DESIGN.md` and `frontend/tests`, and `tests/e2e/sign-in-split.spec.ts`.

This was read-only: I changed no application code and committed nothing.

## What I checked

| Spec item | Result |
| --- | --- |
| §1 split at ≥ 64rem | **PASS.** Halves at 1440 and 1024 on all three portals.<br>• The seam is at x 719/720 (1440) and 511 (1024), and the stage is full bleed from x 0.<br>• The card is centred in its half: 880–1279 at 1440, 568–968 at 1024.<br>• The card is top-aligned 108 px below the header (customer), as today.<br>• The small mark is hidden. |
| §1 below the split | **PASS.** At 900 and 390 the page is today's single card with its mark, and there is no stage. 200% text at 1440 collapses to the single card. |
| §1 logo size and centring | **PASS.**<br>• About 423 px wide at 1440 and 300 px at 1024 (spec 432 and 307; the difference is the paths' own inset in the viewBox).<br>• Customer: centred at y ≈ 481, against a visible area of 65–900 (centre 482).<br>• Admin: centred at y ≈ 488, against 78–900 (centre 489). |
| §2 SVG | **PASS.** The path data is the asset's, split exactly as specified, with `focusable="false"` and `direction: ltr`. At rest it reads as `playora-dark.svg`. |
| §3 motion | **PASS.** The filmstrip at 0, 300, 600, 900 and 1,200 ms reads correctly:<br>• letters only at 0 ms;<br>• at 300 ms the P is in, the shard is rising and arc A is entering at about −100°;<br>• at 600 ms the ring is nearly closed;<br>• settled by 900 ms (opacity) and 1,160 ms (rotation).<br>The keyframes, durations, delays, easing, fill mode and origins match §3.1. |
| §3.3 `wait` / `play` / `still`, `ready`, no replay | **PASS** for steps, the "Lost access" dialog and remounts (the e2e "never replays" and "opens recovery without replaying" cases). See P3-1 for resize and zoom. |
| §4 motion off | **PASS** for OS reduced motion, forced colours (`CanvasText`) and the account's Reduce motion. On "Animated scenes: Off", see deviation 1. |
| §5 RTL | **PASS.** In Arabic the stage is on the right, the card on the left, the hairline at the seam, and the wordmark is not mirrored. |
| §6 portals | **PASS.** Identical on all three, with no caption and no new strings. The admin authenticator step keeps the stage still and unchanged. |
| §9 DESIGN.md | **PASS.** All three lines are replaced and §15.9 records the owner decision. The scenes line correctly reflects deviation 1. |
| Colour and rules | **PASS.**<br>• Mint and ivory only, with no jade or champagne in the stage.<br>• No gradient, glow, art or WebGL.<br>• Root CSS unchanged at 9,210/9,216; the CSS grows 768 B gz.<br>• The scene boundary passes. |

## The deviations in NOTES.md

1. **"Animated scenes: Off" is not read. Accepted.**
   - The coordinator chose option 3. The key can't be set on the admin and pro origins, and reading it put the scene marker into the staff bundles, failing `--boundary` (invariant 21).
   - "Animated scenes: Off" governs the 3D tier. OS reduced motion and the account's Reduce motion still stop this 1.16 s settle.
   - DESIGN.md §6.9 now says so explicitly, so the code and the spec agree. My §4 row is superseded.
2. **The `wait` hiding applies at every motion setting. Accepted.**
   - The guard's `:not([data-motion="reduce"])` requirement plus the server default would otherwise show, hide, then reshow the logo.
   - Arriving with the card under every setting is consistent and calmer. The 4 s reveal is kept; see P3-2.
3. **The `play` rules are gated on `:where(html:not([data-motion="reduce"]))`. Accepted.** It is safe because `play` is only set after hydration, and it also stops the motion at once if the setting changes mid-play.
4. **Longhand `animation-*` properties. Accepted.** It is a minifier workaround with an identical result.
5. **Full bleed: the page's inline padding moved into `.sign-in-split` as `2 × --wrap-margin`. Accepted.**
   - The captures show the stage from x 0.
   - The 900 and 390 captures place the card where today's page does. A's measurement from 320 to 1023 px on all three portals is the right check.
6. **The admin frame is `calc(100svh - 78px)` and sticks at 0. Accepted in behaviour.**
   - The admin bar doesn't stick, so any choice is off by about 39 px in one of the two scroll states. Centred at rest is the right one.
   - The literal 78 is fragile; see P3-3.
7. **The overlay tolerance (about 125 edge pixels, alpha within 10/255). Accepted.**
   - The split parts don't touch: the P and shard are apart, and the arcs are separated by the slit.
   - These are rasterisation differences only, not a visible seam. The path-data equality test is the stronger check.

## Findings

### P3-1: the assembly replays when the stage is re-shown

- **Where:** `sign-in-layout.tsx`. `data-brand` stays `play` for the life of the page.
- **Cause:** a CSS animation restarts whenever its element goes from `display: none` to rendered. So the logo assembles again:
  - each time a window is resized or zoomed across 64rem and back;
  - when a 900 px tablet rotates to landscape 1024;
  - if `play` was set while the page was below the split, on first reveal. That one is acceptable.
- **Fix:** about 1,300 ms after setting `play` (a timeout in the same effect, cleared on unmount), set `still`. A later re-show then draws the settled logo. The e2e case: load at 1440, wait 1.5 s, resize to 900 then 1440, and expect no new animations on the stage paths.

### P3-2: on a session check slower than 4 s, the mint parts vanish and rebuild

- **Where:** the `wait` failsafe reveal in `sign-in-gate.css` and the effect in `sign-in-layout.tsx`.
- **Cause:** if the session check takes more than 4 s (a slow desktop connection), the failsafe shows the still logo during the loader. When `ready` arrives, `play` sets the mint parts back to opacity 0 and assembles them. That is the vanish-and-rebuild the spec rules out.
- **Fix:** in the effect, choose `still` when the logo is already showing. Either check `getComputedStyle(svg).opacity === "1"` while `brand === "wait"`, or check that more than 4 s has passed since mount.

### P3-3: the admin bar height is a literal

- **Where:** `sign-in-gate.css`, `.admin-app .sign-in-brand-frame { block-size: calc(100svh - 78px) }`.
- **Cause:** it duplicates `admin.css`'s `min-height: 78px`. If the bar changes height (a longer language label, or a later redesign), the logo drifts off centre by half the difference with nothing catching it.
- **Fix:** declare one custom property where the admin bar is styled (for example `--admin-bar-h: 78px`), use it in both places, and keep the e2e centring case for admin.

None of these blocks the release.

## Not covered

- I did not render a build myself. This round relies on A's captures and the e2e results in `NOTES.md`, which match the code I read.
- WebKit and Safari, real devices and screen readers.
