# BT-07 · Implementer B · Product pages, with the round-6 fixes

20 November 2026, **build 9**. Build 9 carries:
- BT-07 (product pages);
- the six round-6 fixes for BT-05 and BT-06, below.

What each BT-07 item changed is in `BT-07-B-notes.md` §1, and the stage split agreed with A in its §2. This file holds the round-6 fixes and the build-9 checks.

**Held, not touched, pending the parent's follow-up:**
- R-037: the `/games` row height and a fixed 24/30 game name;
- the phone rank strip in the boosting band;
- the hub thumbnail beside or above the name.

## 1. Round-6 fixes

| # | Finding (round 6) | Fix | Where |
|---|---|---|---|
| 1 | **R-035 featured offers.** The hub, boosting list and shop still used the old cards: a "Featured" badge, chips, the disclaimer on every card, a four-column grid with an empty column, and counts in Sans. Raised by all five. | They now use home's row. The card CSS moved from `home.css` to a shared `catalog/featured-row.css`.<ul><li>Whole-card links through the title; no badge or chips.</li><li>"N remaining" and "Ends in …" set as mono figures only.</li><li>The disclaimer once, under the row, when it holds a non-news offer.</li><li>The auto-fill grid.</li><li>`data-money-slot` and `data-money-card` on every price; an expired sale's "Updating price…" also carries `data-updating`.</li><li>The hub's real details stay: news offers, discounted prices and the coupon note. The coupon code is no longer set in Geist Mono, whose letters would load the full font.</li></ul>The old `featured-offer*` CSS is removed. | `catalog/game-discovery.tsx`, `featured-row.css`, `game-shell.css`, `home/featured.tsx`, `home.css` |
| 2 | **`/games` loaded the full Geist Mono ASCII file** (unslop, uxpro, threejs). | The `/games` counts and the service-row counts (home and hub) set only their figures in mono (`ui/mono-figures.tsx`), as home's offers do. | `catalog/game-cards.tsx`, `service-rows.tsx`, `public-discovery.css`, `service-rows.css` |
| 3 | **No game bar on the hub** (unslop, uxpro; impeccable's note). | Every `/games/:slug` page, the hub included, has the game bar. On the hub the game's own link is `aria-current="page"` with the underline. In the header, "Games" is current only on `/games`, so each page has one underline. | `catalog/game-shell.tsx/.css`, `ui/site-chrome.tsx` |
| 4 | **Failed pictures showed the broken-image glyph** (impeccable: assets 2, 3 and 7). | One shared failure path, `ui/image-failure.ts` (`useImageFailureRef`): `onError`, plus a mount-time check for an image that failed before hydration. On failure:<ul><li>a game thumbnail disappears and the name stands alone;</li><li>the Accounts row picture disappears and the row is text-only;</li><li>a shop item picture falls back to its typed tile;</li><li>the Games menu thumbnail leaves the plain tile.</li></ul> | `ui/image-failure.ts`, `game-thumbnail.tsx`, `service-rows.tsx`, `shop/artwork.tsx`, `site-chrome.tsx` |
| 5a | **Invalid hero climb dropped silently** (threejs). | D1, as on Goal: while the hero's climb isn't valid, "Build this climb" is `aria-disabled="true"`, still focusable, and described by the ladder's message line. Pressing it moves focus to that line (for example "Your goal must be above Mythic") and stays on home with the visitor's ranks. | `home/hero-ladder.tsx` |
| 5b | **Goal stars empty after the hand-off** (uxpro). | PR-3: the hand-off sets the goal stars to the goal rank's minimum, 0, as a fresh pick does; the current stars stay empty. | `catalog/climb-choice.ts` |
| 6 | **Signed-in header on public pages** (all five; impeccable: now). | **Hint:** when the request carries a customer session cookie (`bp-customer-session`, or the review fixture's `playora_review`), the root loader sets `<html data-session-hint="checking">`. The cookie's presence is all it checks: no validation, no API change.<br>**Reserved slots:** the header then holds the chips' measured widths from the first frame:<ul><li>a neutral outline for the wallet (122 px, 134 px from 768);</li><li>a 32 px circle in a 68 px account slot from 1024 px.</li></ul>"Sign in" stays hidden until the session answers. A signed-out answer, or a page with no session read, sets the hint to `none` and "Sign in" returns. | `root.tsx`, `account/activity.tsx`, `ui/site-chrome.css` |

**Dev-server checks for fix 6** (`/games`, signed in, header action group width per frame from first paint):

| Width | Before | After |
|---|---|---|
| 1440 | 194 → 297 px | 296–297 px |
| 1024 | — | 254 px |
| 768 | — | 326–328 px |
| 390 | — | 174 px |

With a stale cookie, "Sign in" returns after the session answers. Signed out with no cookie, nothing changes.

**Also in passing:** round 6's residual two-Details-entries Back quirk (threejs §1, uxpro N-1, unslop note) is not changed. It isn't a FAIL, and the parent's list doesn't include it.

## 2. Tests

- **New:**
  - `ui/image-failure.test.tsx`: the three pictures already failed before hydration.
  - `routes/root-hint.test.ts`: the cookie hint, including a staff session and an empty value giving no hint.
- **Extended:**
  - `account/activity.test.tsx`: a signed-out answer ends the hint; a signed-in one keeps it.
  - `home/page.test.tsx`: an invalid hero climb stays on home with focus on its reason.
  - `home/hero-climb.test.ts`: goal stars 0.
  - `catalog/featured-offers.test.tsx`: rewritten for the shared row (mono figures, one note, no badge, money hooks).
  - `discovery-public`, `game-cards`, `service-chooser` and `routes/game-shell` (jsdom has no `scrollIntoView`, so it is stubbed now that the hub has the game bar).
- **Before the build:** typecheck, ESLint, Stylelint and Prettier clean; Vitest with coverage 383 files / 2,870 tests.

## 3. §4 on build 9

Evidence is in `BT-07-B/checks/build9/` (`exits.txt`).
- **Typecheck, lint, format and Vitest:** run on the identical source just before the build: clean, and 383 files / 2,870 tests with coverage met.

| # | Check | Result |
|---|---|---|
| 1 | Build | Exit 0; admin and booster have no scene code |
| 6 | Server tests / SEO | 26 / 26 and 4 / 4 |
| 7 | Budget: home | Home JS 4,550 / 12,288; home CSS 1,023 / 8,192; shared CSS 8,657 / 9,216 |
| 8–9 | Budgets: experience, scenes `--boundary` | Exit 0 |
| 10 | Lifecycle, "no 3D anywhere" (A's script, now with the package page and a shop item) | **PASS.** No scene chunk on `/`, `/games`, the hub, the boosting list, `epic_to_legend`, the 55 Diamonds item or `/terms` across three rounds; no canvas or WebGL context. |
| 11 | Money (A's script, now with the featured rows on the hub, boosting list and shop) | **PASS.** Every featured price is a slot with 0 changed frames at 1024 × 900, 1440 × 900 and 1440 × 1200; there is no hero price; the configurator goal change shows 0 changed frames. |
| 12 | Measurement | The first run may have overlapped my dev-server probes, so the clean isolated repeat is used (`12-measure-clean.json`). Liveness passed before and after: ANGLE Metal, 121–122 rAF in 2 s at all four viewports. |
| 13 | Hub CLS | 0 at 1440 × 900, 1× and 2× (two runs each) |

**Measurement against build 8.1** (cold loads):
- **CLS:** 0 on every route and profile.
- **Scene bytes:** 0 everywhere, including the configurator, which was 4,044. The package-page work removed its last `ascent-stage` import from the shared module.
- **Transfer:** the hub +6.6 KB at first load (the game bar, the shared featured row and the server-read offers); the boosting list +1.3 KB at first load and +6.6 KB for the whole page; home +3.0 KB; the configurator −4.3 KB; `/terms` +1.0 KB.

## 4. Already in source for the next build (not in build 9)

The three held items are settled by all five reviewers (round-6 addenda):
- **Phone boosting band:** no rank strip; the hidden ladder leaves no gap (`boosting-list.css`). On the dev server at 390 the band is text, then "Build a custom boost", with one gap.
- **R-037 `/games`:**
  - The name is fixed at 24/30 at every width, with the new `--fs-title` token (1.5 rem). The design-rule test and the Stylelint rule accept it for this use; DESIGN §2.2 doesn't list it yet.
  - Rows are 120 px at 1440, 1024 and 768 (`block-size: 120px`, centred). The phone row is unchanged.
  - Dev server: 120 / 120 / 120 px, name 24 px / 30 px at every width.
- **Hub thumbnail:** beside the h1 from 768, top-aligned, at 160 × 90 (`.game-hub-title`); above the name on phones at 112 × 63.
