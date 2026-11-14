# PLAYORA redesign — 05. Implementation plan

12 November 2026 · Plan and running checkpoint for implementing Direction C, "Portal" across the three frontend builds. Authority: the owner's request of 12 November 2026 to implement the complete redesign from `DESIGN.md` (no deployment). `DESIGN.md`, the audit invariants (`00-audit.md` §5) and `AGENTS.md` take precedence over this plan.

**This document is a plan and a progress log.** A milestone is "done" only when its checks below were actually run and recorded. Nothing here authorizes deployment.

---

## 1. Scope and constraints

| Item | Value |
|---|---|
| Builds | Storefront + customer workspace (`app/`), admin (`admin-app/`), booster (`booster-app/`) — all share `app/` components |
| Inventory | 60 storefront, 45 admin, 16 booster route declarations (audit §4); 90 CSS files / 25.5k lines / ~1,790 hard-coded hex values |
| Framework | Keep React 19 + React Router 8 framework mode, SSR, Express `server.mjs`, plain CSS (audit §3) |
| Untouchable | Backend, database schema, public API contracts; every audit §5 invariant |
| CSP | `style-src 'self'`: no SSR `style=""`; no font/script CDNs |
| Budgets | Home JS 12 KiB gz, home CSS 8 KiB gz, root CSS 6 KiB gz (D7: up to 9 KiB only on measured token need) |
| Concurrent work | About 30 frontend files carry other people's uncommitted changes (see §5). They are never overwritten; milestones that need them wait. |

### 1.1 Migration strategy

A big-bang rewrite of 25k lines of CSS cannot be verified in one pass, and old unlayered CSS beats any new `@layer` CSS. The plan therefore runs in two tracks:

1. **Foundation first, app-wide.** New tokens live in `@layer tokens`. The legacy variables that feature CSS already reads (`--bg`, `--surface`, `--raised`, `--line`, `--text`, `--muted`, `--accent`, `--ink`, `--warn`, `--danger`, `--radius`, `--champagne-detail`) are redefined **once** in terms of Direction C tokens, so every un-migrated page immediately moves to the new ground, type, action and money colours. Banned global effects (ambient drifting backdrop, uppercase tracked kickers, glass headers) are removed at the root.
2. **Family-by-family rebuild.** Each page family is then rebuilt on the new primitives and patterns. Its legacy CSS file is deleted only when nothing imports it any more. Hard-coded hex values disappear with the files that hold them.

---

## 2. Milestones (dependency order)

Legend: ☐ not started · ◐ in progress · ☑ done (checks recorded in §4).

| # | Milestone | Depends on | Scope | Exit checks |
|---|---|---|---|---|
| M0 | Plan | — | This document | — |
| M1 | Foundations | — | `ui/tokens.css` (layers, primitives, semantic tokens, register rhythms, motion + reduced-motion mechanism, z, radius, sizes); self-hosted Mona Sans + Geist Mono subset with licences and preload; base layer (body, headings, links, focus, selection, forced colours, print); legacy-variable bridge; ambient backdrop and uppercase kickers removed; SSR-safe `formatMoney` / `formatDate` / `formatCount` | typecheck, lint, unit tests, root CSS budget, rendered home/game/sign-in/account at 390 and 1440 |
| M2 | Primitives | M1 | `.btn` (primary/secondary/quiet/danger, sm/md/lg, busy) with legacy `.button` / `Action` mapped onto it; field family, checkbox/radio, select; Badge, StatusPill (whose-move colours), Skeleton, Spinner; Dialog/Sheet styling on the existing native `<dialog>`; Phosphor icon sprite | component tests + axe, rendered fixture page |
| M3 | Storefront shell | M1, M2 | Header (Games mega-menu, Boosting/Shop/Accounts/News per D2, Help, Sign in / account), mobile Menu sheet, footer (four columns, payment marks, operator label), `<main data-register>`, toast regions | header/footer unit tests, keyboard + axe, 320/390/768/1024/1440 rendering |
| M4 | Home | M3 | Hero (text box 5 · aperture 7, `min-block-size: 100svh` only at ≥ 1024), service rows, featured offers, how buying works, sell your account, reviews (≥ 3 only, no carousel), questions + "More games coming" line (D9) | home budget, no-JS content, count rules, visual check at 3 widths |
| M5 | Games directory, game hub, game bar | M3 | GameCard, ServiceCard, compact hub header (~40%), sticky game bar on sub-pages replacing the repeated hero | SSR content, GAMES185 ordering, count rules |
| M6 | URL unification (D8) | M5 + owner of `routes/game.tsx`, `routes/service.tsx` changes | `/games/:slug/boosting`, `/boosting/custom`, 301s, canonicals, sitemaps | redirect and canonical tests, sitemap tests |
| M7 | Purchase flows | M2, M5 | One Stepper, one ConsentCheckbox, one CTA vocabulary; boost configurator split (`dynamic-form.tsx`) + RankStage; packages; shop + supplier; accounts; review dialog; payment page | every §5 commerce invariant has a passing regression (consent reset, idempotent request key, 409 recovery, wallet guards, redirect allow-list) |
| M8 | Content and identity pages | M2, M3 | News list/article (D5 overlay kept), reviews, how-it-works, contact, policies (print), 404/error, three sign-in pages (gate aperture + Ledger panel), MFA modals | SEO tests, identity e2e |
| M9 | Customer workspace | M2 | Workspace shell (rail / tabs / bottom bar), overview, orders + record shell with section URLs, wallet, selling, messages, notifications, settings | drafts survive polling; step-up from every protected action |
| M10 | Booster portal | M9 | Home, queue, order, calendar, earnings, wallet | protected reveal, proof upload, scheduling unchanged |
| M11 | Admin | M2 | Shell (distinct icons, breadcrumbs, orphan routes), DataTable, Finance sub-routes, editors | staff MFA, step-up, owner-only gates unchanged |
| M12 | Motion and 3D islands | M5, M7 | Portal passage (View Transitions), Rank stage (CSS 3D), optional World depth (needs §15.2 item 5 depth map) | reduced-motion, Save-Data, budgets |
| M13 | Legacy removal and enforcement | all | Delete unused legacy CSS, retire `catalog/controls.tsx` aliases, stylelint (`color-no-hex` outside tokens, allowed values), ESLint bans (direct `react-router` imports, raw `showModal`, `style={{}}`, argument-less `toLocale*`) | lint clean, budgets |
| M14 | Qualification | all | Full e2e on the qualification server, axe, keyboard, 200% zoom, forced colours, WebKit, real devices, owner/design-gate review | recorded evidence only |

### 2.1 Page inventory → milestone

| Family | Routes / components | Milestone |
|---|---|---|
| Shell | `root.tsx`, `ui/site-chrome.tsx`, `routes/browse.tsx`, `experience/*` | M1, M3 |
| Home | `home/page.tsx` and children | M4 |
| Games | `routes/games.tsx`, `catalog/public.tsx`, `catalog/game-shell.tsx`, `catalog/game-discovery.tsx` | M5 |
| Boosting | `routes/service.tsx`, `routes/package.tsx`, `catalog/dynamic-form.tsx`, `catalog/rank-goal-fields.tsx` | M6, M7 |
| Shop | `routes/game-shop*.tsx`, `shop/public.tsx`, `shop/supplier-purchase.tsx` | M7 |
| Accounts | `routes/accounts.tsx`, `routes/game-account*.tsx`, `resale/market.tsx`, `catalog/game-accounts.tsx` | M7 |
| News, reviews | `news/public.tsx`, `reviews/public.tsx` | M8 |
| Information | `site/*`, `ui/error-page.tsx` | M8 |
| Sign-in | `identity/identity.tsx` (sign-in parts), `identity/sign-in.css` | M8 |
| Customer workspace | `account/*`, `orders/*`, `wallet/*`, `submissions/*`, `support/*`, `reviews/pages.tsx`, `availability/*`, `privacy/*`, identity settings | M9 |
| Booster | `fulfillment/*`, `earnings/*`, `wallet/booster.tsx` | M10 |
| Admin | `admin/*`, `operations/*`, `payments/*`, `catalog/admin.tsx`, `shop/*` admin, `suppliers/*`, `resale/inventory.tsx`, `news/*` admin, `discounts/*`, `reports/*` | M11 |

---

## 3. Invariant checklist (applies to every milestone)

Before a family is marked done: consent reset and never pre-ticked (1), request key before POST and 409 "Check again" (2), wallet pay guards and double-submit ref (3), NOWPayments allow-list and no simulated payment (4), server prices (5), price display rules (6), count rules (7), account fee presentation (8), withdrawal address rule (9), step-up retry once (10), independent portals and staff MFA (11), protected reveal (12), portal-aware links only (13), no SSR inline style (14), drafts and leave guards (15), validation focus (16), sell-flow file rules (17), MLBB ID/Zone ID and catalog keys (18), SSR content/canonicals/noindex (19), accessibility baseline (20). Item 21 (panel colour) is superseded by D6: panels use `--canvas` `#06110D` with no art.

