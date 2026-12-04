# ui-ux-pro-max — i18n review of the Portal design (4 December 2026)

Scope: what seven languages (en, ar RTL, fr, id, ja, zh-Hans, ru) do to the shipped Portal design on branch `feat/playora-i18n`. The redesign itself is not re-reviewed.

Evidence root (scratch, not in the repo): `/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/i18n-review/ui-ux-pro-max/`
- `shots/{sf|ad|bo}-{lang}-{d|m|t}-{route}.png`: full-page captures (d 1440×900, m 390×844, t 768×1024)
- `sl/…-N.png`: 900-px slices of those; `sl/z-…`, `shots/z-…`: 2× zoom crops
- `res-sf.json`, `res-st.json`: per-page metrics (dir, horizontal scroll, clipped text, off-screen elements, untranslated text)
- `layerfix-ar.txt`, `layerfix-fr.txt`: layout diff with the cascade-layer fix applied through request interception
- `tabbar.txt`: workspace bottom-tab measurements

Method and limits:
- Headless Chromium (Playwright) on macOS only. No Safari/WebKit, real device or screen reader.
- Signed-in pages use the review shortcut `/api/v1/__review/signin?as=maya|owner|booster`. No real sign-in was performed.
- Static tier, no WebGL. Full-page captures show sticky bars mid-page; that is a capture artifact.
- Fixture data is English authored content. Missing translations of authored content are recorded once (UXPRO-I18N-13), not per page.
- Read-only: no product code changed, no git, no server started or stopped.

## Findings

### UXPRO-I18N-01 — P0 — Booster money and times read backwards in Arabic
- App: booster. Route: `/booster` (Today). Language: ar. Viewport: 390 seen; 1440 uses the same component and was not inspected by eye.
- Evidence: `shots/z-bo-ar-pay.png` shows "USD 00.24" for an agreed pay of 24.00 (English reads "USD 24.00 agreed"). `shots/z-bo-ar-next-session.png` shows "30:22" and "40:15" for 22:30 and 15:40. Steps: sign in as booster, open `/booster?lang=ar`, look at the order pay line and the next-session card.
- Problem: `monoFigures()` (`app/ui/mono-figures.tsx`) puts each digit run in its own `.mono` span. `.mono` sets `direction:ltr; unicode-bidi:isolate`, so each run is a separate isolate, and in an RTL paragraph the isolates are laid out right to left. "24.00" becomes "00.24". It is a wrong amount on screen, which breaks the money rule. Callers: `fulfillment/booster-workspace.tsx:278` (pay) and `fulfillment/agenda.tsx:136` (time range). Latent on `service-rows.tsx:119`, `game-cards.tsx:102`, `game-discovery.tsx:226,240`, `home/featured.tsx:135,145` and `news/news-card.tsx:113,116` as soon as a grouped count (1,000+) or a decimal appears.
- Fix: wrap the whole numeric token, not each digit run. Split on `/(\d+(?:[.,:\u066B\u066C\u00A0\u202F]\d+)*)/` and put each token in one `<span class="mono">`. Better still, for money and time ranges render the whole formatted string inside one LTR isolate (`<bdi dir="ltr">` or the existing `.ui-money-number`) and use `monoFigures` only for the font. Add a unit test: `monoFigures("USD 24.00")` yields one span containing "24.00".

### UXPRO-I18N-02 — P1 — The locale stylesheet reorders the cascade layers on every non-English page
- App: all three. Routes: all. Languages: ar, fr, id, ja, zh-Hans, ru. Viewports: all.
- Evidence: `layerfix-ar.txt` (20–109 elements change per Arabic page) and `layerfix-fr.txt`. `sl/sf-ar-d-home-3.png` compared with `sl/sf-en-d-home-3.png`: "home-later" and "home-notice" lose their wrap margins (Arabic box 128–1440, French 0–1312, English 64–1376), so text runs to the viewport edge. Compact buttons are 48 px tall instead of 44. The CJK/Arabic heading rule in `locale-scripts.css` never applies.
- Problem: `FoundationHead` (`app/ui/foundation.tsx:11`) inserts `locale-scripts.css` before the root CSS. Its first statements are `@layer tokens{…}@layer overrides{…}`, so the effective order becomes tokens, overrides, reset, base, … features. `overrides` then loses to every layer, which is the opposite of what `app/ui/tokens.css:4` declares.
- Fix: make the first line of `locale-scripts.css` the full statement `@layer reset, tokens, base, legacy, primitives, patterns, features, overrides;`. Alternatively, emit the link after the root stylesheet. After the fix, the Arabic home h1 grows from 294 to 493 px tall because the heading line-height becomes 1.4. Set `:lang(ar) .display{line-height:1.25}` and re-check the hero at 1440 and 390.

