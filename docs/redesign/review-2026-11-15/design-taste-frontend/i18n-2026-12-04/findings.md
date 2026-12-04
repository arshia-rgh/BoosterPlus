# design-taste-frontend review: multilingual branch, round 1 (4 December 2026)

Saved by the parent from the reviewer's report (subagents cannot write files). Evidence: session scratchpad `i18n-review/design-taste-frontend/` (`shots/`, `v/`, `work/`). Production build on `i18n-taste.localhost:5401–5403` against the fixture; one real sign-in per role, then the review shortcut. Headless Playwright (Static tier): no claim about live 3D or motion.

- **TASTE-I18N-01 · P0** cascade layers reordered on translated pages (`tokens, overrides, reset, …` on `/login?lang=ar`). Arabic `p.wrap.home-later` margin 0, x 128–1440, cut at the right edge; `.btn` line-height differs from en; ar/ja/zh h1 keep Latin tracking and leading; `.wrap`, `.skip-link`, bidi rules, `.money`, `.selection-bar-figure` and admin `[data-phone-only]`/`[data-edit-entry]` hiding exposed. Fix: order statement first in `locale-scripts.css`; test `overrides` last under `?lang=ar`.
- **TASTE-I18N-02 · P1** authored and Latin text not bidi-isolated in RTL (".skins, ownership verified 412", "?How does custom boosting work", ".Pick a package…", English article right-aligned with mirrored bullets, admin "Diamonds · 514", booster goal "★Mythic · 0★ ← Mythical Honor · 25"). Fix: `dir="auto"` plus `.bidi-auto` on authored text, `<bdi>` per composed segment.
- **TASTE-I18N-03 · P1** buying steps hard-coded English (`site/buying-steps.tsx:4-9`).
- **TASTE-I18N-04 · P1** Russian: Cyrillic falls back to Arial with Latin display tracking. Fix: `:root:lang(ru)` system stack; `:lang(ru)` headings `font-stretch: normal`, light tracking.
- **TASTE-I18N-05 · P1** workspace tab bar, fr/ru at 390 and 320: "Ventes" off-screen at 320, labels touch at 390. Fix: equal columns, wrapping labels, 44 px targets.
- **TASTE-I18N-06 · P1** admin and booster status pills English (`orders/admin-list.tsx:406`, `fulfillment/booster-workspace.tsx:375`).
- **TASTE-I18N-07 · P1** `/login` ar: inline error English, period lost (`identity/identity.tsx:637`).
- **TASTE-I18N-08 · P1** package "What's included": star unit English ("1 star", ar "star 1"), `catalog/package-scope.tsx:74-75 unitFor()`. Fix: translated count in `<bdi>`.
- **TASTE-I18N-09 · P2** booster route line fixed "→" and English "stars" (`work-presentation.ts routeLine`).
- **TASTE-I18N-10 · P2** featured rank plate, ar: emblems right to left, caption "Legend V → Mythic".
- **TASTE-I18N-11 · P2** ja/zh breaks split words and leave one-character orphans.
- **N-1 (not counted)** catalog, FAQ, news, listing and order-title content stays English on translated pages: needs localized content fields (owner or backend).

## What held up
Header, footer, rows, chevrons, arrows, progress fills and rank ladder mirror; rank sprites, logo and art do not. Arabic tab order right to left with a visible 2 px ring. No sideways scroll. Money and dates localized ("283,50 USD", "4 déc. 2026", ar "USD 283.50" isolated). fr/ru buttons, filters and cards wrap. Geeza Pro, Hiragino, PingFang, no tofu.

## Coverage
Home in all languages; hub, package, configurator, article, sign-in, orders, order payment/progress, tab bar at 320 viewed in selected languages, the rest by detectors (overflow, clipping, English leftovers). Admin orders, coupons, order and booster record viewed in ar. Not covered: live 3D/motion, dialogs, admin form and package validation errors, 768 beyond home and configurator, Safari, devices.

## Verdict
**FAIL**: P0 1 · P1 7 · P2 3.

## Round 2 (4 December 2026): FAIL
01, 03, 04, 06–10 fixed (11 Japanese only; zh 攻略 split P2). Open P1: TASTE-I18N-02 narrowed (hub featured details, service-row line, package description and fact label, pricing body, account description and payment summary); TASTE-I18N-05 tab labels collided at 320. New P2: Arabic admin product name split across lines.

## Round 3: PASS
Hub, package, pricing and account text read in order; at 320 French and Russian tab labels hyphenate inside their own tabs. P2: two Arabic paragraphs (package "What's included", account selling point) still showed a leading full stop; isolated after this round (`.package-summary .disclosure-panel p`, `.account-selling-point p`, plus `.immersive-excerpt`, `.shop-product-description p`), not re-reviewed.
