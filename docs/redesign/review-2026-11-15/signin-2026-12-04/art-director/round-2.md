**PASS**: 0 P0, 0 P1, 0 P2, 0 P3 open

# Art director · split sign-in · round 2 · build 2

4 December 2026. I checked build 2 against my round-1 findings and looked for regressions. My sources were `build-2/NOTES.md`, the current `sign-in-layout.tsx` and `sign-in-gate.css`, the DESIGN.md diff, and every `build-2/` capture compared byte for byte with `build-1/`. This was read-only.

## Round-1 findings

| Finding | Result |
| --- | --- |
| **P3-1: replay when the stage is shown again** | **Fixed.** 1,300 ms after `play`, the effect sets `still`; the assembly settles at 1,160 ms. The timeout is cleared on unmount, and later mounts start at `still` (`brandDecided`). A stage hidden below 64rem when `play` is set also goes to `still`, so it is never assembled late. A real resize or rotation wasn't exercised; the unit test of the switch covers the mechanism. |
| **P3-2: rebuild after the 4 s reveal** | **Fixed.** `revealed()` reads the SVG's own `brand-reveal` animation (`currentTime ≥ 3,900 ms`), and the stage then goes to `still`. Reading the animation rather than the page clock is right for client-side mounts. The e2e case (session held 5 s, no mint part below opacity 1 from 4.1 s) is the right acceptance check. |
| **P3-3: admin bar literal** | **Fixed enough.** The 78 px now appears once in the sign-in code, as the admin value of `--sign-in-bar`. `admin.css` (line 204) still carries its own `min-height: 78px`, so the value exists in two files rather than being shared. But the e2e centring case covers admin, so drift between them is now caught. That was the risk I raised. Closed. |

The other build-2 changes (impeccable's slow-session P2, design-taste and impeccable's extra-scroll P2, and design-pro's motion-off remount P3) are consistent with my spec and add nothing I object to:
- `--sign-in-bar` (header plus its 1 px border) removes the 1 px of page scroll.
- Setting `brandDecided` on any decision removes the blank frame on a remount with motion off.
- The DESIGN.md §6.9 wording (64rem is about a 1,039 px window with classic scrollbars; no replay on re-show or after 4 s) is accurate.

## Regressions

- **Admin captures (1024, 1440, 390, 900), customer 200% text, and pro 390 and 900** are byte-identical to build 1.
- **Customer 1440, 1024, 900, 390 and Arabic, pro 1024 and 1440, and the admin authenticator step** differ only in the site header's bottom hairline, which is now drawn.
  - **Cause:** the header's edge is a scroll-driven animation over the first 8 px (`site-chrome.css`). These pages no longer scroll, so the timeline has no range and the edge shows in its resting colour, as on any other short page.
  - **Not a defect.** At 1440 the hairline meets the stage seam in a clean T at (719, 64), which reads better than build 1.
- **The layout is unchanged:**
  - the logo is centred at y ≈ 481 at 1440 and 300 px wide at 1024;
  - the card sits at 880–1279 at 1440;
  - the Arabic halves are swapped and the wordmark is not mirrored.
- **The filmstrip matches build 1** (letters only at 0 ms; P in, shard rising and arc A entering at 300 ms; settled by 1,200 ms). It is 1 px taller from the capture crop.
- **The CSS grows by 791 B gz in all** (limit 1.5 KB), the root CSS is unchanged at 9,210/9,216, and `--boundary` passes.

## Note (not a finding)

The app hydrates under React's `StrictMode` (React Router's default `entry.client`). In development, a `SignInLayout` that mounts with `ready` already true would run its decision effect twice. The first run sets `brandDecided` and `play`; the second sees `brandDecided` and sets `still`, so in a dev server the logo wouldn't animate on such a mount.
- On a normal load `ready` is false at mount (the session check is pending), so this doesn't occur.
- Production doesn't double-run effects.
- Mention it to anyone checking the motion in `npm run dev`. No change is required.

## Not covered

- I did not render a build myself; this relies on A's captures and test results, which match the code I read.
- WebKit and Safari, real devices, screen readers, and an actual window resize or rotation.
