# PLAYORA frontend — pre-redesign audit

12 November 2026 · Audit and plan only. No application code was changed.

**Scope.** This audit covers the three frontend builds in `frontend/`:
- the storefront and customer workspace (`app/`);
- admin (`admin-app/`);
- the booster portal (`booster-app/`).

It also includes anonymous read-only visits to the live site `playoragames.com` at 1440 px and 375 px.

**Method.** The full route manifests were read, then every route was followed into its feature module. CSS, data, motion, accessibility and test infrastructure were reviewed. Headline numbers were re-checked with grep.

**What this audit does not cover:**
- No signed-in live journeys.
- No screen-reader or real-device testing.
- No Lighthouse or field performance data.

Accessibility findings come from code inspection plus the existing axe coverage. They are not a WCAG conformance audit.

The working tree contains another session's uncommitted changes to about 45 frontend files. This audit describes the code as it stands on disk, including those changes.

Paths below are relative to `frontend/` unless stated otherwise.

---

## 1. Executive summary

**What PLAYORA is.** A multi-game services marketplace with four product lines:
- rank **boosting**: fixed packages and custom quoted climbs;
- **account resale**: consignment, buy-first and PLAYORA-owned listings;
- **in-game shop** top-ups: manual, Nexus or FazerCards fulfilment;
- staff-written **news**.

Customers pay from a personal USD wallet, which they fund with crypto through a NOWPayments hosted invoice. There are three independent portals, each with its own identity, session and MFA:
- customer: `playoragames.com`
- admin: `admin.playoragames.com`
- booster: `pro.playoragames.com`

Today only Mobile Legends has live services; five other games are published as "unavailable" placeholders.

**Overall verdict.**
- **Business logic is strong and must be preserved exactly.** Payment safety, idempotency, consent binding, step-up verification and draft protection are carefully engineered.
- **The presentation layer is weak.** Specifically:
  - It has no real design system: 840 distinct hex colours, 124 font sizes, 831 spacing values, 107 breakpoints, and two `:root` token blocks that contradict each other.
  - It has no component library: two button systems, raw dialogs, and 174 raw `<details>` elements.
  - Several 1,000–1,750-line feature components mix many concerns.
  - Each feature hand-rolls its own data fetching and polling.
- **Navigation and IA hurt the main journey:**
  - The global header has no browse links.
  - Game choice is the last section of a 5,400 px mobile homepage.
  - Every game sub-page re-renders a full-height hero before its content.
  - Services use two different URL models.

**Recommendation.**
- Keep the stack: React 19, React Router 8 framework mode with SSR, Vite, Express with nonce-based CSP.
- Rebuild the presentation layer from the bottom up: tokens, cascade layers, primitives, patterns, then page templates.
- Redesign the IA around "pick game → pick service → act".
- Migrate page families behind the same routes and API calls.
- Do not change backend contracts.
- Treat 3D as a few progressively enhanced, budgeted islands, not a site-wide engine.

**Owner decisions needed first.** Several standing owner decisions recorded in `AGENTS.md` conflict with "complete creative freedom" (§10): the green/champagne theme, no global nav links, no WebGL, no on-page motion controls, and keeping the news overlay cards. They need explicit confirmation or release before visual design starts.

---

## 2. Product, audience and primary journeys

### 2.1 Audience

| Segment | Needs | Where they are today |
|---|---|---|
| **Competitive mobile gamer** (MLBB first, mostly on a phone) | Rank up fast, buy diamonds/passes, buy a strong account; trust that money and the account are safe | Storefront → wallet → order workspace |
| **Account seller** (same customer identity) | Submit an account with required profile screenshot and Elite+ skins video, accept an offer, get paid | `/sell` stepped dialog, sale workspace, chat |
| **Booster** (invited contractor) | See assigned work, coordinate sessions, request protected access, submit proof, track pay | `pro.` portal |
| **Staff / owner** | Quote, assign, fulfil, reconcile money, moderate, publish catalog/news/policies | `admin.` portal (about 45 routes) |

### 2.2 Primary journeys (must stay end-to-end intact)

1. **Fixed boost:** game → Boosting → package → order details (MLBB ID and Zone ID) → purchase review dialog → terms consent → order created → wallet pay → fulfilment → chat → completion → review.
2. **Custom boost:** game → custom configurator with rank images, linked heroes and lanes, win-rate, delivery premiums and a live estimate → request → staff quote → customer acceptance → pay → fulfilment.
3. **Shop top-up:** game → shop list (filters, sort) → product → options and recipient → review → reserve → pay → automatic or staff delivery.
4. **Account purchase:** listing → gallery and video → review (base + 5%) → reserve → pay → protected delivery in chat → acknowledgement.
5. **Account sale:** sell dialog → staff offer (−10%) → acceptance → publication → buyer → manual owner-recorded payout.
6. **Wallet:** top-up through the hosted NOWPayments invoice (redirects only to the allow-listed `nowpayments.io/payment/?iid=`). Withdrawal is USDT on BSC with a validated address.
7. **Support:** pre-sales conversation (including "Request an account"), order chat, in-chat staff forms with protected fields, cases and refunds.
8. **Identity:** Google or email OTP sign-in per portal. Staff complete an authenticator check at every sign-in. Protected actions need one recent factor in a modal and retry once.
9. **Booster:** queue → order → session scheduling → protected access → progress and proof → completion request → earnings.
10. **Staff operations:** order triage and quoting, catalog, shop and supplier automation, discounts and coupons, finance (ten views), news and content editors, privacy, jobs, reports.

---

## 3. Technology stack review

