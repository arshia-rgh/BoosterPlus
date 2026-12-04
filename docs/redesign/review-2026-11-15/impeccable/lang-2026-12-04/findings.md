# impeccable review: header language switcher and language in the URL (4 December 2026)

Reviewer: impeccable (critique + audit lens, Operate/Read surfaces). Single-context run: I am a read-only subagent with no detector or sub-agent step, so the impeccable two-assessment split was done in one pass.

Screenshots: `/private/tmp/claude-501/-Users-arshia-Projects-sites-boosting/caa258a0-2778-4c45-bb8e-772de1c6ac85/scratchpad/lang-review/impeccable/` (written `SHOTS/` below). Scripts and raw metrics: `…/scratchpad/lang-review/impeccable-scripts/` (`header.json` holds every measured width × language).

## Environment problems (not product defects; they limit what I could see)

1. **The build changed under the running servers.** Ports 5411 and 5413 started at 13:04:10; `build/storefront` and `build/booster` were rewritten at 13:07:41–44 (and `selector.tsx` edited at 13:09:55). From then on the served HTML points at old asset hashes (`manifest-9fa6b53d.js`, `root-BMRXJiF4.js`, `selector-C46s-7RD.js` → 404), so pages never hydrate. I waited about 20 minutes; the servers were not restarted. My first pass (signed out, en/ar/ru at all widths) ran before the swap and is hydrated; everything later is pre-hydration. The keyboard, Escape, switch, back-button and strip-click script (`impeccable-scripts/behave.cjs`) is ready but **did not run**.
2. **The `/api` proxy answers 503 `unavailable`** on 5411 (the process has no `PROXY_SHARED_KEY`), so no browser sign-in is possible: `/api/v1/__review/signin` and the wallet chip cannot load. "Signed in" below means the `playora_review` cookie, which makes the root loader set `data-session-hint="checking"` and reserves the signed-in widths (wallet 122/134 px, account 68 px). A real large balance may be wider; not measured.
3. Canonical and hreflang `<link>`s are not emitted locally (`PUBLIC_SITE_ORIGIN` unset, environment.md §5), so I could not check them.

## Coverage

| Area | Seen | Notes |
|---|---|---|
| Header closed, signed out, en/ar/ru, 1440/1280/1100/1024/768/390/320 | Yes (hydrated) | `hdr-out-*.png`. No horizontal scroll at any width. |
| Header closed, signed out, ja | 1440–1024, 320 | ja 768/390 hit the asset swap (unstyled); not valid. |
| Header closed, "signed in" (reserved space), en/ar/ru/ja, all 7 widths | Yes (CSS only) | `hdr-in-*.png`. No crowding; globe hidden below 480 as designed. |
| Popover open, signed out, en/ar/ru, all widths | Yes (hydrated) | `pop-out-*.png`. End alignment 0 px from 390 up; focus lands on the current row. |
| Popover before hydration / no JS | Yes | `nojs-pop-*.png`, `pop-in-*.png` → IMPEC-LANG-01. |
| Keyboard Tab order, Escape, outside click, focus return | **No** | Script not run (see environment 1). Native `popover=auto` light-dismiss seen only pre-hydration. |
| Tooltip 1024–1279 | Source only | IMPEC-LANG-04 is read from source, not observed. |
| Booster sign-in header | Yes (pre-hydration) | `booster-login-*.png`. Booster workspace: **not seen** (no sign-in). |
| Suggestion strip look and wording, ar/ru/ja/id/fr/zh, 1440/768/390/320 | Yes (SSR) | `strip-*.png`; wording checked with curl for all six languages. Button clicks not run. |
| URL rules (301 `?lang=`, `/en/`, case, 302 cookie, 404 unknown prefix, query kept, `Vary`) | Yes (curl) | All rows of spec table C behave as specified. |
| Popover hrefs on a deep page with a query | Yes (SSR) | `/ar/games/mobile-legends/shop?sort=price_asc&q=dia` etc.; internal links on `/ru/…` all keep `/ru`. |
| Back button after switching, cookie attributes | **No** | Script not run. |
| Menu sheet and footer select fallbacks | **No** | Need hydration. |