### UXPRO-I18N-03 — P1 — English and LTR content inside RTL pages is not bidi-isolated
- App: storefront and admin. Routes: `/` FAQ, `/games/mobile-legends/boosting/…` package, custom configurator, `/account/orders`, conversation, `/admin/orders`. Language: ar. Viewports: 1440 and 390.
- Evidence:
  - `sl/sf-ar-d-home-3.png`: FAQ reads "?How does custom boosting work".
  - `sl/sf-ar-m-pkg-0.png`: "star climb · account play-25", "stars 0".
  - `sl/sf-ar-d-orders-0.png`: "Diamonds · Indonesia 514".
  - `sl/ad-ar-m-orders-0.png`: segments scrambled ("Mythical Glory · c0ffee00 Maya Lestari / 60★ · 4 Legend skins") with a doubled "· ·".
  - `sl/sf-ar-m-convo-0.png`: chat body "about .60% of the way".
  - `sl/sf-ar-m-custom-0.png`, `sl/sf-ar-m-custom-1.png`: catalog labels and help text.
- Problem: authored and catalog strings take the paragraph's RTL direction, so punctuation, numbers and token order flip. `Segments` (`ui/list-rows.tsx:325`, `list-rows.css:167–190`) puts a "·" before each item with no isolation, so mixed-direction segments reorder around the separators.
- Fix:
  - Add `dir="auto"` to authored paragraph containers: FAQ summary and answer, review body, chat message body, field help, policy text, article blocks, home notice.
  - Wrap inline authored titles, option names, listing and order titles in `<bdi>`.
  - `.list-segments > span > * { unicode-bidi: plaintext; }`, or a `<bdi>` inside each segment.

### UXPRO-I18N-04 — P1 — "How buying works" steps are hard-coded English
- App: storefront. Routes: `/` and How it works. Languages: all except en. Viewports: all.
- Evidence: `sl/sf-ar-m-home-1.png` (English steps inside an Arabic page).
- Problem: `site/buying-steps.tsx` defines the step titles and bodies as English literals with no `t()`.
- Fix: move the four steps to the `home` namespace with `t()` keys and add them to all six locale files.

### UXPRO-I18N-05 — P1 — Admin and booster status labels are English
- App: admin and booster. Routes: `/admin/orders`, `/booster/orders/:id`. Languages: ar, ru (fr same source). Viewports: 1440 and 390.
- Evidence: `sl/ad-ar-m-orders-0.png` ("Awaiting payment", "Delivery processing", "In progress", "Submitted", "Quoted"); `sl/bo-ar-m-ordersub-0.png` (status pill "In progress").
- Problem: labels come from English maps: `payments/labels.ts:7`, `orders/model.ts:175` ("Needs information"), `shop/supplier-delivery.tsx:29,45,46`, `wallet/labels.ts`, `submissions/admin-list.tsx:27`.
- Fix: make each map return translation keys and resolve them with `t()` at render time. Keep the server enum values unchanged.