| Layer | Current | Assessment |
|---|---|---|
| Framework | React 19.2, React Router 8.3 framework mode, `ssr: true`, three builds via `FRONTEND_APP` (`react-router.config.ts`) | **Keep.** SSR is load-bearing: no-JS product content for indexing (INDEXING236), canonicals, CSP nonce. |
| Build | Vite 8, precompression, enforced per-route budgets (`scripts/check-home-budget.mjs`: home JS 12 KiB gz, home CSS 8 KiB, root CSS 6 KiB) | **Keep.** Revisit the budget numbers with the owner if the redesign adds richer motion (§11). |
| Server | Express 5 `server.mjs`: nonce CSP `script-src 'self' 'nonce-…'; style-src 'self'`, portal host routing | **Keep.** Note that `style-src 'self'` blocks SSR `style=""`; three inline styles exist today (`catalog/game-discovery.tsx:158`, `catalog/linked-choices-editor.tsx:98`, `media/viewer.tsx:650`). |
| Styling | Plain global CSS: 90 files, 25.5k lines, 188 side-effect imports. No layers, scope or modules | **Replace the foundation** (§9.1). Stay on plain CSS. Tailwind or CSS-in-JS gives no gain under this CSP and budget, and would be a large dependency and tooling change. |
| Components | Partial `app/ui` primitives with low adoption. Base controls actually live in `catalog/controls.tsx` (imported by 132 files) | **Rebuild** as a real internal library (§6). |
| Data | Hand-written client in `identity/api.ts` (626 lines, 714 call sites, 396 zod schemas). The generated `api/schema.d.ts` (34k lines) is imported only for one type; the openapi-fetch client in `api/client.ts` has no production importer. Workspace data is fetched in effects; there are no actions or fetchers | **Evolve, don't rewrite.** Keep `post()`'s CSRF, step-up and once-only retry semantics. Type paths from the generated schema. Add a shared session context and a polling scheduler (§9.3). |
| Fonts | `Inter, ui-sans-serif, system-ui` is declared but no font files ship, so most visitors see system fonts. Non-standard weights such as 550, 620 and 750 are used | **Fix.** Self-host one variable font (CSP-compatible via `'self'`). |
| Testing | Vitest (314 files) with 100% thresholds applied only to `app/routes/*.tsx` (thin re-exports). Playwright: 68 specs, axe in every spec, desktop and mobile, three engines. Strict TypeScript | **Keep, and broaden** coverage `include` to feature modules. The redesign must update visual and e2e baselines family by family. |

Rejected alternatives:
- Next.js or Remix migration: same React Router lineage, high risk, no user value.
- An SPA: loses SSR, SEO and the no-JS content guarantees.
- A third-party UI kit such as MUI or Chakra: its runtime CSS-in-JS conflicts with `style-src 'self'` and the budgets.
- Radix/shadcn: viable only for behaviour hooks, and native `<dialog>`, `popover` and anchor positioning now cover most needs.

---

## 4. Page inventory

Route counts by build:

| Build | Declarations | Notes |
|---|---|---|
| Storefront (`app/routes.ts`) | 60 | Includes 4 sitemap/robots routes and booster routes mirrored for single-host development |
| Admin (`admin-app/routes.ts`) | 45 | |
| Booster (`booster-app/routes.ts`) | 16 | |

Route files are 9–47-line re-exports. The real components are listed below.

"Tier" sets the redesign priority:
- **A**: revenue or trust critical.
- **B**: frequent task.
- **C**: low-traffic or staff-only.

### 4.1 Public storefront (`routes/browse.tsx` layout, plus the `catalog/game-shell.tsx` layout for game routes)

| Route | Component | Data | Tier | Key notes |
|---|---|---|---|---|
| `/` | `home/page.tsx` | loader `/site/home` and `/catalog/games`; client `/public/reviews` | A | Hero, figures, 5-tab `ServiceExplorer`, review carousel, FAQ, game grid at the bottom |
| `/games` | `catalog/public.tsx:105` | loader with cursor | B | Search filters only the current cursor page |
| `/games/:slug` | `catalog/public.tsx:188` + `game-shell.tsx` | loader `loadGame`; client discovery | A | Service cards; boosting is shown via `?service=boost`, the other services via their own paths |
| `/games/:slug/services/:service` | `ServiceDetails` → `catalog/dynamic-form.tsx` (1,415 lines), `rank-goal-fields.tsx` | loader; live `/estimate`, `/validate`, `/discount` | A | Goal → Details → Review; coupon; draft restore |
| `/games/:slug/packages/:pack` | `PackageDetails` (`public.tsx:559`) | loader | A | Variants, availability alerts, favourite |
| `/games/:slug/shop`, `/shop/:id` | `shop/public.tsx` (1,140), `shop/supplier-purchase.tsx` | deferred loader + client facets, server `/price` and `/quote` | A | Own stepper, leave guard, quantity validation |
| `/games/:slug/accounts`, `/accounts/:id`, `/accounts` | `resale/market.tsx`, `catalog/game-accounts.tsx` | `/accounts` is **client-only** (SSR shows "Loading…") | A | `/accounts/:id` 302-redirects to the per-game route |
| `/games/:slug/news`, `/news/:article` | `news/public.tsx` | loader, `no-store` | B | Overlay news cards (owner asked to keep them) |
| `/games/:slug/reviews` | `reviews/public.tsx` | loader | B | Histogram, staff responses |
| `/terms`, `/policies/:kind` | `site/policy-document.tsx` | loader with `?version=` | C | Contents nav, print |
| `/how-it-works` | `site/how-it-works.tsx` | loader (contact only) | C | Copy is hard-coded |
| `/contact` | `site/contact.tsx` | none | C | Contact details are hard-coded in `site/contact-config.ts` |
| `/login` (+ admin and booster variants) | `identity/identity.tsx` (1,746) | client | A | Animated gate scene, Google and email OTP, consent, MFA, email-recovery modal |
| 404 | `ui/error-page.tsx` | — | B | Good status, offline and retry handling |