## Findings

### IMPEC-LANG-01 — P1 — The panel opens on the far side of the page before hydration
- **Route / language / viewport:** every storefront and booster page, all languages, all widths ≥ 768 (worst at 1440).
- **Evidence:** `SHOTS/nojs-pop-en-1440.png` (trigger at x 1173–1269, panel at x 64–384, sitting under "Games ⌄"), `SHOTS/nojs-pop-ar-1440.png` (mirrored: trigger 201–297, panel 1056–1376), `SHOTS/pop-in-en-1440.png`. Steps: load any page with JS off (or click the globe before the client bundle arrives), click the globe.
- **Problem:** the pattern was chosen because it "opens before hydration", but the language panel reuses `.service-games-menu`, whose fallback is `inset-inline-start: var(--menu-x, var(--wrap-margin))`. Only the hydrated `toggle` handler moves it under the globe. Before that the list appears 780 px away from the control, directly under the Games link, so it reads as the Games menu. On slow phones, the first tap is the likely one.
- **Fix:** anchor the language panel to the inline end by default, and let JS refine it:
  `.language-menu { inset-inline: auto var(--wrap-margin); }` and in `toggle` set `inset-inline-end` (a `--menu-end` value) instead of `--menu-x`. Without JS the panel then hangs from the header's end edge, which is where the globe is when signed out. This lives in the header, so it lands in `root-*.css` (shared budget; about 25–30 gz bytes). Pay for it with IMPEC-LANG-05 (removing `font-size: var(--fs-small)` from `.header-language-code`) and, if still short, ask the owner; a route stylesheet cannot carry header CSS.

### IMPEC-LANG-02 — P2 — The panel touches the screen edge at 320 and nearly at 390
- **Evidence:** `SHOTS/pop-out-en-320.png` (panel x 0–288), `SHOTS/pop-out-ar-320.png` (x 32–320), `pop-out-en-390` (x 6–326). `header.json`.
- **Problem:** `Math.max(0, start)` clamps to the viewport, not to `--wrap-margin` (16 px), so the panel's border sits on the glass edge. Spec check E4 fails at 320 in both directions.
- **Fix (JS only, no CSS bytes):** in `selector.tsx` clamp `start` to `[margin, clientWidth − margin − width]`, with `margin` read from `getComputedStyle(document.documentElement).getPropertyValue('--wrap-margin')`.

### IMPEC-LANG-03 — P2 — At 1024–1279 the globe is 36 px wide and reacts like a nav link
- **Route / viewport:** all storefront pages, 1024–1279, signed in or out; booster too. `header.json`: `trig 925+36x44` (Help beside it is 44).
- **Problem:** the trigger also carries `.primary-nav-link`, so the 1024–1279 rule `.primary-nav-link { padding-inline: var(--space-2) }` shrinks it below the 44 px target the spec asks for, and the Help→globe spacing goes uneven. The same class gives it the jade hover underline (`@media (hover:hover) .primary-nav-link:hover::after`), which Help and Sign in next to it do not have. Source-verified for hover; width measured.
- **Fix:** keep the class for the open-state underline, but scope the tight-padding rule to the nav: `.primary-nav .primary-nav-link { … }` (and its `::after` inset), and give `.header-language:hover::after { transform: none }` or drop the hover underline from the actions cluster. Shared CSS, a few gz bytes.

### IMPEC-LANG-04 — P2 — The tooltip cannot be dismissed with Escape (WCAG 1.4.13)
- **Route / viewport:** 1024–1279, every page. Source-verified, not observed.
- **Problem:** Help spreads `tooltipDismissal` (Escape sets `data-tooltip-dismissed`); `HeaderLanguage` does not. When Escape closes the panel, focus returns to the trigger with `:focus-visible`, so the "Language" tooltip appears at once, over the content, and another Escape does nothing.
- **Fix (JS only):** apply the same handlers to the button (generalise `tooltipDismissal` to `HTMLElement`), and set `data-tooltip-dismissed` when the popover closes, so the tooltip does not pop up on focus return.

