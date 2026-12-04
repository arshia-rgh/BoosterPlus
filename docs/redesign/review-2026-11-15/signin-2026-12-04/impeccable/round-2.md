**PASS**

# Split sign-in · impeccable · round 2 (build 2)

4 December 2026. I rechecked my round-1 findings and looked for regressions from the five build-2 changes in `build-2/NOTES.md`.

**Where:** the running storefront dev server on `127.0.0.1:5231` serves the current source, including `--sign-in-bar`, `brandDecided` and `revealed()`. All probes were read-only: every non-GET request aborted, nothing started or stopped, nothing written to `frontend/build`.

**Limits of that server:** it is the storefront app only, so `/admin/login` is its 404 page. I checked admin from the build-2 captures and the code. Its dev mode also isn't the minified build, so the longhand-animation point from round 1 isn't re-proven here; A's build and the 58 e2e cases cover it.

Probe scripts and logs are in my scratchpad (`probe-r2*.mjs`, `r2/probe.log`).

**Counts:** P0 0, P1 0, P2 0, P3 1, an observation carried over from round 1.

## Round-1 findings

| Finding | Result | Evidence |
|---|---|---|
| **P2:** a slow session check rebuilt the logo | **Fixed** | **Session held 5 s, sampled every frame:** the reveal shows the still logo at 4,183 ms, `data-brand` goes `wait` → `still` at 5,395 ms, and the lowest mint-part opacity never drops below 1 after the logo first shows (0 dips). No animation runs.<br>**Edge case, session held 3.95 s:** the logo shows at 4,017 ms, then `still` at 4,167 ms, again with 0 dips. `revealed()` reads the reveal animation's own `currentTime`, so it also holds for a mount after client navigation. |
| **P3:** phantom vertical scroll | **Fixed** | `scrollHeight − innerHeight` is **0** for customer at 1440 × 900, 1280 × 800 and 1024 × 768, and for booster at 1440 × 900. Where the booster card is taller than the window, the scroll equals exactly what the card and its bottom margin need (30 px at 1280 × 800, 56 px at 1024 × 768), so there's no extra.<br>**Admin:** its `--sign-in-bar` is 78 px, which matches the 78 px admin bar I measured in round 1, border included. That gives 0 extra scroll by the same arithmetic. I didn't measure it live this round, because no server serves the admin build. |
| **P3:** admin's copied 78 px | **Fixed** | It appears once now, as the admin value of `--sign-in-bar`, and both the split's minimum height and the sticky frame use that property. |
| **P3 (observation):** on customer, the logo sits about 94 px below the card's centre | **Unchanged, by the spec** | The logo is still centred in the visible area below the header (logo y 483 = visible centre 483 at 1440 × 900). This follows SPEC §1.2, needs no fix, and I'm leaving it with the art director. |

## Regression check of the five changes

1. **The reveal check:** see the P2 above. Under emulated reduced motion with a 1.5 s session, it goes `wait` → `still` at 1,710 ms with 0 animations, so it holds.
2. **`--sign-in-bar`:**
   - **Customer and booster:** the sticky frame starts at y 65, exactly the bottom of the header (64 px plus its 1 px border). At 1440 × 560, scrolled to the bottom (customer 81 px, booster 241 px), the frame stays at 65 → 560 and the logo stays in view, centred, at y 272–353. There's no overlap with the header.
   - **Admin's frame** still sticks at 0, which is right for its scrolling bar.
3. **`play` → `still` after 1,300 ms:**
   - `play` was set at 206 ms after load and switched to `still` at 1,516 ms.
   - **Just before the switch:** all four parts were at opacity 1, with an identity `matrix(1, 0, 0, 1, 0, 0)` transform.
   - **Just after:** opacity 1, `transform: none`.
   - There's no visual change at the switch, so no snap or flicker, and nothing runs afterwards.
4. **`brandDecided`:**
   - Every probe page settles on `still` after the assembly.
   - A later mount starts at `still`, covered by the new `sign-in-layout-motion.test.tsx`. I didn't separately drive a remount in the browser.
5. **Geometry against round 1:** unchanged.
   - **1440, 1280 and 1024 (customer and booster):** the logo is centred in its half and in the visible area below the header. The card is 400 px at x 880, 760 and 568. The mark is hidden, and there is no sideways scroll.
   - **1023 and 390:** the stage is `display: none`, the mark shows, and the card is at x 312 and 32, as before.
   - **The build-2 admin captures** at 1440 and 1024 match build 1.

## Not checked

- **Admin, live.** No running server serves the admin build; I used captures and code.
- **The full e2e suite.** It needs a server on 4173, which I don't start. I relied on A's 58/58 and my own probes.
- **A browser-driven remount, resize or rotation replay.** These are covered by A's unit tests.
- Safari, real devices and screen readers.
