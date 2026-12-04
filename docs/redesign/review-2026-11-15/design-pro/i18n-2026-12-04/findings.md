# design-pro review: multilingual branch, round 1 (4 December 2026)

Saved by the parent from the reviewer's report (subagents cannot write files). Evidence paths are under the session scratchpad `i18n-review/design-pro/` (`cap/`, `sl/`, `cap.jsonl`: automated scan of 324 captures). Chromium via Playwright, mobile emulated at 390. No real devices, Safari, screen readers or motion playback.

Automated: no horizontal page overflow on any capture; only clipped text is visually hidden content and items that clip the same way in English. Tab and filter rows scroll horizontally in English too; in RTL they start at the right edge.

## DPRO-I18N-01 · P0 · all apps, every non-English language: cascade layer order inverted
`FoundationHead` renders `locale-scripts.css` before `root.css`; its first `@layer tokens` then `@layer overrides` fixes the order as `tokens, overrides, reset, base, …`, so `overrides` (`.wrap`, `:focus-visible`, `.money`, `.tabular`, `.mono`, `.skip-link`, `.ui-button`, `.bidi-*`, configurator and admin shell overrides) loses to every feature rule. Seen: `.wrap.home-later` at 0–358 (fr/ja) and 32–390 (ar) instead of 16–374 at 390 px.
Fix: first line of `locale-scripts.css` is `@layer reset, tokens, base, legacy, primitives, patterns, features, overrides;` plus a test that `.home-later` keeps a 16 px inline margin at 390 in `fr` and `ar`.

## DPRO-I18N-02 · P1 · `/`, `/how-it-works`, all non-English: "How buying works" steps in English
`app/site/buying-steps.tsx` (from main) hard-codes English; keys exist in `home.json`. Merge regression. Fix: `useI18n("home")`, map existing keys, key list by index.

## DPRO-I18N-03 · P1 · home hero ≥ 1024, `ar`: climb stroke connects nothing
Emblem boxes mirror via `inset-inline-start`; the SVG line keeps fixed coordinates. Fix: `.home-pair-stroke:dir(rtl){scale:-1 1}` in the overrides layer; check the dashed `data-invalid` state.

## DPRO-I18N-04 · P1 · admin and booster, `ar`/`ru`/`fr`: status pills untranslated
`orders/admin-list.tsx:406` `orderStatusName(order)` and `submissions/admin-list.tsx:138` `stateLabel(row.state)` lack `t`; booster order header the same. Fix: pass `t`; grep every `stateOption|stateLabel|orderStatusName|orderStatus(` call without a translator; add `ar` tests.

## DPRO-I18N-05 · P1 · staff sign-in, `ar`/`ru`: validation message in English
`identity/identity.tsx:639` literal "Enter your work email.". Fix: `t()` key in all 7 locales; audit other literal errors in the file.

## DPRO-I18N-06 · P1 · all apps, `ar`: mixed-direction titles read in the wrong order
"Diamonds · Indonesia 514", "4 · Mythical Glory 60★", "Legend V ★0", booster goal "★Epic III · 3★ ← Mythic · 0". Fix: isolate data-driven titles, product names and rank/star values (`<bdi>` or `dir="auto"` + `.bidi-auto`), rank and stars as one `<bdi dir="ltr">`; keep `·` separators outside.

## DPRO-I18N-07 · P2 · storefront and customer, `ar`: authored English shows flipped punctuation, right-ragged
"?How does custom boosting work", ".and preferences", payment policy right-aligned, chat bodies. Fix: `dir="auto"` on authored-content containers (home FAQ, catalog headings/help/options/FAQ, article body, policy panel, chat bodies, review quotes).

## DPRO-I18N-08 · P2 · featured offer tile, `ar`: emblems mirrored, label not
Fix: `dir="ltr"` on the emblem row.

## DPRO-I18N-09 · P2 · home hero, `ja`/`zh`: headline breaks inside a word
Fix: `:where(:lang(ja),:lang(zh)) :where(h1,h2,.display){word-break:auto-phrase;text-wrap:balance}`.

## DPRO-I18N-10 · P2 · all apps, `ru`: Cyrillic in Arial beside Latin Mona
Playora Sans is a Latin subset; fallback `local("Arial")`. Fix: Cyrillic subset, or `:root:lang(ru){--font-sans:"Playora Sans",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}`.

## Checked and correct
RTL ladder order, steppers, progress, tab bars, arrows, admin rail, wallet, dialog close and button order mirror; art, logos, emblems do not. Money locale-aware, champagne only on amounts. French and Russian buttons wrap. CJK in Hiragino/PingFang on one baseline. Remaining English is fixture API content.

## Coverage (observed only)
| App | Routes | Languages × widths |
|---|---|---|
| Storefront | home, games, hub, boosting, configurator, package, shop, item, accounts, account, news, article, login | ar 390/768/1440 · ja, fr, ru, id, en 390/1440 · zh-Hans 390/768 |
| Customer | overview, orders, order (overview, payment, progress), wallet, messages, conversation | ar, ja, ru, en 390/1440 |
| Customer dialogs | purchase review; orders filter | ar/fr/ru 1440; fr/ar/ru 390 |
| Admin | overview, orders, order, customers, catalog, discounts; login with validation error | ar, ru 390/1440 · fr, en 390; ar/fr/ru 390 |
| Booster | today, orders, order, wallet | ar, fr 390/1440 |

Not covered: RTL keyboard focus order, 3D/motion with long labels, booster login, other admin dialogs, Safari, devices, screen readers, `zh-Hans` 1440, `id` customer and admin.

## Verdict
**FAIL**: P0 1 · P1 5 · P2 4. Top fixes: 01, 02, 06, 04/05, 03.

## Round 2 (4 December 2026): PASS
P0 0 · P1 0. 178 pages recaptured; none overflow. All round-1 findings fixed except two P2s: admin phone cards showed "· ·" when a product name wrapped (product is now one inline-block unit), and the payment policy lacked isolation (now `.payment-policy` plaintext). Not checked: Safari, devices, screen readers, motion.