---

## 4. Progress log

Entries record only what was actually run.

### Session 1 — 12 November 2026

**M0 ☑** This plan.

**M1 Foundations ◐ (implemented; design-gate review pending)**
- `app/ui/tokens.css`: layer order `reset, tokens, base, primitives, patterns, features, overrides`; every primitive and semantic token from DESIGN §2–§5 and §10; register rhythms (`[data-register]`, `[data-density]`), breakpoints at 480/768/1024 only; reduced-motion mechanism (`prefers-reduced-motion` **and** SSR `html[data-motion="reduce"]`, cleared after hydration by `MotionRoot` in `ui/foundation.tsx`). It is the only new file with hex values.
- Fonts (`app/ui/fonts/`, fingerprinted through Vite, upright face preloaded): Mona Sans Latin subset limited to wght 400–600 / wdth 100–118, **56 KB** WOFF2. Its licence reserves the name "Mona" and subsetting is a modification, so the file and CSS family are named **"Playora Sans"** (`MonaSans-OFL.txt` kept beside it). Geist Mono default subset **5 KB**; printable-ASCII file **12 KB**, declared first with a wider `unicode-range` so browsers download it only when a mono string contains a non-hex character (§15.1 item 4). **R1 check: Mona Sans ships `tnum`** — confirmed in the font's GSUB table.
- `app/ui/base.css`: body/headings/links/focus/selection/forced-colours/print in `@layer base`; `.wrap`, `.visually-hidden`, `.money`, `.mono`, skip link in `@layer overrides`. Heading/paragraph margins deliberately keep browser defaults until legacy pages are rebuilt (resetting them collapsed legacy spacing).
- Legacy bridge: `styles.css` `:root` now maps `--bg/--surface/--raised/--muted/--accent/--ink/--warn/--radius` to Direction C tokens; `--champagne-detail` maps to `--text-muted` (champagne is money-only). `ui/design-system.css` lost its conflicting `:root` and the ambient picture; `ui/champagne.css` lost the decorative accents.
- Colour migration: a reviewed nearest-token mapping (OKLab, status tints only for saturated darks, green pastels never "money", legacy accent → `--action`, legacy warn → `--warning`) replaced **1,687 hard-coded colours in 75 CSS files** with token references (`color-mix(... transparent)` keeps alpha). Pure black/white shadows were left alone. Protected files (§5) were excluded.
- Banned patterns removed app-wide (non-protected files): `text-transform: uppercase` and positive tracking in 17 files; full-page ambient picture (`AmbientBackdrop` removed from all three roots and two fixtures). Remaining uppercase kickers are literal uppercase text in `catalog/game-shell.tsx` and home markup, removed with M4/M5.
- Unlayered legacy element rules (`a {color: inherit}`, global `h1`) were removed from `styles.css`; they silently beat every layered component rule. A layered compatibility `nav { display: flex }` stays in `base` for legacy navigation (M13 removes it).
- Formatters: `app/ui/format.ts` — `formatMoney`, `formatCount` (N+ from 10, "At least N"), `formatDate` (en-US, explicit zone). Existing call sites are migrated per family.

**M2 Primitives ◐ (started)**
- Phosphor Regular sprite `app/ui/icons.svg` (27 icons, 9.9 KB raw / 3.2 KB gz, Vite-fingerprinted so the booster build, which has no `public/`, also serves it); `Icon` component; generator `scripts/build-icon-sprite.mjs` + `app/ui/icon-names.json`; a test keeps sprite, list and type in step.
- Legacy `.button`, `.button.secondary`, `.ui-button` and the FORMS172 button/field rules now follow §6.1/§6.3 (8 px radius, weight 500, 44 px, jade fill / outline secondary / danger outline, hover and press feedback, `opacity .45` disabled, `--line-control` field borders, `--surface-2` fields).
- Not yet built: Field/Checkbox/Radio/Select components, Dialog/Sheet restyle, StatusPill with icons, Toast region, Tabs, Disclosure, Menu.

**M3 Storefront shell ◐ (implemented; design-gate review pending)**
- `app/ui/site-chrome.tsx` + `site-chrome.css`: sticky solid header (56/64 px; bottom line appears after 8 px of scroll via scroll-driven animation, always shown where unsupported); **Games** popover mega-menu (live games with aperture thumbnails and service links, "More games coming", "All games"); **Boosting / Shop / Accounts / News** per D2 (straight to the one live game, to the current game inside a game, to `/games` with several live games, hidden when no live game offers it); **Help** in the same place on every page; **Sign in** (steps aside when the signed-in chips fill their slots); **Menu** full-screen sheet below 1024. Both menus are native `popover` (work before hydration, Escape and light dismiss) and close on navigation. Booster header keeps its existing destinations.
- Footer: four labelled groups (Services, Help, Policies, PLAYORA), payment sentence and "Operated by the PLAYORA team"; compact staff and booster footers keep their existing destinations.
- Navigation data: `experience/navigation.ts` (pure model, single `serviceHref` so D8 changes one function) and `navigation.server.ts` (root loader, 1.5 s timeout, failure → header falls back to `/games`). The root passes it to the chrome as a prop.

**Checks actually run (local workstation)**