### UXPRO-I18N-06 — P1 — Booster scope summary is English with a non-mirroring arrow
- App: booster. Route: `/booster/orders`. Languages: ar, ru. Viewport: 390 (same at 1440).
- Evidence: `sl/bo-ar-m-orders-0.png` ("Mythic 0 stars → Mythical Honor 25 stars", "Epic III 3 stars → Mythic 0 stars").
- Problem: the summary joins English "stars" with a literal "→", which points the wrong way in RTL and leaves the word untranslated.
- Fix: use the pattern already in `order-details-card.tsx`: a translated plural "{{count}} stars", `<bdi>` around rank names, and the directional arrow icon (`<Icon name="arrow-right" directional />`) or a `:dir(rtl)` mirrored glyph.

### UXPRO-I18N-07 — P1 — French workspace bottom tabs overflow at 360 px and are uneven at 390 px
- App: storefront signed-in workspace. Route: `/account` (shared bottom tab bar). Language: fr. Viewports: 360 and 390.
- Evidence: `tabbar.txt` and `shots/sf-fr-m360-account-tabbar.png`. French at 360: Ventes spans 320–366, 6 px past the screen edge. At 390 the widths are 99/84/68/71/68 px and "Vue d'ensemble" has about 2 px of side padding. English and Russian divide evenly (72 or 78 px each).
- Problem: tabs size to their content, so a long label pushes the last tab off-screen and the tap targets become unequal.
- Fix: `grid-template-columns: repeat(5, minmax(0, 1fr))` on the bar. Labels get `text-align:center; overflow-wrap:anywhere; line-height:1.15` and may wrap to at most two lines. Optionally use the shorter French label "Aperçu".

### UXPRO-I18N-08 — P1 — Japanese hero headline splits a word mid-word
- App: storefront. Route: `/`. Language: ja. Viewports: 1440 and 390.
- Evidence: `sl/sf-ja-d-home-0.png`, `sl/sf-ja-m-home-0.png` ("ダ" at the end of one line, "イヤ" at the start of the next).
- Problem: CJK text breaks between any two characters, so the display headline cuts ダイヤ in half.
- Fix: `:lang(ja) :where(h1,h2,h3,.display){ word-break: auto-phrase; line-break: strict; text-wrap: balance; }`. Place it in a layer that actually wins, which needs UXPRO-I18N-02 first. Where `auto-phrase` is unsupported, wrap key phrases in `<span style="white-space:nowrap">` in the translation, or insert `<wbr>` at phrase boundaries.

### UXPRO-I18N-09 — P2 — Some back arrows do not mirror in RTL
- App: storefront, admin. Routes: package and custom detail on phones; admin order workspace; support inbox. Language: ar. Viewport: 390 (detail breadcrumb), 1440 (admin).
- Evidence: `sl/z-ar-m-custom-back.png` (the phone breadcrumb "←" points away from the parent).
- Problem: `catalog/detail-breadcrumb.css` uses a literal `content:"←"`. `orders/admin-workspace.tsx:827` uses `<Icon name="arrow-left" />` without `directional`. `support/inbox.tsx:458` uses a literal `←` span.
- Fix: `.detail-breadcrumb-parent:dir(rtl)::before{ content:"→" / ""; }` inside the same phone media query; add `directional` to the admin icon; replace the inbox literal with `<Icon name="arrow-left" directional />`.

### UXPRO-I18N-10 — P2 — Admin breadcrumb separator and percent range in Arabic
- App: admin. Route: `/admin/discounts/new`. Language: ar. Viewport: 1440.
- Evidence: `sl/ad-ar-d-discnew-0.png`: "›" separators point the wrong way, and the hint "1–90%." reads ".90%–1".
- Fix: mirror the separator with `:dir(rtl)` (or render the chevron icon as directional). Wrap the range in `<bdi dir="ltr">1–90%</bdi>` and keep the sentence punctuation outside it.

### UXPRO-I18N-11 — P2 — Featured rank-pair plate reads in two directions
- App: storefront. Route: `/` featured offers. Language: ar. Viewport: 390.
- Evidence: `sl/sf-ar-m-home-0.png`: the emblems run right to left, while the label "Legend V → Mythic" runs left to right.
- Fix: put the label inside `<bdi>` and render its arrow with the same direction logic as the emblems (directional icon), so both read start → end in RTL.

