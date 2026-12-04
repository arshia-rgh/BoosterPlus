# Unslop review: multilingual branch, round 1 (4 December 2026)

Saved by the parent from the reviewer's report (subagents cannot write files). Evidence `EV/` = session scratchpad `i18n-review/unslop/` (`v/` crops, `ar-public`, `ar-signed`, `b2/`, `dlg/`, `tools/`). Fixture content (catalog, listings, news, FAQ, policy, order titles, chat) is English and not reported as untranslated; its RTL layout is (06).

## UNSLOP-I18N-01 · P0 · all apps, all non-English: `overrides` layer drops near the bottom
French "D'autres jeux à venir…" flush at x=0; Arabic block starts at 128 px and runs off the right edge. `.home-later` margin-inline 64px en, 0 ar/fr; `.btn` `white-space: normal` en, `nowrap` ar. `foundation.tsx:11` links `locale-scripts.css` before route sheets; its `@layer tokens`/`overrides` blocks fix the order. All 17 `overrides` rules lose (`.wrap`, `.btn` wrapping, `.bidi-*`, `.money`, `.tabular`, `.skip-link`, `.visually-hidden`, focus, CJK heading leading, `.list-chevron`).
Fix: first line = `tokens.css:4` order statement; test `.home-later` margin and `.btn` wrapping match en/fr.

## UNSLOP-I18N-02 · P1 · `/`, `/how-it-works`, all non-English: buying steps in English
`site/buying-steps.tsx:4-9`. Fix: `home` keys, keep markup and `data-step-track`.

## UNSLOP-I18N-03 · P1 · order record and rank stage, `ar`: ladder fill not mirrored
Legend → Mythic order fills Epic–Grandmaster. Physical `clip-path: inset()` in `catalog/rank-ladder.motion.css` 37/62/77 and `orders/order-moment.motion.css` 74/84. Fix: RTL twin with start/end swapped; emblems stay unmirrored.

## UNSLOP-I18N-04 · P1 · `/`, `ar` 1440: hero climb stroke connects nothing
`home/hero-ladder.tsx:172` fixed LTR coordinates. Fix: `:dir(rtl) .home-pair-stroke{scale:-1 1}`; check rims at 1440/768/390.

## UNSLOP-I18N-05 · P1 · `ar`: rank routes read backwards
Admin goal "★Mythic · 0★ ← Mythical Honor · 25"; featured caption "Legend V → Mythic" under ← emblems. Fix: each end its own `<bdi>`, arrow by direction; same in featured caption.

## UNSLOP-I18N-06 · P1 · all apps, `ar`: authored English takes page direction
"Diamonds · Indonesia 514", FAQ "?How does…", full stops at line start in hub lead, payment policy, customer note; article bullets on the right of English sentences. Fix: `dir="auto"` on title, description, FAQ, article, policy, chat and note elements, or `unicode-bidi: plaintext; text-align: start`.

## UNSLOP-I18N-07 · P1 · sign-in, all portals, all non-English: empty-email error in English
`identity/identity.tsx:636-640`. Fix: `t()` keys in seven locales.

## UNSLOP-I18N-08 · P1 · admin orders cards (390/768), all non-English: status pills in English
`orders/admin-list.tsx:406`, `submissions/admin-list.tsx:138`. Fix: pass `t`.

## UNSLOP-I18N-09 · P1 · storefront, `ja`: breaks split words
ダ/イヤ, アカ/ウント, 売/却, アッ/プデート, くださ/い. Fix: `:lang(ja) :is(h1,h2,h3,.display,p,li,dd){word-break:auto-phrase}`, headings `text-wrap: balance`.

## UNSLOP-I18N-10 · P2 · `ru` 390: hero mixes two typefaces
Fix: `:root:lang(ru)` stack with a matching fallback, or a Cyrillic subset.

## UNSLOP-I18N-11 · P2 · `/`, `ar` 390: "BNB / .Smart Chain" breaks
Fix: brand/network names in `<bdi class="nowrap">`; re-check after 01.

## UNSLOP-I18N-12 · P2 · admin record, `ar` 1440: reference UUID scrambled
Probably 01 (`.mono`/`.bidi-ltr` demoted). Re-check; add `dir="ltr"` if it persists.

## What holds up
Headers, sidebars, tables, tabs, stepper, progress, mobile step bar, arrows and chevrons mirror; emblems, art, plates, numbers and money do not. Money and dates per locale, champagne on money only. No sideways scroll; no button overflow at 390 in fr/ru/ar/id/en. Long Russian dialog labels wrap. `en`/`id` no regression.

## Coverage
By eye: Arabic home, hub, configurator (1440/390), sign-in, overview, payment, progress, orders 390, admin orders, record, filter dialog, booster earnings; ja home; zh-Hans home 390; fr package 390, home 1440; ru home, admin orders, filter dialog, email validation; id/en home; ar home 768. Scripted: full customer journey in ar/ja/fr/ru, spot routes zh-Hans/id/en, 768 ar/fr home/hub/configurator, admin/booster ar/ru. Not checked: RTL focus order, motion/3D under RTL, admin/booster form errors, booster dialogs, Safari, devices.

## Verdict
**FAIL**: P0 1 · P1 8 · P2 3.

## Round 2 (4 December 2026): FAIL
01–10 fixed. New P1 UNSLOP-I18N-13: Arabic hero at 1440 split "Mobile / .Legends". P2 still open: 11 BNB Smart Chain wrap, 12 admin reference UUID, admin customer note full stop (now isolated).

## Round 3: PASS
"Mobile Legends." stays on one line at 1440, 768, 390; climb line joins both medallions; no horizontal scroll; English unchanged. Arabic headline is four lines at 1440 (hero taller than the first screen, P2 by decision).