### IMPEC-LANG-05 — P2 — "EN" sits higher and smaller than the labels beside it
- **Evidence:** `SHOTS/zoom-actions-en.png` (3×). Code 14 px vs Help and Sign in 16 px in the same 16 px line box; the code's cap line is about 1 px higher, and it looks like a badge, not a label.
- **Fix:** let the code inherit the header label size: delete `font-size: var(--fs-small)` from `.header-language-code`. That saves shared bytes for IMPEC-LANG-01. Keep weight 500.

### IMPEC-LANG-06 — P2 — Suggestion strip on phones: text glued to the top edge, primary action the smaller target
- **Route / language / viewport:** `/games`, `/` and the hub/shop browse routes; ar/ru/ja/id; 390 and 320. `SHOTS/strip-ru-390.png`, `strip-ar-390.png`, `strip-ja-320.png`, `strip-id-320.png`.
- **Problem:** when the line wraps, the message starts at the strip's top border with 0 px padding (strip top 57, text top 57), and the rows are ragged: in Arabic at 390 the message and link share row 1 and the button drops alone to row 2. "Switch to …" is a 22 px tall link, while "Keep English" is a 44 px button, so the action we want people to take is the harder one to hit, and the two never align.
- **Fix (route stylesheet `language-suggestion.css`, no shared bytes):** `.language-suggestion > div { padding-block: var(--space-2); }` and `.language-suggestion a { display: inline-flex; align-items: center; min-block-size: var(--control-h-md); }`. Optionally put the link and button in one wrapper span so they wrap together under the message.

### IMPEC-LANG-07 — P2 — Without JS (or before hydration), English cannot win against a saved cookie
- **Evidence (curl):** with `playora_locale=ru`, `GET /games` (Accept: text/html) → 302 `/ru/games`. The English row's href is the unprefixed URL, and "Keep English" is a JS-only button.
- **Problem:** clicking English before hydration bounces straight back to Russian, and "Keep English" does nothing until JS loads. Every other language works without JS because prefixed URLs never redirect.
- **Fix:** give the English row `href="/en/<path>"` and have the server answer `/en/…` with a redirect that also sets `playora_locale=en` (a 302, so a cached 301 never skips the cookie; `/en/` URLs are not indexed). Make "Keep English" a link to the same URL with the existing click handler. Server-side and markup only.

### IMPEC-LANG-08 — P2 — Signed-in phones from 390 to 479 lose the globe although it fits
- **Evidence:** `hdr-in-en-390.png`; `header.json` `in-*-390`: logo 96 + wallet 122 + Menu 44 + 2 gaps = 278 of 358 px available. Adding globe 44 + gap gives 330, still 28 px spare.
- **Problem:** the "under 480" shortcut hides the control on the most common phone widths (390–430). The Menu sheet and footer still work, so it is not broken, but the header entry is gone for most signed-in phone users.
- **Fix:** hide it only under 376 px (`@media not (min-width: 376px)`), as the spec measured, and confirm with a real large wallet balance once sign-in works. If a separate media block costs too many shared bytes, it is worth an owner budget decision; the container query in the spec is the cleaner form.

### Observations, no priority
- The deliberate deviations are fine: no open transition (the panel appears instantly, like a native popover; slightly inconsistent with the Games menu, harmless), no bolder current row (check plus `aria-current` is enough), the 320 px panel width (roomy for seven short names but consistent with the house popover), and the strip only on browse and home.
- URL behaviour is correct as specified: `?lang=ru` → 301 `/ru/…` with other query fields kept in order; `?lang=en`, `?lang=de` and `/en/…` → 301 unprefixed; `/RU/`, `/zh-Hans/` → 301 lowercase; `/ru/games?lang=ar` → 301 `/ru/games` (path wins); `/xx/games` → 404; a cookie gives a 302 with `Cache-Control: private, no-store` and `Vary: Cookie, Accept-Language, Accept`; prefixed pages are never redirected by the cookie.
- Strip wording reads naturally in all six languages and names the language in its own grammar. Arabic gets `dir="rtl"` and mirrors correctly.
- Hydrated open state: jade underline under the trigger, check in `--action`, focus on the current row, end edges aligned within 0 px from 390 up in LTR and RTL. Good.
- On the booster sign-in page, the header holds only the logo and the globe, yet the code still collapses at 1024–1279 because of the storefront rule. Harmless; could show the code there.

