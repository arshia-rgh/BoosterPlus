# threejs review: multilingual branch, round 1 (4 December 2026)

Reviewer: threejs. Build: `feat/playora-i18n` at `5a51a9c6`, on `http://i18n-threejs.localhost:5401`. Evidence (not in the repository): the session scratchpad folder `i18n-review/threejs/`.

**Verdict: FAIL.** P0 0, P1 2, P2 1.

Only the rank coins (`catalog/medallion*.tsx`) run live; they are correct in Arabic (right stops, art not mirrored). Other stages show posters only; `ScenePreferenceControl` is not mounted anywhere.

## THREE-I18N-01 (P1): the jade ladder fill highlights the mirrored ranks in Arabic

Custom boost, package pages and order progress, Arabic, 1440/768 (main track) and the small bar. Elite → Mythic at 1440 drew jade at x 649–1074 instead of 819–1244. The fill uses `clip-path: inset()`, which is physical. Fix: `.rank-ladder-fill:dir(rtl) { scale: -1 1; }` in `app/i18n/locale-scripts.css`; add an RTL regression check that the fill spans the stops `--ladder-from` to `--ladder-to`.

## THREE-I18N-02 (P1): the home hero climb line no longer joins Now to Goal in Arabic

Home, Arabic, 1440 and 1024. The Now/Goal boxes use `inset-inline-start` and move; the SVG stroke and the rim gap on `.home-portal::after` stay. Fix: `.home-pair-stroke:dir(rtl)` and `.home-portal:dir(rtl)::after` get `scale: -1 1`; never flip the picture.

## THREE-I18N-03 (P2): English catalog text scrambles in RTL blocks

Package page and custom boost fields, Arabic: "account play-25", "?How would you like to play". Fix: `dir="auto"` or `<bdi>` on catalog-authored text (subtitle, option and field labels, unit words).

## Coverage

| Surface | en | ar | fr | ru | ja | zh | Widths |
|---|---|---|---|---|---|---|---|
| Home hero pair and track | ✓ | ✓ (01, 02) | ✓ | ✓ | ✓ | ✓ | 1440, 1024, 768, 390 |
| Custom boost ladder and fill | ✓ | ✓ (01) | ✓ | ✓ | ✓ | – | 1440, 768, 390 |
| Package page ladder | ✓ | ✓ (01, 03) | ✓ | ✓ | – | ✓ | 1440, 768, 390 |
| Shop item picture | ✓ | ✓ | ✓ | ✓ | – | ✓ | 1440, 768, 390 |
| Order rank-up card and ladder | ✓ | ✓ (01) | – | ✓ | ✓ | – | 1440, 390 |
| Live 3D coins (GPU) | home | custom boost | – | – | – | – | 1440 |

Not seen: the order moments in any language (the 5401 fixture's completed boost is outside the window); admin and booster (no scene code).

## Round 2 (4 December 2026): PASS
P0 0 · P1 0. THREE-I18N-01: Arabic ladder fill and the small From/To bars compute `scale: -1 1` and span the right ranks (custom Elite → Mythic, order Legend → Mythic, package). THREE-I18N-02: home climb line joins Epic V (bottom right) to Legend V (top left), rim gap at top left; art, emblems and coins not mirrored. THREE-I18N-03 partly fixed (P2): package price-panel subtitle and fact label lacked isolation; fixed after this round (`dir="auto" lang="en"`) and passed by ui-ux-pro-max round 3. No new problems on Arabic stage pages after the layer fix at 1440/768/390. Not re-checked: live GPU coins.
