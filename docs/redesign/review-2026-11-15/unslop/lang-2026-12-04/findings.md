# Unslop review: header language switcher and language in the URL (4 December 2026), round 1

Saved by the parent from the reviewer's report (the reviewer could not write files). Screenshots: `/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/lang-review/unslop/` (`S/` below).

Environment note: during this round the review servers had no API proxy key (every `/api/*` returned 503) and, after 13:07, stale client assets (the clone was rebuilt under them), so only the first capture run was hydrated. Both were the parent's setup errors, not product defects.

**Audit.** Light slop, polish pass. Globe plus plain code, native names, no flags or emoji; reuses the "Shop for which game?" popover; jade only as selection. Nothing reads as AI-made. Problems: cookie redirect behaviour, RTL placement, small mismatches with Help and Sign in.

## Findings

- **UNSLOP-LANG-01 (P1)** English row bounces back to the saved language. Only the hydrated left-click saves `en`; middle-click, new tab, copied link, pre-hydration and no-JS go to `/games` and the cookie 302s back. "Keep English" does nothing without JS. Fix: English row and "Keep English" link to `/en/<path><query>`; the server answers `/en…` with a 302 (not 301) that sets `playora_locale=en` (1 year, Lax, Secure on https), `Cache-Control: private, no-store`, `Location` = unprefixed path. "Keep English" becomes an `<a>`. Hreflang and x-default stay unprefixed.
- **UNSLOP-LANG-02 (P1)** Back does not return to English: `/games?sort=new` → Русский → Back stays on `/ru/games?sort=new` because the refetch is cookie-redirected. Fix: skip the cookie redirect when `Sec-Fetch-Site: same-origin`; add a browser test.
- **UNSLOP-LANG-03 (P1)** Arabic at 1024–1279: the tooltip sits beside the icon (`S/tip-store-ar-1100.png`), is clipped on booster sign-in (`S/tip-booster-ar-1100.png`), and the booster page is 1106 px wide at 1100 because the hidden tooltip takes space. Cause: `inset-inline-start: 50%` with physical `translate: -50%`. Fix in `locale-scripts.css`: `:root:dir(rtl) :is(.header-help, .header-language)::before { translate: 50% 0; }`.
- **UNSLOP-LANG-04 (P2)** Trigger borrows `primary-nav-link`: jade hover underline that Help lacks; 36×44 at 1024–1279 while Help is 44×44. Fix: className `header-link header-language`.
- **UNSLOP-LANG-05 (P2)** Code sits ~2 px above the Help baseline (14 px in a 16 px row). Fix: drop `font-size: var(--fs-small)` from `.header-language-code`.
- **UNSLOP-LANG-06 (P2)** Panel opens under the logo before hydration (`S/booster-open-en-1440.png`); at 320 px English puts it at x=0, Arabic flush right. Fix: anchor to the inline end (`--menu-end`, default the page margin), JS sets max(page margin, distance to the trigger's end).
- **UNSLOP-LANG-07 (P2)** Strip answers are different controls: accept link 22 px tall, keep button 44 px with 12 px padding; wrapped "Keep" indents 12 px (`S/strip-id-390.png`). Fix in `language-suggestion.css`: both inline-flex, 44 px, no inline padding; keep muted, text on hover.
- **UNSLOP-LANG-08 (P2)** Native names use mismatched fallback fonts on English pages ("العربية" small, "简体中文" heavy; `S/open-out-en-1440.png`); Arabic strip tiny (`S/strip-ar-1440.png`). Fix the strip with an Arabic font stack and body size; the menu if bytes allow, else accept.
- **UNSLOP-LANG-09 (P2)** The check sits ~250 px from its name in the 320 px panel. Fix: check right after the name, `gap: var(--space-2)`.
- **UNSLOP-LANG-10 (P2)** Tabbing past the last row leaves the panel open (`S/tabbed-out-still-open-ar-1440.png`). Fix: hide on focus leaving panel and trigger.
- **UNSLOP-LANG-11 (P2)** `/ar/` returns 200 as well as `/ar`. Fix: 301 `/<prefix>/` → `/<prefix>`.

## Checked and fine

Redirects by curl (`?lang=ru` 301 keeps the rest of the query; `/en/games?a=1` 301; `/RU`, `/zh-Hans` 301 lowercase; path wins over `?lang`; `/xx/` 404; cookie 302 `private, no-store` with Vary). Menu links keep path and query with right `hreflang`, `lang`, `aria-current`. Accessible name contains the code in four languages. Hydrated popover aligned under the trigger in LTR and RTL 1440–390, focus on current row, Escape and outside click close it. RTL trigger mirrors. Code/globe widths match the table; one-row header with no sideways scroll in 7 languages at 1024/1280/768/375 (tightest gap 50 px, Japanese at 1024). Strip language and direction right, not sticky. Booster sign-in `?lang=` links correct.

## Coverage

Seen: signed-out headers en/ar/ru/ja at all 7 widths; signed-in space only via cookie; hydrated popover en and ar at every width; tooltip at 1100; booster sign-in 4 languages × 5 widths without JS; strip ar/ru/ja/id at 4 widths; redirects, links, Back. Not seen: real signed-in wallet chip and Menu sheet, booster workspace, canonical/hreflang tags, forced colours, reduced motion, 200% text.

## Verdict

**FAIL.** P0 0, P1 3, P2 8.

## Round 2 (re-check, 4 December 2026)

Setup: Maya signed in for real (wallet "USD 65.61"); Kairo in the booster workspace on 5413. Screenshots `S/r2*-*.png`.

Round 1: 01, 02, 03, 04, 05, 06, 07, 09, 10, 11 fixed (measured: `/en/…` 302 sets `en`; Back returns to `/games?sort=new#top`; RTL tooltip centred, scrollWidth = viewport at 1024/1100/1279; trigger 44 px, no jade hover; code and Help share y = 32; panel 16–304 at 320, never adds scroll; strip answers 44 px aligned at x = 16; check follows the name; Tab-out closes; `/ar/` 301). 08 strip part fixed (Geeza Pro, 16 px); menu part is now 14. Keyboard and pointer in four languages on storefront and booster: focus on current row, Escape returns focus with ring and the tooltip stays hidden, outside click closes, strip answers work and stay after reload.

IMPEC-08, Maya signed in, free space before the first action: 479 → 177 px, 430 → 128, 390 → 88, 376 → 74, 320 → 18 (globe needs 48). Hiding under 480 is acceptable: the Menu sheet lists all seven languages. Not a finding.

- **UNSLOP-LANG-12 (P1)** Booster workspace, 320–349 px, all languages: the header wraps to two rows (97 px; `r2-bw2-en-320.png`, `r2-bw2-ar-320.png`); one 57 px row at 360. Needs 350 px. Fix in a booster-only stylesheet below 360: shrink the wallet chip or hide the globe if language is reachable elsewhere.
- **UNSLOP-LANG-13 (P2)** After "Keep English" the strip is removed and focus falls to the body. Fix: move focus to `#main` or the heading.
- **UNSLOP-LANG-14 (P2)** `/ja/*` menu: "Русский" uses Hiragino's full-width Cyrillic (112 px vs 62–64; `r2-font-ja.png`). Fix: `.language-menu-row:lang(ru)` gets the Cyrillic system stack in `locale-scripts.css`. Deferred, accepted: on `/en` the Arabic row is a fallback face and a little smaller; fixing needs shared bytes.

Not recorded as findings: switching language in the booster replaces the history entry, so Back leaves the workspace; a typed `/ar/booster` shows English (nothing links to it).

Coverage: header en/ar/ru/ja at 1440–320 signed out and signed in; booster workspace en/ar/ru/ja 1440–320 with popover, focus, Escape, tooltip and switching; keyboard; `/en`, Back/Forward, trailing slash; strip; menu fonts on zh-Hans/ja/ru/en. Not covered: WebKit, real devices, screen readers.

**Round 2: FAIL.** P0 0, P1 1, P2 2.

## Round 3 (re-check, 4 December 2026)

Screenshots `S/r3-*.png`.

- **UNSLOP-LANG-12 (P1): fixed.** Kairo signed in: one 57 px row at 320, 344, 479, 600 and 767 in en and ar; globe hidden below 768; scrollWidth = viewport. The 44 px footer language select sits above the bottom tab bar at 320 and 390, and choosing `ar` loads `/booster?lang=ar` in RTL. The sign-in page keeps the globe (44 px at 390).
- **UNSLOP-LANG-13 (P2): fixed.** After "Keep English" focus moves to the page heading with a visible ring (`h1#home-title` on `/`, the h1 on `/games`); no scroll.
- **UNSLOP-LANG-14 (P2): fixed.** "Русский" is 64 px on `/ja`, `/zh-hans` and `/ar` (112 px before; `r3-font-ja.png`).

Regression, storefront en/ar at 1440 and 390: panel aligned to the trigger (end in LTR, start in RTL), inside the margins at 390; focus on the current row, Escape returns it; no horizontal scroll; header heights unchanged (65 desktop, 57 phone). Booster workspace at 1100: globe 44 px, header 65 px, en and ar.

Agreed with the parent: the booster workspace header's 105 px height at 480–599 comes from the "Booster workspace" label wrapping and predates this change (P2 follow-up if wanted).

Not checked: WebKit, real devices, screen readers, the Preferences language select.

**Round 3: PASS.** P0 0, P1 0, P2 0.