### UXPRO-I18N-12 — P2 — Struck price order in RTL
- App: storefront. Routes: shop item, package. Language: ar. Viewports: 1440 and 390.
- Evidence: `sl/sf-ar-m-pkg-0.png`: the struck old price sits on the left of the new price.
- Problem: in RTL the new price should lead (on the right) and the struck price should follow it. Check that `.ui-price-lines` uses flex with logical order and no physical `left`/`right`.
- Fix: keep DOM order new → old and rely on `flex-direction:row` with inline-start alignment; remove any physical ordering.

### UXPRO-I18N-13 — P2 — Authored content stays English on translated pages (owner decision)
- App: storefront. Routes: home FAQ, notice and reviews; game hub intro and service descriptions; catalog; articles; policies. Languages: all except en.
- Evidence: `sl/ru-d-hub-top.png` (Russian hub with English intro and Boost description); `sl/sf-ar-d-home-3.png`.
- Problem: `home/page.tsx` uses translation keys only when `defaultContent` is true; published authored content has no per-locale version. This is a product decision, not a code defect.
- Fix: owner decides whether authored content gets per-locale fields. Until then, UXPRO-I18N-03's `dir="auto"` keeps it readable inside RTL.

### UXPRO-I18N-14 — P2 — Japanese phone hero links orphan the last item
- App: storefront. Route: `/`. Language: ja. Viewport: 390.
- Evidence: `sl/sf-ja-m-home-0.png`: "ニュース" alone on its own line.
- Fix: `.home-hero-links{ text-wrap: balance; }`, or a two-column grid on phones.

### UXPRO-I18N-15 — P2 — Review card alignment mixes directions on RTL pages
- App: storefront. Route: `/` reviews. Language: ar. Viewport: 1440.
- Evidence: `sl/sf-ar-d-home-3.png`: English review bodies are right-aligned with flipped punctuation, next to Arabic chrome.
- Fix: `dir="auto"` on the review body (part of UXPRO-I18N-03) plus `text-align:start`.

## Verified with no finding
- No horizontal scroll on any captured page (`res-sf.json`, `res-st.json`). Clipped text was only screen-reader-only elements or identical to English.
- RTL mirroring is correct for service-row arrows, the order back link, progress fills, the rank ladder, the status from → to chain, order-list chevrons and the step indicator.
- French and Russian money format ("65,61 USD") reads correctly. Russian and French desktop home and hub headings fit (`sl/fr-d-home-top.png`, `sl/ru-d-hub-top.png`).
- Admin Arabic discount form: errors show inline and focus moves to the first invalid field.
- Admin Arabic desktop overview and Russian phone overview are fine (`sl/ad-ar-d-ov-0.png`, `sl/ad-ru-m-ov-0.png`).
- Booster "Next session" plain times (not `.mono`) are correct.

## Coverage

V = captured and looked at. M = captured, checked by metrics only (dir, overflow, clipping, untranslated text), not inspected by eye. — = not covered.

### Storefront

| Route | ar d | ar m | ar t | ja d | ja m | zh d | zh m | fr d | fr m | ru d | ru m | id d | id m | en d | en m |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| home | V | V | M | V | V | M | M | V | M | M | M | M | M | V | M |
| games | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| hub | M | M | M | M | M | — | — | M | M | V | M | M | M | M | M |
| boost list | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| package | M | V | — | M | M | M | M | — | M | — | M | — | — | M | M |
| custom | M | V | M | M | M | — | — | — | M | — | M | M | M | M | M |
| shop | M | M | M | M | M | — | — | — | M | — | M | — | — | — | — |
| shop item | M | M | — | M | M | M | M | — | M | — | M | — | — | — | — |
| accounts | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| account detail | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| news | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| article | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| login | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| account (Maya) | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| orders | V | M | M | M | M | — | — | — | M | — | M | — | — | — | M |
| order payment | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| order progress | M | M | M | M | M | — | — | — | M | — | M | — | M | — | M |
| wallet | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| messages | M | M | — | M | M | — | — | — | M | — | M | — | — | — | — |
| conversation | M | V | — | M | M | — | — | — | M | — | M | — | — | — | — |