| Check | Result |
|---|---|
| `npm run typecheck` (all three builds) | Pass |
| `npm run lint` (whole frontend) | Pass, 0 warnings |
| `npx vitest run` (full) | **317 files / 2,099 tests pass** (5 initially failed on the old chrome; tests updated) |
| `npm run build` (storefront, admin, booster) + budgets | Pass. Home JS 7,285/12,288 B; home CSS 5,268/8,192 B; **root CSS 6,899 B** |
| `npm run format:check` | Pass for repository files; only `.impeccable/hook.cache.json` (a local design-hook cache, untracked) is flagged |
| Browser (in-app Chromium, dev server + preview-only mock API built from `tests/fixtures`) | Home, `/games`, game hub, shop, login rendered; Games menu opens and lists MLBB + coming games; phone Menu sheet opens, navigates to Shop and closes; skip link is first Tab stop and visible; no horizontal scroll at 1024, 375 and 320 px; Playora Sans loaded; no hydration errors (only the mock API's expected 401/404/503) |

**Budget decision applied (D7).** Root CSS measured 6,899 B against the 6 KiB limit. The new token layer (~1.8 KB gz) and base layer (~1.3 KB gz) are the increase; without them the sheet would be ~3.9 KB. That meets D7's condition, so `scripts/check-home-budget.mjs` now allows 9 KiB with the measurement in its comment. Moving legacy page rules out of `styles.css` (M13) should bring it back down.

**Not run / not verified**
- Playwright e2e (needs the qualification server's backend). Four specs that asserted the old chrome were updated without being run: `contact`, `mobile-panels`, `catalog-refinement`, `workspace-chrome`. `home.spec.ts` and `identity.spec.ts` are other people's uncommitted files and were not touched; check them for header assertions before the next server run.
- Senior design-gate review of M1–M3 (DESIGN_CHANGE_GATE.md) has not been done.
- WebKit, Firefox, forced colours, 200% zoom and screen readers.
- Nothing was committed or deployed.

### Session 1, continued — design gate and M2 start

**M2 additions**
- StatusPill: `ListPill` (`ui/list-rows.tsx`) now renders icon + word with §3.6 colours (your move amber + `hand-pointing`; PLAYORA's move sky + `hourglass-medium`; done jade + `check-circle`; ended muted + `minus-circle`; failed red + `warning-octagon`). Old violet "working" is gone. The unread badge moved from champagne to jade.
- `ui/controls.css` (`@layer primitives`, all three roots): native checkbox and radio per §6.3 (20 px, 2 px `--line-control`, jade fill and `--on-action` mark, invalid/disabled/hover/forced-colours states); `.field-error` with icon; Disclosure styles. Legacy `experience.css` and `styles.css` checkbox overrides that inflated boxes to 39×29 px were removed.
- `ui/primitives/disclosure.tsx`: button + `aria-expanded` + labelled region, optional heading wrapper, test.
- `TextField` errors now carry the `warning-circle` icon.

**Design gate, round 1 — FAIL** (independent senior UI/UX reviewer; evidence `.cache/redesign/m3-round1/`). 1 major, 12 minor. Resolution:

| Id | Finding | Resolution |
|---|---|---|
| R1-01 major | Menu sheet not modal | `useModalSheet`: focus to Close, Tab wraps, rest of page `inert`, scroll locked, focus back to Menu; popover stays the pre-hydration fallback |
| R1-02 | Footer columns at 768, phone not disclosures | Disclosures below 768, brand row + 2 columns at 768, brand + 4 columns from 1024 |
| R1-03 | No payment marks / CMS contact channels | **Open.** No official NOWPayments/USDT/BNB Smart Chain mark files exist in the repo and §6.10 forbids drawn imitations; text sentence stays until assets are supplied. Contact channels come with M8 |
| R1-04 | Games menu surface, entry, small card | `--surface-2` + `--shadow-float`, opacity + scale .97 entry, full-width rows, 64 px thumbs |
| R1-05 | `li` in running-text link selector | Removed; menu service links use `.standalone-link` |
| R1-06 | No current marker below 1024 | Sheet rows `aria-current` + 2 px jade marker; Help underline when current |
| R1-07 | Unequal insets in sheet | 40 px leading slot; shared `--sheet-inset` |
| R1-08 | Icon-only sign-in on phones; label mismatch | Hidden below 768 (logo · wallet · Menu); sheet has "Sign in" or "Your account"; header Sign in → `/login` |
| R1-09 | Field radius/padding/hover/focus | Token radius and padding, `--line-hover` hover, `--action` focus border |
| R1-10 | Pressed state, disabled .55, max-width query | `--action-pressed`; `.45`; action rows stack by default, row from 480 |
| R1-11 | `aria-haspopup` on Games | Removed |
| R1-12 | Italic lost | `font-synthesis: style` |
| R1-13 | Several-live-games popover | **Provisional:** unreachable with one live game; build before a second game goes live |

Also from round-2 evidence gathering: at 1024–1279 the signed-in chips overflowed the header by 21 px with a realistic chip width. Help is icon-only there (name kept), nav padding and header gaps tighten; no overflow at 1024 or 1280.

**Round-2 evidence (measured):** `.cache/redesign/m3-round2/` — axe clean on header, footer and open sheet at 390/768/1440; no overflow at 390/768/1440, 200% zoom, or signed-in stand-in chips at 1024/1280; header edge transparent at top and `--line` after scroll; sheet focus/Tab/Escape/scroll-lock behaviour as above; forced-colours capture.

**Checks after the fixes:** typecheck pass; lint pass; 318 files / 2,102 unit tests pass; three builds pass with budgets (root CSS 7,602 / 9,216 B, home JS 7,285 / 12,288 B, home CSS 5,268 / 8,192 B).

**Design gate, rounds 2–5 (shell).** Round 2 FAIL (R2-01 sheet stayed open and the page stayed inert on rotation; R2-02 phone footer unreachable before hydration; R2-03 signed-in overrun; R2-04 Help tooltip; R2-05 menu row fill; R2-06 destructive buttons flashed jade; R2-07 `max-width` queries). Round 3 FAIL (R3-01 wallet chip used champagne borders/glow; R3-02 no compact chip; R3-03 tooltip not hoverable/dismissible). Round 4 FAIL (R4-01: the compact chip summed cash and credit, contrary to owner rule LISTS232). **Round 5 PASS** for M1–M3. All fixes are in the code; evidence `.cache/redesign/m3-round{2..4}/`. Measured along the way: the sheet's keyboard containment in Chromium and WebKit, rotation, no-JS footer, signed-in header with the real chip at 320–1280 (equal edges), tooltip hover/Escape. Recorded open items: R1-03, R1-13, wallet-chip popover with Top up (§6.9) not built, Firefox not runnable here.

### Session 1, continued — M2 completion, M4, M5

**M2 ☑ (component set for page work).** `.btn` (§6.1 verbatim), checkbox/radio, field errors, Disclosure, Tabs (arrow keys, Home/End, automatic activation), Toast region (`toast()`; polite + assertive regions mounted in all three roots; 5 s, pauses on hover/focus), Badge, static Skeleton, global `<dialog>` surface (surface-2, radius-md, shadow-float, scrim, entry motion, full-height sheet below 480), Aperture (§5.5: rim above art, surface-2 loading ground, PLAYORA O fallback, published framing, uploaded-art renditions, view-transition name hook). Component styles that only some pages need load with their component, keeping the shared sheet within budget.

**Cascade fix (affects every page).** All 85 non-protected legacy stylesheets are now wrapped in `@layer legacy`, ordered `reset < tokens < base < legacy < primitives < patterns < features < overrides`: legacy still overrides base element defaults as before, while every new component and page wins over it. The token sheet is the first import of all three roots, and `scripts/check-home-budget.mjs` now fails the build if the shared sheet's layer order changes (the minifier drops the explicit `@layer` statement). The two protected stylesheets stay unlayered.

**M4 Home ☑ (implemented; design gate pending).** `home/page.tsx` rebuilt to 04 §2: hero text box (display h1 naming the category and the live game, STATS234 fact line, "Choose a service" jump link on phones only, "Sell your account" when account intake is open) with four service rows linking straight to the live game; aperture with the live game's art (LCP, `fetchpriority=high`, mobile 640 px source); hero opens once after hydration (clip 8% → 0, text rises 12 px), final state under reduced motion and without JS; "How buying works" (step numbers are the type moment, Ledger payment panel); "Sell your account" (three steps, no invented fee figure); reviews only from three published, static, no carousel (`home/reviews.tsx`); FAQ as Disclosures (max 8); "More games coming" as one line (D9); CMS notice. Removed: tabbed service explorer, review carousel, scroll reveals, horizon art, kickers. Phone page ≈ 4.2 screens (target < 4.5). Home JS 4.7 KB / CSS 3.0 KB gz. **Copy note:** the h1 now uses the spec's working copy; the CMS `headline`/`accent` fields are not shown (final copy is open item §15.2-9).

**M5 Games ☑ (implemented; design gate pending).**
- Hub: compact header, aperture 7 · text 5 (~40% of the first screen); no repeated hero, no full-page backdrop, no kicker, no "← All games".
- Sub-pages (boosting list, shop, accounts, news, reviews, details): sticky 56 px **game bar** (thumb aperture + name, Boosting · Shop · Accounts · News · Reviews with `aria-current`; off services absent, paused disabled with reason; phones scroll with edge fade, current link scrolled into view) and a real **h1** per list page ("Mobile Legends shop" …).
- Service chooser restyled as ServiceCards (96 px rows on phones, aperture-topped cards from 768, 4 across from 1024); featured offers: neutral "Featured" badge, champagne only on the price, no shine/glow, no inline style (it broke the CSP rule); quiet retry; game FAQ as Disclosures.
- `/games`: no search box (the old one filtered one cursor page while claiming a count; 04 §3), live games as large cards (a lone live game spans the row, art 7 · text 5), "Coming later" as small muted non-link cards. GAMES185 ordering preserved.
- The experience surface no longer renders the ambient glow or its entrance animation; decorative UI gradients in `experience.css` are flat.

**Checks after M4–M5:** typecheck 0 errors; lint clean; **320 files / 2,104 unit tests pass**; three builds pass (shared CSS 8,202 / 9,216 B; layer order verified in all three root sheets). Headless captures with axe (Chromium, `.cache/redesign/m4/`, `m5/`): home, hub, boosting list, shop, accounts, package detail, `/games` at 390 and 1440 — no axe violations, no horizontal overflow, no page errors; legacy pages `/orders`, `/contact`, custom boost checked after layering (two contrast failures found and fixed by the layer-order correction).

**Design gate M4–M5: round 1 FAIL (4 major, 7 minor), round 2 FAIL (1 major, 2 minor), round 3 PASS.** Fixed: hub order header → chooser → featured → FAQ with the chooser in the first screen; failed featured read renders nothing; sub-page h1 at `--fs-h1`; token display size; hero shows h1 → fact → service tiles → Sell; one service order (Boosting · Shop · Accounts · News) everywhere; chooser links via `serviceHref`; paused game-bar items say "· paused"; FAQ answers and hero readable without JS (entrance animation removed); `/games` "Coming later" is an h2; aperture fade-in; phone steps beside numerals; phone home 4.48 screens (target < 4.5, thin margin — re-measure after any home change); hub shows the description's first full sentence; featured actions are quiet links. Evidence `.cache/redesign/m45-round2/`, `m45-round3/`.

### Session 1, final checkpoint (12 November 2026)

**M7 Purchase flows ◐ (shared patterns done).**
- Order consent terms are visible beside the checkbox, never inside a collapsed `<details>` (§6.9); test updated.
- One stepper: `StepList` (exported) is used by checkout, custom boost and now the shop (replacing the shop's own list with lowercase keys); numbered list with `aria-current="step"`, and on phones "Step 2 of 4 · Details" plus a thin progress bar.
- Shop consent now follows the shared contract: the checkbox has `name="accept_terms"`, the confirm button stays enabled, pressing it without consent shows "Tick the box to accept these terms before you continue." on the checkbox and moves focus there, and nothing is posted (tests assert `post` is not called). This resolves the inconsistency in audit invariant 16.
- Not done: configurator split and RankStage (blocked: `catalog/rank-goal-fields.*` hold other people's changes); product cards (PackageCard, ShopItemCard, ListingCard) rebuilt on apertures; package/shop/account detail pages; purchase review dialog and payment page restyle; CTA vocabulary ("Reserve and continue to payment" → "Continue to payment", needs e2e updates on the server).

**M8 Content and identity ◐.** Sign-in scene: rain and lightning loops are no longer drawn (§10.2). Contact, how-it-works and policy pages render on the new foundation with no axe violations at 390/1440 but keep their legacy layouts. Not done: reading-column rebuild, sign-in panel (aperture 6 · Ledger 4), news cards, reviews page, 404.

**M9–M11 Workspaces and admin ◐ (foundation only).** All customer, booster and admin pages inherit the new tokens, type, buttons, fields, checkboxes, dialogs and StatusPill (icon + word) through the legacy layer. Structural rebuilds are blocked or not started: the customer rail/bottom bar needs `account/navigation.tsx`, and the admin sidebar with distinct icons needs `admin/shell.tsx` — both hold other people's uncommitted changes. Record shell with section URLs, DataTable and Finance sub-routes are not started.

**M12 Motion ◐.** Portal passage implemented: GameCard → hub aperture morph via React Router `viewTransition` and a CSSOM-set `view-transition-name` (no SSR inline style); disabled under reduced motion. Verified in Chromium: one view transition ran, both apertures named `game-mobile-legends`, no errors. Rank stage blocked (above). World depth blocked on §15.2 item 5 (no reviewed depth map). **Update 13 November 2026:** World depth is now implemented as a raw WebGL 2 island with an in-house candidate depth map, off in production builds until the owner decides §15.2 item 5; preview with `?world-depth=preview` on the dev server or a `VITE_WORLD_DEPTH_PREVIEW=1` build. See [06-3d-plan.md](06-3d-plan.md).

**M13 Legacy removal and enforcement ◐.**
- Removed dead modules: `home/characters.*`, `miya.*`, `emblem.tsx`, `scene-character.tsx`, `character-motion.ts`, `review-carousel.tsx` (deleted from the working tree, not staged). `home/service-explorer.*` stays: its test is someone else's uncommitted file.
- ESLint rules for rebuilt files (`eslint.config.js`): no direct `react-router` imports, no `style={}`, no argument-less `toLocale*()`, no raw `showModal()`, no raw `<details>`. A probe file confirmed all four fire.
- `app/ui/design-rules.test.ts` enforces §13.2 on every Direction C stylesheet: no hex outside `tokens.css`, no uppercase, media queries only at 480/768/1024/1280 and `min-width`, no `!important` outside `base.css` utilities. Stylelint itself needs a `package.json` change (blocked).
- Not done: retiring the remaining legacy files family by family, `catalog/controls.tsx` aliases, moving page-specific rules out of `styles.css` to lower the shared sheet (8,202 / 9,216 B).

**Final checks (local):** typecheck 0 errors; lint clean; **319 files / 2,110 unit tests pass**; storefront, admin and booster builds pass (home JS 4,612 / 12,288 B, home CSS 2,930 / 8,192 B, shared CSS 8,202 / 9,216 B, layer order verified). Prettier is clean except `frontend/.impeccable/hook.cache.json`, an untracked cache written by a local design hook during this session (it will fail `format:check` until it is ignored or removed).

**Not run:** Playwright e2e (needs the qualification server's backend; seven specs were updated without running), Firefox (cannot launch in this environment), real devices, VoiceOver/NVDA, 200% zoom beyond the shell, owner copy review. Nothing has been committed, pushed or deployed.

### Owner decision — multi-game homepage (12 November 2026)

The owner asked why the home was only about Mobile Legends and replied "yes make it multi-game as it was" to the proposal below. This supersedes, for the home only, 04 §2's game-named h1 and D9's single line for games still to come; `/games` and the header Games menu are unchanged. DESIGN.md §15 and AGENTS.md carry other authors' uncommitted edits, so this record lives here until those files are free.

- Hero speaks for PLAYORA: h1 "Boosting, accounts and top-ups for your games" (final copy still with the owner), the owner-editable home description as the lead, and PLAYORA's own ascension artwork in the hero aperture instead of one game's art.
- One live game keeps its four service links in the hero, labelled "Open now: {game}". With two or more live games the hero drops them and each game card carries its own service links.
- "Choose your game" section right after the hero lists every published game through the shared GameCards: live games large and linked with direct service links, the rest as muted "Coming later" cards that are not links.
- Hero fit: at ≥1024 the hero text takes 6 of 12 columns and the four service rows sit in two columns, so the hero stays one screen at 1440×900. Below 768 the lead paragraph is hidden and the hero art is 40svh, so the first service row stays in the first phone screen.
- Design gate round 1 FAIL, three findings, all fixed:
  1. On phones a single live game repeated the hero; its card is now a compact row there.
  2. Card services now follow the shared order Boosting · Shop · Accounts · News, on the home and /games.
  3. "Coming later" is now said once by the group label, not under every card, on the home and /games.
- Checks run: 387 unit tests (home, catalog, ui), typecheck, ESLint, Prettier, design-rule test, storefront build budgets (home JS 4,726/12,288, home CSS 3,035/8,192, shared CSS 8,202/9,216). Playwright Chromium captures with axe at 390/768/1024/1440 (home) and 390/1440 (/games): 0 violations, no overflow, no page errors.
- Page height after fixes: 390 5.2 screens, 768 4.26, 1024 4.78, 1440 4.31. **Accepted deviation:** the phone home exceeds 04 §2.1's 4.5 screens because of the owner's multi-game decision (the every-game section), not by trimming other sections.
- Design gate round 2: PASS (same reviewer, scoped to this change and /games). Not checked: Firefox, WebKit, real devices.
- Hero artwork replaced: the owner was asked whether the winged-emblem "ascension" art was original and replied "Replace it". The home hero now uses PLAYORA's own abstract aurora artwork (`docs/brand/playora/playora-aurora-background.png`, generated for the rebrand, no game characters or emblems), exported unchanged in content as `app/home/artwork/aurora-1536.jpg` (248,599 bytes) and `aurora-960.jpg` (114,275 bytes) and budgeted in `scripts/check-home-budget.mjs` (400,000 / 120,000). The site-content "Hero artwork" setting keeps its stored value `ascension` (API contract unchanged), now labelled "PLAYORA artwork"; "No artwork" removes the hero image. The ascension files stay in `app/ui/artwork` and `public/artwork` but are no longer loaded by the home.
- Design gate round 3 FAIL (two minor), both fixed:
  1. The hero now serves AVIF, then WebP, then JPEG. AVIF was encoded with macOS `sips`. WebP was encoded with Chromium's canvas encoder, because no other WebP writer was available here (`scratchpad/webp.mjs`).
     - Sizes: 1536 is 63,432 (AVIF) / 79,716 (WebP) / 248,599 (JPEG) bytes; 960 is 33,029 / 45,440 / 114,275.
     - The budget enforces AVIF and WebP under 180,000 / 90,000 and keeps the JPEG fallback ceilings.
  2. "No artwork" now has its own layout. The hero takes `data-art="none"`: text spans the grid, the h1 is capped at 18ch, the services sit in four columns at ≥1024, and the hero takes its natural height.
  - Captures with axe at 390/1440 (no art) and 390/768/1440 (art): 0 violations, no overflow, no errors.
- Design gate round 4: PASS. Owner offered to supply a new hero image; the full prompt was given in chat (original stone portal opening onto three worlds, no game characters or emblems). The aurora is the stand-in until it arrives. Not checked: Firefox, WebKit, real devices.
- Portal hero: the owner supplied two generations from that prompt. The first was rejected in review (magenta/pink neon city, 1264 × 848). The owner replied "Use it now" to the second, which has a jade/teal city; its known limits are hard seams between the three worlds, a straight gold threshold line, and the same 1264 × 848 size.
  - Source: `docs/brand/playora/playora-portal-hero.jpg`.
  - Exports in `app/home/artwork/`:
    | File | AVIF | WebP | JPEG |
    |---|---|---|---|
    | `portal-1264` | 30,816 | 41,574 | 119,990 (unchanged source) |
    | `portal-960` | 18,038 | 24,182 | 84,955 |
  - The aurora exports were removed (the aurora source stays in `docs/brand/playora`). Framing is 50/50.
  - Checks: 417 unit tests, typecheck, ESLint, build budgets, and axe captures at 390/768/1024/1440 (0 violations, no overflow, no errors).
  - Design gate round 5: PASS. The arch and the travellers are intact at every width. The jade and gold inside the art are acceptable under §1.4/§5.5. Softness at 2× density is a recorded limit until a higher-resolution render exists.
- Open: at 768 the h1 wraps to six lines, with "and" alone on one line (the "top-ups" no-break keeps the word whole). Final h1 copy remains with the owner.

### Owner unblock (12 November 2026)

The owner wrote: "also dont block your phases do all of yours and edit other uncomited changes, it is ok untill M13 complete". Until M13 is complete, milestones may edit files that carry other authors' uncommitted changes (§5). Edits are made on top of those changes and never revert or discard them. Nothing is committed or deployed by this authorization.

### M6 — URL unification (D8), 12 November 2026

- New routes:
  - `/games/:slug/boosting` (`routes/game-boosting.tsx`, `BoostingPage`): the custom boost panel first, then "Packages".
  - `/games/:slug/boosting/:service` (`routes/service.tsx`): `custom` for a game's single custom service, or the service key when there are several.
- One helper module, `catalog/boost-urls.ts`, builds and reads every boosting URL. `serviceHref` uses it.
- 301s are thrown from loaders, before render, and keep only the `step`, `coupon` and `request` query keys:
  - `/games/:slug?service=boost` and `?path=packages` → `/boosting`;
  - `?path=custom` → `/boosting/custom`, when the game has a single custom service;
  - `/games/:slug/services/:key` (`routes/legacy-service.tsx`) → `/boosting/custom` or `/boosting/:key`;
  - the guessed `/services/boosting` → `/boosting`;
  - a lone service's key form `/boosting/:key` → `/boosting/custom`.
- Unknown keys return 404 through the game error page.
- Canonical: `canonicalPath` maps the old query forms to `/boosting`, and `/boosting` declares its own canonical.
- Sitemap: lists `/games/:slug/boosting` for games with boosting active.
- Other updated callers: the site-content link validator, the sign-in return-path allow-list (`identity/portal.ts`), favourites, breadcrumbs, the custom boost action and the game shell. The old "Boosting type" query-string tab bar (PathPicker) is removed.
- The custom boost action is hidden on the boosting list, since the list's own panel leads.
- Checks:
  - 2,121 unit tests in 319 files, typecheck and ESLint.
  - New loader tests for every redirect and 404, a canonical test and a sitemap assertion.
  - Preview HTTP check: all five legacy forms answer 301 with the right target; `/boosting` and `/boosting/custom` answer 200; an unknown key answers 404.
  - Axe at 390/1440: 0 violations, no overflow.
- E2E specs updated to the new paths, not run. They need the qualification server.
- Rank emblem preview inside the custom panel (04 §5.1) belongs to M7's RankStage.

- M6 design gate: round 1 FAIL with two minor findings. Fixes: boost off now answers 404 on `/boosting` and `/boosting/:service`; paused boosting is `noindex,follow`; with several services only the first action is primary. Redirects also carry `utm_*` and `ref`. No-JS check passed on `/boosting` and `/boosting/custom` (Chromium, JavaScript off). Round 2: PASS.

### M7 part 1 — rank stage and configurator, 12 November 2026

- **RankStage** (`catalog/rank-goal-fields.tsx`, `catalog/rank-stage.css`):
  - Two rank emblem plates on a CSS 3D stage (`perspective: 900px`; target at `translateZ(60px)`), 180 px tall on phones and 220 px from 768.
  - A solid `--action` path drawn as one dash per rank step, capped at 10 (§15.1 item 2). Before a climb is chosen it shows a neutral 3-dash track.
  - `data-steps` sets the length through static rules (no inline style, CSP); the path length transitions over `--dur-world` with `--ease-enter`, so reduced motion makes it instant through the tokens.
  - The stage is `aria-hidden`. A status line says "From X to Y.".
  - Unit tests cover dash count, cap, status text, ghost track and the absence of inline styles.
- **Rank cards:** moved to tokens in `@layer features`. No hex, gradients or uppercase labels, and no champagne on the target (D1). The other author's `data-rank` sprite rules are kept.
- **Configurator page** (`catalog/configurator.css`):
  - Detail h1 at `--fs-h1` instead of display size; intro prose capped at 65ch and muted.
  - Package eyebrow no longer champagne.
  - Below 1024 the layout is one column, and the live summary becomes a bottom sticky bar (04 §5.2 "390").
  - The summary's "YOUR CONFIGURATION / YOUR PACKAGE" uppercase kicker and marketing heading are replaced by "Your boost" / "Your package".
- **Bug fixed:** `experience.css` and `admin.css` declared `--line: var(--line)`, a cycle left by the session-1 hex replacement. It made every `--line` border invisible on customer-workspace, purchase and admin pages. Both are removed, and `design-rules.test.ts` now fails on any self-referencing custom property.
- **Checks:**
  - 2,129 unit tests in 319 files, typecheck, ESLint.
  - Storefront build budgets: home JS 4,847, home CSS 3,139, shared CSS 8,202.
  - Axe at 390/768/1024/1440 on the configurator, and with ranks chosen at 390/1440: 0 violations, no overflow.
- **Design gate round 1:** FAIL, one major finding and four minor. Fixes:
  1. **Phone bar:** now one row, 70 px measured, with `--actionbar-h` set while it shows. It holds the estimate (short visual label "Estimate · staff confirm" or "No estimate yet"; screen readers keep the full wording), "Price & selections" (the sheet holding the provisional note, status and selections) and a primary submit, "Continue" or "Review". The submit is hidden at ≥1024, where the form's own button shows.
  2. **Rank path:** animates opacity and transform only. The ten fixed slots light by opacity, and the target plate rides the path end through `translateX(calc(… 100cqi …))` plus `translateZ(60px)`. There is no layout transition; reduced motion makes the transition 0.01 ms (measured).
  3. **Nested frames:** the stage has no frame of its own inside the "Your goal" panel (§5.3).
  4. **One live region:** the stage text is no longer a status region. The price summary's single live region now reads "From X to Y." before the estimate (`climbWords`).
  5. **Intro:** the configurator keeps the first sentence; the rest of the catalog text moves into a "How pricing works" disclosure. h1 and "Save to favorites" share one row.
  - Recaptured with ranks chosen at 1440 (5 steps) and 390 (7 steps), a one-step climb at 390, and reduced motion at 1440. Axe at 390/768/1024/1440: 0 violations, no overflow.
  - Full suite: 2,131 unit tests. Typecheck and ESLint clean.
- **Design gate round 2:** FAIL. At 390 px the bar's estimate text ran under its buttons.
- **Round 3 fix:** below 1024 the bar holds two items:
  - The estimate is now a button that opens the details sheet (04 §5.2). It reads "Estimate · staff confirm" with the amount in champagne, or "No estimate yet" / "Staff will quote" in plain text.
  - The primary submit sits beside it.
  - The old price block and details button are visually hidden; the price block's live region still announces.
  - At 200% text the bar wraps Continue onto a second row.
- **Round 3 measurements:** 320 → 76 px, 390 → 70 px, 200% text → 128 px at 390 and 169 px at 320. Axe: 0 violations, no overflow.
- **Round 3 evidence:** a unit test covers the with-amount state, since the preview mock has no estimate API.
- **Design gate round 3: PASS.**
- **Package detail page:** the uppercase "FIXED BOOST PACKAGE / THE CLIMB / PACKAGE SCOPE / FIXED PACKAGE PRICE" labels are gone (one plain "Price" h2 and a "Fixed package" line). The striped panel background is gone. The arrow is an icon in the subtle colour, not champagne. The price is champagne, and "Add delivery details" is the jade primary.
- **Package cards:** each card now shows its from → to rank emblems, which are decorative; the title names the climb. A test asserts two emblems per package.
- **Shop and accounts (M7, purchase pages):**
  - **Shop list:** the "Game shop" kicker and the "Choose your next upgrade." marketing h2 are removed; the shell's h1 names the page, and a visually hidden h2 "Products" keeps the heading order.
  - **Product detail** (`shop/shop-direction.css`): one frame around the art (the outer panel lost its border and ground), the region badge sits on the image, and the summary panel is surface-1 with radius-md.
  - **Card labels:** `immersive-card` kickers are neutral, no champagne (D1).
- **Labels app-wide:**
  - `.eyebrow` now has one patterns-layer rule (muted, small, no uppercase, no tracking) that overrides every legacy variant.
  - Eleven labels written in literal capitals are now sentence case:
    - "Many worlds. One PLAYORA.", "From the editors", "Terms & policies" (two places), "Here to help", "Clear choices. One place."
    - "Customer’s original estimate", "My account", "Booster workspace", "Your PLAYORA", "01 · Assigned work", "02 · Your schedule".
- **M7 cards and detail pages: design gate round 1 FAIL** (two major, three minor). Fixes:
  - **Product cards** (package, shop, account; `ui/immersive-card.css` features block): the overlay layout is replaced by the stacked §6.7 card. The art sits in a 16/10 aperture on top; words and price sit on surface-1 below. One link per card: the title link's `::after` covers the card, and the round arrow is hidden. NewsCard keeps its overlay (D5).
  - **Shop grid:** 2 / 3 / 4 columns at 390 / 1024 / 1280.
  - **`ui/loading-image.css`** (another author's uncommitted file, edited under the owner unblock) is wrapped in `@layer legacy` with its content unchanged, because its unlayered `object-fit: contain` overrode every new rule.
  - **Account pages** (`resale/account-direction.css`):
    - Game, section and price labels are neutral, and the champagne dot kicker is removed.
    - The price uses the sans family with tabular numerals.
    - The Base · 5% fee · Total breakdown is shown, no longer in a `<details>`.
    - "Review purchase →" is now "Continue", on accounts and on shop products (§8.4); tests and e2e specs are updated.
  - **Failed or missing images:** the PLAYORA O at 30%, no visible text; the words stay for screen readers.
  - **Shop product:** the art fills a 16/10 aperture. The delivery time moved from the title kicker into the buy panel ("Delivery: 0–1 hours").
  - **Package detail:** rank emblems at 96 px.
  - **Still open:** shop cards sharing one artwork should show the amount set large (04 §6.1). That needs a per-product amount from catalog data, so it moves to M7 part 2.
  - Recaptured with axe at 390/1440 for shop, a shop product, accounts, an account detail, boosting and a package: 0 violations, no overflow. Full suite 2,135. Budgets unchanged (shared CSS 8,219).
- **Sign-in (M8):** `identity/sign-in-layout.tsx` and `sign-in-gate.css` rebuilt. The gate art sits in one aperture (7 columns at ≥1024, 26 svh tall on phones) beside a plain surface-1 panel. The full-page backdrop, rain, lightning SVG and slogan block are removed (§5.5, D3). Axe at 390/768/1440: 0 violations.
- **Preview mock:** now serves shop products (UUIDs, from `tests/fixtures/supplier-shop/data.ts`) and the readability account fixture, for these captures only.
- **Checks:** captures with axe at 390/1440 on `/shop`, a shop product, `/accounts` and an account detail: 0 violations, no overflow. 2,132 unit tests. Shared CSS 8,219/9,216.
- **Deferred to M7 part 2:** the radio-card rank picker and stepper inputs (04 §5.2 "Rank inputs"), and the estimate "money settles" count.
- **Still open in M7:** package detail, shop and account details, the purchase review dialog, the payment page, and the CTA vocabulary.

### M7 round 2 PASS; M8 sign-in round 2; M9 order section URLs (12 November 2026)

- **M7 cards and detail pages: round 2 PASS.** Recorded, not blocking:
  - The single card link is the "View details" text rather than the title.
  - The account card's missing-image ground has a faint gradient.
  - Large amount type on shop cards waits for a per-product amount field.
- **M8 sign-in, round 1 FAIL (three minor findings). Fixes:**
  - **Ground:** a legacy `body:has(.sign-in-layout)` rule painted the page surface-2. The page now sits on `--canvas` edge to edge.
  - **Layout below 1024:** the panel is full width, capped at 560 px and centred. The gate art is a 140 px strip on phones and 200 px at 768. This is a recorded deviation: §7.1 shows the art only from 1024.
  - **Shared loader** (`ui/loading.css`): no frame or radial glow of its own.
  - **Lost-access link:** jade, no longer champagne (D1).
  - **Evidence:** the preview mock now returns an anonymous session, as the real API does, so the real form renders. It shows the email field, the jade "Send verification code", the consent checkbox and the lost-access link.
  - **Captures:** 390/768/1440, axe 0, no overflow. With the mock answering 401 to the session read, the page re-requested the session continuously. The real API never answers anonymous visitors that way, so this is recorded only as an observation.
- **404:** the status code is now a quiet mono identifier in `--text-subtle`, not jade. The storefront error page drops its redundant "PLAYORA" label; staff portals keep their workspace label.
- **M9 order section URLs (03 §3.1):**
  - Customer orders now address sections as `/orders/:id/<section>`, with Overview at `/orders/:id`. The route is `orders/:id/:section`.
  - `ui/record-section.ts` reads and builds section URLs. The record shell, customer workspace, clarity links, the payment-page link and the shop outcome links use it.
  - Any `/orders/:id?section=x` (older links and components) answers with a 302 to the path form, keeping other query keys.
  - Staff and booster records keep `?section=`.
  - Tests: new helper tests; section expectations updated. Full suite: 2,137 tests in 320 files. Preview: `?section=help` → 302 `/orders/abc/help?from=active`.
- **Open for M13:** about 120 `var(--money)` / champagne uses across stylesheets need a per-selector audit for non-money use.

### M8/M9 PASS; M11 admin shell (12 November 2026)

- **Design gate:** M8 sign-in, the 404 page and M9 order sections all PASS. M9 now uses one route, `orders/:id/:section?`, so the order shell and its drafts survive moving between Overview and a section; a test proves it. Unknown sections redirect to `/orders/:id`; sections that don't apply to the order are replaced on the client.
- **M11 admin shell:**
  - **Rail icons:** each module has its own Phosphor icon in place of the reused Unicode glyphs. The sprite grew from 27 to 45 icons (17,796 bytes, loaded as a separate same-origin file), and the `IconName` union is synced. The current module's icon is jade.
  - **Label:** "STAFF CONSOLE" is now "Staff console" at small size.
  - **Phone/tablet controls:** the Menu button is secondary with a list icon. Close menu is quiet with an x icon.
  - **One breakpoint:** the rail shows from 1024 and the Menu sheet below it. The legacy rail hid below 800 px while the new Menu button showed below 1024, so both appeared between 800 and 1023 px.
  - **Overview views** (Operations / Customers / Boosters / Staff access / Audit) are underline tabs, not filled pills. "Refresh operations" is secondary.
  - **Focus rings:** headings focused programmatically (`tabindex=-1`) show no focus ring unless focused by keyboard.
- **Preview:** the admin dev server (`admin-redesign`, port 5197) runs against the same mock, which has a staff-session mode (`/__mode?staff=admin`). Captured `/admin/`, `/admin/orders` and `/admin/catalog` at 390, 800, 1024 and 1440, plus the open menu sheet at 800: axe 0, no overflow.
- **Full suite:** 2,140 tests pass.
- **M11 design gate round 1: FAIL (two major, two minor).** Fixes:
  1. **Menu beside rail:** stale capture. The Menu button was already hidden at ≥1024 on every route; recaptured overview, orders, catalog and finance at 1024/1440.
  2. **Overview not current:** fixed. Overview is now marked current on `/admin` and `/admin/`; the router's exact match treated the trailing slash as another path. The new `RailLink` and `isAdminOverview` have a unit test.
  3. **Overview shortcuts:** one secondary-button row with no "↗". The topbar search submit uses an arrow-right icon.
  4. **Admin search fields:** now use the field style (1 px `--line-control` on canvas) instead of the browser's inset bevel, which read as a focus ring. Nothing autofocuses (checked).
  - **Recorded deviation:** the rail is replaced by a Menu sheet below 1024; §7.1 asks for a 64 px collapsed rail at md.
  - Full suite: 2,141 tests.
- **Not done in M11:** DataTable and the Finance sub-routes (`/finance/<view>`, 03 §3.1), and the orphan-route audit. These need admin data in the mock.

### M11 round 2 PASS; built-server and portal suites (12 November 2026)

- **M11 admin shell: round 2 PASS.**
  - **Finance:** the view switcher (buttons) now uses the same underline tabs.
  - **Refresh actions:** every "Refresh …" action in the app is secondary, 53 across 40 files. Refresh is never a page's main task.
- **Server tests** (`npm run test:server`): 26/26 pass. They had not been run since the redesign began. Fixes:
  - Five assertions still expected pre-redesign markup: `discovery-home`, `game-stage`, "Find your game.", the ascension hero copy and the `boost-v1-1200` webp. They now check `home-page`/`home-games`, `game-bar`/`game-section-title`, the "Games" h1, the portal hero build copy, the game-hub scene copy, and that the shared sheet references the hashed font.
  - **Real bug in another author's uncommitted compression change** (`server.mjs`): `negotiator.encoding(available, { preferred })`. negotiator 0.6.4 takes the preference list as a plain array, so every precompressed CSS/JS request returned 500 and built pages loaded unstyled. Now `encoding(available, available)`.
- **Portal browser tests** (`npm run test:portals`, built admin/pro/customer hosts in Chromium): 3/3 pass.
  - **Redesign-related updates:** the sign-in gate aperture replaces the art/rain/lightning assertions; the ambient backdrop must not exist and the body has no background image.
  - **Stale copy** from the committed SIMPLE234 work: the "Nothing has happened on this order yet." timeline text and the "There's no shared chat for this job yet…" message.
  - **Test backend:** now serves an empty `/api/v1/me/notifications` page for the existing unread-activity badge.
- **Not run:** `npm run test:e2e` (Playwright journeys against the real backend on the qualification server), Firefox, WebKit, real devices.

### M13 colour and radius audit; M10 PASS; M7 wording (12 November 2026)

- **M13 champagne audit, design gate PASS** (one minor fix):
  - **Role colours:** 108 declarations that painted non-money things with the money colour now use their role: warnings `--warning`, focus `--focus`, current/selected `--action`, links `--action`/`--action-hover`, hover borders `--line-hover`, labels `--text-muted`.
  - **`--champagne-detail` (40 uses):** this token is bridged to `--text-muted`, so its 40 `var(--champagne-detail, X)` uses rendered muted. They are unwrapped to X.
  - **"Your turn":** the §3.6 your-move pill (amber text on the amber tint, hand-pointing icon).
  - **Guard:** a design-rule test fails any rule that uses the money colour on a selector that doesn't name a money concept.
- **Radius scale (§5.1):** 163 corner radii above 12 px are snapped to tokens: 21 art frames to `--radius-aperture-card`, 142 others to `--radius-md`. A design-rule test now fails raw radii above 12 px.
- **↗ arrow:** in-app links no longer carry it; a design-rule test fails any `<Link>`/`<NavLink>` whose text has ↗.
- **M10 booster workspace, design gate round 2 PASS:**
  - The header is the mark, the workspace label and the balance chip; navigation lives only in the rail and the phone menu.
  - The rail heading is removed, and plain workspace links are jade.
  - `ui/root-nav-link.tsx` marks the workspace Overview current on `/x` and `/x/` (tested).
  - A loading or unavailable balance is quiet text, never champagne.
  - **Recorded deviation:** a phone menu grid instead of the §7.1 bottom bar.
- **M7 purchase wording (§8.4):** "Continue" for Choose→Details, "Review order" for Details→Review (boost and package), "Request a quote" for the custom review, "Accept quote" for quote acceptance; payment stays "Pay USD …". Unit tests and e2e specs are updated. Tests now pick the form's own step button rather than the phone bar's identically named one.
- **M11:** the admin order list's "More filters" is now the Disclosure primitive (it takes an optional `className`).
- **Recorded, not done:**
  - **Rank picker:** the card-style rank picker (04 §5.2) still uses selects, because catalog rank options are per-division keys (invariant 18). Cards per family with a division stepper need a mapping layer; it should be designed and reviewed on its own.
  - **Raw `<details>`:** still used in about 94 files. Tests and code rely on native `open`, `onToggle` and `closest("details")`, so the migration goes file family by file family.
- **Checks:** 2,145 unit tests; ESLint, typecheck and Prettier clean; build budgets pass (shared CSS 8,248/9,216). Axe at 390/1440 on the wallet, account overview, shop and a package page: 0 violations.

### Design gate round 2 PASS; reviewer leftovers (12 November 2026)

- **Round 2 (radius tokens, step labels, wallet placeholder): PASS.**
  - Six non-art rules that had taken the aperture radius now use `--radius-md`/`--radius-sm`: artwork upload, media slots, empty gallery, sell media, earlier listing media and the loader image.
  - The shop and package steps use "Continue" then "Review order".
  - A loading or unavailable wallet figure is quiet text.
- **Leftovers the reviewer listed, now fixed:**
  - **Spinner dot:** its glow is removed (`ui/loading.css`).
  - **Wallet buttons:** "Top up" and "Withdraw" share one size: 44 px high, 16 px text, same padding (checked in the browser).
  - **Small radii:** 162 single raw radii of 12 px or less are tokens now (10 `--radius-xs`, 54 `--radius-sm`, 98 `--radius-md`). The design-rule guard now fails any single raw radius between 0 and 100 px; percentages and multi-value radii are not covered.

### Raw `<details>` retired; serif type removed (12 November 2026)

- **Disclosure primitive extended** (`ui/primitives/disclosure.tsx`):
  - controlled `open` with `onToggle(open)`;
  - `triggerRef`, `triggerClassName` and `panelClassName`;
  - root `id`/`data-*` pass through, and the root gets `data-open`;
  - an `actions` slot beside the trigger, so controls never sit inside the button;
  - `locked`, for a disclosure held open because it shows an error, a running upload or a chosen value. Its trigger says `aria-disabled` and loses the caret instead of ignoring clicks.
  - The panel keeps the page text colour; only the home and game FAQs mute their answers. Unit tests cover each option.
- **Migration:** all 171 raw `<details>` uses in about 94 files across the three apps are converted. Five parallel agents each owned a separate folder group.
  - Custom "›", "▸/▾" and "+/−" markers are gone, several of which used `--money`; rewritten rules are in `@layer features`.
  - Dead shared `details`/`summary` rules are removed.
  - Form validation opens closed disclosures around an invalid field.
  - A design-rule test fails raw `<details>`/`<summary>` in TSX and element selectors in CSS.
- **Disabled fieldsets:** a trigger is a real button, so a disabled fieldset disables it. The routing workspace's saved identity is moved out of the locked fieldset (regression test). Source notes and "How purchasing works" still cannot be opened while that form is busy or stale.
- **§6.5 consent conflicts, converted as-is for an owner decision:**
  - payment terms at checkout, approved earlier;
  - wallet funding terms;
  - booster pay terms;
  - shop purchase-review Delivery/Cancellation/Refunds/Fees;
  - account purchase Sale agreement/Ownership transfer/Disputes;
  - seller offer terms.
- **Specs:** 24 e2e and portal specs now use `.disclosure`, `.disclosure-trigger` and `data-open`. Stale selectors from earlier milestones are also fixed (`.home-faq` → `.home-questions`, `.game-faq-answer`). These specs were not run, because they need the server's TiDB environment.
- **Type:** Georgia/serif is removed from the seller quote (which was also champagne), the catalog snapshot, the customer welcome and news articles; all use `--font-sans`, guarded by a design-rule test. The routing-review focus ring uses `--focus`.
- **Lint:** the record-section path regex is replaced with string parsing, and an indexed lookup uses `.at()`.
- **Design gate round 3: FAIL, then fixed:**
  - **Major:** panels rendered open before hydration and collapsed after it. They now show only under `@media (scripting: none)`, and the footer groups use the same rule. Measured CLS on the account page (dev server): 0.007 at 390 and 0.004 at 1440. With JavaScript off, all panels are visible.
  - **Minor:** the skin collection lost its card box and now uses the primitive's bottom rule.
  - **Minor:** a locked trigger now carries a spoken reason through `aria-describedby`, outside the button so its name is unchanged.
  - **Also on the account page:** "Refresh availability & terms" and "View full screen" are secondary buttons, and the reviews link is a jade standalone link.
- **Design gate round 4: PASS**, with no actionable findings in scope. The reviewer noted that home CLS at 390 (0.084) is under the 0.1 budget but close; keep watching it.

### Design-decides wave (12 November 2026)

- **Owner instruction:** DESIGN.md prevails over earlier owner design instructions (DESIGN.md §15.3, AGENTS.md). After previewing a second live game (Dota 2) the owner confirmed the 04 §2 homepage: "Its ok, continue with the design spec".
- **Six parallel agents** brought their areas to the spec:
  - **Home and sign-in:** home follows 04 §2; sign-in art only from 1024.
  - **Consent and payment:** a shared §6.9 ConsentCheckbox (scrollable terms box) in nine flows; purchase review dialog 760 px with a full-page phone step; payment section per 04 §9.2; §8.4 wording.
  - **Configurator:** card rank picker with division and star steppers; "money settles" estimate; estimate and draft states.
  - **Workspace shells:** rail, md tabs and a 5-item bottom bar; wallet chip popover; avatar menu; "for which game?" header menus; overviews per 04 §12.1 and §13.1.
  - **Admin:** 03 §2.5 groups; collapsible 64 px rail; ⌘K module search; avatar menu; breadcrumbs; DataTable on five lists; `/admin/finance/:view` routes; orphan routes linked.
  - **Content:** reading template with sticky contents; NewsCard; Load more; reviews page; error page; verify, MFA and recovery dialogs.
- **Lead follow-ups:**
  - **Icon set:** six icons added; the sprite rounds Phosphor coordinates to whole units (a separator is kept between run-together numbers; every icon's numbers checked against the source) and stays under 25 KB (guarded).
  - **Game art:** AVIF and WebP versions with `GameArtSources` for the hero, the hub and the cards. Two AVIFs that decoded blank were re-encoded from an even-height crop; PNG art skips AVIF because its encode shifted colours. The home budget now checks the game hero (137 KB AVIF).
  - **Copy:** sign-in h1 "Sign in to PLAYORA" (with Admin and Pro versions); account breakdown "Base · PLAYORA fee (5%) · Total".
  - **Home:** "How buying works" is always shown; paused games are left out of "More games coming".
  - **Tokens and dead code:** the white surfaces (Google button, QR quiet zone) are tokens; the dead service explorer, its spec and its fixture are removed.

### Design gate rounds 1–2 and fixture e2e (12 November 2026)

- **Wave 2:**
  - **Admin:** DataTable on seven more lists, page-header actions, `/admin/finance/<view>` links everywhere, and editors read-only below 768.
  - **Customer flows:** payment phone action bar with the keyboard hidden, stepper back-links, package detail 7/5 layout, "money settles" on sale prices, Withdraw shown only above the minimum.
- **Times:** `LocalTime` / `useTimeZone()` show the viewer's zone after hydration (UTC on the server); about 70 argument-less `toLocale*` calls are converted, guarded by a design-rule test.
- **Design gate round 1:** FAIL in all three areas (workspace and payment 7 major/13 minor, admin 10/8, storefront 8/16). Three fix agents worked in parallel on separate files.
- **Design gate round 2:** FAIL with fewer findings (admin 2/5, workspace 1/9, storefront 4/9, including three regressions from round-1 fixes). Round-2 fixes are in progress.
  - `--fs-display-fit` is removed: §2.2 allows exactly eight sizes, so the home first screen must fit within them.
- **Fixture e2e:** the 37 fixture-based specs run locally with an untracked `playwright.fixture.local.config.ts` (no built server). The first desktop run gave 312 passed, 353 failed and 31 skipped, mostly stale layout and copy assertions written for the old design. The rule is set (rerun after the round-2 fixes, then triage), but no spec has been triaged yet:
  - a failure that only reflects a spec-driven design change gets its assertion updated to the new spec;
  - a functional regression (consent, focus, request keys, drafts) is fixed in code, never by loosening the test.
- **Admin design gate: PASS on round 4.**
  - Round 3 found one regression: pages whose only action had been demoted had no primary. Coupons, Catalog editor, Reports and Reconciliation now each have one; group legends use `--text`; the Withdrawals card spacing is the grid gap only.
  - axe found 0 violations on five admin states.
  - Not covered by this pass: real queue data (beyond 14 intercepted orders), non-owner sessions, Firefox/WebKit, devices.
  - Left for later: the Reports form still uses the older layout.
- **Workspace and payment design gate: PASS on round 4.**
  - Round 3 found the purchase review and in-chat dialogs in a fallback font: the CSS used an undefined `--font-body`. Ten undefined custom properties were then replaced with tokens across the app (news borders had not been rendering at all), and a design-rule test now fails on any `var(--x)` that nothing defines.
  - Supplier "Review order" now stays enabled with `aria-busy` while it checks, so focus is not lost.
  - Messages and Selling show one RegionError on load failure. Their headings now follow 04 §12.5–12.6 (h1 "Selling", no repeated h2 on screen).
- **Storefront design gate: PASS on round 4.**
  - The home hero 6/6 layout with service rows first is recorded as provisional rule DESIGN.md §15.2 item 12 for the owner.
  - Home service descriptions are short working copy, never truncated. The last service row ends in the first screen at 1024×768, 1280×800 and 1440×900, with one or two live games.
  - The filters panel is one column from 768.
  - axe found 0 violations on 12 routes at 390 and 1440, with no horizontal overflow.
  - Copy note for the owner: the published hub Boosting description is long (§15.2 item 9).
- **Fixture e2e baseline:** on the last commit 31 of these tests already fail (30 still fail now). Against that baseline, 316 failures are new with the redesign, and four agents are triaging them by spec group (tests only; product regressions are reported back with evidence).
- **Fixture e2e triage done (four agents, test files only).**
  - **Shared cause:** most new failures came from the fixtures. They did not load `ui/tokens.css`, `base.css` and `controls.css` first (or `site-chrome.css` for icon sizes), so pages rendered unstyled. Fixing that also added a private Vite `cacheDir` per spec, which stopped cross-spec reloads.
  - **Tests updated to the spec:** the remaining failures were assertions written for the old design. They now check the new behaviour, with no assertion weakened.
  - **Product regressions found and fixed:**
    - featured offer price not `--money` (selector specificity);
    - shop titles overflowing at 200% text (TitleText now an inline block);
    - account inventory overflow at 320 (shrinkable grid track);
    - duplicate "Skin collection" landmark;
    - configurator phone bar changing height at 320 (short label below 480);
    - package page overflow at 320 (shrinkable aperture track, emblems at most 96 px);
    - account total overflow at 200% text;
    - locked admin editors hiding disclosure content;
    - shop step headings out of order (h3 → h2);
    - DataTable sort headers without a 44 px hit area;
    - shop grid gutters not following §4.3;
    - the ListFilters popover running past the viewport from 1024 (now `position-area` bounded, with `display: flex` only while open).
  - **Remaining fixture e2e failures:** tests that also fail on the last commit, plus one mobile device-pixel-ratio artwork test that predates the redesign.
- **readability.spec.ts:** its tail was accidentally truncated by an agent and restored from an 11 November snapshot. The redesign edits to that tail were redone by hand against the current markup.

### M13 lint enforcement and final regression passes (13 November 2026)

- **TSX (§13.2).**
  - `app/ui/primitives/dialog.tsx` is the only code that calls `showModal()`. All 14 former callers, `WorkspaceDialog` and `FormDialog` are built on it.
  - `segmented-control.tsx` is a shared primitive. Stepper and RadioCard stayed local because their markup differs.
  - No `style` attributes remain: the media viewer zoom is set through CSSOM.
  - `react-router` is imported only through `portal-router.tsx`; `entry.server.tsx` is the one allowlisted framework entry.
  - The four bans apply to every `app/`, `admin-app/` and `booster-app/` file in `eslint.config.js`.
- **CSS (§13.2).**
  - `stylelint@17.16.0` (exact pin) with `stylelint.config.mjs` plus layer-aware custom rules in `scripts/stylelint-design-rules.mjs`; `npm run lint` includes `lint:css`.
  - About 270 dead rules are removed. Staff-only rules moved from `styles.css` to `admin/admin.css`, and the shared root CSS went from 8,943 to 8,231 B gz.
  - **Not met yet: "enforce fully" on Direction C files.** Legacy blocks and 192 older Direction C violations sit behind scoped, reasoned disables, because fixing them changes specificity and could change what renders. Remaining debt by rule (legacy / Direction C): token values 394/5, specificity 244/132, element-qualified 124/45, `max-width` media 95/6, media values 94/5, `!important` 29/0, hex 18/0.
- **Server.** `negotiator` 1.1.0 (declared in `package.json` by the uncommitted precompression work) takes `{ preferred }`. `server.mjs` now passes that, and the server suite is 26/26.
- **Final regression passes after M13:**
  - Admin PASS: field borders now `--line-control` (4.32:1 on `--surface-2`); Orders date filters use the standard field markup; ListFilters opens on its first field.
  - Workspace and payment PASS: page scroll is locked behind open modals.
  - Storefront: one minor finding fixed after its pass (the boosting-list rank-stage preview at 320, using a container query). Shared fields now use `--surface-2` (§6.3).

### Next actions (in order)
1. **Owner review of the provisional rules:**
   - DESIGN.md §15.2 item 12 (home hero 6/6);
   - items 5 and 7–9 (depth map, header search, placeholder indexing, final copy);
   - consent-box stamps where the API has no terms version or date (checkout, top-up, account review).
2. **Commit:** decide the staging with the owner. The working tree mixes the redesign with other authors' earlier uncommitted work, including `server.mjs`, `package.json` and the precompression script.
3. **M14 qualification:**
   - full e2e on the qualification server (the 30 backend-dependent specs were updated but not run);
   - Firefox and WebKit, real devices, screen readers, forced colours and 200% zoom beyond the measured pages.
4. **Remaining engineering debt:**
   - the legacy CSS families (stylelint counts above);
   - the `catalog/controls.tsx` aliases (used by 153 files);
   - the Suppliers library DataTable;
   - the Reports form layout;
   - the configurator's separate Details step (04 §5.2), which needs a flow decision because those fields feed the live estimate.

## 5. Concurrent-work constraints

Files with other people's uncommitted changes at the start of this work (do not edit; coordinate before the dependent milestone):

`app/account/activity-count.ts`, `app/account/navigation.tsx`, `app/admin/shell.tsx`, `app/catalog/loaders.server.ts`, `app/catalog/product-loader.server.ts`, `app/catalog/rank-goal-fields.{css,tsx,test.tsx}`, `app/home/service-artwork.tsx`, `app/home/service-explorer.test.tsx`, `app/orders/order-work.{ts,test.tsx}`, `app/routes/{game-shell,game-shop,game,package,service}.tsx`, `app/ui/loading-image.css`, `package.json`, `package-lock.json`, `server.mjs`, several e2e specs, plus untracked `app/home/cameo/` and new service-scene thumbnails.

Consequences:
- **M6** (URL unification) needs `routes/game.tsx`, `routes/service.tsx` and `server.mjs`.
- **M7** custom boost needs `catalog/rank-goal-fields.*`.
- **M11** admin shell needs `admin/shell.tsx`.
- **Dependencies** (stylelint, any icon or font package) need `package.json`; fonts are therefore vendored as files under `public/fonts/` with their OFL licences instead of adding packages.