### 4.2 Customer workspace (`routes/workspace.tsx` → `experience/customer-shell.tsx`)

| Route | Component | Tier |
|---|---|---|
| `/account` (overview) | `account/overview.tsx` | A |
| `/account/wallet` | `wallet/page.tsx`, `wallet/request.tsx` | A |
| `/orders`, `/orders/:id` | `orders/list.tsx`, `orders/detail.tsx` → `customer-workspace.tsx` (sections overview, messages, progress/delivery, payment, help) | A |
| `/sell`, `/sell/new`, `/sell/:id` | `submissions/pages.tsx`, `sell-dialog.tsx` (1,589), `workspace.tsx` | A |
| `/support`, `/support/:id` | `support/inbox.tsx`, `support/thread.tsx` (865) | B |
| `/notifications` | `support/notifications.tsx` | B |
| `/favorites`, `/reviews`, `/reviews/:id`, `/availability`, `/privacy` | `orders/favorites.tsx`, `reviews/pages.tsx`, `availability/pages.tsx`, `privacy/pages.tsx` | C |
| `/account/settings`, `security`, `sessions`, `recovery`, `preferences` | inside `identity/identity.tsx` | B |

### 4.3 Booster portal (`pro.`)

| Route | Component |
|---|---|
| Home | `fulfillment/booster-home.tsx` |
| Orders, order detail | `BoosterQueue`, `fulfillment/booster-workspace.tsx` |
| Calendar | `fulfillment/calendar.tsx` |
| Wallet | `wallet/booster.tsx` |
| Earnings, earning detail | `earnings/page.tsx` (907, shared with admin) |
| Notifications | `support/notifications.tsx` |
| Support | `/booster/support/:id` redirects to the order's messages section |
| Account settings, security, sessions, recovery, preferences | `routes/portal.tsx` |

All booster pages are tier B.

### 4.4 Admin (`admin.`, `admin/shell.tsx`: 7 groups, about 25 modules, module search)

| Group | Routes and components |
|---|---|
| Workspace | Overview (`operations/overview.tsx`, owner audit `admin/governance.tsx`); Orders (`orders/list.tsx`, `orders/admin-workspace.tsx`); Messages (`support/*` with the `admin` prop); Calendar; Activity |
| People | Customers, Boosters, Staff (`admin/directory.tsx`); person wallet (`wallet/person.tsx`) |
| Catalog | Catalog editor (`catalog/admin.tsx`, 1,045); Coupons; Discounts (list, new, record, seller requests) |
| Commerce | Shop products, editor, delivery queue, supplier library and routing (`shop/*`, `suppliers/*`); Accounts inventory (`resale/inventory.tsx`, 1,127); Wanted accounts; Submissions |
| Money | Finance with 10 views (`payments/finance.tsx`): withdrawals, deposits, wallet activity, cases (`payments/cases.tsx`, 1,310), payouts, booster earnings, payments, wallet settings, policy, reconcile; refunds (`payments/refunds.tsx`, 1,155) |
| Content | News list and editor; site content editor; media; reviews moderation |
| Operations | Reports, jobs, alerts, privacy (owner only) |

Admin pages are tier C for visual polish, but tier A for correctness and density.

---

## 5. Functionality that must survive the redesign (non-negotiable invariants)

These are behaviours, not visuals. The redesign may change how they look. It must not change what they enforce. Each item names its source.

**Commerce and money**
1. **Consent is bound to exact terms.** The purchase consent tick resets when the price, coupon, discount token or terms version changes (`orders/submit.tsx:160-173`). Seller-discount consent is bound to its exact inputs (`submissions/seller-discount.tsx`). Consent is never pre-ticked.
2. **Idempotent creation.** The `request_key` is written into the URL before the POST, and an earlier attempt is recovered via `/me/order-requests/:key`. A 409 shows "Check again" (`orders/submit.tsx:205-250`).
3. **Wallet pay guards.** The Pay button is blocked unless the quote matches the contract, policy and amount, the wallet is not frozen, and the currency is USD. A double-submit ref prevents duplicate payment (`payments/checkout.tsx:255-286`).
4. **Provider redirect allow-list.** Redirects go only to `https://nowpayments.io/payment/?iid=<digits>` (`payments/model.ts:52-70`). `PAYMENTS_ENABLED=false` pauses checkout and must never be simulated.
5. **Server-authoritative prices.** Quantity prices come from `/price` and `/quote`; there is no browser multiplication. The one fallback that violates this is `shop/published-price.tsx:20` (§7.2).
6. **Price display rules:**
   - ranges with no "From" (`ui/price-range.tsx`);
   - struck old price, percentage badge and new price for discounts;
   - bold champagne shop prices and region flags (SHOP182).
7. **Count rules:**
   - Public counts appear only at 10 or more, shown as "N+" with "At least N" for screen readers.
   - A per-service count appears only on that service's card.
   - Never show counts of games, regions or service types.
   - Loading, failed and stale figures render nothing.
8. **Account fee presentation.** Base + 5% buyer fee; −10% seller fee; half-up cents.
9. **Withdrawals.** USDT on BSC only. The address must match `^0x[0-9a-fA-F]{40}$` and be non-zero. Minimum withdrawal and available cash are enforced (`wallet/request.tsx`).

**Identity and security**
10. **Step-up verification.** A `403 recent_auth_required` opens the modal. One factor (authenticator or email OTP) is accepted. After it, the client re-checks session, portal and route, and retries exactly once (`identity/api.ts:502-555`).
11. **Independent portals.** Each portal has its own identity and session; the same email may exist in more than one. Staff use mandatory authenticator MFA at every sign-in. Recovery codes are shown in a separate modal. QR enrollment is generated by the backend.
12. **Protected fields.** In-chat protected answers use `useProtectedReveal`: reveal with timeout, hide on visibility change. Access forms must include a protected field. Credentials never go anywhere except protected chat forms.
13. **Portal routing wrapper.** Canonical paths map to cross-origin portal URLs (`portal-router.tsx`). Today about 29 non-test files bypass it and import `react-router` directly; the redesign must make that impossible, not worse.
14. **CSP and nonce.**
    - No inline scripts.
    - No SSR inline styles. Use classes, CSSOM `setProperty`, or the generated position classes in `catalog/artwork-framing.css`.

