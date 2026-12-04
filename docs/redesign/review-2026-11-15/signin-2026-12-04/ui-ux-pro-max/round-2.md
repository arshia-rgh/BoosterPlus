**PASS**: no P0 or P1, and no new findings.

# ui-ux-pro-max · split sign-in · round 2 · build 2

4 December 2026. I checked that my round-1 findings are fixed and looked for regressions in build 2, the uncommitted working tree, which `build-2/NOTES.md` describes.

**How I tested:**
- I built a fresh scratch copy of the working tree in my own temp folder (`npm run build` passed, including "admin/booster bundle: no scene code").
- I served it on a private port, 4392, and stopped it afterwards.
- I did not touch `frontend/build`, the review servers or any code, and committed nothing.
- Sessions were mocked as signed out, and non-GET requests outside `/api/v1/auth/` were aborted.
- Chromium only, with `--disable-gpu`.
- Scripts and logs are in `round-2/`. `r2.mjs` is new: it samples the logo on every frame for slow sessions, and checks resizing and scrolling. `probe.mjs` is the round-1 probe, re-run unchanged.

## The round-1 findings

| Finding | Status | Evidence |
| --- | --- | --- |
| **P2-1:** a slow session check rebuilds the logo | **Fixed** | Sampled every frame: `minAfterFull` is the lowest opacity of the mint parts once the logo was first complete. Customer unless noted.<br>• **Session at 0 ms:** wait → play at 175 ms → still at 1,485 ms. The single assembly is unchanged.<br>• **At 3,500 ms:** play at 3,601 → still at 4,901, and `minAfterFull` 0.9998. It plays once, just before the failsafe would fire.<br>• **At 3,950 ms:** still at 4,041 with no play. The 3,900 ms check catches it.<br>• **At 4,100 ms:** the logo is complete at 4,032 and goes still at 4,188, with `minAfterFull` 1.<br>• **At 5,000 ms:** customer, admin and booster all show the complete logo at about 4.05 s, go still at about 5.1 s, and `minAfterFull` is 1.<br>• **Round-1 probe, 5.5 s:** `wait/svg1/p1` at 4,072 → `still/svg1/p1` at 5,697. The drop to 0.91 seen in round 1 is gone. |
| **P3-1:** a needless page scroll | **Fixed** | Where the card fits, `scrollHeight` now equals the window height on all three portals: customer and booster at 1440×900, 1440×1200, 1280×1000 and 1024×768; admin at 1440×1200 and 1280×1000.<br>Round 1 was +1 px, and +14 px on admin.<br>Where the card is taller than the window, the page scrolls only as far as the card and its bottom margin need (`scrollHeight` = need ±1).<br>The 78 px now appears once, as the admin value of `--sign-in-bar`. |
| **P3-2:** the admin logo above centre after scrolling | **Unchanged, accepted** | The frame still sticks at 0. The logo stays in view at every scroll position, as in round 1. Cosmetic only. |
| **P3-3:** "Animated scenes: Off" | **Unchanged** | It still plays: `play`, 4 animations. My accept stands, and so does the request for the art director's or owner's explicit sign-off. I can't find it recorded in `build-2/NOTES.md` or this folder, so the coordinator should log it. |

## The other build-2 changes

- **Settle to `still` after 1.3 s.** Customer resized 1440 → 900 → 1440 after settling: `still`, 0 animations, and no frame below full opacity, so no replay. Admin loaded at 900 then widened to 1440: `still`, the SVG at opacity 1, 0 animations, so the logo arrives whole and doesn't assemble late.
  - Switching from `play` to `still` drops the animation rules only after the end state is reached, so nothing jumps (`minAfterFull` 0.9998 across the switch).
- **`brandDecided` on every decision.** This is covered by the implementer's new unit test. I didn't probe a remount with motion off beyond the reduced-motion case below, which is unchanged: `wait` during the loader with the SVG at 0, then `still` at opacity 1 with 0 animations.
- **Reading the reveal animation instead of the page clock.** Below the split the stage is `display: none`, so the reveal animation doesn't exist there and that path picks `play`. That's harmless: the stage is hidden and settles to `still` 1.3 s later, which the 900 → 1440 case confirms.

## Regression sweep (same probes as round 1)

| Area | Result |
| --- | --- |
| Accessibility | axe finds 0 violations on all three portals at 1440 and 1024. The stage's accessibility tree is empty, there is no landmark in it, there is one h1, and the first eight Tab stops are identical to round 1. |
| Geometry | Split at exactly half on every portal and size. The logo is centred below the header (customer and booster logo top 442, admin 448 at 1440×900), the card is 400 px and top-aligned, and there's no sideways scroll. |
| RTL | Arabic at 1024 and 1440: the stage is on the right, the seam hairline sits at the stage's left edge, and the SVG is `direction: ltr`. |
| Zoom and text | 125% at 1280 and 1440, and 150% at 1920, still split. 150% at 1440 and 200% at 1920 give the single card with the mark showing. |
| Visual | `build-2/admin-1440.png` and the others match build 1 in layout. |

## Not covered

- WebKit and Safari, Firefox, real devices, and screen-reader software.
- My own CLS measurement.
- A real device rotation, as opposed to a viewport resize.
- Pixel parity below 1024 against today's live page.