### Admin and booster

| App / route | ar d | ar m | ru d | ru m | fr d | fr m |
|---|---|---|---|---|---|---|
| admin overview | V | M | M | V | M | — |
| admin orders | M | V | M | M | — | — |
| admin order payment | M | M | M | M | M | — |
| admin order fulfillment | M | M | M | M | — | — |
| admin customers | M | M | M | M | — | — |
| admin access | M | M | M | M | — | — |
| admin discounts/new (submit) | V | M | M | M | M | — |
| admin login | M | M | M | M | — | — |
| booster today | M | V | M | — | — | M |
| booster orders | M | V | — | — | — | M |
| booster order progress (submit) | M | V | M | M | — | M |
| booster wallet | M | M | — | — | — | M |
| booster earnings | M | M | — | — | — | M |
| booster login | M | M | — | — | — | M |

Not covered: zh-Hans beyond home, package and item; Indonesian and English beyond spot checks; tablet outside Arabic; any WebKit, real device or screen reader; signed-in flows past the review shortcut.

## Verdict

**FAIL** — P0: 1, P1: 7, P2: 7.

Top five fixes:
1. `monoFigures`: isolate whole numeric tokens (or the whole formatted money/time string) so Arabic shows "USD 24.00" and "22:30" (UXPRO-I18N-01).
2. `locale-scripts.css`: start with the full `@layer reset, tokens, base, legacy, primitives, patterns, features, overrides;` statement, then re-check the Arabic hero line-height (UXPRO-I18N-02).
3. Bidi isolation: `dir="auto"` on authored blocks, `<bdi>` on inline titles, isolated list segments (UXPRO-I18N-03).
4. Translate BuyingSteps, admin/booster status labels and the booster scope summary (UXPRO-I18N-04, -05, -06).
5. Equal-width bottom tabs and Japanese phrase-aware heading breaks (UXPRO-I18N-07, -08).

## Round 2 (4 December 2026, 08:00–08:30 Tehran)

Fixed build on 5401–5403, fix list in `recheck-r2.md`. All 220 round-1 captures were retaken (`/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/i18n-review/ui-ux-pro-max/shots2/`, metrics `res2-sf.json`, `res2-st.json`) and diffed against round 1; key views were inspected by eye (`shots2/v-*`, `shots2/z2-*`, `sl2/*`). Same limits as round 1.

| Finding | Round 2 |
|---|---|
| 01 P0 money/time reversal | Fixed. `/booster/orders?lang=ar` reads "USD 24.00" (`shots2/z2-bo-ar-pay2-0.png`); Today next session reads 22:30 and 15:40 (`shots2/z2-bo-ar-today-2.png`). |
| 02 layer order | Fixed. No new overflow or clipping anywhere except NEW-01. Arabic hero at 1.25 fits (`shots2/v-ar-d-home-0.png`). |
| 03 bidi isolation | Mostly fixed: FAQ, notice, chat body, configurator, customer and admin order titles (`sl2/sf-ar-d-home-3.png`, `sl2/sf-ar-m-convo-0.png`, `sl2/sf-ar-m-custom-0.png`, `sl2/sf-ar-d-orders-0.png`). **Still open (P1):** package buy panel reads "star climb · account play-25" (`shots2/v-ar-m-pkg-0.png`). Source: `catalog/package-overview.tsx:245` `<p>{variant.name}</p>` and `:260` `<p>{mode}</p>` have no `dir="auto"`. Fix: add `dir="auto"` to both. |
| 04 BuyingSteps | Fixed (`sl2/sf-ar-m-home-1.png`). |
| 05 status labels | Fixed on admin and booster lists (`shots2/v-ad-ar-m-orders-0.png`, `shots2/v-bo-ar-m-orders-0.png`). |
| 06 booster scope summary | Fixed: ends isolated, arrow ←; "stars" stays English by decision (backend text). |
| 07 French bottom tabs | Fixed: equal 72/78 px fifths at 360 and 390 (`tabbar2.txt`). |
| 08 Japanese headline | Fixed: phrase breaks (`shots2/v-ja-d-home-0.png`, `shots2/v-ja-m-home-0.png`). |
| 09 back arrows | Phone breadcrumb fixed (`shots2/v-ar-m-pkg-0.png`). Admin/inbox not re-checked by eye. |
| 10 admin › and 1–90% | Left by decision (P2). |
| 11 featured plate | Fixed: "من Legend V إلى Mythic" (`sl2/sf-ar-m-home-1.png`). |
| 12 struck price order | Fixed: new price leads in RTL (`sl2/sf-ar-m-home-1.png`). |
| 13 authored content English | Left by owner decision (P2). |
| 14 ja phone hero links orphan "ニュース" | Still present (P2, `shots2/v-ja-m-home-0.png`). |
| 15 review card alignment | Not re-checked by eye. |

