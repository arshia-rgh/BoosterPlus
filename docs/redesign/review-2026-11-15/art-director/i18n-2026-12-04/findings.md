# Art director review: multilingual branch, round 1 (4 December 2026)

Saved by the parent from the reviewer's report (subagents cannot write files). Evidence `$E` = session scratchpad `i18n-review/art-director/` (crops in `tiles/`, metrics `*-metrics.json`). Headless Playwright after the shared browser pane switched hosts; real Arabic sign-in once per role; one empty admin form submitted. All 3D surfaces at Static tier (headless); live motion not judged.

## ARTDIR-I18N-01 · P0 · all apps, all non-English languages: cascade differs from English
`locale-scripts.css` is linked before `root-*.css` and declares `tokens` then `overrides` first, so `overrides` sits below every layer. `.home-page :is(h2,h3,p,ol,ul){margin:0}` beats `.wrap`; `.home-later`/`.home-notice` L64–R1376 en, L128–R1440 ar, L0–R1312 fr. Japanese h1 leading 89.76px at 88px and −3.96px tracking (locale rule loses). Button-wrap, `.bidi-*`, `.money`, `.mono` and admin phone-lock rules also exposed.
Fix: first line byte-identical to `tokens.css:4`; test the file starts with it; test `.home-later` measures the same in en and fr.

## ARTDIR-I18N-02 · P1 · all apps, Russian: headings fall to a light fallback face
Playora Sans is Latin-only; Cyrillic falls through to the single-weight "Playora Sans Fallback". Fix: Cyrillic Mona subset, or `:root:lang(ru){--font-sans:"Playora Sans",system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif}`; confirm visibly semibold at 560.

## ARTDIR-I18N-03 · P1 · home and How it works, all languages: "How buying works" steps in English
`site/buying-steps.tsx:4-9` has no `t()`. Fix: `home:` keys, translated in six locales.

## ARTDIR-I18N-04 · P1 · booster today and shared rows, ar/ru: work states in English
`workStatus` → `orders/model.ts:191 stateOption` humanises in English. Fix: map through `fulfillment:queueState.<state>`; `stateOption` only as last fallback.

## ARTDIR-I18N-05 · P1 · storefront orders/messages/overview/FAQ/forms, admin record, Arabic: unisolated data strings
"Diamonds · Indonesia 514", "?Can I play duo with the booster", ".and preferences", review meta "3 · Mobile Legends ديسمبر". Fix: `dir="auto"` on authored/data strings (page titles, list-row titles, disclosure headings, rich text, catalog labels/help, policy text); `<bdi>` per `Segments` item.

## ARTDIR-I18N-06 · P1 · booster next session, Arabic 390: time range reversed
22:30 reads "30:22". Fix: `Intl.DateTimeFormat#formatRange` (or isolate each end), zone in `<bdi dir="ltr">`; Arabic unit test.

## ARTDIR-I18N-07 · P1 · catalog details, Arabic 390: back links point forward
`catalog/detail-breadcrumb.css:34` `content:"←"`; also `support/inbox.tsx:458`, `wallet/person.tsx:486`. Fix: direction-aware arrow.

## ARTDIR-I18N-08 · P2 · home and package, ja/zh: breaks inside words
"ダ/イヤ", "売/却。", "攻/略。". Fix: `word-break:auto-phrase` for ja, `line-break:strict; text-wrap:pretty`, balance on display headings.

## ARTDIR-I18N-09 · P2 · all apps, Arabic: small Arabic text looks undersized
Fix: `:root:lang(ar){font-size-adjust:…}` or scale small/caption sizes; display sizes unchanged.

## ARTDIR-I18N-10 · P2 · home featured plate; admin order details, Arabic: route labels contradict arrows
Caption "Legend V → Mythic" beside mirrored emblems; `order-details-card.tsx:18` joins with " ← " unisolated. Fix: direction-aware arrow; FSI/PDI each part.

## ARTDIR-I18N-11 · P2 · `/orders`, Arabic 390: badge reads "10%-"
Fix: isolate the badge LTR, keep U+2212.

## Checked and right
RTL mirrors header, sidebars, chevrons, ladder, Now/Target toggle, summaries, wallet, tab bar, gallery; art, logo, emblems not mirrored. Money champagne and locale-formatted, current before struck. Admin errors in rose under fields, focus first field. French/Russian nav fits at 390/768/1440. No horizontal overflow in 170+ captures. English and Indonesian match shipped design on checked routes.

## Coverage
Home, games, hub, boosting, package, custom, shop, accounts, account, news, sign-in, overview, orders, order, wallet, messages across ar 1440/390/768, ja, zh-Hans, fr, ru, id, en (screenshots or metrics, per the reviewer's table). Admin record/discounts/new-discount errors and booster today in ar; others metrics only. Not covered: live 3D/motion, Safari, devices, screen readers, focus order beyond the admin form, other dialogs.

## Verdict
**FAIL**: P0 1 · P1 6 · P2 4.

## Round 2 (4 December 2026): FAIL
All 11 fixed; new P1 ARTDIR-I18N-12: zh-Hans "more games coming" names ran together with no separator (unit list format) and could not wrap, page scrolled 110 px at 390. P2: ja/ru lost commas there; Arabic hero split "Mobile / Legends"; Arabic order-card titles align by their own text.

## Round 3: PASS
Non-English lists use conjunction format (zh "、…和", ja "、", ru ", … и"); wraps between names; no sideways scroll at 320/390 in zh-Hans, ja, ru, ar; line inside the rail in all seven languages.