**Data integrity in forms**
15. **Drafts survive polling and navigation.**
    - `keepMounted` order sections preserve chat drafts.
    - Public and internal composer drafts are kept separately.
    - Leave guards (`RecordDraftBoundary`, `useBlocker` + `beforeunload`) protect unsaved work.
16. **Field validation behaviour.** Inline errors sit beside the field. Focus moves to the first invalid field. Buttons stay enabled (consent errors are named on the checkbox) — except shop and supplier, which currently disable the button; that is an inconsistency to resolve (§7.2).
17. **Sell flow requirements.**
    - Profile screenshot and Elite+ skins video are required to submit or resubmit.
    - Drafts save without them.
    - During requested changes, required files are replaced, never cleared.
    - Ownership declaration is mandatory.
18. **MLBB ID and Zone ID** stay required for MLBB orders. Linked hero and lane choices, win-rate options and delivery premiums come from the catalog. Keys and star bounds must be preserved exactly.

**Content, SEO and platform**
19. **SEO and indexing.**
    - Product details render in initial HTML without JavaScript.
    - Trusted canonicals; merged IDs 301-redirect; missing items return 404 and upstream failures 503.
    - Private pages are `noindex`.
    - Sitemaps and robots are served.
20. **Accessibility baseline to keep or improve:**
    - skip link;
    - route heading focus (`account/route-focus.tsx`);
    - native `<dialog>` with focus return;
    - focusable validation summary;
    - `forced-colors` support;
    - SSR default of "reduced motion until hydrated" (`ui/motion.ts`);
    - axe in every e2e spec.
21. **Staff panels** use a plain page colour (`#071611`) with no decorative backdrop. That was an owner decision (PANEL224); changing it needs a new owner decision.

---

## 6. Shared components: current state and strategy

### 6.1 What exists

| Primitive | Location | Adoption |
|---|---|---|
| `Button` (variants plus a stable busy label) | `ui/primitives.tsx:3` | 15 files |
| Legacy `Action` and the `.button` class | `catalog/controls.tsx` | `Action` in 124 files; `.button` in 275 className uses, redefined in 42 CSS files |
| `WorkspaceDialog` | `ui/detail-dialog.tsx` | 13–14 files |
| `FormDialog` | `support/forms/dialog.tsx` | Hosts the sell dialog and in-chat forms |
| Other dialogs | — | At least 13 hand-rolled `showModal()` dialogs |
| `ListFilters` (modal) | `ui/list-filters.tsx` | 6 files |
| `FilterDisclosure` (`<details>`) | `ui/filter-disclosure.tsx` | Admin inbox, booster queue, wallet history |
| Bespoke filter forms | — | Admin orders, shop list, directory |
| `RecordShell`, `RecordDraftBoundary` | `ui/record-shell.tsx`, `ui/record-drafts.tsx` | 10 record types. Only 7 trees mount the draft boundary, so `useRecordDraft` does nothing in the customer order, booster order and support thread trees |
| `form-validation.tsx`, `ActionFields` | `ui/` | Good and consistent; 31 files |
| `Feedback`, `PanelState` | `ui/feedback.tsx` | 5–7 files. Elsewhere there are 324 hand-written `role="status"` and 109 `role="alert"` regions |
| `ListPill`, `ResultsBar`, `ListPager`, `EmptyPanel`, `ListSkeleton` | `ui/list-rows.tsx` | 2 files |
| Money formatting | — | At least 7 implementations: `ui/money.ts`, `wallet/model.ts:150`, `catalog/price-estimate.tsx:4`, `catalog/model.ts:527`, `shop/price-format.ts`, plus local `usd` helpers |

**Missing entirely:** Tabs (only one `role="tablist"` exists), Menu, Popover, Tooltip, Combobox, Checkbox and Radio primitives, Card, Toast, Stepper (three steppers exist), DataTable, Pagination (three styles), DateTime formatting (87 `toLocale*()` calls with no locale or zone, which risks hydration mismatch).

### 6.2 Proposed component architecture

The layers are ordered from foundation to page:

| Layer | Contents |
|---|---|
| `tokens/` (CSS) | Primitive scales: colour, space, type, radius, shadow, z, motion, breakpoints → semantic roles → per-portal themes |
| `ui/primitives` | Button, IconButton, Link (portal-aware only), Field/Label/Help/Error, Input, Textarea, Select, Combobox, Checkbox, Radio, Switch, Dialog, Sheet, Popover, Menu, Tabs, Disclosure, Tooltip, Badge/StatusPill, Skeleton, Spinner, Toast region, VisuallyHidden |
| `ui/patterns` | PageHeader, Stepper, ListFilters (one pattern), DataTable, CardGrid, EmptyState, ErrorState, Pagination, MoneyAmount/PriceRange/DiscountedPrice (one formatter), DateTime, ConsentCheckbox (bound to a key), LeaveGuard (one implementation), MediaGallery, Uploader, ChatThread and Composer |
| `features/*` | Domain components composed from patterns |
| `routes/*` | Thin modules, as today |

