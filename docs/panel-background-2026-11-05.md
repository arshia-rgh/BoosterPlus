# Panel background — 5 November 2026

## Delivery

Signed `47ece0a92e00ca598f99237bb48c92438ece909d` is live at unchanged schema 60, with no migration, after the owner replied "Yes, deploy it" to "Deploy 47ece0a panel background update?". This approval covers this one release. Exact CI `42000505394`, image build and scans `42005366500`, signature and scanner controls, preflight, activation and final verification passed, and eight services are healthy. The whole deployment took about two and a half minutes. No pre-release backup was taken, under the standing pause; the last good recovery point is 12:36 Tehran on 5 November, and its restore has not been tested.

Thirty anonymous, read-only live browser cases passed at 390 and 1440 pixels. Public pages load the picture. Signed-out panel addresses show their sign-in pages and load no picture. Because no one signed in, the plain panel itself was not observed live; it was observed on built hosts and in fixtures.

Active manifest `/srv/playora/releases/47ece0a/deployment.env`; next-release baseline `/srv/playora/releases/47ece0a/release-state.json`. Previous signed `367dbb4` is retained, application rollback remains unqualified, a forward fix may be required, and production must never migrate down. Private release evidence: `.cache/panel224/` and `/srv/playora-qualification/panel224/`.

## Decision

The owner asked a senior UI/UX designer whether the customer, booster and admin panels should keep the decorative background picture or look like the approved UX223 proposal previews, which had none. The designer decided to remove it from all three panels and keep it on public pages: customer medium confidence, booster and admin high. The owner replied "Yes, remove it".

The reasons were task focus and low value, not legibility. Text passed contrast either way, and cards are opaque. On carded pages only a fragment of the picture showed, on the unframed order delivery page a castle sat behind payment text, and on the admin panel the brightest parts of the picture were lighter than the cards.

## Result

- Panels show the existing page colour, `--bg` `#071611`, and never render or download the picture or its drift animation.
- `AmbientBackdrop` takes a `panel` prop and writes `data-surface="panel"` or `"art"`. All picture CSS is scoped to `art`. Keeping the base layer preserves the exact page colour, including over the admin body colour `#0d1713`.
- The choice follows the route layout, not the referrer. The admin and booster applications are always panels; the storefront application uses the `routes/workspace` match. React decides this at render, so a panel page cannot flash the picture while loading.
- Public pages, including `/terms` opened from a panel, keep the picture, the drift and the reduced-motion fallback.
- The customer and booster corner glow is unchanged. The admin panel remains flat.

## Evidence

Private evidence: `/srv/playora-qualification/ux223/backdrop-capture1/` (comparison captures), `backdrop-fix1/` (focused checks and final captures) and `backdrop-parent1/` (the same checks on unchanged `800f4cc`).

- Senior designer rendered review of the implementation: PASS, no defects caused by this change, at 320, 390, 820 and 1440 pixels. Pixel samples show `#071611` at gutters and short-page bottoms.
- Passed: format, lint on changed files, two scoped component files, build and home budgets, the public picture cases, 40 final capture cases, and the customer panel assertions on the built storefront. Built admin and pro hosts confirm the plain surface with no picture request.

## Failures retained

- `backdrop-capture1` attempt 1 could not find the browser: wrong browser path in the capture script.
- `typecheck` in `backdrop-fix1` failed only on an unused import in the temporary capture spec, which is not in the repository. The normal hook runs the type check on the tracked tree.
- `test:portals` fails after both widths pass, because its fixture has no response for three newer read paths: `/admin/seller-discounts`, `/booster/wallet/balance` and `/wallet/balance`. The unchanged parent fails identically.
- `workspace-chrome` fails both widths at the booster drawer's Security link, expecting `/booster/account/security` and receiving `/account/security`, in this ad hoc server setup. The unchanged parent fails identically. The steps after that point do not run for the booster role in this setup, but the new panel assertions come before it and pass for both roles.

## Limits

Static Chromium fixture captures only: no real devices, Firefox or WebKit, and no motion or live navigation observed. The drift animation's battery and GPU cost was never measured. No authenticated live journey ran.

## Separate proposals, not implemented

Handled in `docs/panel-design-fixes-2026-11-05.md`. The designer noted existing issues that need their own previews and owner approval: the glow is cut hard under the customer and booster header, the wallet card nearly matches the page inside the glow, the booster sidebar rule stops before long content ends, the admin refund page has a blank 30-pixel `#0d1713` strip at the bottom, and the order delivery page has an unframed indented block.