## Verdict

**FAIL** — P0 0, P1 1, P2 7.

Top fixes:
1. IMPEC-LANG-01: anchor the panel to the inline end before hydration.
2. IMPEC-LANG-02 and -04: clamp to the wrap margin, and make the tooltip Escape-dismissible (both JS only).
3. IMPEC-LANG-06: strip padding and a 44 px "Switch" target (route stylesheet).

Re-check needs the servers restarted on the current build, and the `/api` proxy key set, so keyboard, back-button, strip clicks and the real signed-in header can be seen.

## Round 2 (4 December 2026)

Servers on 5411/5413 rebuilt with the API key; pages hydrate and the review sign-in works. Screenshots carry the `r2-` prefix in the scratch folder `…/scratchpad/lang-review/impeccable/`; scripts `header2.cjs`, `fit.cjs`, `behave2.cjs`, `extra.cjs`, `bw.cjs`, `bf.cjs`.

### Round-1 findings

| ID | Status | Evidence |
|---|---|---|
| IMPEC-LANG-01 (P1) | **Fixed** | No JS, en 1440: panel 1056–1376 under trigger 1170–1269 (`r2-nojs-pop-en-1440.png`); ar 1440: panel 64–384 under trigger 201–300 (`r2-nojs-pop-ar-1440.png`). Signed in before hydration: panel 1056–1376, trigger 1068–1166 (`r2-prehydration-signedin-1440.png`). Hydrated: end edges aligned, delta 0 at every width from 768 up. |
| IMPEC-LANG-02 | **Fixed** | 320: panel 16–304 in LTR and RTL (`r2-pop320.png`, `r2-pop320-ar.png`); 390: 16–336 LTR, 54–374 RTL. |
| IMPEC-LANG-03 | **Fixed** | Trigger 44×44 at 1024–1279, no hover underline. |
| IMPEC-LANG-04 | **Fixed** | Escape from the open panel returns focus with `:focus-visible` and tooltip opacity 0 (`r2-esc-from-panel-1100.png`). Tab back to the trigger shows the tooltip (opacity 1, `r2-tooltip-focus-1100.png`, ar `r2-tooltip-ar-1100.png`); Escape hides it (opacity 0). |
| IMPEC-LANG-05 | **Fixed** | The code inherits the label size. |
| IMPEC-LANG-06 | **Fixed** | Both answers are 44 px tall links with padding: ar 1440 strip 53 px, switch 102×44, keep 118×44; ru 390 strip 75; ja 320 strip 75; id 320 strip 140 (`r2-strip-*.png`). Keep goes to `/en/games` → 302 `/games`, cookie `en`, strip gone and stays gone on reload. Switch on the ar strip goes to `/ar/games`, cookie `ar`. |
| IMPEC-LANG-07 | **Fixed** | `/en/games` → 302 `Location: /games`, `Set-Cookie: playora_locale=en; Max-Age=31536000; Path=/; SameSite=Lax`, `Cache-Control: private, no-store`. Popover hrefs on home: `/en /ar /fr /id /ja /zh-hans /ru`. `Secure` on https not verifiable locally. |
| IMPEC-LANG-08 | **Accepted** (trade-off) | Measured with Maya's real chip, "USD 65.61", 122 px wide, globe forced visible (`r2-fit-*.png`). 390: globe 152–196 against logo end 112, fits. With a simulated "USD 12,345.67" chip (150 px) the globe sits at 124–168, still 12 px clear. 414 and 430 fit easily. 375/376: fits with the real balance, but a five-digit balance wraps the header to 96 px. So 390–479 really fits up to five-digit balances; the 480 rule costs the header entry on common phones but never breaks layout, and Menu and footer still switch language. Lowering the cut to 390 would be fine if bytes ever allow; not worth the last 6 shared bytes now. |

### Checks round 1 could not run