Rules:
- **One formatter each** for money, dates and counts. They are SSR-safe with a fixed locale and time zone.
- **Dialogs:** a single `Dialog` and `Sheet` built on native `<dialog>`, keeping today's focus-return logic from `detail-dialog.tsx`. Use `popover` and anchor positioning for menus and tooltips. No portals for modals.
- **Split the `admin` boolean-prop forks** into role views that share pure model code. Affected: orders list, inbox, thread, earnings, cases, reviews.
- **Lint enforcement:**
  - `no-restricted-imports` for `react-router` outside `portal-router.tsx`;
  - ban raw `showModal`, raw `<details>` and hard-coded colours (stylelint `color-no-hex` outside tokens);
  - ban `toLocale*` without arguments.

---

## 7. UX problems

### 7.1 Observed on the live site (anonymous, 12 Nov 2026)

1. **The primary task is buried.**
   - The homepage hero fills the first screen with no call to action, only "Scroll to explore". The order is: hero → service explorer → reviews → FAQ → games.
   - "Choose your world" is the **last** section.
   - On a 375 px phone the page is about 5,400 px (about 6.7 screens).
2. **Empty and unavailable content is given equal weight:**
   - "No published customer reviews yet" fills a full homepage section.
   - Five of six game cards say "Services currently unavailable" at the same size as the one live game.
