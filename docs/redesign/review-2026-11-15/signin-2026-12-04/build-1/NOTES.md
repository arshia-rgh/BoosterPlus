# Split sign-in, build 1: implementer A's notes (4 December 2026)

Implements [SPEC.md](../SPEC.md). Uncommitted.

## Deviations from the spec

- **§4, "Animated scenes: Off" (coordinator's option 3):** the stage does not read `playora.scenes` on any portal. "Animated scenes: Off" governs the 3D stage tier, and this 1.16 s CSS logo settle isn't a scene. OS reduced motion, forced colours and the account's Reduce motion already stop it. On admin and pro the key could never be set: they are separate origins with no scenes toggle. Reading the key put the `playora.scenes` marker into the admin and booster bundles, which fails `check-scene-budget.mjs --boundary`. That check is unchanged.
- **§3.3, the `wait` hiding:** it applies at every motion setting, not only inside the motion media query. The motion guard (`ui/motion-guard.test.ts`) requires every rule inside `prefers-reduced-motion: no-preference` to also check the account's setting, `:not([data-motion="reduce"])`. The server sends `data-motion="reduce"` until hydration, so a gated hide would show the logo, hide it at hydration, then play it. Under any motion-off setting the stage is now empty during the session check and the still logo arrives with the card. The 4 s no-JavaScript reveal is kept.
- **§3.1, the `play` rules:** they are gated on `:where(html:not([data-motion="reduce"]))`, as the motion guard requires. This is safe because `play` is set only after hydration.
- **§3.1, CSS longhands:** the animations are written as longhand properties. The build minifier turns an `animation` shorthand with no name into `animation:none`, which drops the duration, easing and fill mode.
- **§1.2, full bleed:** a features-layer `:is(.workspace-experience, .admin-app) .page { padding-inline: var(--wrap-margin) }` beat the legacy full-bleed rule, so the split started 64 px from the edge. `sign-in.css` now sets the sign-in page's `padding-inline: 0`, and the single card's inline padding becomes `calc(2 * var(--wrap-margin))`. Measured on all three portals from 320 to 1023 px: the card's position and width are unchanged.
- **§1.2, the admin frame:** the admin top bar is 78 px and scrolls away; it does not stick like the 64 px storefront header. On admin the frame is `calc(100svh - 78px)` tall and sticks at 0, so the logo is centred below the bar and stays in view when scrolled.
- **§8.2 item 11, overlay:** the path data is exactly the asset's, and the test checks that. The raster at 460 px differs on about 125 edge pixels, with alpha within 10/255, because the parts are drawn as separate paths. The test accepts alpha differences of up to 10/255.

## Checks

All of these ran on 4 December 2026. The build, server, portal and browser checks ran against A's private build (a scratch copy of `frontend/`); `frontend/build` was not touched.

| Check | Result |
| --- | --- |
| Typecheck, all three apps | Pass |
| ESLint, Stylelint and Prettier on the changed files | Pass. `DESIGN.md` already failed Prettier at HEAD and was not reformatted. |
| `i18n:check` (catalogs, source and audit) | Pass, no new keys |
| Vitest, the full suite | 469 files, 3,710 tests: all pass |
| Full build, including `budget:home`, `budget:experience` and `budget:scenes --boundary` | Pass. Shared CSS is unchanged at 9,210/9,216 gz bytes, and the admin and booster bundles contain no scene code. |
| CSS growth, each file minified and gzipped | `sign-in-gate.css` 280 → 989 B and `sign-in.css` 1,231 → 1,290 B: +768 B in all, within the 1.5 KB limit |
| `test:server` | 26/26 pass |
| `test:portals` (Chromium) | 5/5 pass |
| `tests/e2e/sign-in-split.spec.ts`, desktop and mobile projects | 46/46 pass |

Earlier failed runs, kept as evidence: the scene boundary failed on `playora.scenes` until option 3 was applied. The first split runs then failed on the 64 px page padding, on the minified animation shorthand, and on the admin header offset. They also failed because two "never replays" checks were wrong (finished fill-both animations stay listed, so the test now compares the animations before and after) and because of the overlay tolerance.

## Captures

Every capture is in this folder, from Chromium, with the logo settled.

- **Portals at 1440, 1024, 900 and 390:** `customer-*.png`, `admin-*.png`, `pro-*.png`.
- **Other states:**
  - Arabic: `customer-ar-1440.png`;
  - 200% text: `customer-text200-1440.png`;
  - the admin authenticator step: `admin-authenticator-1440.png`.
- **Motion filmstrip:** `filmstrip-0000ms.png` to `filmstrip-1200ms.png`, at 0, 300, 600, 900 and 1,200 ms. Each frame is the paused animation, not a timed capture.

Not covered: WebKit and Safari, real devices, screen readers, and a pixel comparison with the live page below 1024 px. That geometry was measured against the pre-change layout in the same build instead.