- **Keyboard (1440, en):** Tab reaches the trigger, named "Language: English (EN)", with a visible ring. Enter opens and focuses "English". Tab walks العربية, Français, Bahasa Indonesia, 日本語, 简体中文, Русский, then on to Sign in; leaving closes the panel. Escape closes and returns focus to the trigger. An outside click closes it but also activates whatever is under the pointer (native light dismiss); harmless, the same as the Games menu.
- **Switching:** on `/games/mobile-legends/shop?sort=price_asc&q=dia#x`, choosing 日本語 gives `/ja/games/mobile-legends/shop?sort=price_asc&q=dia#x`: query and hash kept. Choosing Русский sets cookie `ru` (Lax, 365 days) and the code reads "RU"; العربية gives `dir="rtl"`. From `/ru/games`, choosing English gives `/games`, cookie `en`, and unprefixed pages stay English.
- **Back button:** after en → ru and a further navigation, Back returns to the `/ru/…` page and a second Back to the English page; no redirect loop.
- **Signed-in storefront, real wallet chip, en/ar/ru/ja at all seven widths (`r2-hdr-in-*.png`):** no horizontal scroll; header 64 px, 56 below 768. At 1440: logo, Games, Help 87, globe 98, wallet 134, account 68. RTL mirrors correctly. Wallet amount stays champagne; jade only on the open-state underline and the check. Globe hidden at 390 and 320 as designed.
- **Booster workspace (kairo), en/ru/ar (`r2-booster-ws-*.png`):** 1440 globe 98, wallet 142, bell, avatar, 65 px tall; 1100 globe collapses to 44; 768 ar fine; 390 57 px. Language switch uses `?lang=` (`/booster/orders?lang=fr`), as specified. Below 360 it breaks, see IMPEC-LANG-09.

### IMPEC-LANG-09 — P1 — The globe wraps the booster workspace header to two rows below 360 px
- **Route / language / viewport:** `/booster` workspace pages, signed in as kairo; en, ru and ar; 320 and 344 px.
- **Evidence:** `r2-booster-ws-320-ru.png`, `r2-booster-ws-320-en.png`. Header height 97 px with the globe, 57 px with it hidden. In the 320 ru capture the logo sits alone on row 1; globe, wallet "89,99 USD", bell and avatar fill row 2. From 360 up the header stays 57 px.
- **Problem:** the storefront hides the globe below 480 when signed in, but the booster workspace header has no such rule, so on the smallest phones the header doubles in height and pushes the work queue down on every page. The workspace footer already has a language select, so hiding the header globe there loses nothing.
- **Fix (booster-only stylesheet, no shared bytes):** hide `.header-language` in the signed-in booster header below 360 px, for example `@media not (min-width: 360px) { [data-portal-header="booster"] .header-actions:has(.header-bell) .header-language { display: none; } }`, in the workspace route stylesheet rather than `site-chrome.css`. Check 320 and 344 in en/ru/ar afterwards.

### Unchanged by decision

- **Menu native names on English pages use the Latin font stack:** 日本語, 简体中文 and العربية fall back to system fonts on English pages, so the rows look slightly uneven (`r2-pop-out-en-1440.png`). Readable and correct; with 6 bytes of shared budget left (9210/9216) leaving it is right. Note for the owner, no priority.

### Not checked in round 2

The Sell-form draft-loss warning on switching, the Menu sheet select interaction, canonical and hreflang tags (`PUBLIC_SITE_ORIGIN` unset locally), screen readers, Safari/WebKit and real devices. Most `r2-` captures were measured by script; only the 1440 popover, 1440 signed-in header, 320 popover, 1100 Arabic tooltip and the ar/ru 390 strips were inspected by eye.

### Round 2 coverage

| Area | en | ar | ru | ja | Widths |
|---|---|---|---|---|---|
| Signed-out header and popover | yes | yes | yes | yes | 1440, 1280, 1100, 1024, 768, 390, 320 |
| No-JS / pre-hydration panel position | yes | yes | – | – | 1440 |
| Signed-in header (Maya, real chip) | yes | yes | yes | yes | all seven |
| Globe fit with chip, 375–479 | yes | – | – | – | 375, 376, 390, 414, 430 |
| Keyboard, Escape, tooltip | yes | yes (tooltip) | – | – | 1440, 1100 |
| Switch, query/hash, cookie, Back | yes | yes | yes | yes | 1440 |
| Strip clicks (switch and keep) | yes | yes | yes | yes | 1440, 390, 320 |
| `/en/…` server redirect | yes | – | – | – | curl |
| Booster workspace header | yes | yes | yes | – | 1440, 1100, 768, 390, 360, 344, 320 |