3. **No global navigation.**
   - The header has only "Support" and "My account".
   - "My account" shows even when signed out, so the sign-in route is ambiguous.
   - Mobile has no menu.
   - Shop, Accounts and News are reachable only from inside a game.
   - (This follows the owner's 23 September decision; see §10.)
4. **The game hero repeats on every sub-page.** On `/games/mobile-legends/shop` the same full-height hero appears again, and products start below the fold at 1440 × 900.
5. **Inconsistent service URLs.** Boosting is `/games/:slug?service=boost`, while shop, accounts and news are paths. A guessed `/games/mobile-legends/services/boosting` returns a 404 that says "This option is unavailable" and mislabels the page title "Custom boosting".
6. **Weak product differentiation:**
   - Fixed-package cards use near-identical emblem art, so cards differ only by text.
   - Shop cards repeat the same diamond art across a long grid.
7. **Mixed visual language.** On one route there are cinematic painted heroes, a dark glass UI, mint-green type and champagne accents, and uppercase tracked kickers ("FIND YOUR NEXT MOVE", "YOUR GAME. YOUR NEXT CHAPTER."). The tone shifts between "game world" and "form".

### 7.2 From the code

**Inconsistent purchase steps**
- There are four consent and CTA variants for the same decision:
  - Boost and accounts keep the button enabled and show a named error.
  - Shop and supplier disable the button until consent is ticked.
  - Labels differ: "Continue to payment", "Reserve and continue to payment", "Go to payment".
- The shop renders its own `<ol class="shop-steps">` with raw lowercase keys (`shop/public.tsx:756`).
- The order-terms link sits inside a collapsed `<details>` next to "I accept the order terms" (`orders/submit.tsx:362-377`).

**Wrong or confusing destinations and behaviour**
- Header and footer "Support" go to `/contact`. The FAQ, "24/7 support", the error page and contact's "Chat" go to `/support`, which requires sign-in.
- `/games` search filters only the current cursor page, while its count says "N games in this view".
- `/accounts` is client-only: SSR emits "Loading…" for a revenue page.
- The game account list, discovery offers, review carousel and shop facets are also client-fetched.

**Hard-coded content**
- `slug === "mobile-legends"` branches inside the generic form (`dynamic-form.tsx:917+`, `rank-goal-fields.tsx:33,138`).
- `ServiceExplorer` hard-codes "Five ways" and "/ 05".
- The "5%" account fee and the `USD` currency are hard-coded in `resale/market.tsx:420,462`.
- The contact email has two sources: the CMS and `site/contact-config.ts`.

**Inconsistent list mechanics**
- Three pagination styles.
- Three filter patterns.
- Three date formats.
- News cards are copy-pasted twice (`news/public.tsx:64-104` vs `:181-220`).

**Panels**
- A customer order page runs about six timers at once: detail 30 s, work 30 s, chat 10 s, activity 30 s, session 60 s, wallet 60 s.
- The session is fetched two or three times per page, and `/me/overview` twice on `/account`.
- Admin order breadcrumbs are always two levels, so detail pages have no link to their parent list.
- `/admin/shop/orders` and `/admin/shop/suppliers` have no nav entry.
- Customers and Team appear in both the sidebar and the Overview sub-nav.
- Admin nav icons repeat (`◎` and `▣` five times each), so they don't help distinguish modules.
- `RecordDraftBoundary`'s leave prompt is an inline `role="alert"` at the top of long admin pages. It can render far above the user's scroll position.

**Dead code**
- `home/characters.tsx`, `miya.tsx`, `emblem.tsx`, `scene-character.tsx`, `character-motion.ts` and `useRankScene` are referenced only by tests and CSS.
- The booster overview tiles in `identity.tsx:1675-1716` look unused.

---

## 8. Accessibility issues (code inspection)

| # | Issue | Evidence | Severity |
|---|---|---|---|
| 1 | Infinite decorative animations with no pause control: ambient drift 32 s, game backdrop 24 s, featured sheen 7 s and glow 6 s, sign-in lightning 10 s. They stop only under OS reduced motion. Risk under WCAG 2.2.2. The owner removed on-page motion controls on 7 Oct (§10) | `design-system.css:41`, `catalog/game-shell.css:140,333,341`, `identity/sign-in.css:533` | High (needs owner decision) |
| 2 | Two motion-gating mechanisms: the featured animations ignore the JS `data-motion` attribute | `game-discovery`, `game-shell.css` | Medium |
| 3 | Heading hierarchy breaks on the customer order page: h1 → h2 → h3 game title → h2 sections. Public reviews give every review an h2 reading "Verified customer · N/5" | `orders/customer-workspace.tsx:263`, `reviews/public.tsx:31,69` | Medium |
| 4 | Live-region noise: 324 `role="status"` and 109 `role="alert"`, mostly hand-written; frequent polling can re-announce | grep counts | Medium |
| 5 | Shop consent checkbox has no `name`, so it never joins `FieldValidation`'s first-error focus | `shop/public.tsx:1048` | Medium |
| 6 | `#main` is owned by each page (12 `<main>` elements), so a page can ship without a skip-link target. Route focus is not mounted on public browse pages | `resale/market.tsx:92,129`; `account/route-focus.tsx` usage | Medium |
| 7 | 87 `toLocale*()` calls with no locale or zone: SSR/client mismatch and inconsistent dates for screen-reader users | grep | Low–Medium |
| 8 | Finance view switcher uses `<button aria-current>` instead of links or tabs, so views have no deep link | `payments/finance.tsx:117` | Low |
| 9 | "Artwork unavailable" rendered as visible `role="img"` text on public cards | `shop/artwork.tsx:24-33` | Low |
| 10 | Mostly rem font sizes. The base `p` is 1rem/1.65, but many secondary texts are under 0.8rem in a muted colour on a dark green; contrast should be measured per token (the CARDS235 designer noted a contrast loss over the Shop chest at 1001–1152 px) | `styles.css`, `ui/design-system.css` | Medium (verify) |
| 11 | 17 jsx-a11y inline disables (8× `no-noninteractive-tabindex`, 4× `media-has-caption`); videos have no captions | `eslint` disables | Low–Medium |

Strengths to keep:
- the native `<dialog>` focus return;
- the explorer tablist keyboard model;
- `CustomBoostAction` Escape handling and focus return;
- validation summary links;
- `forced-colors` blocks;
- axe in every e2e spec.

---

## 9. Architectural weaknesses

### 9.1 CSS foundation (biggest blocker for any redesign)

**Two conflicting token blocks:**
- `styles.css:1-19` sets `--accent:#b4e8cb` and `--radius:.75rem`.
- `ui/design-system.css:2-16` sets `--accent:#89efb0` and `--radius:1rem`.
- Which one wins depends on import order, and admin imports in a different order (`admin-app/root.tsx:16-19`).
- Undefined variables are in use: `--border`, `--color-border`, `--accent-champagne`, `--font-body`.
- Spacing tokens exist but are effectively unused (`--space-2`, 5 uses).

**Values that bypass tokens:**

| What | Count |
|---|---|
| Distinct hex colours | 840 |
| Distinct font sizes | 124 |
| Distinct spacing values | 831 |
| Distinct radii | 60 |
| Distinct shadows | 35 |
| Distinct width breakpoints | 107 |

**Cascade fights:**
- 41 `!important`.
- 43 `html`-prefixed selectors, 31 of them in `ui/immersive-card.css`.
- 12 bare element rules in `forms.css`, despite the "no global rules" guidance in `ui/README.md`.

**Target:**
- A single token source with primitive → semantic → component roles.
- `@layer reset, tokens, base, primitives, patterns, features, overrides`.
- A breakpoint scale of about five steps, with container queries for components.
- Stylelint rules that forbid raw colours and sizes outside tokens.
- No `!important`, except in utilities and `forced-colors`.

### 9.2 Component size and coupling

- 15 files exceed 800 lines. Examples:
  - `identity/identity.tsx` mixes session bootstrap, sign-in, MFA, profile, sessions, recovery and nav wiring.
  - `sell-dialog.tsx` is 1,589 lines.
  - `dynamic-form.tsx` contains an 11-level nested ternary.
- Cross-feature imports point the wrong way:
  - `payments/finance.tsx` imports a formatter from `catalog/dynamic-form`.
  - `support/thread.tsx` imports `admin/directory-filters`.
  - The generic form dialog lives inside `support/forms`.
- Admin and booster builds point every route at `../app/routes/*`. There is no package boundary, so admin CSS can leak into storefront chunks through shared imports.

### 9.3 Data layer

- The hand-written client in `identity/api.ts` is used 714 times with untyped path strings, while the generated `schema.d.ts` is unused. `contract:check` therefore cannot catch type mismatches.
- There are no RR actions, `useFetcher` calls or client loaders, plus 385 `useEffect` and 1,349 `useState` calls in TSX. All workspace loading, error and refresh logic is hand-rolled.
- There are 23 `setInterval` polling loops and 44 `visibilitychange` listeners, with no shared scheduler, backoff or cache.

**Proposal (no backend changes):**
- Type the existing `get`/`post`/`command` paths from `schema.d.ts`.
- Add a `SessionProvider`, so the session is read once per page.
- Add a `usePolledResource` hub that groups polling, pauses when hidden, backs off on errors and deduplicates requests.
- Keep the zod parsing as runtime defence.

### 9.4 Other

- The coverage threshold is misleading: 100% applies only to the thin route files.
- Fonts are not loaded.
- `public/` holds 10 MB of images: no AVIF, a PNG used for a photo (`game-valorant-1536.png`, 261 KB), and sign-in and hero JPEGs around 450 KB.
- The largest JS chunk is 696 KB raw (`mediabunny`), but it is dynamically imported for upload conversion, which is fine.

---

## 10. Standing owner decisions that constrain "complete creative freedom"

`AGENTS.md` records explicit owner rules that a full visual redesign would override. The new brief grants creative freedom, but each item below was a deliberate earlier decision. **Ask the owner to confirm, case by case, whether each is released before any design work.**

| Decision (date) | What it says | Conflict |
|---|---|---|
| Green brand direction (21 Sep, reaffirmed many times) and champagne accents (UX159, 15 Oct) | Keep the green theme; champagne is a subtle accent | A new palette would override it |
| No global marketing nav links (23 Sep) | Header without service links; game choice at the bottom of the homepage | Main IA recommendation (§12.2) |
| No on-page motion controls (UI136, 7 Oct) | Only OS `prefers-reduced-motion` | The WCAG 2.2.2 fix needs a pause control or non-looping motion |
| No WebGL runtime or animation library (`app/home/README.motion.md`) | SVG/CSS motion only, with documented budgets | Any real 3D |
| News overlay cards kept (5 Nov) | "perfect and i want to keep it" | Restyling news |
| Plain panel background (PANEL224) | No decorative art in staff/customer panels | Panel theming |
| Rendering rules (STATS234, SHOP182, CARDS235) | No "From"; counts ≥ 10; never `aspect-ratio` beside `min-height` on service cards | Card designs must respect them |
| Owner-only budgets (31 Oct) | Root CSS ≤ 6 KiB gz; further increases need owner approval | Richer design system |
| Design gate (24 Sep) | Senior UI/UX review rounds to PASS for changed UI | Process to keep |

---

## 11. Modern interaction, motion and 3D opportunities

**Principle:** motion should explain state changes (progress, selection, transition between steps), never decorate a form. 3D is reserved for **product showcases** where depth carries meaning: the rank you are buying, the account you are inspecting, the item you are topping up.

### 11.1 Platform features to adopt (no library, CSP-safe, small)

| Technique | Use | Budget impact |
|---|---|---|
| **View Transitions API** (React Router `viewTransition` on `Link`/`navigate`) | Game card → game hub hero morph; list → detail image continuity; order section switches | About 0 KB JS; CSS only. Falls back silently |
| **Scroll-driven animations** (`animation-timeline: view()`) | Section reveals; rank-ladder progress; replaces JS `bindScrollProgress` | Removes JS |
| `@starting-style` + `transition-behavior: allow-discrete` | Dialog, sheet and popover entry and exit | CSS only |
| `popover` + CSS anchor positioning | Menus, tooltips, the wallet chip breakdown, the custom-boost action menu | Replaces scroll and resize listeners in `custom-boost-action.tsx:62-70` |
| Container queries | Cards that adapt in sidebars, grids and dialogs | CSS only |
| Animated counters and price ticks | Live estimate changes; wallet balance after top-up | Tiny; skipped under reduced motion |

### 11.2 Meaningful 3D candidates (progressive enhancement islands)

1. **Rank journey visual (custom boost).** The current → target rank emblems as layered depth cards (CSS 3D transforms + parallax on pointer and tilt) with a path that lights up between them. CSS-only first; no WebGL needed.
2. **Account showcase.** A tilt-on-hover hero card for featured accounts, with a light sweep tied to pointer position. CSS 3D only.
3. **Homepage world selector.** A carousel of game worlds with depth (CSS `perspective`) replacing the bottom-of-page grid. A WebGL scene (e.g. a lightweight three.js or OGL island) is possible **only** if the owner lifts the no-WebGL rule. Then it should:
   - be lazy-loaded after first interaction;
   - be skipped under reduced motion, low `deviceMemory` or Save-Data;
   - have a static image fallback;
   - get its own budget of about 60–90 KB gz, outside the home 12 KiB route budget.
4. **Shop item turntable** (diamond, pass): a looping 3D render is better shipped as a short muted video or sprite (AV1/WebM, under 150 KB) than as live WebGL.

Hard constraints for every motion item:
- reduced-motion fallback (static);
- pause control for anything looping longer than 5 s, if the owner agrees;
- no layout shift;
- `transform`/`opacity` only;
- offscreen pause;
- no inline styles under the CSP;
- measured against the transfer budget (the homepage already exceeds its 1 MiB lab budget at about 1.59 MB desktop).

---

## 12. Redesign plan

### 12.1 Principles

1. **Task first, atmosphere second.** The art frames the decision; it never pushes it below the fold.
2. **One pattern per job:** one stepper, one consent, one filter, one pager, one money formatter.
3. **Calm money.** Payment, wallet and order screens are quiet, dense and exact. Expressive styling stays on discovery pages.
4. **Honest emptiness.** Hide or collapse empty and unavailable content instead of filling sections with it.
5. **Same contracts.** Every screen keeps its API calls, validation and guards (§5).

### 12.2 Proposed information architecture (subject to §10)

- **Global header (storefront):**
  - logo;
  - **Games** (mega-menu of live games first, then "Coming soon" collapsed);
  - **Shop**, **Accounts**, **Boosting**: scoped to the last or only live game, or opening a game picker;
  - search, when its corpus is defined;
  - a **Sign in** or **account** chip with wallet balance.
  - On mobile, a bottom sheet menu.
- **Homepage:** hero with a direct game picker and primary CTA above the fold → live game spotlight → service lanes → trust (reviews only when published) → FAQ. Placeholder games are collapsed.
- **Game hub:**
  - A compact game header (about 30–40 vh) on the hub only.
  - Sub-pages get a slim sticky game bar with service tabs.
  - **Unify service URLs** as `/games/:slug/boosting` (with redirect from `?service=boost`), `/shop`, `/accounts`, `/news`.
  - Changing URLs touches SEO canonicals and sitemaps; add 301s and keep the old query form working.
- **Purchase:** one `PurchaseFlow` pattern with a shared stepper (Choose → Details → Review → Pay), one consent component, one CTA vocabulary ("Review order" → "Confirm and pay"/"Reserve and pay"), and terms visible at the moment of consent.
- **Customer workspace:** Overview, Orders, Messages, Wallet, Selling; settings in an account menu. The unread count is visible for customers too.
- **Admin:** keep the grouped sidebar, but add:
  - distinct icons;
  - full breadcrumbs;
  - nav entries for orphaned routes;
  - Finance as real sub-routes, which makes views deep-linkable;
  - a shared DataTable with column density control.

### 12.3 Implementation order

Each phase is shippable on its own, behind the same routes, with focused checks per the standing test policy and a senior design review gate.

| Phase | Scope | Exit criteria |
|---|---|---|
| **R0 — Decisions** | Owner answers §10; choose the palette and type direction; approve IA (§12.2) and URL changes; decide on 3D/WebGL and budgets | Written decisions in `AGENTS.md` |
| **R1 — Foundations** | Token file (colour, space, type, radius, shadow, z, motion, breakpoints); `@layer` order; self-hosted variable font; stylelint rules; delete the duplicate `:root`; define the undefined variables; SSR-safe `formatMoney`/`formatDate`/`formatCount` | No visual change intended; existing e2e passes; root CSS within budget |
| **R2 — Primitives** | Button (retire `.button` and `Action` aliases), Field family, Checkbox/Radio/Switch, Select/Combobox, Dialog/Sheet, Popover/Menu/Tooltip, Tabs, Disclosure, StatusPill, Toast region, Skeleton; lint bans (react-router direct imports, raw `showModal`, argument-less `toLocale*`) | Component tests and axe; storybook-like fixture page (non-public) |
| **R3 — Patterns and data plumbing** | Stepper, ConsentCheckbox, LeaveGuard (one), ListFilters (one), DataTable, Pagination, Empty/Error states, Money/Price components, ChatThread/Composer; `SessionProvider`; polling hub; typed API paths | Customer order page uses one session read and grouped polling |
| **R4 — Public discovery** | Header, nav, footer, homepage, games directory, game hub and sub-page bar, URL unification with redirects, service lanes, view transitions | No-JS content intact; canonicals and sitemaps updated; transfer at or below today's level |
| **R5 — Purchase flows** | Boost configurator split (`dynamic-form.tsx` → goal, details, review modules; remove MLBB slug branches in favour of catalog flags), packages, shop, supplier, accounts → one `PurchaseFlow`; rank 3D-lite visual | Every §5 invariant has a regression; consent, idempotency and 409 recovery are re-verified |
| **R6 — Customer workspace** | Overview, orders and order detail (draft boundary mounted), wallet, sell dialog split, support/inbox/thread, notifications, settings (split `identity.tsx`) | Drafts survive polling and navigation; step-up works from every protected action |
| **R7 — Booster portal** | Queue, order, calendar, earnings, wallet | Protected reveal, proof upload and scheduling unchanged |
| **R8 — Admin** | Shell (icons, breadcrumbs, orphan routes), DataTable rollout, Finance sub-routes, split the `admin`-prop forks, editors (catalog, shop, news, discounts) | Staff MFA, step-up and owner-only gates unchanged |
| **R9 — Motion and 3D islands** | Optional WebGL world selector (if approved), account tilt cards, shop media; pause controls if approved | Reduced-motion and low-end fallbacks; budgets met |
| **R10 — Qualification** | Full a11y pass (screen readers, 200% zoom, forced colours), real devices including WebKit, performance (LCP, INP, CLS), visual regression baselines, owner acceptance | Recorded evidence; no claims beyond what ran |

**Ordering rationale:**
- R1–R3 remove the cascade conflicts that would otherwise make every page redesign fight old CSS.
- Public discovery (R4) has the highest visibility and SEO risk, and fewer financial invariants.
- Purchase (R5) follows once the patterns exist.
- Staff surfaces come last, because their users tolerate density and their correctness is paramount.

### 12.4 Risks

| Risk | Mitigation |
|---|---|
| Breaking a financial or security invariant while restyling | §5 checklist per PR; existing regressions kept; new regressions for each moved consent, idempotency or step-up path |
| CSS migration regressions across 90 files | Layers isolate new from old; migrate a family at a time; delete legacy CSS only when a route family is fully moved; visual diff per family |
| SEO loss from URL or IA changes | 301s, unchanged canonicals where the URL is unchanged, sitemap updates, no-JS checks retained |
| Budget overrun (home JS 12 KiB, root CSS 6 KiB; homepage already over 1 MiB transfer) | Measure every phase; image modernisation (AVIF, resized heroes) funds the visual upgrade; WebGL only as an approved island |
| CSP breakage from inline styles in new components | Lint rule against `style={{}}`; use CSSOM or classes |
| Concurrent work (another session has about 45 frontend files modified, uncommitted) | Coordinate before R1; never overwrite; rebase redesign work on committed main |
| Owner reversal of earlier decisions | Resolve §10 first; prototype contested directions as previews before implementation, as with prior UX rounds |
| Admin regression under a single-designer push | Keep staff density; role-based review with the design gate |
| Time | Fifteen 800+-line components need splitting; budget R5 to R8 as the longest phases |

### 12.5 Success measures

- **Task:** a visitor reaches a live product within 2 taps from the homepage on mobile (today the game list is about 6 screens down).
- **Consistency:** one token source; under 40 distinct colours outside artwork; at most 8 type sizes; 5 breakpoints; zero `!important` outside utilities and `forced-colors`; zero raw `showModal`.
- **Performance:** LCP ≤ 2.5 s on mid-range mobile; homepage transfer under 1 MiB; no new layout shift.
- **Accessibility:** no looping motion over 5 s without a pause (if approved); a correct heading outline on every template; axe-clean in all e2e specs (as today).
- **Code:** no feature file over 600 lines; zero direct `react-router` imports outside the wrapper; coverage measured on feature modules.

---

## 13. Open questions for the owner

1. Which §10 decisions are released (theme, global nav, motion controls, WebGL, news cards, panel background)?
2. Is unifying service URLs (`/games/:slug/boosting`) acceptable, with redirects?
3. Should unavailable games appear at all on the homepage, or only in the games directory?
4. Is a budget increase acceptable for an approved 3D island, and which surface deserves it first?
5. Is there brand material to honour (logo stays?), or is the identity open too?
6. Should the redesign wait for the other session's uncommitted frontend work to land?
