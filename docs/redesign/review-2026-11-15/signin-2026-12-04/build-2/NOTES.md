# Split sign-in, build 2: implementer A's notes (4 December 2026)

These are the round-1 fixes on top of [build 1](../build-1/NOTES.md); build 1's deviations still stand. Nothing is committed.

## Changes

1. **A slow session check no longer rebuilds the logo** (P2, impeccable). When `ready` arrives, `SignInLayout` reads the no-JavaScript reveal animation on the SVG. If that animation has reached 3,900 ms, the logo has already shown, so the stage goes to `still` instead of `play`. The check reads the actual animation rather than the page clock, so it is also right for a mount after client-side navigation.
2. **There is no extra page scroll** (P2, design-taste and impeccable). A new property, `--sign-in-bar`, holds the bar above the page with its 1 px border: `calc(var(--header-h) + 1px)` on customer and pro, and 78 px on admin. Both the split's `min-block-size` and the sticky frame use it. The 78 px now appears once, as that property's admin value, matching `.admin-top bar`'s `min-height` in `admin.css`. `admin.css` is not touched. On admin the frame still sticks at 0, because that bar scrolls away.
3. **The assembly no longer replays when the stage is shown again** (P3, art director). 1,300 ms after `play` is set, `data-brand` becomes `still`. The assembly settles at 1,160 ms.
4. **A remount with motion off no longer blanks the logo for a frame** (P3, design-pro). The module flag, now `brandDecided`, is set on any decision, so every later mount starts at `still`, not `wait`.
5. **DESIGN.md §6.9:** the split starts at `64rem` of page width, which is about a 1,039 px window with classic scrollbars. The motion line now also covers showing the stage again and a session check slower than 4 s.

## Tests added or changed

- **`sign-in-layout.test.tsx`:** `play` becomes `still` after 1,300 ms (fake timers), and a later rerender stays `still`.
- **New `sign-in-layout-motion.test.tsx`:** in a fresh module instance with Reduce motion on, the first mount is `still`, and the next mount starts `still` with no `wait` frame.
- **`sign-in-split.spec.ts`:**
  - **No extra scroll:** on all three portals at 1440 × 900 and 1024 × 768, the page scrolls no further than the card and its bottom margin need.
  - **Slow session check:** with the session held for 5 s, the stage ends at `still` with no running animation. From 4.1 s on, no mint part ever drops below opacity 1 (sampled every frame).
  - **No replay:** the replay and recovery cases now expect `still` with no animations once the logo has settled.

## Checks

The build, budgets, server, portal and browser checks ran on A's private copy of `frontend/`; `frontend/build` was not touched.

| Check | Result |
| --- | --- |
| Typecheck, all three apps | Pass |
| ESLint, Stylelint and Prettier on the changed files | Pass |
| `i18n:check` | Pass, no new keys |
| Vitest, touched files | 7/7 pass |
| Vitest, full suite | 470 files, 3,712 tests: all pass |
| Build, including the home, experience and scene budgets and `--boundary` | Pass. Shared CSS is unchanged at 9,210/9,216 gz bytes, and the admin and booster bundles contain no scene code. |
| CSS growth, minified and gzipped | `sign-in-gate.css` 280 → 1,012 B and `sign-in.css` 1,231 → 1,290 B: +791 B in all, under the 1.5 KB limit |
| `test:server` | 26/26 pass |
| `test:portals` (Chromium) | 5/5 pass |
| `sign-in-split.spec.ts`, desktop and mobile projects | 58/58 pass |

## Captures

Every capture is in this folder, from Chromium, with the logo settled. The file names are the same as in build 1.

- **Portals at 1440, 1024, 900 and 390:** `customer-*.png`, `admin-*.png`, `pro-*.png`.
- **Other states:**
  - Arabic: `customer-ar-1440.png`;
  - 200% text: `customer-text200-1440.png`;
  - the admin authenticator step: `admin-authenticator-1440.png`.
- **Motion filmstrip:** `filmstrip-0000ms.png` to `filmstrip-1200ms.png`. Each frame is the paused animation, with the page clock frozen so that the 1.3 s settle doesn't switch the stage to still partway through the strip.

Not covered: WebKit and Safari, real devices, screen readers, and an actual window resize or rotation (the replay fix is covered by the unit test of the switch to `still`).