### Round 2 verdict

**FAIL** — P0 0, P1 1 (IMPEC-LANG-09), P2 0. Round-1 IMPEC-LANG-01 to 07 fixed; IMPEC-LANG-08 accepted as a trade-off.

Top fix: hide the header globe in the signed-in booster workspace below 360 px, in a booster-only stylesheet, then re-check 320 and 344.

## Round 3 (4 December 2026)

Servers rebuilt about 14:25. Scripts `r3.cjs`, `r3b.cjs`; captures `r3-*` in the scratch folder.

| Item | Status | Evidence |
|---|---|---|
| IMPEC-LANG-09 (P1) | **Fixed** | Booster workspace, Kairo signed in, en/ru/ar: one 57 px row at 320, 344, 360, 479 and 767; globe `display: none`; footer select visible at every width; no horizontal scroll (`r3-booster-ws-320-*.png`). 768 en/ar and 1100 keep the globe (98 px, 44 px at 1100), header 65 px. The booster sign-in page at 320 still shows the globe (44 px, 57 px header, `r3-booster-signin-320.png`). |
| Keep English focus | **Fixed** | ru and ar strips: after "Keep English" focus lands on the `h1` "Games" (`tabindex=-1`), the strip is gone, and the next Tab goes to the first game card (`r3-keep-focus-*-1440.png`). |
| Русский on CJK pages | **Fixed** | On `/ja` and `/zh-hans` the row's font is `"Playora Sans", system-ui, …` while the other rows keep the CJK stack; the word is 64 px wide and draws as normal Cyrillic (`r3-pop_ja_games-1440.png`). |
| Regression look | **Pass** | Popover en and ar at 1440 and 390: end edges aligned (en 1440 trigger end 1269, panel end 1269; ar 1440 both start at 201; 390 panels 16–336 and 54–374); no horizontal scroll; headers 65 and 57 px (`r3-pop_*.png`). |

### 480–599 workspace header (parent's note)
Agreed it is older than this change: hiding the globe does not change the height (105 px), and the globe is already hidden there. The wrap varies by language (en 480–599, ru 480–600, ar only 480), so it is the "Booster workspace" label, not the language control. Worth its own ticket; not counted here.

### IMPEC-LANG-10 — P2 — Russian booster workspace header wraps at 768–783 px
- **Route / language / viewport:** `/booster?lang=ru`, signed in as Kairo; 768–783 px. Not ar, en, fr, id, ja or zh-Hans (checked 768–1024).
- **Evidence:** `r3-booster-ws-768-ru.png`; header 105 px with the globe (99 px wide, "RU"), 65 px with it hidden. Row 1: logo and "Рабочее пространство бустера"; row 2: globe, "89,99 USD", bell, avatar. From 784 up it stays 65 px.
- **Problem:** the new cut-off at 768 sits 16 px short for the longest workspace label. 768 is a common tablet portrait width.
- **Fix (same booster-only rule in `app/ui/workspace-header.css`, no shared bytes):** raise the breakpoint to `not (min-width: 800px)`. The footer select still carries the language there.

### Round 3 verdict

**PASS** — P0 0, P1 0, P2 1 (IMPEC-LANG-10).

Not checked: WebKit, screen readers, real devices; widths between the sampled points outside 768–799.

### Parent note after round 3

IMPEC-LANG-10 fixed differently from the proposed 800 px breakpoint, which the design rules do not allow (480/768/1024/1200/1280/1440 only): in the signed-in booster header the language code is hidden below 1024 px, so the globe stands alone (its accessible name keeps the language) — same booster-only stylesheet, no shared bytes. Parent measurement, Kairo signed in: one 65 px row at 768, 775, 783, 800 and 1023 in Russian, 900 in French, 1023 in Arabic, 768 in English; no horizontal scroll. Not re-reviewed by impeccable.