New in round 2:

- **NEW-01 — P1 — zh-Hans phone home scrolls sideways.** Storefront `/`, zh-Hans, 320/360/390: document is 180/140/110 px wider than the screen (`hs5.txt`); on a phone (`isMobile`) the layout viewport widens to 501 px. Cause: the "More games coming" line joins the NBSP-protected names with no separator at all ("World of WarcraftLeague of LegendsVALORANT…", `shots2/z2-zh-m-later-0.png`), so the whole list is one unbreakable 484 px run. The served HTML still uses the unit list type; the source (`home/page.tsx:283`, modified 08:24) already switches non-English to `type:"conjunction"`, which gives "A、B和C" with break points. Rebuild 5401 and re-check; if anything else ever produces a separator-less list, add `overflow-wrap:anywhere` on `.home-later` as a backstop. All other languages: 0 px.
- **NEW-02 — P2 — doubled "··" on admin phone order cards** in Arabic ("514 Diamonds ··", "Legend to Mythic ··", `shots2/v-ad-ar-m-orders-0.png`): the segment separator left at the wrap lands beside the other one in RTL. Fix: CSS cannot hide the separator at the start of a wrapped line, so draw it as a `column-gap` plus `border-inline-start` on each segment after the first instead of a `::before` character.
- **NEW-03 — P2 — Arabic and Japanese desktop heroes run past the first screen** at 1440×900 (hero 958 and 1011 px against 877 in English, `r2probe.txt`), pushing the rank-ladder labels below the fold. Acceptable under "min-block-size, never fixed"; consider `:lang(ja) .display{font-size:clamp(…)}` one step smaller.

### Round 2 verdict

**FAIL** — P0: 0, P1: 2 (03 residual on the package buy panel; NEW-01 zh-Hans sideways scroll, likely just an unrebuilt server), P2: 5 (10, 13, 14, NEW-02, NEW-03).

## Round 3 (4 December 2026)

Rebuilt servers, changes in `recheck-r3.md`. Only the two open P1s were re-checked, plus an overflow sweep.

- **NEW-01 (zh-Hans phone overflow): fixed.** The list now reads "World of Warcraft、League of Legends、VALORANT、Dota 2和Wild Rift" and wraps (`/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/i18n-review/ui-ux-pro-max/shots2/r3-zh-m-later-0.png`). Horizontal overflow is 0 for all seven languages at 320, 360 and 390 (`/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/i18n-review/ui-ux-pro-max/hs5-r3.txt`).
- **03 residual (package buy panel): fixed.** Arabic shows "25-star climb · account play" and "Play on my account" in reading order (`/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/i18n-review/ui-ux-pro-max/shots2/r3-ar-m-pkg-0.png`); markup is `<p dir="auto" lang="en">`.
- Overflow sweep of all 220 round-1 pages: 0 px horizontal overflow on every page (`/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/i18n-review/ui-ux-pro-max/sweep-r3.txt`). Metrics only; no new visual inspection beyond the two views above.

### Round 3 verdict

**PASS** — P0: 0, P1: 0. P2s remain as recorded in round 2 (10, 13, 14, NEW-02 superseded by the inline-block card fix but not re-checked by eye, NEW-03 left by decision).
