# PLAYORA route and state inventory (15 November 2026)

This is the scope for the full design review: every route in the three apps, and the states worth seeing on each one. Every reviewer covers all of it, at every viewport in `environment.md`.

It was compiled by reading the route files and the components they render. Nothing was run. Each route block names states the way the code does, so a reviewer can search the source for any label. Anything the authors could not confirm is marked "(unsure: …)". Open questions are collected in the last section.

Contents:

1. How the three apps are built and served
2. Route index, one table per app
3. Redirects and legacy URLs
4. 3D scenes: where they appear and how the tier is chosen
5. Identity, sign-in, account views and global UI (all apps)
6. Storefront: home, games, game shell and hub, boosting list, reviews
7. Storefront: custom boost configurator and fixed packages
8. Storefront: shop, accounts, news, policies, info pages, resources
9. Workspace lists shared by customer, admin and booster: orders, wallet, favorites, availability, messages, activity, privacy
10. Order record (customer and admin)
11. Booster app, plus the admin earnings detail and admin calendar
12. Admin, part 1: overview, people, media, alerts, content, accounts, wanted accounts, finance, wallets, reports, jobs
13. Admin, part 2, plus the customer pages that share their components: reviews, selling, news, shop, catalog, coupons, discounts
14. Counts and open questions

Conventions:

- **API paths.** Client code passes paths relative to `/api/v1`, for example `useResource("/conversations/x")`. Here they are written as `/api/v1/...`. Auth calls `/auth/<action>` are rewritten per portal to `/api/v1/auth/portals/{customer|admin|booster}/<action>` (`portalAPIPath` in `app/identity/portal.ts`).
- **Sign-in states.** Every page wrapped in `<Identity capability="account|admin|owner|booster">` gets the generic states in section 5, §3: branded loader, signed out, forbidden, connection error, rate limited. Route blocks only name the capability.
- **Example URLs** use the published game `mobile-legends`. IDs are placeholders.

---

## 1. How the three apps are built and served

- **Build selection.** `frontend/react-router.config.ts` reads `FRONTEND_APP` (`storefront` by default, `admin`, `booster`) and sets `appDirectory`:
  - storefront: `app/`
  - admin: `admin-app/`
  - booster: `booster-app/`

  The builds go to `build/<app>`. The admin and booster route files point at route modules in `app/routes/`.
- **Roots.**
  - **Storefront** (`app/root.tsx`): `SiteHeader`, `SiteFooter` with the "Animated scenes" control, `ActionVerificationDialog`, `ToastRegion`, `CustomerActivity` (header account slots, shown outside workspace pages), and the two scene slot providers (`AscentStageContext`, `MomentRegionsContext`).
  - **Admin** (`admin-app/root.tsx`): no site header. Pages sit inside `AdminShell`, followed by the staff footer, `ActionVerificationDialog` and `ToastRegion`. There is no scene code.
  - **Booster** (`booster-app/root.tsx`): `SiteHeader`, `SiteFooter`, `ActionVerificationDialog` and `ToastRegion`. There is no scene code. Every route sits inside `app/routes/workspace.tsx` (`CustomerShell`).
- **Storefront layouts.**
  - `routes/browse.tsx` uses `Surface kind="browse"` and wraps public pages.
  - `routes/game-shell.tsx` wraps every `/games/:slug/*` page.
  - `routes/workspace.tsx` uses `Surface kind="workspace"` and `CustomerShell` and wraps signed-in pages. Workspace pages get `noindex,nofollow`.
- **Hosts** (`server.mjs`, `portal-hosts.mjs`). When the portal origins are configured, each host serves one app:
  - customer `playoragames.com`: storefront
  - `admin.playoragames.com`: admin
  - `pro.playoragames.com`: booster

  The admin routes are declared as `admin?/x` and the booster routes as `booster?/x`. The same page is therefore `/admin/customers` in path mode and `/customers` on the admin host.
- **Legacy portal paths** (`legacyPortalTarget`):
  - On the customer host, `GET /admin/...` and `GET /booster/...` redirect with **302** to the staff host, without the prefix. Only safe state query keys are kept (`section, view, game, state, after, search, kind, customer, assignment, status, from, to, before`), plus a `returnTo` that belongs to the same portal. Other methods get **405** "Open the new portal address".
  - On a staff host, its own prefix 302s to the clean path. The other portal's prefix gets **404**.
  - Framework `.data` requests, encoded staff prefixes and ambiguous paths get **409** "Reload the portal at its new address".
  - An unknown Host header gets **421** "Unknown portal host".
  - Staff hosts send `X-Robots-Tag: noindex, nofollow`.
- **The storefront's booster copies.** `app/routes.ts` also declares every `booster/...` route, so path-mode development works. With origins configured, the customer host 302s them to `pro.`. They are listed once, under the booster app.
- **Unmatched URLs.** Each app has `route("*", "routes/not-found.tsx")`, which returns a 404 and renders `ErrorPage`. The admin variant applies under `/admin`. `server.mjs` ends with a plain-text "Page not found" for anything no handler takes.

---

## 2. Route index

Columns:

- **Access:** "public", "customer" (capability `account`), "admin", "owner" or "booster".
- **3D:** a live scene can run on the page. All other pages have none.
- **Section:** where the full block is.

### 2.1 Storefront (`frontend/app/routes.ts`)

| # | URL pattern | Example | Route module | Access | 3D | Section |
|---|---|---|---|---|---|---|
| 1 | `/` | `/` | `routes/home.tsx` | public | yes: `hero` (portal) + `story` | 6 |
| 2 | `/games` | `/games` | `routes/games.tsx` | public | no | 6 |
| 3 | `/games/:slug` (layout `routes/game-shell.tsx`) | `/games/mobile-legends` | `routes/game.tsx` | public | yes: `hub` (portal), hub view only | 6 |
| 4 | `/games/:slug/boosting` | `/games/mobile-legends/boosting` | `routes/game-boosting.tsx` | public | no: CSS rank stills only | 6 |
| 5 | `/games/:slug/boosting/:service` (canonical `/boosting/custom` for a one-service game) | `/games/mobile-legends/boosting/custom` | `routes/service.tsx` | public; review and checkout need a customer sign-in | yes: `ascent` (Goal step; Details-step strip) | 7 |
| 6 | `/games/:slug/services/:service` | `/games/mobile-legends/services/rank-boost` | `routes/legacy-service.tsx` | public (redirect only) | no | 6, 3 |
| 7 | `/games/:slug/packages/:pack` | `/games/mobile-legends/packages/<pack-key>` | `routes/package.tsx` | public; buying needs a customer sign-in | yes: `package`, when the variant has a climb | 7 |
| 8 | `/games/:slug/reviews` | `/games/mobile-legends/reviews` | `routes/game-reviews.tsx` | public | no | 6 |
| 9 | `/games/:slug/news` | `/games/mobile-legends/news` | `routes/game-news.tsx` | public | no | 8 |
| 10 | `/games/:slug/news/:article` | `/games/mobile-legends/news/<article-slug>` | `routes/game-article.tsx` | public | no | 8 |
| 11 | `/games/:slug/shop` | `/games/mobile-legends/shop` | `routes/game-shop.tsx` | public | no | 8 |
| 12 | `/games/:slug/shop/:id` | `/games/mobile-legends/shop/<product-id>` | `routes/game-shop-product.tsx` | public; buying needs a customer sign-in | yes: `item`, only for "Diamonds" items without their own art | 8 |
| 13 | `/games/:slug/accounts` | `/games/mobile-legends/accounts` | `routes/game-accounts.tsx` | public | no | 8 |
| 14 | `/games/:slug/accounts/:id` | `/games/mobile-legends/accounts/<listing-id>` | `routes/game-account.tsx` | public; reserving needs a customer sign-in | no | 8 |
| 15 | `/accounts` | `/accounts` | `routes/accounts.tsx` | public | no | 8 |
| 16 | `/accounts/:id` | `/accounts/<listing-id>` | `routes/account-product.tsx` | public (302 or 404/503 only) | no | 8, 3 |
| 17 | `/terms` (`?version=`) | `/terms` | `routes/terms.tsx` | public | no | 8 |
| 18 | `/policies/:kind` | `/policies/refunds` | `routes/policy.tsx` | public | no | 8 |
| 19 | `/how-it-works` | `/how-it-works` | `routes/how-it-works.tsx` | public | no | 8 |
| 20 | `/contact` | `/contact` | `routes/contact.tsx` | public | no | 8 |
| 21 | `/availability/unsubscribe` | `/availability/unsubscribe#<token>` | `routes/availability-unsubscribe.tsx` | public (token in the hash) | no | 8 |
| 22 | `/login` | `/login` | `routes/login.tsx` | public (customer sign-in) | no | 5 |
| 23 | `/account` | `/account` | `routes/portal.tsx` (id `account`) | customer | no | 5 |
| 24 | `/account/settings` | | `routes/portal.tsx` | customer | no | 5 |
| 25 | `/account/security` | | `routes/portal.tsx` | customer | no | 5 |
| 26 | `/account/sessions` | | `routes/portal.tsx` | customer | no | 5 |
| 27 | `/account/recovery` | | `routes/portal.tsx` | customer | no | 5 |
| 28 | `/account/preferences` | | `routes/portal.tsx` | customer | no | 5 |
| 29 | `/account/wallet` | `/account/wallet` | `routes/wallet.tsx` | customer | no | 9 |
| 30 | `/orders` | `/orders` | `routes/orders.tsx` | customer | no | 9 |
| 31 | `/orders/:id/:section?` | `/orders/<uuid>`, `/orders/<uuid>/payment` | `routes/order.tsx` | customer | yes: `moment` (request, payment, completed) | 10 |
| 32 | `/favorites` | `/favorites` | `routes/favorites.tsx` | customer | no | 9 |
| 33 | `/availability` | `/availability` | `routes/availability.tsx` | customer | no | 9 |
| 34 | `/support` | `/support` | `routes/support.tsx` | customer | no | 9 |
| 35 | `/support/:id` | `/support/<uuid>` | `routes/conversation.tsx` | customer | no | 9 |
| 36 | `/notifications` | `/notifications` | `routes/notifications.tsx` | customer | no | 9 |
| 37 | `/privacy` | `/privacy` | `routes/privacy.tsx` | customer | no | 9 |
| 38 | `/reviews` | `/reviews` | `routes/reviews.tsx` | customer | no | 13 |
| 39 | `/reviews/:id` | `/reviews/<uuid>` | `routes/review.tsx` | customer | no | 13 |
| 40 | `/sell` | `/sell` | `routes/submissions.tsx` | customer | no | 13 |
| 41 | `/sell/new` (`?slug=&draft=&step=`) | `/sell/new?slug=mobile-legends` | `routes/submission-new.tsx` | customer | no | 13 |
| 42 | `/sell/:id` | `/sell/<uuid>` | `routes/submission.tsx` | customer | no | 13 |
| 43 | `*` | `/no-such-page` | `routes/not-found.tsx` | public | no | 5 (§7.4) |

Non-page resources: `/sitemap.xml`, `/sitemap-pages.xml`, `/robots.txt` and `/games/:slug/news/sitemap.xml` (section 8, last block).

The storefront also declares the 15 `booster/...` routes listed in 2.3. They are path-mode copies; production 302s them to `pro.`.

### 2.2 Admin app (`frontend/admin-app/routes.ts`)

Every path below is relative to the admin host. In path mode, prefix it with `/admin`; the overview is `/admin`.

| # | URL (admin host) | Route module (`app/routes/`) | Access | Section |
|---|---|---|---|---|
| 1 | `/` (overview, `?view=audit` owner-only) | `admin.tsx` (id `admin`) | admin | 12 |
| 2 | `/login` | `login.tsx` (id `admin-login`) | public (staff sign-in) | 5 |
| 3–7 | `/account/settings`, `/account/security`, `/account/sessions`, `/account/recovery`, `/account/preferences` | `portal.tsx` | admin | 5 |
| 8 | `/customers` | `customers-admin.tsx` | admin | 12 |
| 9 | `/team/boosters` | `team-admin.tsx` (id `team-boosters`) | admin | 12 |
| 10 | `/team/staff` | `team-admin.tsx` (id `team-staff`) | admin | 12 |
| 11 | `/media` | `media-admin.tsx` | admin | 12 |
| 12 | `/alerts` | `alerts-admin.tsx` | admin | 12 |
| 13 | `/content` | `content-admin.tsx` | admin (legal and retention editors owner-only) | 12 |
| 14 | `/privacy` | `privacy-admin.tsx` | owner | 9 |
| 15 | `/accounts` (`?new=1` opens the PLAYORA-owned listing form) | `accounts-admin.tsx` | admin | 12 |
| 16 | `/accounts/:id` (`?section=`) | `account-listing-admin.tsx` | admin | 12 |
| 17 | `/wanted-accounts` | `wanted-accounts-admin.tsx` | admin | 12 |
| 18 | `/finance/:view?` (10 views) | `finance-admin.tsx` | admin (`wallet-settings` owner-only) | 12 |
| 19 | `/finance/booster-earnings/:id` | `earnings-admin.tsx` | admin | 11 |
| 20 | `/finance/wallets/:id` | `person-wallet-admin.tsx` | admin (grant credit owner-only) | 12 |
| 21 | `/reports` | `reports-admin.tsx` | admin | 12 |
| 22 | `/jobs` | `jobs-admin.tsx` | admin | 12 |
| 23 | `/reviews` | `reviews-admin.tsx` | admin | 13 |
| 24 | `/reviews/:id` | `review-admin.tsx` | admin | 13 |
| 25 | `/news` (`?new=1`) | `news-admin.tsx` | admin | 13 |
| 26 | `/news/:id` | `news-editor-admin.tsx` | admin | 13 |
| 27 | `/shop` | `shop-admin.tsx` | admin | 13 |
| 28 | `/shop/orders` | `shop-orders-admin.tsx` | admin | 13 |
| 29 | `/shop/suppliers` | `suppliers-admin.tsx` | admin | 13 |
| 30 | `/shop/:id` | `shop-product-admin.tsx` | admin | 13 |
| 31 | `/catalog` (`?section=`) | `catalog-admin.tsx` | admin | 13 |
| 32 | `/coupons` | `coupon-admin.tsx` | admin | 13 |
| 33 | `/discounts` | `discounts-admin.tsx` | admin | 13 |
| 34 | `/discounts/new` (`?duplicate=`, `?kind=&ref=`) | `discounts-admin-new.tsx` | admin | 13 |
| 35 | `/discounts/requests/:id` | `discounts-admin-request.tsx` | admin | 13 |
| 36 | `/discounts/:id` | `discounts-admin-record.tsx` | admin | 13 |
| 37 | `/submissions` | `submissions-admin.tsx` | admin | 13 |
| 38 | `/submissions/:id` | `submission-admin.tsx` | admin | 13 |
| 39 | `/orders` | `orders-admin.tsx` | admin | 9 |
| 40 | `/orders/:id` | `order-admin.tsx` | admin | 10 |
| 41 | `/notifications` | `notifications-admin.tsx` | admin | 9 |
| 42 | `/support` | `support-admin.tsx` | admin | 9 |
| 43 | `/support/:id` | `conversation-admin.tsx` | admin | 9 |
| 44 | `/calendar` | `admin-calendar.tsx` | admin | 11 |
| 45 | `*` | `not-found.tsx` | — | 5 (§7.4) |

No admin page renders 3D. The admin build contains no scene code; `scripts/check-scene-budget.mjs --boundary` checks this. Below 768 px, the editors show the editor lock "Use a larger screen for editing." (sections 12 and 13 list which pages).

### 2.3 Booster app (`frontend/booster-app/routes.ts`, all inside `routes/workspace.tsx`)

Every path below is relative to the booster host `pro.`. In path mode, prefix it with `/booster`.

| # | URL (booster host) | Route module (`app/routes/`) | Access | Section |
|---|---|---|---|---|
| 1 | `/` ("Today") | `booster-home.tsx` (id `booster`) | booster | 11 |
| 2 | `/login` | `login.tsx` (id `booster-login`) | public (staff sign-in) | 5 |
| 3–7 | `/account/settings`, `/account/security`, `/account/sessions`, `/account/recovery`, `/account/preferences` | `portal.tsx` | booster | 5 |
| 8 | `/orders` | `booster-orders.tsx` | booster | 11 |
| 9 | `/orders/:id` (`?section=overview\|progress\|messages\|sessions`) | `booster-order.tsx` | booster | 11 |
| 10 | `/support/:id` | `conversation-booster.tsx` (redirect to the order's messages, or an unavailable state) | booster | 11, 3 |
| 11 | `/notifications` | `notifications-booster.tsx` | booster | 9 |
| 12 | `/calendar` | `booster-calendar.tsx` | booster | 11 |
| 13 | `/wallet` | `booster-wallet.tsx` | booster | 11 |
| 14 | `/earnings` | `booster-earnings.tsx` | booster | 11 |
| 15 | `/earnings/:id` | `booster-earning.tsx` | booster | 11 |
| 16 | `*` | `not-found.tsx` | — | 5 (§7.4) |

No booster page renders 3D.

---

## 3. Redirects and legacy URLs

| From | To | Status | Where |
|---|---|---|---|
| `/games/:slug?service=boost` | `/games/:slug/boosting` | 301 | `routes/game.tsx` loader (`movedPermanently`) |
| `/games/:slug?path=packages` | `/games/:slug/boosting` | 301 | `routes/game.tsx` |
| `/games/:slug?path=custom` | `/games/:slug/boosting/custom` for a one-service game; otherwise `/games/:slug/boosting` | 301 | `routes/game.tsx` |
| `/games/:slug/services/boosting` or `/services/boost` | `/games/:slug/boosting` | 301 | `routes/legacy-service.tsx` |
| `/games/:slug/services/:service` (a known custom service) | its canonical configurator URL, with `carriedQuery` | 301 | `routes/legacy-service.tsx` |
| `/games/:slug/services/custom`, or an unknown service | — | 404 | `routes/legacy-service.tsx` |
| `/games/:slug/boosting/:service` at a non-canonical address (e.g. a service key when the game has one service) | `customBoostPath(...)`, usually `/boosting/custom`, with some query keys carried | 301 | `routes/service.tsx` |
| `/games/:slug/boosting/:service` for an unknown service, or with boosting off | — | 404 | `routes/service.tsx` |
| `/games/:slug/boosting` with boosting off | — | 404 | `routes/game-boosting.tsx` |
| `/accounts/:id` | `/games/:slug/accounts/:id` | 302; 404 if missing, 503 on upstream failure | `resale/legacy-loader.server.ts` |
| `/orders/:id?section=x` | `/orders/:id/x`, other query kept | 302 | `routes/order.tsx` loader |
| `/orders/:id?section=<unknown>` or `/orders/:id/<unknown>` | `/orders/:id` | 302 | `routes/order.tsx` |
| `/admin/finance?view=x` | `/admin/finance/x`, other query kept | 302 | `routes/finance-admin.tsx` (`financeRedirect`) |
| `/booster/support/:id` (a fulfillment conversation shared with the booster) | `/booster/orders/:orderId?section=messages` | client `<Navigate replace>` | `routes/conversation-booster.tsx` |
| `/admin/*`, `/booster/*` on the customer host | the staff host, prefix removed | 302 (405 for non-GET/HEAD; 409 for `.data` or encoded paths) | `portal-hosts.mjs` `legacyPortalTarget` |
| A staff host's own prefix (`admin.…/admin/x`) | `admin.…/x` | 302 | `legacyPortalTarget` |
| The other portal's prefix on a staff host | — | 404 | `legacyPortalTarget` |
| Google sign-in failure | `<portal login>?error=verification\|link_conflict\|terms\|staff_access` | backend redirect | section 5, §0 |
| `/admin/account`, `/booster/account` (no sub-page) | — | 404: no route, though accepted as `returnTo` (unsure) | section 5 |

---

## 4. 3D scenes

### 4.1 How the tier is chosen (`frontend/app/scenes/gate.ts`)

- **Static.** Used:
  - on the server and during hydration (the server snapshot is `static:0:0`, so the server HTML always shows the posters);
  - whenever any of these holds: reduced motion (`prefers-reduced-motion`, or `data-motion="reduce"` on `<html>`), the footer **"Animated scenes: Off"**, Save-Data, forced colours, no WebGL 2 (or a software rasterizer such as SwiftShader or llvmpipe), or `deviceMemory < 4`.
- **Minimal.** "Animated scenes: On" together with reduced motion gives the normal tier in a minimal-motion mode, not Static.
- **Light.** Used when the first-read width is under 1024, the pointer is coarse, or the device is a "small desktop": memory unknown or 4 GB or less, and fewer than 8 cores.
- **Full.** Used otherwise.
- **Downgrade.** A runtime downgrade (`downgradeTo`) caps the tier for the rest of the session (sessionStorage `playora.scenes.cap`). Width is read once per document, so resizing never changes the tier.
- **Footer control.** `ScenePreferenceControl` (`app/scenes/preference.tsx`) is a segmented control labelled **"Animated scenes"** with Auto, On and Off. Auto follows the device. The value is stored in localStorage `playora.scenes`. The control is storefront-only and renders only after hydration, never in the server HTML.
- **The stage** (`app/scenes/stage.tsx`):
  - The poster is always in the DOM (aria-hidden) under the canvas. The live scene loads after `load` and an idle callback, once the stage is within one viewport, and only at or above the stage's `minWidth`.
  - Scene modules by kind:
    - `hero`, `hub` → `scene-portal`
    - `story` → `scene-story`
    - `ascent`, `preview`, `package` → `scene-ascent`
    - `item` → `scene-item`
    - `moment` → `scene-moment`
  - **Controls.** "Skip animation" shows only while a moment plays. "Pause scene" / "Play scene" shows only when the host reports `ambient` (unsure: no scene module declares ambient, so it looks unreachable).
  - **Dialogs.** Stages fade out while a dialog is open.
- **Posters** (`app/scenes/poster.tsx`): `hero-mlbb`, `hub-mlbb`, `story-{boost,shop,accounts,news,climb,buying}`, `chapter-*`, `item-crystals-{1,3,5,7}` and the `moment-*` set. They exist only for Mobile Legends; other games show their key-art `Aperture`, or the CSS stills on boost pages.

### 4.2 Pages with a scene (storefront only)

Every row has both a live tier (Full or Light) and a Static poster tier. Reviewers should see both.

| Route | Stage kind → scene | When it renders | Static poster | Notes |
|---|---|---|---|---|
| `/` hero | `hero` → scene-portal (`app/home/page.tsx`) | hero artwork on and the lead game has art; `minWidth` 768 | `hero-mlbb` (or the game's key art) | below 768 the poster only |
| `/` story | `story` → scene-story (`app/home/story.tsx`) | `minWidth` 1024; live scene on Full only (Light gets the posters) | `story-*` / `chapter-*` keyframe posters; Climb chapter only when Boosting is active on `mobile-legends` | scroll-driven chapters |
| `/games/:slug` (hub view only, no service selected) | `hub` → scene-portal (`app/catalog/game-shell.tsx`) | game has art; `minWidth` 768; service cards drive the portal view on hover/focus | `hub-mlbb`; phones keep the game's own key art | not on any sub-page |
| `/games/:slug/boosting/:service` | `ascent` → scene-ascent via `AscentStageSlot` (`catalog/rank-goal-fields.tsx` RankGoalPair on the Goal step; `catalog/dynamic-form.tsx` strip on the Details step, a strip below 1024) | rank fields present; no scene is built for non-MLBB games | CSS `RankStage` of the chosen climb | the "Climb"/rank stage the owner flagged |
| `/games/:slug/packages/:pack` | `package` → scene-ascent (`catalog/public.tsx` PackageDetails, mode `fixed`) | the current variant has a climb (preset answers) | `PackageVisual` (rank pair); a line under it repeats the endpoints in text | frames once, then still |
| `/games/:slug/shop/:id` | `item` → scene-item (`scenes/item-stage.tsx` via `shop/detail-intro.tsx`) | the product has no art of its own (shared game art or invalid) and its title amount is in "Diamonds"; tier 1 (<100), 3 (<500), 5 (<2000), 7 | `item-crystals-1/3/5/7` | inspectable (drag/keys) |
| `/orders/:id/:section?` (customer only) | `moment` → scene-moment (`orders/moment-slot.tsx` → `moment-wiring.tsx` → `scenes/moment-region.tsx`) | `request`, `payment` or `completed`, gated on server-confirmed state by `scenes/moment-state.ts` (section 10) | `moment-request`, `moment-payment-*`, `moment-completed-*` (wide 21:9 / narrow 16:9 crops) | short, skippable; never on admin |

`/games/:slug/boosting` has no live scene. It shows a CSS `RankStage` still, and from 1024 a sticky "Climb preview" aside that follows package hover and focus.

---

## 5. Identity, sign-in, account views and global UI (all apps)

Scope: all three apps (storefront `app/root.tsx`, admin `admin-app/root.tsx`, booster `booster-app/root.tsx`).
Source read: `app/identity/*.tsx|ts`, `app/account/*`, `app/experience/{customer-shell,surface,navigation(.server)}.ts(x)`, `app/admin/shell.tsx`, `app/admin/modules.ts`, `app/ui/{site-chrome,error-page,route-focus,loading}.tsx`, `app/ui/primitives/toast.tsx`, `app/scenes/preference.tsx`, `app/wallet/{balance,overview-wallet}.tsx`, `app/routes/{login,portal,not-found,workspace,browse}.tsx`, `server.mjs` (host routing).

Every state bullet below is tagged `[state]` so the count at the end is reproducible (`grep -c "\[state\]"`).

### 0. URL model (read first)

- Components use **canonical paths** (`/admin/...`, `/booster/...`). `canonicalPath()` / `portalDestination()` in `app/portal/routing.ts` map them to the public host: admin `https://admin.playoragames.com/<path without /admin>`, booster `https://pro.playoragames.com/<path without /booster>`, customer `https://playoragames.com/<path>`. So canonical `/admin/login` is public `admin.playoragames.com/login`; `/booster/account/security` is `pro.playoragames.com/account/security`.
- The storefront `routes.ts` also mounts `/booster/login` and `/booster/account/*`. In production with portal origins configured, `server.mjs` → `legacyPortalTarget()` redirects `/booster/*` or `/admin/*` on the customer host to the staff host (GET/HEAD; other methods get 405 "Open the new portal address"). The storefront copies are for path-mode development. The exact mapping (302 to the staff host with the prefix removed and only safe query keys kept; 409 for `.data` or encoded paths; 404 for the other portal's prefix on a staff host) is in section 1.
- Auth API paths: code calls `/auth/<action>`. `portalAPIPath()` rewrites them to **`/api/v1/auth/portals/{customer|admin|booster}/<action>`**. Shared identity endpoints (`/me`, `/me/profile`, `/me/sessions`, `/me/google/unlink`, `/me/notifications*`, `/media*`, `/conversations*`) keep their path and get the header `X-Playora-Portal: <portal>` (`portalHeaders()`). All mutations are POST with `X-CSRF-Token` from a fresh session read (`post()` reads `/auth/session` first).
- Google callback (backend `finishGoogle`): on failure it redirects to `<portal login>?error=verification|link_conflict|terms|staff_access`; on success it redirects to the portal home (`/account`, `/admin`, `/booster`). The front end then resolves the saved return path (see `SignInReturn`).

### 1. Identity route blocks

All routes below render `Identity` (`app/identity/identity.tsx`) through `app/routes/login.tsx` (sign-in) or `app/routes/portal.tsx` (account views). `Identity` → `PortalIdentity` keyed by portal. The visible `<h1>` is `PageHeader title` (eyebrow empty). Document title is `` `${title} — PLAYORA` ``.

Frames (`IdentityFrame` context):
- storefront + booster app: `app/routes/workspace.tsx` → `Surface kind="workspace"` → `CustomerShell` (`app/experience/customer-shell.tsx`).
- admin app: `admin-app/root.tsx` → `AdminShell` (`app/admin/shell.tsx`).

#### `/login` — Customer sign-in
- Example: `https://playoragames.com/login`, `https://playoragames.com/login?returnTo=%2Forders%2Fabc`
- Module: `app/routes/login.tsx` → `Identity title="Sign in" view="overview" capability="account"`; layout `SignInLayout` (`identity/sign-in-layout.tsx`), entry forms in `identity.tsx` (`AuthEntryProgress`, `Google`, `EmailForm`), `EmailRecoveryDialog`, `Security`, `RecoveryResult`, `SignInReturn` (`account/return-path.tsx`).
- Access: public. Frame `CustomerShell` in entry mode (`customer-entry account-entry`, no rail). Storefront `SiteHeader` shown; `SiteFooter` hidden (`isLoginPage`); floating `CustomerActivity` not mounted (`pathname === "/login"`).
- Page: h1 replaced by **"Sign in to PLAYORA"** (document title "Sign in to PLAYORA — PLAYORA"). Gate artwork aperture (`/artwork/sign-in-gate-carved-1672.jpg`, only ≥ 1024 px; below that a 1×1 GIF), beside a "ledger" panel opening with the PLAYORA symbol + "PLAYORA".
- States: see §2 "Sign-in flow" (customer column) and §3 generic states.
- Dialogs: "Lost access to your email?" → `EmailRecoveryDialog` ("Recover your account"); MFA setup dialog / recovery-codes dialog (only if the identity has MFA pending/enrolment); `ActionVerificationDialog` not used on sign-in.
- 3D: none (still aperture art; component comment says "nothing loops").
- API: GET `/api/v1/auth/portals/customer/session`; POST `.../email/request` (purpose `login` or `recovery`), `.../email/verify`, `.../google/start`, `.../mfa/verify`, `.../mfa/enroll`, `.../logout`.

#### `/admin/login` — Admin sign-in (admin app; `admin?/login`)
- Example: `https://admin.playoragames.com/login` (canonical `/admin/login`)
- Module: `app/routes/login.tsx` (id `admin-login`) → `Identity capability="admin"`; frame `AdminShell` in **unauthorized/entry** mode (`admin-entry`: top bar with `BrandLogo` link to `/admin` and "Visit storefront ↗").
- Access: public; then invited admin/owner identities only.
- Page: h1 **"Sign in to PLAYORA Admin"**; panel mark "PLAYORA Admin"; steps list; footer link "Visit the PLAYORA website ↗". No `SiteHeader` in admin app; `SiteFooter` hidden on login.
- States: §2 (staff column) + §3.
- Dialogs: as customer, plus first-sign-in authenticator enrolment dialog and recovery-codes dialog.
- 3D: none.
- API: same set under `/api/v1/auth/portals/admin/...`.

#### `/booster/login` — Booster ("Pro") sign-in (booster app `booster?/login`; also storefront `booster/login` id `booster-login`)
- Example: `https://pro.playoragames.com/login` (canonical `/booster/login`)
- Module: `app/routes/login.tsx` → `Identity capability="booster"`; frame `CustomerShell` (data-workspace `booster`, entry mode).
- Access: public; then invited booster identities only.
- Page: h1 **"Sign in to PLAYORA Pro"**; panel mark "PLAYORA Pro"; `SiteHeader` renders `BoosterHeader entry` (logo link to `/booster`, label "Booster workspace", no wallet/bell/avatar slots); footer hidden.
- States: §2 (staff column) + §3.
- Dialogs: as admin.
- 3D: none.
- API: `/api/v1/auth/portals/booster/...`.

#### `/account` — Customer overview (route id `account`)
- Example: `https://playoragames.com/account`
- Module: `app/routes/portal.tsx` → `view="overview"`, title "Your account", `capability="account"` → `AccountOverview` (`app/account/overview.tsx`) + `OverviewWallet` (`app/wallet/overview-wallet.tsx`).
- Access: signed-in customer (MFA complete); else redirect to `/login?returnTo=%2Faccount`.
- Page: h1 **"Your account"**. Workspace rail/tabs/bottom bar (`AccountNavigation`), header wallet chip, bell, avatar.
- States: §3 generic + §5.1 overview content states.
- Dialogs: wallet Top up / Withdraw panels via `WalletActions` (opened by `?action=topup|withdraw`; owned by the wallet inventory part). (unsure: exact dialog/panel form of `WalletActions` — not read in depth.)
- 3D: none.
- API: GET `/me/overview`, `/wallet/balance`, `/wallet` (settings: min withdrawal), `/submissions?after=&state=`; plus header reads (§7).

#### `/account/settings` · `/booster/account/settings` · `/admin/account/settings` — Profile (`view="profile"`)
- Example: `https://playoragames.com/account/settings`, `https://pro.playoragames.com/account/settings`, `https://admin.playoragames.com/account/settings`
- Module: `portal.tsx` → `Account section="profile"` (`identity.tsx`).
- Access: customer / booster / admin+owner identity of that portal.
- Page: h1 customer **"Settings"**; booster and admin **"Your profile"**.
- States: §3 + §5.2 settings sub-nav + §5.3 profile.
- Dialogs: `ActionVerificationDialog` only if the server answers `recent_auth_required` (unsure whether `/me/profile` ever requires it).
- 3D: none.
- API: POST `/me/profile` (`display_name`, `staff_alias`, `notify_updates`) with `X-Playora-Portal`; session re-read.

#### `/account/security` · `/booster/account/security` · `/admin/account/security` — Account security (`view="security"`)
- Example: `https://playoragames.com/account/security?returnTo=%2Faccount%2Fwallet`
- Module: `Account section="security"` → `VerificationReturn`, `Security` (showRecoveryTools=false), `SessionList` (customer, inside a disclosure), `EmailForm purpose="email_change"`, `Google purpose="link"`, "Disconnect Google" form.
- Access: portal identity.
- Page: h1 **"Account security"** (all portals).
- States: §3 + §5.4.
- Dialogs: MFA setup dialog (`MFADialog`), recovery-codes dialog (`RecoveryResult`), `ActionVerificationDialog` (enrol/disable MFA, email change, Google link/unlink, session revoke).
- 3D: none.
- API: POST `/auth/portals/{p}/mfa/enroll`, `.../mfa/verify`, `.../mfa/disable` (customer only), `.../email/request` (`email_change`), `.../email/verify`, `.../google/start` (`link`), `.../sessions/revoke`; POST `/me/google/unlink`; GET `/me/sessions` (customer disclosure).

#### `/account/sessions` · `/booster/account/sessions` · `/admin/account/sessions` — Sessions (`view="sessions"`)
- Example: `https://admin.playoragames.com/account/sessions`
- Module: `Account section="sessions"` → `SessionList`.
- Page: h1 **"Your sessions"**.
- States: §3 + §5.5.
- Dialogs: `ActionVerificationDialog` ("revoke the selected sessions").
- 3D: none.
- API: GET `/me/sessions`; POST `/auth/portals/{p}/sessions/revoke` (`{id, all:false}` or `{id:"", all:true}`).

#### `/account/recovery` · `/booster/account/recovery` · `/admin/account/recovery` — Recovery codes (`view="recovery"`)
- Example: `https://pro.playoragames.com/account/recovery`
- Module: `Account section="recovery"` → `RecoveryCodes`, `RecoveryResult`.
- Page: h1 **"Recovery codes"**.
- States: §3 + §5.6.
- Dialogs: recovery-codes dialog; `ActionVerificationDialog` ("replace your recovery codes").
- 3D: none.
- API: POST `/auth/portals/{p}/mfa/recovery-codes`.

#### `/account/preferences` · `/booster/account/preferences` · `/admin/account/preferences` — Preferences (`view="preferences"`)
- Example: `https://playoragames.com/account/preferences`
- Module: `Account section="preferences"` → `DisplayPreferences` (`identity/display-preferences.tsx`) + "Email preferences" `Form`.
- Page: h1 **"Your preferences"**.
- States: §3 + §5.7.
- 3D: none.
- API: POST `/me/profile` (only `notify_updates` changes).

Not routes (for reviewers' clarity):
- `/booster` is `routes/booster-home.tsx` → `Identity title="Today" capability="booster"` with children (section 11). The `pathname === "/booster"` branch in `portal.tsx` ("Booster portal") and the `booster-start` "Your work, in focus." block in `identity.tsx` are unreachable through current routes (unsure: possibly dead code).
- `/admin/account` and `/booster/account` (no sub-page) have no route even though `portalReturn()` accepts them as return paths → they would 404.
- `/admin` is the admin dashboard (`routes/admin.tsx`), not an identity view.

### 2. Sign-in flow per portal

Shared structure on any login page, `PortalIdentity` with `entry === true`:

1. Steps list `ol.portal-sign-in-steps` ("Sign-in steps"): **staff always**, customer **only while MFA is pending**. Items "1 · Verify email or Google" (`aria-current="step"` until a user exists) and "2 · Verify authenticator" (`aria-current` while `mfa_required`).
2. Google error banner from `?error=` (`<p role="alert">`).
3. Session states (loading / failure / signed-out forms / signed-in step).

#### 2.1 Signed-out entry (before verification)
- [state] **Intro line** — customer: "Sign in or create your account"; staff: "Use your invited admin account. Email or Google verification is followed by your authenticator." (booster: "invited booster account").
- [state] **Google available** — `Google purpose="login"` card, h2/button **"Continue with Google"** with Google glyph (`/brand/google-signin.png`).
- [state] **Google unavailable** (`session.google_enabled` false) — text "Google sign-in is currently unavailable. Continue with email."
- [state] **Email request form** — `EmailForm purpose="login"`: h2 "Continue with email"; field "Email address" (customer) / "Work email address" (staff); button "Send verification code". Both cards in `div.identity-grid`.
- [state] **Consent checkbox** — rendered by `AuthEntryProgress requireConsent` **after/below both forms** (not inside either card): "I accept the account terms." (link `/terms`, new tab). It is shared by Google and email.
- [state] **Consent missing on submit** — submitting either form unticked: focus + scroll to checkbox, `aria-invalid`, error "Accept the account terms to continue." (no request sent).
- [state] **Entry busy** — one shared lock: while either form submits, both fieldsets and the checkbox disable; button shows its busy state.
- [state] **Staff "Need access to this workspace?"** disclosure (staff only): "Ask the owner to add your email through Team → Staff access / Boosters, selecting the Admin / Booster workspace. An account in another workspace does not give access here."
- [state] **Website link** (staff only) — "Visit the PLAYORA website ↗".
- [state] **Native validation** — empty/invalid email → "Check the highlighted fields." + `ValidationSummary` + field focus.
- [state] **Request error: `staff_access_required`** (staff) — "Staff access is not available for this email in this workspace. Ask the owner to add or restore your account here. No verification code was sent."
- [state] **Request error: `rate_limited` / HTTP 429** — "Too many attempts. Wait a few minutes before trying again." or with `Retry-After`: "Too many attempts. Try again after {time}."; button becomes "Wait before trying again" (disabled) with timer "Try again in m:ss."; cooldown is shared between Google and email.
- [state] **Request error: `terms_required`** — "Accept the current account terms to continue."
- [state] **Request error: connection** — "We couldn't reach PLAYORA. Check your connection and try again. Your text is still here."
- [state] **Request error: unknown code** — "That didn't go through. Try again. If it happens again, send support this code: {code}." (or `http_<status>`).
- [state] **Post-send cooldown on request form** — "Request another code in m:ss." while `retry_after_seconds` runs (form disabled).
- [state] **Google start** — success → `window.location.assign` to `https://accounts.google.com/...`; any other origin throws "Unexpected provider" → shown as "The service is unavailable. Please try again."; return path saved in `sessionStorage` (`playora.google-return.<portal>`, 10 min).
- [state] **Google return error `?error=verification`** — "Google sign-in didn’t finish. Try again or use email."
- [state] **Google return error `?error=staff_access`** — "Admin access is not available for this Google account. Ask the owner to add or restore your account in this workspace." (booster: "Booster access …"; customer would also say "Admin access" — unsure, backend likely never sends it for customers).
- [state] **Google return error `?error=link_conflict`** — "Sign in to your existing account with email, then link Google from account security."
- [state] **Google return error `?error=terms`** — "Accept the current account terms before continuing with Google."

#### 2.2 Email code step (`EmailForm` with a `challenge`)
- [state] **Code entry** — h2 "Check your inbox"; "If eligible, a code is on its way to {email}."; field "Email verification code" (6 digits, numeric); button "Verify email code"; timer "Code expires in m:ss."; focus moves to the code input.
- [state] **Code expired** — "This code has expired. Request a new code below."; submit disabled.
- [state] **Invalid code** (`invalid_verification`) — "That code didn’t work. Codes expire and work only once, so use a new one." (400 → inline on field).
- [state] **Resend cooldown** — button "Resend code in m:ss" (disabled) → "Resend code".
- [state] **Resent** — "New code requested. Use the newest email."
- [state] **Resend error** — alert with error text (+ `VerificationLink`); on `staff_access_required` the step resets to the request form and the alert shows above it.
- [state] **Helper rows** — "Not there? Check spam." and text button "Change email address" (returns to request form, keeping the typed address).
- [state] **Verified** — "Email verified." then session refresh.

#### 2.3 Authenticator step (session `mfa_required`)
Shown on the login page (other pages redirect here with `returnTo`).
- [state] **Signed-in-but-pending header** — compact "Sign out" form + status "Enter your authenticator code to finish signing in."
- [state] **Verify authenticator** (identity has MFA) — h2 "Verify authenticator" (focused); field **"Authenticator or recovery code"** (max 26 chars, accepts a recovery code); button "Verify authenticator". Errors use the generic Form error (`invalid_verification`, `rate_limited`, connection).
- [state] **"Can’t use your authenticator?"** disclosure — use an unused recovery code; customer: support review via account terms / earlier PLAYORA email; staff: "contact your PLAYORA administrator through your established staff contact channel…"; "Email verification alone cannot remove the authenticator requirement."
- [state] **First staff sign-in, no authenticator yet** — (`mfa_required` with `mfa_enabled` false) only the "Set up authenticator" form is shown → enrolment dialog (§2.4). (unsure: relies on the backend setting `mfa_required` for un-enrolled staff; the "Authenticator security" heading is hidden while pending.)
- MFA is required at **every staff sign-in** (copy "Required at every sign-in."); customers only when they enrolled.

#### 2.4 Authenticator enrolment (`Security` → `MFADialog` + `MFASetup`)
- [state] **Start setup** — card "Set up authenticator" (button label = title); disabled while a setup is open/expired/starting.
- [state] **Setup dialog** — modal "Set up your authenticator": lead "Scan this code with your authenticator app, then enter its six-digit code."; backend PNG QR (240 px, alt "Authenticator setup QR code for your PLAYORA account"); issuer/account line ("PLAYORA Customer|Admin|Booster" + email); "Setup expires after 10 minutes."; compact form "Enable authenticator" with field "Six-digit authenticator code" (busy "Verifying…"); "Cancel setup" text button; close icon "Close". Focus goes to the dialog title.
- [state] **Manual key disclosure** — "Can’t scan? Show setup key" ⇄ "Hide setup key": "Choose Time based (6 digits, 30 seconds).", key in `<code>`, "Copy setup key" (`PrivateCopy`: "Copied." / "Couldn’t copy. Select the setup key and copy it."). Key is only in the DOM while open.
- [state] **QR image failed** — "The QR code couldn’t be displayed. Use the setup key instead."
- [state] **Wrong code** — error inline on the code field (`failureField="code"`).
- [state] **Verifying lock** — Escape/close/cancel ignored while verifying.
- [state] **Setup expired** (10-minute timer) — dialog title "Setup expired": "Your setup code expired. Start setup again to get a new QR code." + compact "Start setup again" (busy "Preparing…") or "Verifying your code…".
- [state] **Invalid enrolment payload** — `parseMFAEnrollment` throws "Invalid authenticator setup response" → generic message "The service is unavailable. Please try again." in the start form. (inferred from `errorMessage` for non-API errors.)
- Leaving the page (`pagehide`) clears the setup.

#### 2.5 Recovery codes result (`RecoveryResult`, after enrolment or replacement)
- [state] **Reminder strip** (stays on the page) — "Your recovery codes are available only on this page. Save them before leaving." + button "Save recovery codes" (reopens dialog).
- [state] **Codes dialog** — "Save your recovery codes"; "Each code works once, after email or Google verification…"; mono list; "Copy codes"; "Download .txt" (file `playora-recovery-codes.txt`); checkbox "I saved my recovery codes"; button "Done"; close "Close recovery codes for now" (temporary close).
- [state] **Done without tick** — error "Tick the box once your codes are saved somewhere safe." and focus to checkbox.
- [state] **Acknowledged** — codes erased, focus to page h1.
- [state] **Sign-in waiting on codes** — login page status "Save your recovery codes to finish signing in."; `SignInReturn` waits until codes are acknowledged.

#### 2.6 Account recovery request ("Lost access to your email?", `EmailRecoveryDialog`)
Present on all three login pages, below the entry forms.
- [state] **Trigger** — text button "Lost access to your email?" (`aria-haspopup="dialog"`).
- [state] **Dialog open** — "Recover your account" with close "Close ×" (label "Close account recovery"); initial focus first field. Form h2 "Request account recovery"; "An owner reviews every recovery request." + customer "Your authenticator stays required if you set one up." / staff "Your authenticator stays required."; fields "Current account email" and "New email address"; button "Send recovery verification code". No consent checkbox here.
- [state] **Recovery code step** — same §2.2 code UI for the new address.
- [state] **Recovery submitted** — "Email verified. An owner will review your request; no access has been granted yet."
- [state] **Close** — returns focus to the trigger. Errors as §2.1.

#### 2.7 After verification
- [state] **Opening workspace** — login status "Opening your workspace…" then `SignInReturn` navigates (replace) to `returnTo` (validated by `portalReturn()` allow-list), else the saved Google return, else portal home (`/account`, `/admin`, `/booster`). Unsafe/unknown `returnTo` values are silently dropped.
- [state] **Already signed in, visiting login** — same redirect.
- [state] **Signed in to login page but wrong capability** — alert "You do not have access to this portal." (e.g. identity lacks `admin`/`booster`/`account`) with the compact "Sign out" form above it.
- [state] **Portal mismatch** — session read whose `portal` differs → failure panel "Sign-in context changed. Refresh this portal before continuing."; schema refine also rejects a user from another workspace.

#### 2.8 Sign-out, expiry, deleted/suspended
- Sign-out controls: compact form "Sign out" in the workspace rail foot (`AccountNavigation`), in the admin avatar panel (`AdminShell` `signOut={navigation}`), on the login page while pending, and the avatar-menu item "Sign out" ("Signing out…", error alert) in `header-account.tsx`. All POST `/auth/portals/{p}/logout`, clear the Google return key, customers also clear the boost configuration draft; codes are wiped.
- [state] **Signed out on a protected page** → redirect (see §3).
- [state] **Session expired mid-use** — any 401/403 (except `recent_auth_required`) emits `boosterplus:session-changed`; `Identity` re-reads and, with no user, redirects to login with `returnTo`. API text for `sign_in_required`: "Your session ended. Sign in again."; `mfa_required` text: "Verify a fresh authenticator code before continuing." with link "Finish signing in to this workspace" (`VerificationLink`).
- [state] **Permission denied on an action** — `permission_denied`: "You do not have permission for this action." (inline on the form).
- Deleted / suspended account: `userSchema` carries `deleted` and `suspended`, but **no identity UI reads them** (unsure: the backend presumably refuses the session; no dedicated deleted/suspended screen found).
- Invitation acceptance: **no separate invitation screen or token route exists**; staff are "invited" by the owner adding the email, then sign in normally (copy "Use your invited … account").

### 3. Generic states of every `<Identity capability=…>` page

Applies to every identity-wrapped page in all three apps (account views here, and every customer/booster/admin page the other sections list). `capability` ∈ `account` (default), `admin`, `booster`, `owner` (only `routes/privacy-admin.tsx`), `self` (declared, unused).

- [state] **`identity-loading`** — session not yet read: h1 visible, then `<Loading label="Loading your workspace…" />` = branded loader (`.playora-loading`: orbit + PLAYORA symbol, visually-hidden label, `role="status"`). Frame receives `session=null`: `CustomerShell` shows entry layout (no rail), `AdminShell` shows the entry top bar (no rail/search/avatar).
- [state] **`identity-connection-error`** — session read failed: `PanelState kind="error"` titled "Connection unavailable" (description = error message) with `RetryButton` "Retry connection" / "Checking connection…".
- [state] **`identity-rate-limited`** — failed read with HTTP 429: title "Please wait before trying again"; retry button disabled until `Retry-After`.
- [state] **`identity-signed-out-redirect`** — session has no user **or** `mfa_required`: `<Navigate replace to="{portal login}?returnTo={current path+search}">` (falls back to portal home if the path is not on the allow-list). No inline sign-in form on content pages.
- [state] **`identity-forbidden`** — signed in, capability missing: `<p role="alert">You do not have access to this portal.</p>` under the h1; page action hidden; children not rendered. Main cases: admin (non-owner) on owner-only `/admin/privacy`; an identity lacking `account`/`booster`/`admin`.
- [state] **`identity-authorized`** — children rendered inside `AuthorizedIdentity` context; the optional `action` appears beside the h1.
- [state] **`identity-google-error-banner`** — any identity page with `?error=…` shows the Google message alert above content.
- [state] **`identity-recovery-codes-pending`** — whenever codes are in memory (after enrol/replace) the reminder strip + dialog of §2.5 sit at the top of `main`.
- Live re-checks: session re-read on window focus and on `boosterplus:session-changed` for the same portal; codes cleared on `pagehide` or user change.
- Admin app: same states but framed by `AdminShell` (authorized only when portal admin, user portal admin, MFA done, capability `admin`).

#### 3.1 Shared `Form` behaviour (every identity form above)
- [state] **Form busy** — fieldset disabled, button busy (custom `busyLabel` where set).
- [state] **Form success** — status message (e.g. "Profile saved.", "Check your inbox for the verification code.").
- [state] **Form error** — error `Feedback` focused (or the named `failureField`), plus `ValidationSummary` for server `issues`.
- [state] **Form cooldown** — "Wait before trying again" + timer "Try again in m:ss.".
- [state] **Fresh-verification link** — on `recent_auth_required` that escaped the dialog: button "Verify to continue here" / "Verification open…" (+ alert on failure); on `mfa_required`: link "Finish signing in to this workspace".
- Destructive forms (`variant="destructive"`) need a ticked `Confirmation` checkbox.

### 4. `ActionVerificationDialog` (protected actions)

Files: `identity/action-verification-dialog.tsx` (host, mounted once in each root), `action-verification-content.tsx` (lazy dialog), `action-verification.ts` (`verifyAction`, `actionLabel`), `api.ts` `post()` / `verifyCurrentAction()`. Mounted in all three roots. Triggered when a mutation returns 403 `recent_auth_required` (never for `/auth/mfa/verify`, `/auth/email/verify`, or email `reauth` requests; not while MFA is pending except enrolment), or when the user presses "Verify to continue here" for protected reads.

- [state] **Opening** — content module lazy-loads; if the route changed meanwhile the request is rejected silently.
- [state] **Dialog base** — title "Confirm it’s you"; close "Close"; body "To {action}, enter a verification code." where action comes from `actionLabel()` (e.g. "request this wallet withdrawal", "replace your recovery codes", "revoke the selected sessions", default "confirm your requested action"); footer "Your draft stays on this page. Never share a code with support." + "Cancel and keep editing". Tab is trapped.
- [state] **Method choice** (identity has an authenticator) — radios "Authenticator" / "Email code" (fieldset disabled while busy). Without an authenticator only email is offered.
- [state] **Authenticator code** — field "Six-digit authenticator code", button "Verify and continue". (A recovery code is not accepted here: 6-digit check.)
- [state] **Email, before sending** — "We’ll send a code to **{email}**", button "Send email code" / "Requesting code…" / "Request code in Ns".
- [state] **Email, code sent** — "Sent to **{email}**", field "Email verification code", status "Code requested. Check your spam folder if it hasn’t arrived.", timer "Code expires in m:ss.", "Resend code" / "Resend code in Ns".
- [state] **Email code expired** — "Code expired. Request a new one below."; submit disabled.
- [state] **Malformed code** — "Enter the six-digit code to continue." (client-side, no request).
- [state] **API error** — alert with icon (e.g. "That code didn’t work…", rate limit), submit "Try again in Ns" when a retry time is known.
- [state] **Verifying** — "Verifying…".
- [state] **Verified** — dialog closes, the original mutation is retried once; focus not restored.
- [state] **Cancelled** — Escape, close, "Cancel and keep editing": caller shows "Verification was cancelled. Your action was not submitted; your changes are still here." (`verification_cancelled`); for protected reads "Verification cancelled. You can continue when you’re ready."
- [state] **Auto-cancelled** — route change, same-portal session change, or `pagehide`; identity changed during verify → "Your sign-in or page changed. Review the action again." / "Your sign-in changed. Review this page again."
- [state] **Reveal resume blocked** — "You’re verified. Select Reveal again to see this information." (when `canResume()` is false).
- [state] **Unavailable / already open** — second request while one is pending is rejected (no queued dialogs) → shows as the cancelled message.

API: POST `/auth/portals/{p}/mfa/verify` `{code}` or `/auth/portals/{p}/email/request` `{email, purpose:"reauth"}` then `/email/verify` `{challenge_id, code}`; GET `/auth/portals/{p}/session` before and after.

### 5. Account view states

#### 5.1 Customer overview (`AccountOverview`, `/account`)
- [state] **Payment-review notice** — wallet `frozen`: "Spending and withdrawals are paused for a payment review." (top).
- [state] **Loading** — `LoadingCard`: "Loading your work…" + 3 placeholder rows.
- [state] **Work failed** — panel "Your orders and messages didn’t load" + `ErrorNotice` + button "Try again" / "Trying again…" (also retries a failed wallet); focus kept on main after success.
- [state] **"Needs you"** panel (attention orders and unread threads) — rows led by the action: "Pay for order {8-char id} · USD x" [Pay], "Review your quote" [Review quote], "Add the requested information" [Add information], "Review the latest update" [Review], shop resolution → `nextAction()` [Open order]; message rows "Reply to PLAYORA · {subject} · N unread" [Open messages]. Footer links "View all orders" · "Open all messages" when `more_attention` / `more_messages`.
- [state] **"In progress"** panel — up to 5 rows: game name, kind · next step · "Updated …", status pill tone (`action`/`working`/`done`/`closed`/`problem`), optional "N% reported" progress bar; link "All orders"; "More active orders are in your order list." when `more_active`.
- [state] **"Upcoming sessions"** panel — local time label, "Confirmed session" or "Proposed · awaiting confirmation" · game; "Showing the next five sessions. Open your orders for later bookings." when more.
- [state] **Empty** — "Start with a game" / "Orders and sessions you start will show up here." + per-live-game service buttons (Boosting/Shop/Accounts/News) from root navigation, or a single "Browse games" when no live games.
- [state] **Wallet card loaded** — "Your wallet" + "View wallet"; "Available cash" figure (zero style when 0); "{x} held for withdrawals" when held; "Spending credit" (always shown, even USD 0.00) + "Cannot be withdrawn".
- [state] **Wallet credit details** — disclosure "Credit details" with per-category "Up to USD x" (Shop/Accounts/Boosting) when credit > 0.
- [state] **Wallet loading** — "Loading balance…".
- [state] **Wallet failed** — "Balance unavailable" + "Refresh balance" / "Refreshing balance…" (only when the work card did not fail).
- [state] **Wallet actions** — Top up (secondary) and Withdraw (only when cash > minimum); captions "You can withdraw once your cash is above USD x." or "We couldn’t check the minimum withdrawal. You can withdraw from your wallet page."; frozen + withdrawable: "Withdrawals are paused for a payment review."
- [state] **Selling** panel — up to 5 sales (title, game · state label), link "All sales"; hidden when none.
- Always: help line "Questions about an order or a sale? Message PLAYORA" (→ `/support`). Re-reads `/me/overview` on focus/visibility.

#### 5.2 Settings sub-navigation (`Account`, all non-overview views)
- [state] **Settings nav** — `nav "Account settings"`: Profile · Security · Sessions · Recovery codes · Preferences, + customer "Privacy" (→ `/privacy`). NavLink current styling.
- [state] **Staff workspace note** — admin/booster: "Your admin|booster profile, sign-in methods, authenticator and sessions belong to this workspace only, even if you use the same email for another PLAYORA account."

#### 5.3 Profile
- [state] **Profile form** — h2 "Profile"; "Display name" (max 100, `autoComplete="nickname"`); staff only "Customer-facing staff alias" (max 80); button "Save profile".
- [state] **Profile facts** — "Email: {email} · Verified · Manage email and sign-in methods" (→ security); "Account reference" disclosure "Show reference" (user id).
- [state] **Profile saved** — "Profile saved."
- [state] **Profile validation/error** — server issues on fields (`ValidationSummary`), or generic error.

#### 5.4 Security
- [state] **Return-to-task banner** — with valid `?returnTo`: "Return to your task" link + "Review the current details before continuing."
- [state] **Authenticator intro** — h2 "Authenticator security"; customer "Adds a code from your authenticator app at sign-in." / staff "Required at every sign-in."
- [state] **MFA enabled** — "Authenticator enabled for this account."
- [state] **MFA not set up** — "Set up authenticator" → §2.4 → §2.5.
- [state] **Disable authenticator** (customer with MFA only) — destructive "Disable authenticator": "This signs out all your sessions." + checkbox "Disable my second factor". Staff cannot disable.
- [state] **Sessions access** — customer: disclosure "Active sessions and sign-out options" containing the full `SessionList` (§5.5); staff: links "Manage this workspace’s sessions · Manage recovery codes".
- [state] **Email change** — disclosure "Email and linked Google account" → `EmailForm email_change`: h2 "Change email", "New email address", "Send verification code" → code step (§2.2) → "Email changed. Sign in again with your new email address." (session ends).
- [state] **Link Google** — shown when Google enabled and not linked: "Link Google" (redirects to Google; returns to security, keeping `returnTo`).
- [state] **Disconnect Google** — when linked: "Your verified email remains available. All sessions will end." + checkbox "Disconnect Google and sign out".
- [state] **`identity_conflict`** — "This identity cannot be linked or changed. Sign in using your existing method first."

#### 5.5 Sessions (`SessionList`)
- [state] **Heading + note** — h2 "Active sessions"; staff note "These sessions belong only to your admin|booster account. Separate PLAYORA accounts have their own sessions."
- [state] **Loading** — secondary button "Loading sessions…" (disabled) → "Refresh sessions".
- [state] **Load failed** — `RegionError` "We couldn’t load your sessions." with retry.
- [state] **Wrong-portal data** — "Session information did not match this workspace. Refresh this page before trying again."
- [state] **Empty** — "No active sessions found. Refresh to check your sign-in."
- [state] **Session rows** — one card per session: h2 "This device" or "Other session"; "Last active {time} · Started {time} · Expires {time}" (no device/browser/location shown); button "Sign out this device" / "Sign out this session".
- [state] **Sign out everywhere** — destructive form, button "Sign out this account everywhere", checkbox "End every session for this {portal} account, including this device".

#### 5.6 Recovery
- [state] **No authenticator** — h2 "Recovery for this account"; "You haven’t set up an authenticator for this account, so there are no recovery codes yet." + button-link "Set up an authenticator".
- [state] **Authenticator on** — "Each recovery code replaces one authenticator check, once. Keep them private." + form "Replace recovery codes" ("Your old codes stop working and your other sessions are signed out." + checkbox "Replace my existing recovery codes") → §2.5 dialog.
- [state] **Lost both disclosure** — "Lost your authenticator and recovery codes?": customer "Contact PLAYORA support for an independent ownership review."; staff "Contact your PLAYORA administrator …"; "…Never send a setup key, password or recovery code."

#### 5.7 Preferences
- [state] **Language and times** — section only text: "Dates and times use your device’s time zone unless labeled UTC." (no control; no language switch).
- [state] **Email preferences** — checkbox "Email me order updates" + hint "Security emails are always sent."; customer link "Manage package alerts" (→ `/availability`); button "Save preferences"; success "Email preferences saved."
- (The "Animated scenes" preference lives in the storefront footer, not here.)

### 6. Workspace frames that wrap identity pages

#### 6.1 `CustomerShell` (`app/experience/customer-shell.tsx`) — storefront workspace layout + booster app
- Where: every route under `routes/workspace.tsx` (storefront: `/login`, `/account*`, `/orders*`, `/support*`, `/sell*`, `/notifications`, `/privacy`, `/favorites`, `/reviews*`, `/availability`, and all `/booster*`; booster app: all routes).
- [state] **Entry** (`customer-entry account-entry`) — not signed in/verified for the portal: page only, no rail.
- [state] **Customer signed in** (`customer-shell account-layout`, `data-workspace="customer"`) — page, then `AccountNavigation`, then `CustomerActivity workspace` (header actions).
- [state] **Booster signed in** (`data-workspace="booster"`) — page, `AccountNavigation` (booster items), `WorkspaceHeaderActions booster workspace`.
- In the workspace (`body:has(.account-layout)`) the storefront header hides primary nav and Menu button and always shows bell + avatar; below 480 px the logo becomes the symbol.

#### 6.2 `AccountNavigation` (`app/account/navigation.tsx`, items `nav-items.ts`)
- [state] **Unverified fallback** — only the action (Sign out) in `.account-entry-action`.
- [state] **Rail ≥ 1024** (240 px) / **top tabs 768–1023** / **fixed bottom bar < 768** (five items, labels always shown) — same list, CSS-switched.
- Customer primary: Overview (`/account`), Orders (count "waiting for you"), Messages (count "unread"), Wallet (`/account/wallet`), Selling (`/sell`). Booster primary: Home (`/booster`), Orders, Calendar, Earnings, Wallet (no counts).
- Rail foot (hidden below 1024): customer secondary — Saved items, Reviews, Availability alerts, Notifications, Settings, Security; booster secondary — Notifications, Profile, Security, Sessions, Recovery codes; plus other workspaces ("Booster workspace" if customer also has `booster`; "Administration" if `admin`); person name ("Your account" fallback) + Sign out.
- [state] **Nav counts** — pills from `publishWorkspaceCounts` (customer only): "3" / "5+"; aria-label "Orders, 3 waiting for you"; empty when none or overview read denied.
- Current item: longest prefix; `/account` and `/booster` are current only on themselves.

#### 6.3 `AdminShell` (`app/admin/shell.tsx`) — admin app frame for identity pages
- [state] **Unauthorized/entry** — `admin-entry`: top bar (logo → `/admin`, "Visit storefront ↗") + page. Used on login, loading, failure and redirects.
- [state] **Authorized** — header: "Menu" toggle (`list`/`x` icon; label hidden at width), logo + "Admin" (→ `/admin`), module search, avatar; sidebar rail "Staff modules"; body `data-density="compact"`.
- [state] **Rail groups** — Workspace (Overview, Orders, Messages, Calendar, Activity), People (Customers, Boosters, Staff), Catalog (Catalog editor, Coupons, Discounts), Commerce (Shop products, Shop deliveries, Suppliers, Accounts inventory, Wanted accounts, Submissions), Money (Finance, Refunds), Content (News, Site content, Media, Reviews), Operations (Reports, Jobs, Alerts, Privacy — **owner only**, hidden for administrators).
- [state] **Rail badges** — Discounts: "N" with label "N seller request(s) waiting" (`/admin/seller-discounts?state=pending`); Activity: unread notice count ("N unread", from `/me/notifications?after=`).
- [state] **Collapsed rail** — "Collapse sidebar" toggle (`aria-pressed`), stored in `playora.admin.sidebar` (local preference); icons only with `data-label`.
- [state] **Phone menu sheet (< 768)** — Menu opens sidebar as modal sheet: focus to current module, rest inert, Escape closes, focus returns to Menu; closes on navigation.
- [state] **Module search** — `role="search"`, field "Find a module", shortcut hint "Ctrl K" / "⌘ K"; results list "Matching modules" with arrow-key movement; empty "No matching module. Clear the search to see all tools."; below 768 a search icon button opens it in a row.
- [state] **Avatar panel** — name + "{Owner|Administrator} · MFA verified"; links Profile, Security, Sessions, Recovery codes, Preferences, "View storefront" (opens storefront); the compact "Sign out" form.
- [state] **Breadcrumbs** — from depth 3 (identity pages: "Admin › Account › {title}"); phones show only "← Parent".
- [state] **Editor lock note (< 768)** — on editor paths "Use a larger screen for editing." (not on identity pages).

### 7. Global UI

#### 7.1 `SiteHeader` (`app/ui/site-chrome.tsx`)
- Where: storefront root (all storefront routes, with `games` from root loader) and booster app root (no `games`). **Not in the admin app** (admin uses `AdminShell` header). On `/booster*` paths it renders `BoosterHeader`.
- [state] **Customer header** — logo (→ `/`, "PLAYORA home"); nav "Main navigation": Games, then service links Boosting · Shop · Accounts · News (each only if some live game offers it); actions: Help (icon + tooltip "Help", Escape dismisses), wallet slot, activity slot, "Sign in", Menu button.
- [state] **Games popover** — only when navigation data exists: "Available games" rows (thumb + name + per-game service links) and "More games coming: …" + "All games →". Without data, "Games" is a plain link to `/games`.
- [state] **Service link direct** — one live game (or inside a game offering it) → straight link; `aria-current="page"` on that section.
- [state] **Service "for which game?" popover** — two or more live games and not inside one: button with caret opens dialog "{Service} for which game?" listing games; remembers last pick in `sessionStorage` (`playora:service-game`) and focuses it next time.
- [state] **No navigation data** (catalog read failed/slow > 1.5 s, `loadNavigation` returns null) — only "Games" link (to `/games`); no service links in header or footer.
- [state] **Signed-out actions** — "Sign in" (≥ 768), "Help" (≥ 768); below 768 both live in the Menu sheet; phones show logo · wallet · Menu; < 480 Menu is icon only.
- [state] **Signed-in actions** — slots filled (wallet chip, bell, avatar); CSS hides "Sign in" and the menu's "Sign in" row, shows "Your account" row.
- [state] **Mobile Menu sheet** (`#site-menu`, popover + modal behaviour) — "Menu" title, close "Close menu"; rows: live games (thumbs), service links, "All games", "Help", "Sign in" or "Your account"; background inert, scroll locked, focus contained, closes at ≥ 1024.
- [state] **Workspace header variant** — in `account-layout` pages primary nav + Menu hidden; bell + avatar always shown.
- [state] **Booster header** (`data-portal-header="booster"`) — logo → `/booster` ("PLAYORA booster workspace"), label "Booster workspace" (hidden < 480), wallet/activity slots; **entry variant** on `/booster/login` with no slots. No nav, no search, no Help.
- Search: **no site/catalog search in storefront or booster headers.** Only the admin module finder exists (§6.3); other `type="search"` inputs are inside specific components (catalog choice input, discount target picker).

#### 7.2 Header account actions (`account/activity.tsx`, `activity-panel.tsx`, `header-account.tsx`, `wallet/balance.tsx`)
- Where: storefront pages outside the workspace via root `<CustomerActivity />` (not on `/login`, not on booster portal); inside the workspace via `CustomerShell`. Booster via `WorkspaceHeaderActions booster`. Rendered into `#customer-wallet-slot` / `#customer-activity-slot` with portals. **This is not a floating launcher**: the "activity" component is the header wallet chip + bell + avatar menu. No floating activity button was found anywhere.
- [state] **Hidden** — not signed in, MFA pending, wrong portal, missing capability, on `/login`, or right after a same-portal session-change until the window regains focus (`blocked`).
- [state] **Wallet chip loading** — wallet icon + "Loading balance…" (label "Open wallet. Loading balance").
- [state] **Wallet chip failed** — "Balance unavailable" (label "Open wallet. Balance unavailable").
- [state] **Wallet chip customer** — "USD x cash · USD y credit" (credit always, including USD 0.00); below 1024 the compact total only.
- [state] **Wallet chip booster** — cash only, credit appended only when non-zero.
- [state] **Wallet popover** — dialog "Wallet balance": Cash; Credit "Can’t be withdrawn" (if shown); "Held for withdrawals" (if non-zero); frozen note "Spending and withdrawals are paused for a payment review."; customer buttons "Top up" (primary, → `/account/wallet?action=topup`) + "Open wallet" (quiet); booster only "Open wallet" (primary).
- [state] **Bell** — link to `/notifications` or `/booster/notifications`; label "Notifications" or "Notifications, N unread"; count pill "N" / "N+" (first page only; silent on failure); refreshes every 2 min and on `playora:activity-read`.
- [state] **Avatar menu** — trigger "Account menu" with initial (or user icon); popover `role="menu"` with name ("Your account" / "Booster account" fallback); outside the workspace: primary + secondary items; inside: secondary only; extra "Booster workspace" / "Administration"; divider; "Sign out" ("Signing out…", error alert). Arrow/Home/End/letter keys.
- API: GET `/api/v1/auth/portals/customer/session` (root reader, every 60 s + focus/online), `/wallet/balance` or `/booster/wallet/balance` (60 s, focus, visibility, `walletChanged` event), `/me/notifications?after=` (2 min), `/me/overview` (customer counts, 30 s + visibility/online); POST `/auth/portals/{p}/logout`.

#### 7.3 `SiteFooter`
- Where: all three roots. Hidden on `/login`, `/admin/login`, `/booster/login`.
- [state] **Storefront footer** — brand + "Boosting, accounts and in-game top-ups."; groups (plain lists ≥ 768, disclosure toggles on phones): **Services** (All games + live service links), **Help** (Contact and support, How PLAYORA works, Your messages, `support@playoragames.com` mailto, Discord / WhatsApp / Instagram — external, "(opens in a new tab)"), **Policies** (Terms & policies, Your data & privacy), **PLAYORA** (Sell your account, Your account, + "Animated scenes" control); bar: payments "NOWPayments · USDT · BNB Smart Chain" (text, no logos) + "Operated by the PLAYORA team."
- [state] **Footer group collapsed / expanded (phones)** — `footer-toggle` with caret, `aria-expanded`.
- [state] **"Animated scenes" control** (`ScenePreferenceControl`, storefront root only) — segmented control Auto / On / Off (stored in `localStorage`); **absent during SSR and first render**, then shown client-side (`scenesEnabled()` = has `window`). Not in admin or booster footers.
- [state] **Admin footer** (`StaffFooter`, any `/admin*` path) — "PLAYORA administration" + links "Messages" (`/admin/support`), "Site content" (`/admin/content`).
- [state] **Booster footer** (`BoosterFooter`, any `/booster*` path) — "PLAYORA booster workspace" + "Assignment conversations" (`/booster/orders`), "Terms & policies".
- Header/footer game destinations come from `experience/navigation.server.ts` `loadNavigation()` → `loadCatalog` (GET `/api/v1/games?after=`), 1.5 s timeout, null on failure; not loaded for the booster portal; admin root never loads it.

#### 7.4 Error pages (`app/ui/error-page.tsx`, `app/routes/not-found.tsx`)
- Where: root `ErrorBoundary` of all three apps (admin passes `admin`), and the `*` route (`not-found.tsx`, loader returns 404; `admin` flag when path starts `/admin`). Storefront error pages keep header/footer; admin 404 has no `AdminShell` (only the staff footer); booster pages show booster header/footer.
- Layout: aperture with failed-art O, mark "404" or "Error {status}" (hidden offline), h1, `role="status"` description, one primary action + quiet link. Staff variants add "Admin workspace" / "Booster workspace" label above.
- [state] **404** — "We can’t find that page" / "It may have moved, or the link may be wrong."; primary customer "Go to homepage" + "All games"; staff "Return to Administration" / "Return to Booster workspace" (no secondary).
- [state] **401** — "Sign in to continue" / "Your session may have ended."; primary "Sign in · {My account|Administration|Booster workspace}" (links to `/account`, `/admin`, `/booster`).
- [state] **403** — "This page isn’t available to you" / "Check your access in your workspace. Private information is not shown here."; primary "Return to {workspace}".
- [state] **429** — "Wait a moment" / "Too many requests. Wait before trying again." or "…You can try again after {time}."; "Try again" disabled until `retry_at`.
- [state] **503** — "This part of PLAYORA is unavailable for a moment" / "Try again shortly."; "Try again"; customer adds "Still not working? Contact PLAYORA".
- [state] **500 / other** — "We couldn’t open this page" / "If something you started was interrupted, check its record before you repeat it."; "Try again" (reload) + secondary ("All games" customer, "Return to {workspace}" staff); customer 500 adds the contact line.
- [state] **Offline** — "You’re offline" / "Reconnect, then try again."; "Try again"; no status mark, no secondary.
- Note: the customer variant's "workspace" name is "My account", so 401/403 customer buttons read "Sign in · My account" / "Return to My account".

#### 7.5 `ToastRegion` (`app/ui/primitives/toast.tsx`)
- Where: mounted once in all three roots.
- [state] **Live regions only** — a polite `role="status"` region (with hidden `data-announcer` used by `announce()`) and an assertive `role="alert"` region.
- [state] **Visible toast** — message + "Dismiss" (x), max 3 kept, auto-dismiss 5 s, hover/focus pauses. **No production code calls `toast()`** (only its test); `announce()` is used (consent checkbox, sell dialog, media slot). So visible toasts never appear today.

#### 7.6 Focus management, skip link
- Skip link "Skip to content" → `#main` in all three roots.
- `RouteFocus` (storefront + booster roots): after client navigation that changes the pathname, focuses `main h1` (adds `tabindex=-1`), unless a dialog is open or page code already focused a `tabindex=-1` element in main; waits up to 3 s for the heading. First load keeps browser focus.
- `AccountRouteFocus` (`account/route-focus.tsx`): in `routes/workspace.tsx` and admin `App`/`ErrorBoundary`; focuses `main h1` on path change and on non-POP initial client entry.

#### 7.7 `Surface` (`app/experience/surface.tsx`)
- `browse` (`routes/browse.tsx`: public catalog/policy/game shell pages) vs `workspace` (`routes/workspace.tsx`): only a wrapper class `experience browse-experience` / `workspace-experience`; no visual chrome of its own. The home page `/` is outside both layouts.
- Workspace pages also add `<meta name="robots" content="noindex,nofollow">`; the admin root always sets noindex.

#### 7.8 Cookie / consent banner
- **Not found.** No cookie or consent banner component exists in any app. "Cookies" appears only as a site-content/policy discovery field (`app/site/model.ts`, `discovery-fields.tsx`). Consent UI exists only inline (sign-in terms checkbox, `ui/consent-checkbox.tsx` for purchase/policy terms).

#### 7.9 Site search
- **Not found** for storefront/booster (no header search, no search route). Admin has the module finder only (searches staff module names, not records).

---

## 6. Storefront: home, games, game shell and hub, boosting list, reviews

Shared notes for this section:
- All routes here live under `routes/browse.tsx` (`Surface kind="browse"`); no `<Identity>` wrapper on any of them (all public).
- Client paths in `useResource`/`post` are relative to `/api/v1` (via `identity/api` `get`).
- Image failure: `Aperture` (`ui/primitives/aperture.tsx`) sets `data-failed` on image error and shows the PLAYORA O mark instead of the art — applies to every aperture listed below.
- Scene tiers (verified in `scenes/gate.ts` `selectTier`): **Static** on the server and during hydration (`useSceneState` server snapshot `"static:0:0"`), and whenever reduced motion (unless the footer preference is "on", which gives the current tier in *minimal* mode instead), footer "Animated scenes: Off", Save-Data, forced colors, no WebGL2 (or software rasterizer), or `deviceMemory < 4`. **Light** when first-read width < 1024, coarse pointer, or a "small desktop" (deviceMemory unknown or ≤ 4 and fewer than 8 cores). **Full** otherwise. A runtime downgrade cap (`downgradeTo`) holds for the session. Width is read once per document.
- `Stage` (`scenes/stage.tsx`): poster always rendered (aria-hidden) under the canvas; live scene only when tier ≠ static, model non-null, viewport ≥ `minWidth`, after `load` + idle and within one viewport. "Skip animation" button only while a moment is playing; "Pause scene"/"Play scene" only when the host reports `ambient` (Full tier, non-minimal, and the scene declares ambient) — (unsure: no scene module sets `ambient`, so this control appears unreachable for hero/hub/story today).
- Posters on disk (`scenes/poster.tsx` `posterWidths`) exist only for MLBB: `hero-mlbb`, `hub-mlbb`, `story-*`, `chapter-*`. Other games fall back to their key-art `Aperture`. `previewPosters` is true in every non-test build.

---

#### `/` — Home
- Example: `/`
- Module: `frontend/app/routes/home.tsx` → `frontend/app/home/page.tsx` (`HomePage`), `home/story.tsx` (`HomeStory`), `home/featured.tsx` (`HomeFeatured`), `home/reviews.tsx` (`HomeReviews`), `catalog/catalog-snapshot.tsx` (`HeroFigures`, `CatalogSnapshot`), `catalog/live-figures.ts`, `catalog/use-catalog-figures.ts`, `home/climb-families.ts`, `catalog/rank-goal-fields.tsx` (`RankEmblem`)
- Access: public
- Page: one-tap service entry for the lead live game, scroll story, featured offers, sell CTA, reviews, FAQ.
- States:
  - Loader fallbacks: `loadHome()` (GET site content) never throws — any failure or an unpublished release (`release_id` empty) yields `defaultHome` (default FAQs, notice "Check the scope and terms of each item before checkout.", empty `support_hours`). `loadCatalog` failure is caught → `catalog: null`. No route ErrorBoundary; anything else falls to the root `ErrorPage`.
  - Note: the h1 is hard-coded ("Boosting, accounts and top-ups for …"); site-content `headline/accent/description/show_scene/show_pathways/show_steps/featured` are not rendered by `HomePage`.
  - Hero, lead game present: h1 "Boosting, accounts and top-ups for {Lead name}" plus " and more" when other live games exist.
  - Hero, no live game: h1 "… for your games"; message "No games are open yet." (catalog loaded, nothing live) or "Games could not load." (catalog null), each followed by link "See all games"; no service nav, no hero art, no story.
  - "Live" game = published, not archived, not paused, ≥ 1 active service (`isLive`); lead = first live game in catalog order.
  - `HeroFigures` line (shown only when the activity band is not shown): "N+ products" (offer_floor ≥ 10) and/or "24/7 support" (`support_24_7`); keeps its height while empty (loading/failed/stale figures → empty line, no message).
  - Hero actions: primary "Choose a service" (anchor `#home-services`, focuses + scrolls the nav; instant scroll under reduced motion); secondary "Sell your account" (`/sell/new`) only when `accountsOpen` (accounts active and `intake_enabled !== false`) — rendered in a wide slot and a separate narrow slot (`home-sell-wide` / `home-sell-narrow`).
  - Service nav `#home-services` ("{Lead} services"): one row per active service in order boost, shop, accounts, news — "Boosting / Packages or a custom climb.", "Shop / Diamonds and passes.", "Accounts / Reviewed by our team.", "News / Patch notes and guides." Hover (120 ms mouse intent) / focus drives the hero portal view (`useServiceView`).
  - "More live games" list (`home-also`) when > 1 live game: thumb aperture (if asset) + name, links `/games/:slug`.
  - Hero art: rendered only when `content.artwork !== "none"` and lead has an asset; otherwise the hero section has `data-art="none"` and no art column.
  - Activity band `CatalogSnapshot` ("Across PLAYORA" kicker, h2 "PLAYORA in numbers.", moonlit-rain artwork band, Products N+ / Support 24/7 figures, "Explore games →" link, "Customer activity" block "Across PLAYORA · Last N day(s)" with "Orders completed N+" / "Customers served N+") — only while published, unexpired activity exists; the hero figure line is then empty.
  - Story (lead present) — see `HomeStory` bullets below; no lead → fallback section h2 "How buying works" with 4 steps (Choose/Details/Review/Pay) and payment box "Pay from your PLAYORA wallet. Top up with crypto on NOWPayments’ secure page. Withdrawals are paid in USDT on BNB Smart Chain." + links "Payment terms", "How PLAYORA works".
  - Story chapters = active services (boost, shop, accounts, news order) + "climb" (only if boost active AND slug is `mobile-legends`) + "handoff". "Skip the story" link → `#story-end` region "After the story".
  - Story progress nav "Story chapters": numbered links (Boosting/Shop/Accounts/News/Climb/Buying) with `aria-current="step"` on the chapter whose heading crossed 60 % of the viewport (8 % hysteresis).
  - Story "paths" section h2 "What PLAYORA does for {game} players"; per-service h3 + body + link: "Build a custom boost" (→ `/games/:slug/boosting/custom`), "Open the shop", "Browse accounts", "Read the news".
  - Climb chapter h2 "See a climb before you build it": before the catalog read (after page load + 300 ms) `climb` is null → chapter-climb poster only, no controls; when families > 1 → selects "Current rank" (all but top family) and "Target rank" (families at/below current disabled with " (below current)"), live output e.g. "Epic to Legend: 2 rank levels." with optional prefix "Target moved to {family}." when moving current pushes target up; default climb Epic→Legend when present.
  - Climb visual by width/tier: < 1024 → `ClimbPoster` (stairway image + SVG trail + current/target emblems); ≥ 1024 and tier ≠ Full → compact 2D emblem pair (`rank-stage story-climb-poster`); ≥ 1024 Full → nothing in the text column (the sticky story stage shows it). "Build this climb" primary → custom configurator, carrying `climbPreview` navigation state when a climb exists.
  - Handoff chapter h2 "How buying works" (same 4 steps + payment box as fallback).
  - Featured offers (`HomeFeatured`, lead only): renders nothing while loading, on failure, or with no active offer; otherwise h2 "Featured offers" + "All {game} offers →", up to 4 non-news offers (started, not ended, sale not expired, `remaining !== 0`); each card badge "Featured", title link (package/shop/account target with variant/quantity/coupon query), price (with struck "Original price" when `original_minor`), meta "N remaining" and/or "Ends in …" / "Ends in under a minute"; note "Not reserved. Price and availability are confirmed when you continue."
  - Sell section (only `accountsOpen`): h2 "Sell your {game} account", 3 steps, "Start selling" (`/sell/new`), accounts-scene aperture (800/480 WebP).
  - Reviews (`HomeReviews`): hidden while loading, on failure, or with fewer than 3 published; otherwise h2 "What buyers say", "All reviews →" (`/games/{lead or first item slug}/reviews`), 3 cards: stars, quote, "Verified buyer · " (only `verified_purchase`), game name, date.
  - Questions: h2 "Questions", link "More answers in How it works", optional support-hours line, up to 8 FAQ disclosures; "More games coming: A, B. See all games" line when published non-paused games have zero active services (D9); optional site `notice` paragraph.
- Dialogs/drawers/disclosures: `Disclosure` per FAQ (h3 summaries, closed by default). No modals.
- 3D:
  - Hero `Stage kind="hero"` (→ scene-portal), `minWidth={768}`, only when hero art is shown. Poster: MLBB → `ScenePoster hero-mlbb` (priority, sizes 46vw/100vw); other games → key-art `Aperture` (hero size, `GameArtSources` for built-in art). Below 768 the poster sits first on screen (CSS `order:-1`), never live. Model null on Static (poster only); Light/Full ≥ 768 run the portal (pointer parallax on Full fine pointers, hover/focus service crossfade; entrance once per session per surface).
  - Story `Stage kind="story"` (→ scene-story), `minWidth={1024}`, rendered whenever `previewPosters`; the stage column is `display:none` below 1024. Live only on **Full** (Light gets `model=null`). Poster: on Full an arrival still `hero-mlbb` plus keyframes; on Light/Static ≥ 1024 the keyframe posters `story-boost|shop|accounts|news|climb|buying` cross-fade by scroll (`useStaticPosters`, sources assigned within ±1 chapter). Below 1024 each chapter shows its own lazy deferred `chapter-*` 16:9 poster (`ChapterPoster`), with the Climb using `ClimbPoster`. The story scene can call `select` to set the target rank.
- API:
  - GET (server loader): `/api/v1/site/home`, `/api/v1/catalog/games?after=`
  - GET (client): `/api/v1/site/figures` (polled with backoff), `/api/v1/catalog/games/:slug/discovery?metrics=off` (featured), `/api/v1/public/reviews` (showcase), `/api/v1/catalog/games/:slug` (Climb families, MLBB only, after load)
  - Mutations: none

#### `/games` — Games directory
- Example: `/games`, `/games?after=<cursor>`, `/games?path=custom`
- Module: `frontend/app/routes/games.tsx` → `catalog/public.tsx` `GameCatalog` → `catalog/game-cards.tsx` `GameCards`/`GameCard`, `ui/list-navigation.tsx` `CursorPagination`
- Access: public
- Page: grid of game cards, live games first.
- States:
  - Populated: h1 "Games"; live games (not paused and ≥ 1 active service) first in catalog order, as cards whose title is the link (`/games/:slug` + intent query); service labels line (`game-capabilities`) in order Boosting/Shop/Accounts/News, off services omitted, paused ones suffixed " · paused".
  - "Coming later" group (h2 here): games paused or with no active service, rendered without links (`data-paused`), including all-off placeholder games (no service labels) and paused games (labels with " · paused").
  - Card media: key-art `Aperture` (card size), or the first letter (`game-card-initial`) when a game has no asset; image failure → PLAYORA O.
  - Empty: h2 "No games yet" + "Published games and their available services will appear here."
  - `?path=custom|packages`: intent appended to card links (`?path=custom`), which the game loader then 301s to boosting.
  - Pagination: hidden when no `next` and no `after`; "Next games" (when `next`), "First page" (when `?after=`), pending "Loading results…" with links aria-disabled.
  - Loader errors (no route boundary → root `ui/error-page.tsx` `ErrorPage`): 404 (bad request/400/422 mapped to 404) "We can’t find that page"; 401 "Sign in to continue"; 403 "This page isn’t available to you"; 429 "Wait a moment" (Try again disabled until `retry_at`); 503 "This part of PLAYORA is unavailable for a moment"; offline "You’re offline".
- Dialogs/drawers/disclosures: none
- 3D: none (apertures carry view-transition names `game-{slug}` for live cards).
- API:
  - GET (loader): `/api/v1/catalog/games?after=:cursor`
  - Mutations: none

#### `/games/:slug/*` — Game shell layout (all game sub-routes)
- Example: `/games/mobile-legends`, `/games/mobile-legends/shop`, `/games/mobile-legends/packages/epic-push`
- Module: `frontend/app/routes/game-shell.tsx` → `catalog/game-shell.tsx` (`GameShell`, `GameBar`, `GameContentError`, `GameUnavailable`), `catalog/game-discovery.tsx` (`GameDiscovery`), `catalog/custom-boost-action.tsx` (`CustomBoostAction`), `orders/favorites.tsx` (`FavoriteButton`)
- Access: public
- Page: shared game chrome around every game page.
- States:
  - Three layouts: **hub** (`/games/:slug` with no `?service=`/`?path=` selection) → hub header, no game bar; **list sub-page** (e.g. `/reviews`, `/boosting`, `/shop`, `/accounts`, `/news`, or `/games/:slug?service=shop`) → `GameBar` + h1 section title + `GameDiscovery` + FAQ; **detail** (`/games/:slug/(accounts|packages|services|boosting|shop|news)/:x`) → `GameBar` + paused notice + content only (no shell h1, no featured offers); FAQ only on packages/custom-configurator details.
  - Hub header: h1 game name (display), lead = first sentence of the game description (omitted when empty), `FavoriteButton` "Save game to favorites" → busy (disabled) → "Game saved to favorites" + "View favorites" link (focus moves to it); failure (e.g. signed out) → `ErrorNotice` in a focused group "Favorite could not be saved".
  - Paused game (`release.paused`): status "Ordering is paused for this game." (in hub header, or above content on sub-pages/details); every non-off capability becomes paused with reason "Services for this game are temporarily unavailable."
  - Section title h1 (`sectionTitle`): "{Game} reviews" on `/reviews`; "{Game} boosting" when boost selected; "{Game} shop|accounts|news" for other selections.
  - `GameBar` ("{Game} sections", sticky): game thumb + name link to hub; links Boosting/Shop/Accounts/News — off services absent, paused shown as non-link "{Label} · paused" (visually-hidden reason), active as links with `aria-current="page"` when current; always "Reviews" link; current link scrolled into view.
  - `CustomBoostAction` aside "Custom boosting" — only when boost is active, boost is the selected service, not on the boosting list or a configurator, and ≥ 1 custom service (in practice `?service=boost` client navigation or `/reviews?service=boost`): prompt "Set your own rank goal."; one service → link "Configure custom boost"; several → toggle button "Configure custom boost" (`aria-expanded`) opening group "Choose a custom service" with h2 "Choose a custom boost", one link per service and "Close service choices" (Escape closes, focus returns); switches to an in-flow layout (`data-choices-flow`) when the viewport is too short.
  - `GameDiscovery` featured block (non-placeholder games, list sub-pages and hub): hidden while loading / on failure / when the discovery `release_id` differs from the shell release / no active offers; heading "Featured offers" (hub, reviews) or "{Service} highlights" when a service is selected; offers filtered by selected service.
  - Featured card variants: badge "Featured" vs "Featured reading" (news target, `featured-offer-news`); chips: end chip "Ends in N unit(s)"/"Ends in under a minute" (news: "Featured for N more …"), urgent style when < 1 day (priced only); "N remaining" (urgent ≤ 3; not on news); optional description; price "Updating price…" while an expired timed sale is re-read; `DiscountedPrice` when `discount`; plain "{CUR} amount" with struck original otherwise; shop "For N item(s) · Staff delivery"; coupon "Code {CODE} is added when you continue."; footnote "Not reserved. Price and availability are confirmed when you continue." (not news); action link "Review package|shop item|account" / "Read article".
  - Placeholder game (`isPlaceholderGame`: not paused, no services/packages/intake/metrics, all four capabilities off): `GameDiscovery` skips the discovery read and featured block.
  - FAQ "Questions about {Game}" (h3 disclosures) only when the game has FAQs; after featured offers.
  - Retry focus: after "Retry this section" succeeds, the local content remounts and focus moves to its first h1/h2.
  - `GameUnavailable` (shell ErrorBoundary; shell loader failure, including when child loaders fail with the same `loadGame` error): 404 → title "Game unavailable — PLAYORA", h1 "Game unavailable", "This game may have been removed or is not published yet."; any other status (401/403/429/503/500) → h1 "We couldn't load this game", "Try again shortly. Your existing orders are still in My account."; both: "Choose another game" (`/games`), noindex, no game bar.
  - `GameContentError` (child-route ErrorBoundary inside the shell, e.g. boosting 404 when off, reviews 404/503, render errors): 404 → "This option is unavailable" / "It may have changed or been removed. This game’s other services are still available."; other → "This section didn’t load" / "Try again. Opening this page did not create an order or payment." + button "Retry this section" ("Loading section…" while revalidating, disabled); both: "Back to game services" (`/games/:slug`). Title is h1 when the route has `:pack|:service|:id` params, else h2.
- Dialogs/drawers/disclosures: `CustomBoostAction` expandable chooser (not a modal); FAQ `Disclosure`s.
- 3D: hub only — see `/games/:slug`.
- API:
  - GET (loader): `/api/v1/catalog/games/:slug` (shared per request with the child loader; 400/422 → 404, 429 → JSON `retry_at`)
  - GET (client): `/api/v1/catalog/games/:slug/discovery?metrics=off` (non-placeholder, non-detail)
  - POST: `/api/v1/me/favorites` (hub favorite)

#### `/games/:slug` — Game hub
- Example: `/games/mobile-legends`, `/games/mobile-legends?service=shop`
- Module: `frontend/app/routes/game.tsx` → `catalog/public.tsx` `GamePage`, `LiveServiceChooser`, `ServiceChooser`; `catalog/service-scene.tsx` `ServiceScene`; `resale/market.tsx` `AccountMarket`, `shop/public.tsx` `GameShop` (query-selected)
- Access: public
- Page: choose a service for one game.
- States:
  - Loader redirects (301): `?service=boost` or `?path=packages` → `/games/:slug/boosting`; `?path=custom` → `/games/:slug/boosting/custom` when the game has exactly one custom service, otherwise `/games/:slug/boosting`.
  - Placeholder game: h2 "Services are not available yet" + "Browse all games"; no figures, no featured.
  - Live chooser (≥ 1 active service): `LiveServiceChooser` reads figures; h2 "Choose a service"; "24/7 support →" (`/support`) only when figures say `support_24_7`.
  - No active service but some paused: `ServiceChooser` without figures (paused cards only).
  - Service cards (one per non-off capability, order boost/shop/accounts/news): art = MLBB service scene JPGs (480/960) for `mobile-legends`, else the game's key art, else empty aperture; h3 service name; count "N+ options|items|accounts" only for active non-news services with floor ≥ 10; description = capability description or defaults ("Fixed packages, or a custom boost to the rank you want." / "Diamonds, passes and other in-game items." / "Browse reviewed accounts, or submit yours to sell." / "Patch notes, updates and guides from the PLAYORA team.").
  - Card state `active`: whole card is a link (`serviceHref`), action "Explore {service} →", hover/focus drives the hub portal view; state `paused`: non-link `article.is-paused` with status line = reason or "Temporarily unavailable". (Capability enum: active | paused | off.)
  - No offered services at all (non-placeholder): "No services are published for this game yet."
  - Query-selected service `?service=accounts|shop|news` (and client-only `boost`): shell switches to sub-page layout (game bar, h1 "{Game} accounts" etc.); not active → h2 "{Label} is currently unavailable" + reason or "This service isn’t taking new requests. Your existing orders are still in My account."; accounts → `AccountMarket` (same as `/games/:slug/accounts`); shop → `GameShop` (same list as `/games/:slug/shop`, client-fetched); news → link "Read news & guides"; boost → "Open boosting" (only reachable without the loader).
  - Featured offers + FAQ from the shell follow the chooser.
  - Errors: shell `GameUnavailable` in practice (shared `loadGame` failure); `GameContentError` for render errors.
- Dialogs/drawers/disclosures: shell FAQ disclosures only.
- 3D: hub `Stage kind="hub"` (→ scene-portal) in the hub header, `minWidth={768}`, `key={slug}`, only when the hub layout is shown (no service selected) and the game has art. Poster: MLBB → `ScenePoster hub-mlbb` (priority, 58vw/100vw) with phone `<source>`s of the game's own key art positioned by the mobile hero framing; other games → key-art `Aperture` (hero). Below 768 poster only (first on screen, 40svh); Static → poster only (model null); Light/Full ≥ 768 live portal, service cards hover/focus crossfade the portal view; entrance once per session per hub.
- API:
  - GET (loader): `/api/v1/catalog/games/:slug`
  - GET (client): `/api/v1/catalog/games/:slug/figures` (live chooser; backoff/retry; revalidates the release on mismatch), `/api/v1/catalog/games/:slug/discovery?metrics=off`; with `?service=accounts`: `/api/v1/accounts?…`, `/api/v1/auth/session`; with `?service=shop`: `/api/v1/games/:slug/shop/filters`, `/api/v1/games/:slug/shop?…`
  - POST: `/api/v1/me/favorites`

#### `/games/:slug/boosting` — Boosting list
- Example: `/games/mobile-legends/boosting`
- Module: `frontend/app/routes/game-boosting.tsx` → `catalog/public.tsx` `BoostingPage`, `useClimbPreview`, `Offerings`, `PackageCardMedia`, `ServiceSale`; `catalog/package-tile-price.tsx` `PackageTilePrice`; `catalog/rank-goal-fields.tsx` `RankStage`
- Access: public
- Page: custom boost entry plus fixed package cards.
- States:
  - Boost capability `off` → loader throws 404 → shell `GameContentError` "This option is unavailable".
  - Boost `paused` (incl. game paused) → h2 "Boosting is currently unavailable" + reason or "This service isn’t taking new requests. Your existing orders are still in My account."; meta `noindex,follow`.
  - Shell around it: game bar (Boosting current), h1 "{Game} boosting", featured heading "Boosting highlights" (boost offers only), FAQ; no `CustomBoostAction`.
  - Custom boost panel (only when ≥ 1 custom service): h2 "Custom boost"; still `RankStage` preview of the first service's lowest → highest rank (hidden from 1024); "Pick your current and target rank. See an estimate as you choose."; per-service sale tag "{N}% off estimates" (priced) / "… quotes" (quote-only) when a service sale runs; buttons "Build a custom boost" (one service) or "Build a {service name}" per service, first primary, rest secondary.
  - Packages section h2 "Packages": empty → "No packages right now." (+ " Build a custom boost instead." when custom services exist); otherwise immersive package cards.
  - Package card media: rank pair "{from} → {to}" emblems when the first variant's fixed climb is known (`data-visual="ranks"`), else `ShopArtwork` of the package or game asset (`data-visual="art"`).
  - Package card copy: title, optional description, `PackageTilePrice`: "Price awaiting review" when no valid price, else `PriceRange`; delivery "Estimated a–bh" or "Delivery varies by option"; availability "Currently unavailable" (no orderable variant but presets exist) / "Being reviewed" (no presets) / "N available options" (≠ 1); link "View package →" (`/games/:slug/packages/:pack`).
  - Climb preview aside "Climb preview" (≥ 1024, CSS): `RankStage` still + "Preview: {from} to {to}"; defaults to the first service's representative climb; mouse hover on a package card (120 ms) or focus switches to that package's published endpoints, returning 600 ms after leave/blur; absent when no climb can be derived.
- Dialogs/drawers/disclosures: none beyond shell FAQ.
- 3D: none live — `RankStage` is a CSS still; the aside uses `.stage.ascent-stage[data-kind="preview"]` markup but not the `Stage` component.
- API:
  - GET (loader): `/api/v1/catalog/games/:slug`
  - GET (client, shell): `/api/v1/catalog/games/:slug/discovery?metrics=off`
  - Mutations: none

#### `/games/:slug/services/:service` — Legacy service URL (redirect only)
- Example: `/games/mobile-legends/services/rank-boost?coupon=X`
- Module: `frontend/app/routes/legacy-service.tsx` (loader only; ErrorBoundary `GameContentError`)
- Access: public
- Page: no UI; 301 or 404.
- States:
  - `:service` = `boosting` or `boost` → 301 `/games/:slug/boosting` (query dropped).
  - `:service` = a catalog service key → 301 `customBoostPath`: `/games/:slug/boosting/custom` if the game has exactly one custom service, else `/games/:slug/boosting/:key`; carries only `step, coupon, request, utm_source, utm_medium, utm_campaign, utm_term, utm_content, ref`.
  - `:service` = `custom` or unknown key → 404 → `GameContentError` "This option is unavailable" inside the shell.
  - Shell loader failure → `GameUnavailable`.
- Dialogs/drawers/disclosures: none
- 3D: none
- API:
  - GET (loader): `/api/v1/catalog/games/:slug`

#### `/games/:slug/reviews` — Game reviews
- Example: `/games/mobile-legends/reviews`, `/games/mobile-legends/reviews?service=rank-boost&after=<cursor>`
- Module: `frontend/app/routes/game-reviews.tsx` → `reviews/loaders.server.ts` `loadReviews`, `reviews/public.tsx` `PublicReviews`
- Access: public
- Page: rating summary and published review cards.
- States:
  - Shell: game bar (Reviews current), h1 "{Game} reviews", featured offers "Featured offers" (all services; with `?service=boost` the heading becomes "Boosting highlights" and `CustomBoostAction` can appear — edge case), FAQ.
  - Intro "Written by customers after a completed, paid purchase. PLAYORA moderates what is published and may reply."
  - Paused game (`feed.game.paused`): status "Sales are paused. Published reviews stay available."
  - Summary (count > 0): average "4.6 ★ out of 5", "N published review(s)", 5-row histogram (`progress` per star) with counts.
  - Empty (count 0): "No reviews yet".
  - Filtered (`?service=` or `?package=`): link "Show all reviews for this game".
  - Review card: stars, body (preserved lines), optional feedback `dl` (label/answer), status note by `purchase_status` (enum `verified_purchase` | `purchase_status_updated` | `refund_recorded` | `dispute_in_progress` | `fulfillment_status_updated`; notes "The purchase status changed after this review was written…", "A refund was recorded for this purchase…", "A service case is open for this purchase…", "The fulfillment status changed after completion…"; none for verified), meta "Verified buyer" + date (shown for every status).
  - Pagination: "Older reviews" when `next`; "Newest reviews" when `?after=`.
  - Loader errors: invalid slug or API 400/404/422 → 404 → `GameContentError` "This option is unavailable"; network/other → 503 → "This section didn’t load" + "Retry this section". (The shell's own `loadGame` runs in parallel; if it fails, `GameUnavailable` wins.)
- Dialogs/drawers/disclosures: per review `Disclosure` "PLAYORA response" (only with a response) and "Publication policy for this review"; page-level "How reviews are published" (only when the release has a `review_policy`).
- 3D: none
- API:
  - GET (loader): `/api/v1/public/reviews/:slug?service=&package=&after=`, plus shell `/api/v1/catalog/games/:slug`
  - GET (client, shell): `/api/v1/catalog/games/:slug/discovery?metrics=off`
  - Mutations: none

---

Uncertainties / observations:
- (unsure: "Pause scene" control is unreachable — no scene module declares `ambient`.)
- The former five-panel homepage "service explorer" (HOME186 artwork) is no longer rendered: `home/service-artwork.tsx` and `home/service-symbol.tsx` are not imported by `HomePage`; the hero service list `#home-services` replaces it. There is no reviews carousel (static 3 cards).
- `GameContentError` on `/games/:slug` is effectively reachable only for render errors, because the shell and child share the same failing `loadGame` promise (parent boundary wins). (unsure: exact React Router precedence when both parent and child loaders throw — standard behaviour is the top-most errored route's boundary.)

---

## 7. Storefront: custom boost configurator and fixed packages

Both routes sit inside the storefront layouts `routes/browse.tsx` → `routes/game-shell.tsx` (`GameShell`, `frontend/app/catalog/game-shell.tsx`). Their paths match GameShell's `detail` regex, so the shell renders the **detail branch**: `GameBar` (game link, service links, Reviews link), then `<main class="game-shell detail-shell">` with:
- `paused` banner when `release.paused`: "Ordering is paused for this game." (role=status)
- the route content (`localPanel`, wrapped in a retry-focus provider)
- the game FAQ below the content on both routes: "Questions about {game}" with one `Disclosure` per question (only when the catalog has FAQs).
No hub header, no hub `Stage`, and no `CustomBoostAction` on these routes (that component is only rendered in the non-detail branch and also excludes custom paths).

Shared shell-level errors (from the layout loader `loadGame`):
- `GameUnavailable` (layout ErrorBoundary): 404 → title "Game unavailable — PLAYORA", h1 "Game unavailable", "This game may have been removed or is not published yet."; any other status (503, 429, 401/403) → "We couldn't load this game", "Try again shortly. Your existing orders are still in My account."; button-link "Choose another game" → `/games`. (unsure: when both the layout and the route loader fail with the same error, React Router shows the layout's boundary; the route's `GameContentError` then only appears for route-only errors such as an unknown service/package key.)

Shared route-level error (`GameContentError`, both routes' ErrorBoundary): heading is an `h1` here (because `:service`/`:pack` param exists); `<meta robots noindex,nofollow>`.
- 404: "This option is unavailable" / "It may have changed or been removed. This game’s other services are still available." + "Back to game services" (→ `/games/:slug`).
- non-404: "This section didn’t load" / "Try again. Opening this page did not create an order or payment." + button "Retry this section" (→ "Loading section…" disabled while revalidating) + "Back to game services".

---

#### `/games/:slug/boosting/:service` — Custom boost configurator
- Example: `/games/mobile-legends/boosting/custom` (game with one custom service); `/games/mobile-legends/boosting/rank-boost` (game with several services; key is an example)
- Module: `frontend/app/routes/service.tsx` (loader + `meta` "Custom boost — PLAYORA") → `ServicePage` / `ServiceDetails` in `frontend/app/catalog/public.tsx` → `RequestJourney` (`orders/request-recovery.tsx`) → `DynamicForm` / `ConfigurationForm` (`catalog/dynamic-form.tsx`) → `BoostConfigurationFields` (`boost-preferences.tsx`) → `RankGoalFields` / `RankGoalPair` / `RankPicker` / `NumberStepper` / `RankStage` (`rank-goal-fields.tsx`), `Input` → `ChoiceInput`, `WinRateInput`, `CosmeticsInput`, `IntakeImage`; `PriceEstimate` (`price-estimate.tsx`), `useLiveEstimate` (`live-estimate.ts`), `SelectionSummary` (`experience/selection-summary.tsx`), `SubmitOrder` (`orders/submit.tsx`) → `PurchaseReviewDialog` (`orders/purchase-review-dialog.tsx`) + `BoostRequestSteps` (`orders/purchase-steps.tsx`) + `ConsentCheckbox` (`ui/consent-checkbox.tsx`). Stage: `AscentStageSlot` (`catalog/ascent-slot.tsx`) → `AscentStage` (`catalog/ascent-stage.tsx`) → `Stage` (`scenes/stage.tsx`).
- Access: public (browsing, estimating, Goal and Details steps); sending the request requires a signed-in customer (checked inside the review dialog via `GET /auth/session` for the "customer" portal; not an `<Identity>` gate). Private screenshot uploads also require sign-in.
- Page: build a custom rank boost, see a live estimate, add order details, review and request a quote.

- States:
  - **Loader redirect / 404 (route loader)**
    - 404 "Not found" when `:service` is not a catalog service key and is not `custom` (with exactly one service) → `GameContentError` 404 variant.
    - 404 when boosting capability is `off` (`boostingOff(capabilitiesFor(release))`) → same 404 variant (INDEXING236, no soft 404).
    - 404 for `/boosting/custom` when the game has 0 or ≥2 services.
    - **301** (`movedPermanently`) when the path is not the canonical one: lone service addressed by its key → `/games/:slug/boosting/custom`; trailing slash; any non-canonical variant. Only carried query keys survive: `step`, `coupon`, `request`, `utm_source/medium/campaign/term/content`, `ref` (`carriedQuery`). Client `.data` requests are treated as the same page.
    - Related (another route, `routes/legacy-service.tsx`): `/games/:slug/services/:service` 301s here; `/services/boosting|boost` 301s to `/games/:slug/boosting`; `/services/custom` 404s.
    - Thrown client error "Catalog offering is unavailable" if the service vanishes after load (→ ErrorBoundary non-404 variant).
  - **Page head (always)**: `DetailBreadcrumb` (game › "Boosting" link → `/games/:slug/boosting`); h1 `{service.name}`; lead = first sentence of the service description (`configurator-intro`); `FavoriteButton kind="service"`.
    - Optional `Disclosure` "How pricing works" (h2) only when the description has more than one sentence (`splitIntro.rest`).
  - **Stepper** `BoostRequestSteps` labels "Goal" → "Details" → "Review" (name "Configure your boost"). Phones: compact line "Step N of 3 · {label}", back link to the previous step ("Goal (go back)" button on Details) and a progress bar; ≥768 the full ordered list with done/current marks. Current = "Goal" in estimate stage, "Details" in order stage, "Review" inside the dialog.
  - **Stage switch** (`?step=review` + in-memory `reviewed`): `estimate` (Goal) vs `order` (Details). Focus moves to the sr-only h2 "Your goal and estimate" / "Your boost details" when the stage changes.
    - `?step=review` present but not reviewed in this tab (reload, deep link, return from sign-in): stays on Goal and shows status "Check your restored choices. Private details and consent need to be entered again."
  - **Home Climb hand-off** (navigation state `climbPreview`, only without a saved draft, `climbHandoff`): status notice "We filled in {from} to {to}. Change anything below." on Goal; state is cleared by a replace navigation so reload/Back never re-apply it.
  - **Restored draft** (`DynamicForm` with `restoreConfiguration` from tab storage, 15 min): status "We restored your last choices. Re-enter private details and consent before submitting." + quiet small button "Start over" (clears the draft, remounts a fresh form).
  - **Interrupted request recovery** (`RequestJourney`, when `?request=<uuid v4>` and nothing is submitting): section "Interrupted request"; the form area is `hidden` while recovery is checked.
    - Checking: h2 "Resume your request" + status "Checking whether your request was saved…".
    - Signed out: "Sign in to recover a saved order. Private answers and your acceptance were not saved." + "Sign in to recover your request" (→ `/login?returnTo=…`) + "Check saved request".
    - Signed in, no order yet: "We haven’t found a saved order for this reference yet. Review and submit below; it keeps the same reference. If another tab is still submitting, check again before you change anything." + "Check saved request" (form becomes visible).
    - Saved order found: h2 "Your request was saved" + "Your saved order is ready in My account. Its original choices are unchanged." + "View your saved order" (→ `/orders/:id`) + "Start a separate new request" (clears `request`/`step` and the draft, remounts the form).
    - Error: `ErrorNotice` (message from the API or "The service is unavailable. Please try again." / connection message) inside the section.
    - Session change (`boosterplus:session-changed`) re-checks.
  - **Pre-hydration**: status "Preparing your form…"; fieldset disabled. `<noscript>` "Turn on JavaScript to set up and submit an order."
  - **Paused / unavailable service** (`paused={!serviceAvailable(release,"boost")}` — capability state `paused`, or game `release.paused` which turns every non-off capability into `paused`): whole fieldset disabled; `PriceEstimate` "This isn’t available to order right now."; summary guidance "This isn’t available to order right now. You can still look through the choices."; bottom status "This isn’t available to order right now."; plus the shell banner "Ordering is paused for this game." when the game itself is paused. Capability enum: `off | active | paused` (`discovery-model.ts`); `off` is a 404 (above).
  - **Goal step (estimate stage) — field groups**, each a `section.configuration-group` with an h2, shown only when it has visible fields:
    - "Your goal": `RankGoalPair` for each complete progression rule (rank cards + star steppers) when `enhanced` (Goal stage, not a package); preload of the MLBB rank sprite. Other goal fields fall back to plain inputs.
      - `RankPicker` (Current rank / Target rank sections): one radio card per rank family with `RankEmblem` (MLBB sprite; on image error or non-MLBB game the `ServiceIcon kind="boost"` fallback), check icon when chosen; target families entirely below the current rank are disabled with reason "Pick a rank above your current one".
      - Division stepper ("Division", "Lower division"/"Higher division" buttons, typed I–X input) when the family has divisions; buttons disable at bounds; typed invalid division → field error "{Family} divisions here are {I, II…}. We kept {label}."
      - `NumberStepper` for stars/points (`kind: "stepper"`), "Decrease/Increase {label}" buttons disable at min/max; out-of-range value → inline error from `rankUnitsMessage` e.g. "Mythic has 0 to 24 stars." (hidden while the input is focused/editing).
      - `Disclosure` "How to count stars" (the counting help moved out of the star fields) when star fields carry help.
    - "Play mode": the service's `fulfillment.field` drawn as choice cards (`ChoiceInput cards`, radio cards with check icon) on Goal.
    - "Your preferences": other estimate-stage fields.
      - Optional lane/role + hero linked pair grouped in `Disclosure` "Lane & heroes" with summary "No preference" or the chosen labels, prefixed "Needs attention · " when either has an issue (auto-opens on a new problem).
      - `WinRateInput` (radiogroup): "No preference", "Between two percentages", "Below a percentage", "Above a percentage", "Exactly 100%"; numeric inputs "Lower win rate (%)", "Upper win rate (%)", "Below win rate (%)" / "Above win rate (%)". Errors: "Enter a lower win rate from 0 to 100, with at most one decimal place.", "Enter an upper win rate from 0 to 100, with at most one decimal place.", "Enter an upper win rate greater than the lower win rate ({n}%).", "Enter a win rate greater than 0 and no more than 100, with at most one decimal place.", "Enter a win rate from 0 to less than 100, with at most one decimal place.", "Choose a win-rate preference."; on submit also "Choose a win-rate preference and enter valid percentages before continuing."
      - `ChoiceInput` radio/multiselect: >12 options adds "Search {label}" with "Clear search", "Selected: …" line, selected chips "Remove {label} ×" (multiselect), count "N of M selected" / "N selected" + ". Remove a selection to choose another." when full (other options disabled), status "{n} matching choices" / "No matches. Try another name or clear the search."
      - Linked choices (`linked-choices.ts`) hints/notices: "These selections have no shared role. Clear or change them to choose one role." (field disabled), "Matched from your selections. Use the limit button to narrow the available choices.", "Choose a compatible role or clear it to select heroes across roles.", "Filtered by …"; restriction action buttons "Limit {children} to {label}" / "Allow {children} across categories"; form-level status notices e.g. "Incompatible selections were removed. Review the available choices below.", "Matched from your selections. You can now choose across categories.", "Your saved categories match these choices. Every option is still shown; use the limit button to narrow the list." (restored draft).
      - Plain controls by field type: boolean select (Choose…/Yes/No), select/rank `<select>` (Choose…), text/integer/decimal inputs, textarea; "(required)" flag vs unmarked optional.
      - `CosmeticsInput` (skin groups: "Skin group N", "Skin category N", "Quantity in group N", "Skin or hero names in group N", "Remove skin group N", "Add skin group") — (unsure: only if a boost catalog defines a `cosmetics` field; normally an account-sale field).
    - Coupon `Disclosure` "Add a coupon" (summary becomes "Coupon · {code}"), opens automatically when a code came in `?coupon=` or a coupon issue appears; `Text` "Coupon code (optional)" (max 40) with help "One code per order." or, during a service sale, "Codes don’t combine with discounts. We use whichever gives the lower price."; error = live coupon error from the server.
    - Coupon outcome status (`couponOutcome`): "{code} is applied." / "{code} gives a better price than the {n}% discount, so we used the code." / "Your {n}% discount gives you the same or a lower price, so {code} wasn’t used. You can keep the code for another order."
    - "Keep game passwords and recovery codes out of this form." when any visible free-text/attachment field exists.
    - Primary button "Continue" (busy "Checking…"); `Disclosure` "How your information is shared" (when the service has fulfillment): "After payment, your assigned booster can see these fields: {labels|none}. Game access is requested separately, and only when the booster plays on your account."
  - **Live estimate** (`useLiveEstimate`, 500 ms debounce, Goal stage only, `POST …/estimate` or `…/discount` with a coupon). States fed into `PriceEstimate` (`compact`) and the summary:
    - incomplete: "Choose your goal and required preferences to see an estimate." (phones: "No estimate yet")
    - checking: two-line skeleton + sr "Updating your estimate…"; amount shows `updating` while re-checking
    - ready/estimated: h3 "Estimate" + settling amount (phones bar label "Estimate · staff confirm"); with a running sale `DiscountedPrice` (struck original, "−N% off"-style tag) and note "Request your quote while this discount runs and we keep it on any quote we send within 30 days."
    - manual_review: "Your selections need a manual price review." (bar: "Our team will quote")
    - invalid: "Check your selections to update the estimate."
    - error: "We couldn’t calculate an estimate. You can still continue, and our team will send a quote." (+ API message or "We couldn’t update the estimate. Your selections are still here.") with "Try again"
    - expired (on expiry timer or already-expired response): "This estimate has expired. Refresh it for the current price." with "Try again"
    - unavailable: "This isn’t available to order right now."
    - note always: "Our team confirms the final price."
    - Estimate enum: `outcome` ∈ `estimated | manual_review | invalid`; `coupon_outcome` ∈ `applied | discount_better`.
  - **Selection summary** (`SelectionSummary`, aside "Selection summary", h2 "Your boost", live/compact variant on this page): progress "N of M answered" + progress bar, a `dl` of chosen estimate-stage answers, guidance by `state` ∈ `unavailable | checking | error | invalid | changed | manual | estimated | valid | unchecked`:
    - "Checking your current selections…", "We couldn't finish checking. Try again before continuing.", "Some selections need attention.", "Selections changed. Check again for an updated result.", "These selections need a manual price review. Continue to request a quote from our team.", "Your provisional estimate is shown here. Our team confirms the final quote before you pay.", "Selections checked. Review and accept the terms below to submit.", "Choose your goal to see an estimate."
    - Phone bar: estimate button (opens sheet), primary "Continue" (Goal) / "Review order" (Details), "Price & selections" button, "Try again" when retry is available; bar steps aside while the on-screen keyboard is open; sticky only when it fits 40% of the viewport (`data-sticky-fits`).
  - **Continue (Goal → Details)**: `POST …/validate` (stage estimate), then `POST …/estimate` (or `…/discount`); advances only when no issues and outcome `estimated`/`manual_review`. Otherwise:
    - Field issues: `Issues` summary (role=alert) "Check the highlighted details before continuing:" with links to each wrong field (`ValidationSummary`), inline `field-error` under each field, focus to first wrong field. Required/format messages come from the server's `issues` (text not in the frontend).
    - Generic failure: `ErrorNotice` (icon + message) and, for `recent_auth_required`/`mfa_required` codes, a `VerificationLink` control.
    - Success-but-not-advanced (outcome `invalid` with no issues): stays on Goal (unsure: no specific message beyond the price state).
  - **Details step (order stage)**:
    - Rank Ascent strip at the top (`AscentStageSlot step="details"`, poster `RankStage` of the chosen climb) — see 3D.
    - Only order-stage fields render, in group "Order details" (e.g. in-game IDs); Goal groups and the coupon disclosure are hidden.
    - Attachment fields → `IntakeImage`: heading "{label} (required|optional)", "Only PLAYORA staff see this image. Hide personal details, passwords and recovery codes."; checking "Checking private upload access…"; error + "Retry upload access"; signed out "Sign in to attach a screenshot" + "This image is required to continue." / "You can continue without one."; existing "Previously checked image attached." + "Remove image from this request"; uploader `UploadImage` ("Choose {label}", "Image limits" disclosure, local preview "Local preview · uploaded privately|upload not yet confirmed", progress, "Uploading…/Upload image", file error "Choose a JPEG, PNG or WebP image up to 4 MB.", upload error "The image didn’t upload. Try the same image again when your connection is back.", scan states `ready` "Image checked and ready to send." / `queued` "Checking image safety…" / `rejected` "This image wasn’t accepted. Remove it, then choose a different JPEG, PNG or WebP." / `scan_failed` "The safety check is unavailable right now. Try again in a few minutes." / other "Upload not yet ready."); footer note about 24-hour expiry. Optional attachments are wrapped in `Disclosure` "{label} (optional)", locked open while uploading/erroring/holding a file ("Kept open while your file uploads." / "…while it shows an error." / "…while it shows your file.").
    - While an upload is pending: Continue/Review disabled, status "Finish checking or remove the selected image before continuing."; "Edit choices" disabled.
    - "Edit choices" secondary button → back to Goal (keeps all answers); stepper "Goal (go back)".
    - Primary "Review order" (busy "Checking…") → `POST …/validate` stage order; issues as above.
    - Valid: status "Selections checked. No order has been created yet." and the review dialog opens.
    - Estimate from the Goal step stays shown in the summary.
  - **Review dialog** (`SubmitOrder` → `PurchaseReviewDialog`, custom variant) — see Dialogs. Session sub-states inside its footer:
    - Checking: `Loading` "Checking sign-in…".
    - Session error: `ErrorNotice` + "Check sign-in again".
    - Signed out (or `mfa_required`): link-button "Sign in to continue" (→ `/login?returnTo=<path>?step=review[&coupon][&request]`, saves the draft first) + "Your choices stay in this tab for 15 minutes. Private details are not saved." No consent box is shown.
    - Signed in: consent + "Request a quote" (pending "Sending…").
    - Missing tick on submit: checkbox field error "Tick this to accept the order terms and request a quote." (button stays enabled).
    - Consent binding changed (price/terms/session/coupon changed): tick cleared, "Price changed. Please review and accept again."
    - Submit flow: replaces URL with `?request=<ref>`, `GET /me/order-requests/:ref` (already saved → straight to `/orders/:id`), else `POST /orders` (kind `custom`); success clears the draft and navigates to `/orders/:id` (custom request record; its "No payment is due for this request." block is on the order page, `orders/request-confirmation.tsx`, another route).
    - 422 with issues: dialog closes, issues mapped to fields; coupon or estimate-field issues send the customer back to Goal with the issues kept.
    - Other errors: `ErrorNotice` in the footer (incl. verification-cancelled "Verification was cancelled. Your action was not submitted; your changes are still here.").
    - While sending: close/Escape ignored, Back hidden, `beforeunload` warning; any protected POST answering `recent_auth_required` opens the shared action-verification modal (`verifyAction`).
    - Signed-in vs signed-out elsewhere on the page: favorites and uploads fail/ask for sign-in; the rest is identical.
  - **Session change** while on the page (`boosterplus:session-changed`, customer): order-stage answers and uploads are cleared, validity reset.
- Dialogs/drawers/disclosures:
  - `PurchaseReviewDialog` (native `FormDialog`, class `purchase-review`): title "Review your boost request"; header item "{Game} · {Service}" + `BoostRequestSteps` current "Review" (Goal and Details go back); sections "Your request" (coupon fact, "Estimate {amount}" when estimated, else "We’ll review your goal and send a quote."), "Your details" (facts grid incl. merged "Goal" line), "What happens next" ("Sending is free. You’ll review the final price before deciding whether to pay."), "Terms" (`ConsentCheckbox` label "I accept the order terms and ask for a price." with scrollable "Order terms" region holding the terms text from `GET /site/legal/versions/:v`, version/date stamp, "Open full terms in a new tab"); footer primary + "Back"; scroll cue `data-more`. Background Rank Ascent stage fades out while any dialog is open (`body:has(dialog[open]) .ascent-stage {opacity:0}`).
  - `Dialog` "Price & selections" sheet (phones/compact bar) with "Close details", full `PriceEstimate` and choices.
  - Disclosures: "How pricing works", "How to count stars", "Lane & heroes", "Add a coupon"/"Coupon · {code}", "Price breakdown" (only in non-compact `PriceEstimate`, e.g. inside the sheet: lines, Subtotal/Discount via `PriceLines` "Estimated price", "This estimate expires {time}.", coupon note "Checking a coupon doesn’t use it…"), "How your information is shared", optional attachment "{label} (optional)", "Image limits", game FAQ items.
  - Shared action-verification modal (from `identity/api.ts` `verifyAction`) on `recent_auth_required`.
- 3D:
  - Goal step: `RankGoalPair` renders `AscentStageSlot` → `AscentStage mode="configure"` → `Stage kind="ascent"` (class `ascent-stage ascent-stage-tall` in non-test builds), atlas = MLBB rank sprite, poster = CSS `RankStage` (two emblem plates joined by a 10-slot jade dash path; "Current"/"Target" placeholders when unset). Plinth click/hover proxies the target rank card (`pick`/`hover`).
  - Details step: `AscentStageSlot mode="configure" step="details"` (class `ascent-stage-details`), poster `RankStage` with the chosen ends; 120 px strip below 1024, 300 px ≥1024. Renders only when the storefront root provides `AscentStageContext` (admin/other builds render nothing for Details and only the poster for Goal).
  - Before the scene module loads, `AscentShell` renders the same poster markup; load failure keeps the poster.
  - Tier (`scenes/gate.ts` `selectTier`): **static** (poster only) on reduced motion (unless preference "on" → minimal), Save-Data, forced colours, no WebGL 2 / software renderer, deviceMemory < 4, or "Animated scenes: Off"; **light** when first viewport width < 1024, coarse pointer, or ≤4 GB/unknown memory without ≥8 cores; else **full**. Stage `minWidth` 0 (all widths). Model is `null` (poster stays) when the service has no progression or < 2 rank families with artwork — i.e. non-MLBB games keep the CSS poster. No ambient loop (no Pause control); "Skip animation" only when a moment is playing (unsure: not expected for ascent).
- API:
  - GET (server loader): `/api/v1/catalog/games/:slug` (layout + route, cached per request); 400/422→404, 401/403/404 pass through, 429 → JSON `retry_at`, other/timeout → 503.
  - GET (client): `/api/v1/auth/session` (review dialog, recovery, intake), `/api/v1/site/legal/versions/:version` (terms text), `/api/v1/me/order-requests/:reference` (recovery and pre-submit), `/api/v1/media/:id` (upload status poll).
  - Mutations: `POST /api/v1/catalog/games/:slug/estimate` (live + Continue), `POST /api/v1/catalog/games/:slug/discount` (when a coupon is entered), `POST /api/v1/catalog/games/:slug/validate` (Continue and Review order), `POST /api/v1/orders` (kind custom), `POST /api/v1/me/favorites`, `POST /api/v1/media`, `PUT /api/v1/media/:id/bytes`, `POST /api/v1/media/:id/finalize`, `POST /api/v1/media/:id/grant` (download preview of an existing image).

#### `/games/:slug/packages/:pack` — Fixed package
- Example: `/games/mobile-legends/packages/epic-to-legend` (key is an example); variant query `?variant=<key>`; after sign-in `?variant=<key>&step=review[&coupon=…][&request=…]`
- Module: `frontend/app/routes/package.tsx` (loader `loadOffering(slug, pack, "package")`, `meta` "Fixed package — PLAYORA") → `PackagePage` / `PackageDetails` in `frontend/app/catalog/public.tsx` → `PackageBuyDetails`, `PackageVisual`, `PackageHowItWorks`, `PackageActionBar`, `packageAvailability`, `fixedClimb` (`catalog/package-overview.tsx`), `PackageContents` (`catalog/package-scope.tsx`), `FavoriteButton` (`orders/favorites.tsx`), `Subscribe` (`availability/pages.tsx`), `DynamicForm` (stage `order`, `pack`, `variant`) → `SubmitOrder` → `PurchaseReviewDialog` + `PurchaseSteps`; `AscentStage` (direct import of `catalog/ascent-stage.tsx`) → `Stage`.
- Access: public; placing the order requires a signed-in customer (checked in the review dialog, not an `<Identity>` gate).
- Page: buy a fixed boost package variant, add delivery details if needed, review, then go to the order's payment.
- States:
  - **Loader 404**: unknown `:pack` → `GameContentError` "This option is unavailable" (h1). Bad slug / game 404 → shell `GameUnavailable`. Client throw "Catalog offering is unavailable" if the package disappears. (unsure: unlike the configurator, this loader has no `boostingOff` 404, so a package of a game with boosting `off` still renders, with `active=false` → "Currently unavailable.")
  - **Head**: `DetailBreadcrumb` (game › "Boosting"); buy panel heading "Fixed package" kicker + h1 `{pack.name}`. No `BoostRequestSteps` on the page itself.
  - **Variant selection** (`fieldset.variant-cards`, legend "Package variant"): shown when there are ≥2 variants or the requested variant is unknown; radio cards with name, price (`DiscountedPrice size="inline"` from server `release.prices` or the variant's own amount) and a check icon on the chosen one; choosing writes `?variant=` (keeps scroll).
  - **Unknown / removed variant** (`?variant=` not in the package): no media column; status "This package variant is unavailable. Choose a current variant and review its price before continuing." + `FavoriteButton` + package description + package artwork `Aperture` (if any); no form.
  - **Media column** (variant known): climb variant → Rank Ascent stage with poster `PackageVisual` (rank pair "Starting rank"/"Target rank", emblem, rank label, units like "2 stars") + endpoint line "Starting rank X, … · Target rank Y, …" (transparent until the scene is ready, always read by screen readers). No climb → `PackageVisual` alone: package `Aperture` artwork (if any) + "Package scope" + variant name + description. Non-MLBB rank labels show the boost `ServiceIcon` fallback emblem.
  - **Buy panel** (`PackageBuyDetails`): h2 "Price"; variant name line when it differs from the package name; price `DiscountedPrice size="hero" showSaving showEnds` (discounted: struck original, off tag, "You save {amount}", "Discount ends {local date-time}", plus small "Price is confirmed at checkout.") or plain price; play-mode label (fulfillment field preset) when visible; delivery block "{min}–{max} hours" + "Calendar hours, counted from verified payment once your delivery details and access are ready."; action area; availability line "{text} This does not reserve a place."; then `FavoriteButton kind="package"` and `Subscribe` when `variant.capacity` is defined. No featured badge on this page (featured offers are shown on the game hub, not here).
  - **Availability variants** (`packageAvailability`):
    - offer under review (`preset_answers` missing or service missing): "This offer is being reviewed. New orders are not yet available." — not orderable, no form at all.
    - boost not active (capability `paused`, game paused) or `capacity === 0`: "Currently unavailable." — not orderable; delivery form still renders but disabled with status "This isn’t available to order right now."; plus shell banner when the game is paused.
    - `capacity` undefined: "Available to order."
    - `capacity > 0`: "Availability is checked when you order." (with `Subscribe`).
  - **Simple package** (no `required_fields`): the order form sits in the buy panel (`checkout`), with only the coupon disclosure and primary "Review order"; no `SelectionSummary`.
  - **Package with delivery details** (`required_fields` non-empty): buy panel shows anchor button "Continue" (→ `#package-delivery-details`; primary, drops to secondary while the details section is on screen); section h2 "Your delivery details" holds `DynamicForm` with only the required fields (group "Order details" or others, each restricted by `packageChoiceState` hint "Choose delivery information compatible with this package's fixed contents."), `SelectionSummary` (h2 "Your package", "N of M details added", guidance "Add your details, then continue." / "This package discount is provisional. Eligibility is checked again at checkout." / states as on the configurator), privacy disclosure, "Keep game passwords…" note when free-text/attachments.
  - **Info column**: `Disclosure` "What’s included" (open by default): `PackageContents` h3 "Included in this package" with preset specs `dl` and "Need something different? Choose a custom boost" (→ configurator path); plus description and artwork when a climb took the media slot. `Disclosure` "How it works": ordered steps ("Choose your package and continue.", "Add the details your booster needs." only when details are needed, "Review your order and pay from your PLAYORA wallet.", "PLAYORA assigns a booster. Delivery takes {min}–{max} hours, counted from verified payment and ready access.", "Follow progress and message PLAYORA on your order.").
  - **Mobile action bar** (`PackageActionBar` → `MobileActionBar`, phones/tablets, only when orderable): price + "Continue" → buy action or delivery details; steps aside while its target is visible or the on-screen keyboard is open.
  - **Form states** (shared `ConfigurationForm`, stage `order`): "Preparing your form…" before hydration; noscript notice; restored draft notice "We restored your last choices. Re-enter private details and consent before submitting." + "Start over"; `RequestJourney` recovery panel for `?request=` (same five states as the configurator, "View your saved order" etc.); coupon `Disclosure` "Add a coupon" / "Coupon · {code}" ("Coupon code (optional)", help depends on a running discount) and coupon outcome statuses (applied / used instead of discount / discount better); field/server issues summary "Check the highlighted details before continuing:"; `ErrorNotice`; upload pending status; "Selections checked. No order has been created yet." when valid; "Review order" / "Checking…". With a coupon, a non-live `PriceEstimate` (`fixed`) shows below the form: "Estimate" amount (or discounted), note "Package discount is provisional until checkout.", "Try again" on error/expired, "Price breakdown" disclosure.
  - **Return from sign-in** (`?step=review`): the form re-validates quietly on load and reopens the review dialog if the restored answers still pass; failures stay silent.
  - **Package refreshed** after "Check again": status "Package refreshed. Check the current details and price again." and focus returns to "Review order".
  - **Review dialog** (`SubmitOrder`, package variant) — session sub-states as on the configurator ("Checking sign-in…", "Check sign-in again", "Sign in to continue" + 15-minute note; return URL keeps `variant`, `step=review`, `coupon`, `request`), then:
    - Signed in: primary "Continue to payment" (pending "Placing order…").
    - Missing tick: "Tick this to accept the order terms and price."
    - Price/discount/terms changed: tick cleared + "Price changed. Please review and accept again."
    - **409 conflict**: `ErrorNotice` "We couldn’t confirm your order yet. Check again to see the current price and availability." + secondary "Check again" ("Checking…"), consent disabled, primary disabled; "Check again" revalidates the route data.
    - 422 issues: dialog closes, issues on fields (coupon issue clears the coupon estimate).
    - Success: `POST /orders` (kind `package`, `expected_amount`, `expected_discount` token, `expected_coupon_version`) → navigates to `/orders/:id/payment` with `focusPayment` state (wallet payment happens there — another route; no wallet balance, insufficient-funds or cash/credit split is shown on this page). Already-saved reference → same navigation.
    - Closing the dialog drops `step` from the URL and returns focus to "Review order".
  - **Favorites** (`FavoriteButton`): "Save to favorites" → disabled "Saved to favorites" + link "View favorites"; error region "Favorite could not be saved" with `ErrorNotice` (signed-out / server message; unsure of exact text — server supplied).
  - **Availability alerts** (`Subscribe`, aside "Package availability emails", h2 "Follow availability", "Get an email when this package reopens."): consent checkbox "Email me when this variant becomes available again. I understand this does not reserve a place or guarantee a price.", button "Enable availability emails" disabled until ticked/busy; success "Availability alerts enabled."; `ErrorNotice` on failure (incl. sign-in required/verification link); link "Manage availability alerts" (→ `/availability`).
- Dialogs/drawers/disclosures:
  - `PurchaseReviewDialog`: title "Review your order"; header item "{Package} · {Variant}" + `PurchaseSteps` (Choose → Details → Review → Pay, current "Review"; Choose/Details go back by closing); section "What you’re buying" (facts: merged "Goal" climb, other preset answers, "Estimated delivery {min}–{max} hours after payment and any needed access", "Coupon"), "We check availability when you continue.", `ReviewSummary` lines "Subtotal" / "Discount (−N%)" when discounted; "Your details" (entered delivery fields); "What happens next" "Pay from your PLAYORA wallet on the next screen. We assign a booster after payment."; "Terms" `ConsentCheckbox` "I accept the order terms and this price." with "Order terms" box + "Open full terms in a new tab"; footer "Total" + `DiscountedPrice size="summary"`, actions, "Back". Close ignored while placing the order.
  - No "Price & selections" sheet here: `SelectionSummary` is non-compact for packages (`liveSummary` needs `!variant`), so it renders inline; the phone bar is `PackageActionBar` instead.
  - Disclosures: "What’s included" (default open), "How it works", "Add a coupon"/"Coupon · {code}", "Price breakdown" (coupon estimate), "How your information is shared", optional attachment, "Image limits", game FAQ.
  - Shared action-verification modal on `recent_auth_required`.
- 3D:
  - When the variant has a climb (`fixedClimb`: a progression rule whose two rank fields are preset) and the service and `preset_answers` exist: `AscentStage mode="fixed"` → `Stage kind="package"`, class `package-stage` (16:10 aperture size), atlas `tokenAtlas()`, poster `PackageVisual` (CSS rank pair in the card aperture). The scene frames the published endpoints once and holds still; no ambient/Pause. Model is `null` (poster stays) for non-MLBB games or catalogs without ≥2 rank families with art.
  - Not via the slot: this is a direct `AscentStage` import, so in the storefront it always registers through `Stage` (tier rules as above; static tier = `PackageVisual` poster). `minWidth` 0.
  - Fades out while a dialog is open (same CSS rule). No stage when the variant has no climb or is unknown/under review.
- API:
  - GET (server loader): `/api/v1/catalog/games/:slug` (shared with the shell layout).
  - GET (client): `/api/v1/auth/session`, `/api/v1/site/legal/versions/:version`, `/api/v1/me/order-requests/:reference`, `/api/v1/media/:id` (when an attachment is required).
  - Mutations: `POST /api/v1/catalog/games/:slug/validate` (stage order, package + variant), `POST /api/v1/catalog/games/:slug/discount` (when a coupon is entered), `POST /api/v1/orders` (kind package), `POST /api/v1/me/favorites`, `POST /api/v1/availability`, `POST /api/v1/media`, `PUT /api/v1/media/:id/bytes`, `POST /api/v1/media/:id/finalize`, `POST /api/v1/media/:id/grant`.

---

## 8. Storefront: shop, accounts, news, policies, info pages, resources

Paths relative to `frontend/app/`. All routes below except the resource routes sit inside `routes/browse.tsx`; the `games/:slug/*` ones also sit inside `routes/game-shell.tsx` (game shell, hero, game-level `GameUnavailable` boundary — covered elsewhere). Shared game-section error boundary for shop/accounts routes: `GameContentError` (`catalog/game-shell.tsx`): 404 → h1/h2 "This option is unavailable" + "It may have changed or been removed. This game's other services are still available."; other errors → "This section didn't load" + "Try again. Opening this page did not create an order or payment." with "Retry this section" / "Loading section…" button; always "Back to game services" link; noindex.

---

#### `/games/:slug/shop` — Game shop list
- Example: `/games/mobile-legends/shop?region=Global&sort=price_asc`
- Module: `routes/game-shop.tsx` (loader = game loader + streamed `loadShopPage` in `shop/loaders.server.ts`) → `shop/public.tsx` `GameShop` → `ShopBrowse` → `ShopResults`; cards use `shop/artwork.tsx` `ShopArtwork` (+ `AmountTile`, `shop/region-badge.tsx` `RegionBadge`), `shop/published-price.tsx` `PublishedPrice`, `ui/list-filters.tsx` `ListFilters`. ErrorBoundary `GameContentError`.
- Access: public
- Page: filterable grid of shop products for one game (inside game shell; shell h1 names it, sr-only h2 "Products").
- States:
  - Service unavailable (`serviceAvailable(release,"shop")` false — paused/off): h2 "The shop is unavailable right now" + "Your earlier purchases are still in your account."
  - Initial loading: `ShopGridSkeleton` (4 empty `immersive-card`s, sr text "Loading available products…"); same skeleton while client resource loads.
  - Streamed SSR seed failed/null → falls back to client fetch (no false empty list).
  - Navigation in progress on same path: status "Updating products…".
  - Facets (filter options) error: `ErrorNotice` + "Retry filter options".
  - Product list error: `ErrorNotice` + "Retry shop".
  - Empty, no filters: h3 "No products yet" / "There are no products for this game yet. Check back later."
  - Empty with q/region/category/method: h3 "No matching products" / "Try a different filter or clear your search."
  - Results grid: card = artwork + title (`TitleText`) + `PublishedPrice` + meta "Delivery: {productDeliveryLabel}" + region chips (regions not already in the title) + "View details →" link (keeps `shopSearch` in state).
  - Card artwork variants: own art via `ArtworkImage` with loading frame; shared game art or invalid art → `AmountTile` ("55" + "Diamonds") or `card-art-fallback` (PLAYORA O) when title has no leading amount; load failure → "Artwork unavailable" box; lazy after first 3.
  - Region badge on art: Global globe SVG or country flags `/region-flags/{id,br,ph,ru,tr,sg,my,us}.svg`; none when region not in alias table.
  - Price variants (`PublishedPrice`): single price / `PriceRange`, discounted prices, notes "For quantity N" (supplier non-"one"), "For N items", "At each option's minimum quantity", "By option".
  - Availability line on card: supplier product with `supplier_available=false` → "Ordering temporarily unavailable"; manual product with zero stock everywhere → "Sold out".
  - Pagination: "Next products" link (`after` cursor) when `next`.
  - Query params: `q`, `region`, `category`, `method` (id/account/code/manual), `sort` (`diamonds_asc` default, `diamonds_desc`, `price_asc`, `price_desc`), `after`, preserved `service`.
  - Applied-filter chips + "Clear all" + filter count badge on "Filters" button; search error inline (ListFilters).
- Dialogs/drawers/disclosures: `ListFilters` modal, title "Shop filters" (fields Region "All regions", Product type "All product types", Delivery method "All delivery methods" / instant names / "PLAYORA staff delivery", Sort by), close button "Close filters", Apply; search field "Search shop".
- 3D: none on list (ItemStage only on detail). Game shell scenes covered elsewhere.
- API: GET `/api/v1/games/:slug/shop?<query>` (SSR + client), GET `/api/v1/games/:slug/shop/filters`; game loader reads covered by shell.

#### `/games/:slug/shop/:id` — Shop product detail and purchase
- Example: `/games/mobile-legends/shop/3f2a…-uuid?variant=global&quantity=1`
- Module: `routes/game-shop-product.tsx` (loader `loadShopProduct` in `catalog/product-loader.server.ts`) → `shop/public.tsx` `GameShop detail` → `ShopProduct` → either `ProductFlow` (manual/own product) or `shop/supplier-purchase.tsx` `SupplierPurchase` (supplier product); both render `shop/detail-intro.tsx` `ShopDetailIntro`, `shop/product-notices.tsx` `ProductNotices`, `orders/purchase-steps` `PurchaseSteps`, `orders/purchase-review-dialog.tsx` `PurchaseReviewDialog`, `ui/consent-checkbox.tsx` `ConsentCheckbox`, `ui/mobile-action-bar` `MobileActionBar`. ErrorBoundary `GameContentError`.
- Access: public browse; purchase needs signed-in customer (`role === "customer"`, no pending MFA) — otherwise sign-in link.
- Page: product detail (art/3D, summary, compatibility, buy panel, description) with stepped purchase.
- States:
  - Loader errors: non-UUID id → 404; API 400/404/422 → 404; other/timeout → 503; game slug mismatch/product game mismatch → 503; shop service off → 404 → all render `GameContentError` ("This option is unavailable" / "This section didn't load").
  - Merge alias: loader 301-redirects to survivor id keeping query.
  - Service unavailable client-side: breadcrumb (Game › Shop) + h1 "The shop is unavailable right now".
  - Client reload: "Loading current product…"; failure with no product: h1 "Product details unavailable" + `ErrorNotice` + "Retry product"; failure with saved product keeps it shown but locked.
  - Breadcrumb `DetailBreadcrumb` with "Shop" link back to list with saved filters.
  - **ShopDetailIntro** (both flows): art — `ItemStage` (see 3D) or `ShopArtwork` in aperture with region badge/amount tile/"Artwork unavailable"; eyebrow category (manual only); h1 title; eyebrow "Top-up price" (supplier method id) or "Product price"; detail `PublishedPrice`; "Delivery: …" fact (supplier only); compatibility box "Check your account region" with icon + each region, "Supported account countries: Name (CC)…", "Not available for accounts in …", other policy_kind line, eligibility regions, or fallback "Check the published options and delivery terms for compatibility."; `ProductNotices` note "Account restrictions" (list of notices; e.g. Global voucher six-country notice) when notices present; "Required for delivery" list (supplier required fields); "Sandbox product · simulated delivery" badge (supplier testing); payment note "Code delivery / Top-up delivery / Account delivery starts after verified payment and complete delivery details."; section h2 "About this product" + description + (manual) "Manual delivery by PLAYORA staff after verified payment."
  - **Manual flow `ProductFlow`** (steps choose → details → review via `PurchaseSteps`, back links on completed steps except while busy/pending):
    - Step "options": h2 "Choose your options"; Option select (labels with discount via `discountOptionLabel` or "label · CUR amount"; "Choose an available option" placeholder when none); meta "region · platform · server"; Quantity input with guidance "{min}–{max} units · {stock} in stock" or issues: "Choose an available option.", "This option is sold out.", "Only N left, below this option's minimum of M.", "Enter a whole number from M to N."; signed-in → "Continue" (disabled when invalid); session loading → `Loading` "Checking sign-in…"; signed-out → "Sign in to add recipient details. Your options are kept." + "Sign in to continue" (`/login?returnTo=`).
    - Step "recipient": h2 "Where should we deliver?" + "Enter only the game IDs asked for here. Never enter a password."; Text fields "{label} (required|optional)" with help + max length; inline validation "Enter {label}.", "Shorten {label} to N characters or fewer.", "Remove the unsupported character from {label}."; "Back to options", "Review order".
    - Summary aside "Purchase total" → `ShopTotal`: quantity issue text; "Updating price…"; "Price unavailable. [Try again]"; total with `DiscountedPrice`/`PriceLines`; dimmed `data-updating` while repricing; + "Pay from your PLAYORA wallet."
    - Session error: `ErrorNotice` + "Check sign-in again".
    - Product changed (release id changed): alert "This product changed while you were ordering. Your entries are kept. Check the options, recipient details and terms, then accept again."
    - Leave blocker (draft or busy): inline alert section h3 "Keep this purchase draft?" / "Leaving clears private recipient details." / "Stay with purchase" / "Discard draft and leave" (+ browser beforeunload).
    - Reservation recovery panel "Reservation recovery": 409 conflict → "We couldn't confirm your order yet. Check again to see the current price and availability before you confirm." + "Check again"; other 4xx/5xx → `ErrorNotice` + "Reload price and availability"; uncertain (pending, network) → "We don't know yet whether your reservation went through. Your selection is locked until we find out, and retrying won't create a second order." + "Retry reservation" + "Check my orders".
    - Consent missing on confirm: checkbox error "Tick the box to accept these terms before you continue."
    - Busy: "Placing order…"; success navigates to `/orders/:id?section=payment`.
    - Mobile: `MobileActionBar` (price + "Continue") on options/recipient steps.
  - **Supplier flow `SupplierPurchase`**:
    - Not orderable (`supplier_available=false`): status "Ordering is unavailable right now. Your existing orders are still in your account."
    - Session loading: `Loading` "Loading checkout…"; session error + "Check sign-in again"; signed-out → "Sign in to order" button (buy panel absent).
    - Form fieldset legend "Delivery details": optional Quantity ("min–max, in steps of …" / "or more"); no fields → "No details needed. Your code appears in your order after delivery." (code) or "No delivery details are required for this product."; `SupplierInput` text/number/select ("Choose…"), secret fields as password with help "Encrypted for this delivery. Never enter a PLAYORA sign-in code.", number min/max/step help; validation "Enter|Choose {label}.", "Use a shorter value.", "Enter the supported quantity shown below."
    - "Review order" button (busy state) → POST quote; quote error inline under button "We couldn't check the price. Try again." (or server message for 401/403/409/422).
    - Pre-review notices: 409 "We couldn't confirm your order yet. Review your order again to see the current price and availability."; `SupplierErrorNotice`; uncertain recovery section h3 "Check your saved order" + "Check this order".
    - Product changed notice: "The product changed. Review its current details and price before continuing. Private delivery details have been cleared."
    - Quote countdown in review: "Price valid for N seconds." / expired "This quote expired. Refresh the price before continuing." + "Refresh price"; otherwise "Continue to payment" / "Placing order…".
    - Leave blocker: h3 "Keep this purchase draft?" with "Leaving clears private delivery details." or (pending) "We're still checking whether your order was saved. Check this order before you start a new purchase."; "Stay with purchase" / "Leave this purchase".
    - Mobile action bar (price + "Continue") before review.
- Dialogs/drawers/disclosures:
  - `PurchaseReviewDialog` (FormDialog) title "Review your order": header item line + `PurchaseSteps` at review; sections "What you're buying" (`ReviewFacts` Quantity/Region/Platform/Server for manual; Quantity/Delivery/Region + `ProductNotices` for supplier; discount `ReviewSummary` Subtotal / "Discount (−N%)"), "Your details" ("Delivery recipient" / "Delivery destination", masked values, "Edit recipient"/"Edit details"), "What happens next" (3 steps), "Terms" (manual: Estimated delivery "X–Y hours after verified payment", Reservation "N minutes before payment…"; consent `ConsentCheckbox` with scrollable box "Delivery, cancellation, refund and fee terms": h3 Delivery terms / Cancellation / Refunds / Fees, supplier adds "Privacy notice (opens in a new tab)"); label "I confirm the recipient, compatibility, price and delivery terms" (manual) / "I confirm the delivery details, region, price and product terms" (supplier); footer total + primary + "Back". Uncertain-close confirm copy: manual "We couldn't confirm your reservation" / supplier "We haven't confirmed your order" with "Return to review"/"Close". Dialog suspended while leave blocker shown (manual also while product reload failed).
  - Supplier page: `Disclosure` "Compatibility and delivery terms" (delivery terms, Supported/Not supported countries, policy line, h3 Cancellation/Refunds/Fees).
- 3D: `ItemStage` (`scenes/item-stage.tsx`) replaces the art only when the product has no own art (shared `/catalog-assets/game-…` art or invalid asset) AND the title starts with an amount whose unit is "Diamonds": crystals tier 1 (<100), 3 (<500), 5 (<2000), 7 (≥2000); poster `ScenePoster` `item-crystals-1|3|5|7` (Static tier / reduced motion / no-JS); when live, group "Rotate the item" with Turn left / Turn right / Reset view (clamped ±2). Otherwise none.
- API: GET `/api/v1/games/:slug/shop/:id` (SSR + client), GET `/api/v1/games/:slug/shop/:id/price?variant=&quantity=` (manual), GET `/api/v1/auth/session`; POST `/api/v1/games/:slug/shop/:id/reserve` (manual), POST `/api/v1/games/:slug/shop/:id/quote` and POST `/api/v1/games/:slug/shop/:id/supplier-reserve` (supplier).

#### `/accounts` — Account marketplace (all games)
- Example: `/accounts?slug=mobile-legends&currency=USD&sort=price_asc`
- Module: `routes/accounts.tsx` (no loader, no route ErrorBoundary → parent/root) → `resale/market.tsx` `AccountMarket` → `MarketResults`; `resale/market-filters.tsx` `MarketFilters` (ListFilters), `resale/market-games.tsx` `MarketGames`, `resale/account-presentation.tsx` `AccountCard`, `availability/accounts.tsx` `AccountAlerts`. (`resale/filter-panel.tsx` `MarketFilterPanel` is not imported anywhere outside tests — unused.)
- Access: public (alert form needs sign-in server-side; unsure how anonymous submit renders — via shared `Form` error).
- Page: h1 "Accounts for sale", "Sell an account →" link (`/sell/new`), filters, card grid.
- States:
  - Loading: status with sr "Loading available accounts…" + one skeleton `account-card-skeleton`.
  - Error: `ErrorNotice` + "Try again".
  - Result count status "N account(s) in this view" + " · More available" (focused after filters applied).
  - Empty variants: "No available accounts match these filters." / (paged) "There are no more accounts in this view." / "No accounts are available right now."
  - Pagination: "More accounts" (next cursor), "First accounts" when `after` set.
  - AccountCard: game label, title, `AccountFacts` (Rank/Region/Heroes/Skins, "Not specified" fallbacks), optional selling-point excerpt, `AccountPrice` ("Total price", amount or "Price awaiting review", discounted champagne price, "Includes 5% buyer commission"), "View account →" link to `/games/:slug/accounts/:id`; media: first image, "Video" chip when listing has video, placeholder "No account screenshot", failed image "Image unavailable".
  - Query params: `search`, `region`, `rank`, `slug`, `currency`, `max_minor` (shown as max price), `sort` (`newest` default, `price_asc`, `price_desc`), `after`.
  - Filter validation (in modal/search): "Enter a positive price with at most two decimal places.", "Enter a three-letter listing currency, such as USD.", "Enter a listing currency to compare prices."
  - Game choices (in modal, `MarketGames`): "All games", "Selected game: {slug}", status "Loading games with available accounts…", error + "Retry game choices", "More game choices".
  - Alerts disclosure content (`AccountAlerts`): h2 "Account availability alerts" + "Get an email when a matching account is listed. Alerts don't reserve accounts or prices."; form "Follow account availability" with Game select ("Select a game"), Region/Rank/Currency/Max price (optional), consent "Email me about matching account availability…", submit "Save account alert"; error "Use a price with up to two decimal places."; success "Account alert saved. Manage your alerts".
- Dialogs/drawers/disclosures: `ListFilters` modal "Account filters" (Game, Account region, Account rank, Listing currency w/ help "For example, USD. Needed to filter by price.", Maximum price, Sort accounts) + search "Search accounts"; chips/Clear all; `Disclosure` "Get notified about accounts".
- 3D: none.
- API: GET `/api/v1/accounts?search=&region=&rank=&slug=&currency=&max_minor=&sort=&after=`, GET `/api/v1/accounts/games?after=`, GET `/api/v1/games` (alert game list); POST `/api/v1/availability`.

#### `/accounts/:id` — Legacy account detail (redirect)
- Example: `/accounts/3f2a…-uuid?step=review`
- Module: `routes/account-product.tsx` (loader `legacyAccountLoader` in `resale/legacy-loader.server.ts`; component `AccountProduct` from `resale/market.tsx`; no route ErrorBoundary → parent/root).
- Access: public
- Page: redirect shim to the game-scoped account page.
- States:
  - Valid public listing → 302 to `/games/{listing.slug}/accounts/{id}` keeping only `step=review` and a valid v4 `request` reference.
  - Non-UUID id or API 404 → thrown 404 "Account listing unavailable"; other failure / id or slug mismatch → 503 (rendered by an ancestor error boundary, unsure which — browse layout has none, so root `ErrorBoundary`).
  - The `AccountProduct` component here is effectively never rendered since the loader always redirects or throws (unsure: only on client-side navigation without loader? loader still runs).
- Dialogs/drawers/disclosures: none.
- 3D: none.
- API: GET `/api/v1/accounts/:id` (server only).

#### `/games/:slug/accounts` — Game account listings + wanted accounts
- Example: `/games/mobile-legends/accounts`
- Module: `routes/game-accounts.tsx` (loader = game loader) → `catalog/game-accounts.tsx` `GameAccounts` → `resale/market.tsx` `AccountMarket gameSlug` → `GameMarket` → `MarketResults` + `resale/wanted.tsx` (`useWantedAccounts`, `WantedTeaser`, `WantedAccounts`, `AccountRequest`). ErrorBoundary `GameContentError`.
- Access: public
- Page: game-scoped account grid (sr h2 "Listings", card h3), then wanted/request footer.
- States:
  - Accounts service unavailable: h2 "Accounts are currently unavailable" + "This game isn't taking new account purchases. Your existing purchases are still in My account."
  - All `/accounts` list states above (loading skeleton, error/Try again, count, three empty messages, More/First accounts, cards), without the Game filter field; "Sell an account →" link → `/sell/new?slug=:slug`.
  - Wanted accounts present: header teaser link "Wanted accounts ↓" (smooth scroll unless reduced motion); footer section eyebrow "Sell to PLAYORA", h2 "Wanted accounts", "Own a matching account? Start a sale and we'll review it.", list of up to 6 items (h3 title + optional description), "Sell your account" (`/sell/new?slug=`), row "Looking for a different account? …" + "Request an account" (`/support?account_request=:slug`).
  - No wanted items (empty or failed read): `AccountRequest` section h2 "Looking for a specific account?" / "Message our team with what you want to buy." / "Request an account".
  - Wanted still loading: footer renders nothing (settled guard).
  - `service=accounts` param preserved when list is embedded in the hub (unsure: only applies when pathname lacks `/accounts`, i.e. hub usage).
- Dialogs/drawers/disclosures: `ListFilters` "Account filters" modal; `Disclosure` "Get notified about accounts" (AccountAlerts with game fixed, no Game select).
- 3D: none (game shell scenes covered elsewhere).
- API: GET `/api/v1/accounts?…&slug=:slug`, GET `/api/v1/games/:slug/wanted-accounts`, GET `/api/v1/games` (alerts); POST `/api/v1/availability`.

#### `/games/:slug/accounts/:id` — Game account detail and reservation
- Example: `/games/mobile-legends/accounts/3f2a…-uuid` (review: `?step=review`, recovery: `&request=<uuid-v4>`)
- Module: `routes/game-account.tsx` (loader `loadAccountProduct` in `catalog/product-loader.server.ts`) → `catalog/game-accounts.tsx` `GameAccounts detail` → `resale/market.tsx` `AccountProduct` → `ProductTerms` (`resale/account-presentation.tsx`) with gallery `resale/gallery.tsx` `AccountGallery` + `media/viewer.tsx` `MediaViewer`; purchase `Purchase` inside `orders/request-recovery.tsx` `RequestJourney`; `BuyerBreakdown` (`resale/commission-fields`), `FavoriteButton` (`orders/favorites`), `AccountAlerts`. ErrorBoundary `GameContentError`. (`resale/listing-media.tsx` is staff inventory only — not used here.)
- Access: public browse; reservation requires signed-in customer without pending MFA.
- Page: gallery column, sticky summary with h1/facts/purchase, description and terms.
- States:
  - Loader errors: non-UUID → 404; API 400/404/422 → 404, other → 503; accounts off → 404; listing id mismatch → 503; listing for another game → 404 → `GameContentError`.
  - Accounts unavailable client-side: breadcrumb (Accounts) + h1 "Accounts are currently unavailable".
  - Client loading/reload: h1 "Account details" (with `data-detail-loading`) + "Loading account…"; error → `ErrorNotice` + "Try account again"; wrong game (client) → "This account is not available for this game. Choose an account from this game's marketplace."; back link "← Account marketplace" (no listing) or breadcrumb "Accounts" (returns to saved market filters or `/accounts` if came from global market).
  - Gallery: empty → placeholder "No screenshots provided" + "Use the account details below, or ask support for more information."; cover image with overlay "Open picture N in viewer" + caption "Reviewed screenshot N of M"; video-only/selected video → play button "Play video" + duration + caption "Video · m:ss"; cover load failure → "Image unavailable" placeholder; thumbnail group "Choose screenshot" (pressed state, failed thumb → O fallback), "Video" thumb; "View full screen".
  - Summary: label "{Game} account", h1 title, `AccountFacts`.
  - Purchase panel, listing `state !== "published"`: "Account availability" section with price + "This account is {state} and can't be reserved right now." + "Browse available accounts".
  - Purchase panel, published: commission → "Purchase summary" + `BuyerBreakdown` (Base · PLAYORA fee 5% · Total) else `AccountPrice summary`; "Delivery in X–Y hours" / "After verified payment"; "Continue" (→ `?step=review`); "Nothing is reserved or charged yet."; `MobileActionBar` (price + Continue) when not reviewing.
  - Help area: "Refresh availability & terms" (disabled while loading), `FavoriteButton` ("Save to favorites" / "Saved to favorites" / error "Favorite could not be saved"), "Ask about this account" (`/support?listing=`), "Account purchase reviews →" (`/games/:slug/reviews?service=account_sale`).
  - Info column: `AccountDescription` h2 "About this account" (Seller's description, description text, attributes dl, skin collection), `AccountConditions` h2 "Delivery & buyer terms" (`AccountDeliveryFacts` Estimated delivery / Initial inspection).
  - Request recovery (`RequestJourney`, when `?request=` present): section "Interrupted request" h2 "Resume your request" / "Your request was saved"; "Checking whether your request was saved…"; saved → "Your saved order is ready in My account…" + "View your saved order"; signed in not found → "We haven't found a saved order for this reference yet…"; signed out → "Sign in to recover a saved order. Private answers and your acceptance were not saved."; error notice.
  - Reservation in review dialog: session loading `Loading` "Checking sign-in…"; session error + "Check sign-in again"; signed out or MFA pending → "Sign in to reserve this account" (`/login?returnTo=…?step=review`); consent missing "Accept the price and terms to reserve this account."; 409 → "We couldn't reserve this account with the details you reviewed. Check its current price and availability before confirming again." + "Refresh price and availability"; other errors `ErrorNotice`; busy "Placing order…"; existing saved request → navigates to payment page; success → `paymentPage(order)`.
- Dialogs/drawers/disclosures:
  - `PurchaseReviewDialog` "Review your order" (item "{Game} · {title}", stepper at review, buying section titled "Delivery & inspection": `AccountDeliveryFacts`, `BuyerBreakdown`, nested `Disclosure` "Account details" (facts + description); next step "After reserving, pay from your PLAYORA wallet before the deadline shown on your order."; consent "I accept the price, buyer terms and site terms." with box "Sale agreement and buyer terms" (h3 Sale agreement / Ownership transfer / Disputes & acknowledgement); total `AccountPrice`; Back; primary "Continue to payment").
  - `MediaViewer` label "Account media" (zoom group Zoom out / Fit to screen / Zoom in, keyboard +/−/0/arrows, "Close viewer", per-item "Picture N", failure "Picture unavailable", video "Video can't play here.").
  - Disclosures: "Skin collection · {note}" with per-category nested disclosures "{category} · N skins" (or "This account has no skins."); "Sale agreement", "Ownership transfer", "Disputes & acknowledgement" (in `AccountAgreements`); "Availability notifications" (AccountAlerts with listing id: game/criteria fields hidden, consent + "Save account alert").
- 3D: none (Accounts art in shell covered elsewhere).
- API: GET `/api/v1/accounts/:id` (SSR + client), GET `/api/v1/auth/session`, GET `/api/v1/me/order-requests/:reference`; POST `/api/v1/accounts/:id/reserve`, POST `/api/v1/me/favorites`, POST `/api/v1/availability`; game loader covered by shell.

#### `/games/:slug/news` — News & guides list
- Example: `/games/mobile-legends/news?kind=guide&q=rank`
- Module: `routes/game-news.tsx` (loader `loadNews` in `news/loaders.server.ts`, `Cache-Control: no-store`) → `news/public.tsx` `NewsIndex` → `NewsResults` → `news/news-card.tsx` `NewsCard` (art via `ShopArtwork`). ErrorBoundary `news/error.tsx` `NewsError`.
- Access: public
- Page: searchable news grid (sr h2 "Articles").
- States:
  - Loader: bad slug → 404; API 403/404/422 → 404; other → 503 → `NewsError`: 404 h2 "This article is unavailable" / "It may have been taken down. Your game and news filters are kept."; else "News could not be loaded" / "Your place is kept. Try again when you're back online."; "Retry news" / "Checking news…", "Back to news & guides"; noindex; meta noindex when no data.
  - Empty: "No articles match. Try another search or come back later." + "Clear news filters".
  - Grid: lead layout (first card large) when ≥3 items and no `after`; NewsCard overlay title link + meta kind label (Updates / Patch notes / Guides) + date + game version; art states as ShopArtwork (image, loading frame, "Artwork unavailable", no amount tile).
  - Count status "Showing N article(s)".
  - "Load more" (fetcher append, focus first new card; "Loading…" busy) and "Back to the newest articles" when paged.
  - Query params: `q`, `kind` (`update`/`patch`/`guide`), `after`.
- Dialogs/drawers/disclosures: `ListFilters` modal "News filters" (Reading type: "All articles", Updates, Patch notes, Guides); search "Search news and guides" with submit "Search articles".
- 3D: none.
- API: GET `/api/v1/games/:slug/news?q=&kind=&after=` (server loader; load-more via route fetcher → same loader).

#### `/games/:slug/news/:article` — News article
- Example: `/games/mobile-legends/news/season-32-patch-notes?kind=patch`
- Module: `routes/game-article.tsx` (loader `loadArticle`) → `news/public.tsx` `NewsArticle` → `news/content.tsx` `ArticleContent` (+ `ArticleImage`, `ArticleVideo`, `ContentBlock`), `MediaViewer`, `NewsCard`. ErrorBoundary `NewsError` (h1 variant). (`news/blocks.tsx` and `news/video-block.tsx` are editor/admin components; public video rendering is `ArticleVideo` in content.tsx.)
- Access: public
- Page: long-form article with related news and service links.
- States:
  - Loader: bad slug/article → 404; API 403/404/422 → 404, else 503 → `NewsError` h1 "This article is unavailable" / "News could not be loaded"; meta "Article unavailable — PLAYORA" noindex.
  - Server `redirect` flag → 302 to the current article slug (filters kept).
  - Header: kind line with game tag ("{Game} · Patch notes"), h1, summary, byline "By {author|PLAYORA Editorial Team}", "Published {date}", "Updated {date}" (only if differs), "Game version …".
  - Cover figure (if asset) with expand button + source caption; image failure → "Artwork unavailable".
  - "In this article" contents nav when >1 heading block.
  - Body block kinds: heading (h2/h3 by level), paragraph, quote, code (focusable "Code example"), link (or "{text} · Link unavailable" when unsafe URL), list, image (figure + caption · source, opens viewer), video (16:9 `<video controls>`; "Video unavailable." when no id/failure), gallery/image row (group, up to 4 images), table (scrollable region with caption).
  - "Sources & attribution" aside + "Read the source" link (safe URL only).
  - Related: "More news" grid of up to 3 same-kind NewsCards; related read failed → "More news couldn't load. This article is still here." + "Try again"; none → section absent.
  - Service nav "{Game} services" with Boosting/Shop/Accounts links only for active services.
  - Breadcrumb "News & guides" (inside shell) or "← Back to news & guides".
- Dialogs/drawers/disclosures: `MediaViewer` "{title} images" (zoom controls, Close viewer, "Picture unavailable").
- 3D: none.
- API: GET `/api/v1/games/:slug/news/:article`, GET `/api/v1/games/:slug/news?kind=<kind>` (related) — both server loader.

#### `/terms` and `/policies/:kind` — Terms and policies
- Example: `/terms`, `/terms?version=playora-terms-2026-11-03-wallet`, `/policies/privacy`, `/policies/refunds?version=…`
- Module: `routes/terms.tsx` (loader `loadTerms` in `site/loaders.server.ts`), `routes/policy.tsx` (loader `loadPolicy` in `site/policy-loader.server.ts`) → `site/policy-document.tsx` `PolicyDocument` → `site/policy-text.tsx` `PolicyText`. ErrorBoundary `site/policy-error.tsx` `PolicyError`.
- Access: public
- Page: versioned legal reader with document list and contents.
- Valid `:kind`: `terms`, `privacy`, `refunds`, `account_sales`, `contact`, `delivery`, `cookies`, `complaints` (and it must exist in the loaded version's `sections`, else 404).
- States:
  - Published content: label "Terms and policies", h1 section title or "Account terms and privacy"; meta "Version: …" + "Updated {date}"; "Print this policy" button.
  - Development preview (no published release, local env): h1 "Development preview account terms" with preview text; production with no published/valid terms → 503.
  - Requested version (`?version=`): notice "You are reading the requested agreement version. Read the current published version. Your accepted agreement is not changed by viewing a newer version."; invalid version label → 404.
  - Document nav "Policy contents" (Account terms + each section, `aria-current`) only when sections exist.
  - `PolicyText`: "Contents · N sections" disclosure / sticky column (≥1024) "Jump to a policy section" when >1 heading; clause h2s.
  - Footer links "Your data and privacy" (`/privacy`), "Ask a question" (`/contact`).
  - Error (`PolicyError`): h1 "This policy isn't available"; 404 "This section isn't in the version you asked for, or the link is wrong."; other "We couldn't load this policy. Try again. We don't show a different policy in its place."; "Requested version: …"; "Try again", "Current policy", "All terms & policies", "Contact support"; noindex.
- Dialogs/drawers/disclosures: `Disclosure` "Contents · N sections" (phones).
- 3D: none.
- API: GET `/api/v1/site/legal` or `/api/v1/site/legal/versions/:label` (server).

#### `/how-it-works` — How PLAYORA works
- Example: `/how-it-works`
- Module: `routes/how-it-works.tsx` (loader `loadHome`) → `site/how-it-works.tsx` `HowItWorks`.
- Access: public
- Page: static explainer h1 "How PLAYORA works" + sections Buying, Paying, Safety, Selling, Questions.
- States:
  - Normal (hardcoded copy).
  - Support hours line ("Support hours: …") and "Email: …" link shown only when home content has them; home read failure falls back to `defaultHome` (no error state).
  - Actions "Choose your game", "Contact PLAYORA", "Terms and policies".
- Dialogs/drawers/disclosures: none.
- 3D: none.
- API: GET `/api/v1/site/home` (server, failure → defaults).

#### `/contact` — Contact PLAYORA
- Example: `/contact`
- Module: `routes/contact.tsx` (loader `loadHome`) → `site/contact.tsx` `Contact` (channels from `site/contact-config.ts`).
- Access: public (no sign-in check; "/support" link guards itself).
- Page: "Back to PLAYORA", h1 "Contact PLAYORA", panels "Message us" and "Other ways", aside "Can't sign in?".
- States:
  - Support hours line only when published.
  - Email channel uses published contact email or default `contactEmail`.
  - Social channels (Discord, WhatsApp, Instagram): configured → external link "Opens in a new tab"; unconfigured → disabled row "Link not available yet" (all three currently configured).
  - "Go to your messages" (`/support`) + "If you're not signed in, you'll sign in first and come straight back."; "Email for account access".
- Dialogs/drawers/disclosures: none.
- 3D: none.
- API: GET `/api/v1/site/home` (server).

#### `/availability/unsubscribe` — Stop package availability emails
- Example: `/availability/unsubscribe#<token fragment parsed by parseLink>`
- Module: `routes/availability-unsubscribe.tsx` → `availability/unsubscribe.tsx` `Unsubscribe` → `UnsubscribeLink` (token from URL hash, re-keyed on hashchange).
- Access: public (token link)
- Page: h1 "Stop package availability emails".
- States:
  - SSR / no JS: hash empty → shows invalid message (unsure: initial server render shows "expired" text until hydration reads the hash).
  - Missing/unparseable fragment or `current=false`: "This link has expired or has already been used."
  - Checking: "Checking this unsubscribe link…".
  - Current: "Confirm to stop availability emails for the package in this link. Your order update emails aren't affected." + "Stop these availability emails" (disabled while busy).
  - Done: "These availability emails are stopped. An email already being sent may still arrive."
  - Inspect error: `ErrorNotice` + "Retry link check"; confirm error: `ErrorNotice` (button remains).
  - Always: "Sign in to manage all package alerts" (`/availability`).
- Dialogs/drawers/disclosures: none.
- 3D: none.
- API: POST `/api/v1/availability-link/inspect`, POST `/api/v1/availability-link/confirm`.

#### Non-page resources — `/sitemap.xml`, `/sitemap-pages.xml`, `/robots.txt`, `/games/:slug/news/sitemap.xml`
- Modules: `routes/sitemap.ts`, `routes/sitemap-pages.ts` → `brand/sitemap.server.ts` `publicSitemap("index"|"pages")`; `routes/robots.ts`; `routes/news-sitemap.ts`.
- Access: public
- `/sitemap.xml`: XML `sitemapindex` listing `/sitemap-pages.xml` plus `/games/:slug/news/sitemap.xml` for each published, unpaused game with active news.
- `/sitemap-pages.xml`: XML `urlset` of `/`, `/games`, `/accounts`, `/terms`, `/how-it-works`, `/contact`, plus per active game `/games/:slug` and active `/boosting`, `/accounts`, `/shop`, `/news` (all-off games skipped).
- Both: 503 "Public sitemap unavailable" (`Retry-After: 300`) when origin unconfigured, catalog read fails/times out (8 s), >50 games per page, duplicate/invalid slug, cursor loop, or >100 pages.
- `/robots.txt`: `User-agent: * / Allow: / / Sitemap: {origin}/sitemap.xml`; 503 (same `unavailable()`) when origin unconfigured.
- `/games/:slug/news/sitemap.xml`: `urlset` of article URLs with `lastmod`; 503 "Public site origin is not configured"; invalid slug → 404 "Not found"; API 403/404/422 → thrown 404 ("Article unavailable"), other failure → 503 ("News unavailable").
- API: GET `/api/v1/catalog/games?after=` (sitemaps), GET `/api/v1/games/:slug/news-sitemap`.
- 3D: none.

---

## 9. Workspace lists shared by customer, admin and booster: orders, wallet, favorites, availability, messages, activity, privacy

Shared notes for this section:
- Every route is wrapped in `<Identity title=... capability=...>` (sign-in, MFA, permission and session states are in section 5). The `title` is the page h1.
- **ListPill tones** (`ui/list-rows.tsx`, `ui/list-rows.css`): `action` = amber (`--warning`, hand-pointing icon), `working` = info/blue-violet (`--info`, hourglass), `done` = green (`--success`, check-circle), `closed` = neutral (`--surface-3`/muted, minus-circle), `problem` = rose (`--danger`, warning-octagon). Pill always carries icon + word.
- **ListFilters** (`ui/list-filters.tsx`): toolbar with a search form (inline field error + focus when a `validate` is passed; none of the routes below pass one, so search errors never appear here), a "Filters" trigger button with a count badge, a row of removable chips (`aria-label="Applied filters"`, each "Remove … filter: …", plus "Clear all"), and a `Dialog` (`.list-filter-dialog`) titled with the `title` prop, close button "Close filters", fields, footer "Reset filters" / "Cancel" / "Apply filters". Field-level errors exist in the component but are only produced by a `validate` prop (unused here).
- **DataTable** (`ui/data-table.tsx`, admin lists): states `loading` (skeleton rows, sr "Loading <label>"), `error` (PanelState "<Label> could not be loaded" + "Try again"), `empty` (PanelState with the page's empty copy), `rows`. Rows-only settings: density toggle "Comfortable"/"Compact", "Columns" popover (fieldset "Show columns"), note "Sorting applies to this page". Per-row "Actions for <row>" menu (dots-three button → `ul.data-table-menu`). `SavedViews` nav of view links (current marked). `TablePagination`: numbered "Previous"/page links/"Next", status text "Showing a–b …; more on the next page" / "Showing a–b of n …" / "No … on this page"; it adds `from` and `pages` query params.
- **RegionError** (`ui/feedback.tsx`): alert with warning icon + the region's sentence + optional "Try again" (disabled while a rate-limit `retryAt` is pending).
- **Global action-verification modal** (identity/api.ts → `verifyAction`): any mutation answered with 403 `recent_auth_required` opens the shared verification modal (authenticator or email code); the label comes from `actionLabel()` (e.g. "Request this wallet withdrawal", "Continue this privacy request", "Open your protected delivery action"). Cancelling yields "Verification was cancelled. Your action was not submitted; your changes are still here." Section 5 covers it; it is noted here where it can trigger.

---

#### `/orders` — Orders (customer list)
- Example: `/orders?state=in_progress&search=mobile`
- Module: `frontend/app/routes/orders.tsx` → `frontend/app/orders/list.tsx` (`OrderList` → `OrderListView`), helpers `orders/model.ts` (`states`, `stateOption`, `orderStatus`, `orderStatusName`), `orders/presentation.ts` (`nextAction`, `orderKind`, `orderDestination`), `orders/shop-outcome.tsx` (`shopRefundText`), `ui/list-rows.tsx`, `ui/list-filters.tsx`
- Access: customer (capability "account")
- Page: card list of the customer's orders with filters and cursor pagination.
- States:
  - Loading first page: `ListSkeleton variant="cards"` (sr "Loading orders…"), no results bar.
  - First-load failure: `RegionError` "We couldn’t load your orders." + "Try again".
  - Refresh failure with list shown: `RegionError` "We couldn’t refresh your orders." (no retry button) above the still-visible list.
  - `ResultsBar`: "N order(s)" plus " · more on the next page" when a next cursor exists; "Refresh" button turns "Refreshing…" (disabled) while loading; count text empty when 0.
  - Empty, no filters: `EmptyPanel` "No orders yet" + "Your boosts, purchases and accounts will appear here." + button "Browse <Game>" when exactly one live game in root navigation, otherwise "Explore games" (→ `/games`).
  - Empty with search/state filter: `EmptyPanel` "No orders match these filters" + text button "Clear filters".
  - Filters: `ListFilters` title "Filter orders"; search "Search game or full order ID" / submit "Search"; dialog field "Order status" with "All statuses" + Submitted, Needs information, Quoted, Awaiting payment, In queue, In progress, On hold, Completed, Rejected, Cancelled, Expired; chips for active search/status.
  - Order card (`Link.order-card`, whole card clickable, chevron): game name, status pill, "Unread messages" `UnreadBadge` when `order.unread`, meta segments `orderKind` · "Ref <8-char id mono>", next-action line, optional refund note, "Accepted total" price (only when `accepted_price`), "Updated <date>".
  - Status pill text/tone per `orderTone`: shop `shop_resolution=failed` → "Delivery failed" (problem/rose); shop `processing` → "Delivery processing" (working); `needs_information`, `quoted`, `awaiting_payment`, `on_hold` → action/amber; `completed` → done/green; `cancelled`, `rejected`, `expired` → closed/neutral; `submitted`, `queued` ("In queue"), `in_progress` → working. Supplier labels map `supplier_delivery_started` "Delivery started", `supplier_delivery_delayed`/`supplier_delivery_review` "Delivery processing".
  - Next-action line (`nextAction`) variants: "Waiting for staff review", "Update your request", "Review your quote", "Check payment instructions", queued: "Follow delivery" (shop) / "Follow your account transfer" (account) / "Follow your booster and setup"; in progress: "Review shop delivery" / "Review account delivery" / "View progress and proof"; "Review the hold and contact support"; completed: "Review delivery and purchase feedback" / "View delivered account" / "View proof and purchase feedback"; closed: "Review history or start a new order"; shop failed "Review the delivery decision and contact support"; shop processing "Follow delivery".
  - Shop refund note (`shopRefundText`): "Refunded $X to wallet", "Partially refunded $X to wallet", or "No refund issued" (failed shop with no refund).
  - Price variants: plain accepted total; discounted (struck "Original price" was-price + `offLabel` "N% off" badge).
  - Pagination: `ListPager` "← Newest orders" (when `after` set) and "Next orders →" (when `next`).
  - Scroll restore: returning from a record scrolls the previously opened card into view (in-memory anchor, cleared on session change).
- Dialogs/drawers/disclosures: `ListFilters` dialog "Filter orders".
- 3D: none
- API: GET `/api/v1/orders?after=&state=&search=`. No mutations.

#### `/admin/orders` (admin host `/orders`) — Orders queue (admin variant)
- Example: `/admin/orders?state=queued&assigned=unassigned`
- Module: `frontend/app/routes/orders-admin.tsx` → `orders/list.tsx` (`OrderList admin`) → `frontend/app/orders/admin-list.tsx` (`AdminOrderList`), `orders/admin-views.ts` (`orderViews`, `matchOrderView`), `ui/data-table.tsx`
- Access: admin (capability "admin")
- Page: staff orders table with saved views, filters, row actions and numbered pagination.
- States:
  - DataTable loading (skeleton rows, sr "Loading orders"), error ("Orders could not be loaded" + error message + "Try again"), rows.
  - Empty, no filters: "No orders yet" / "New requests and purchases appear here."
  - Empty with filters: "No orders match these filters" / "No orders match the current queue filters. Adjust or clear the filters to continue." + "Clear order filters".
  - Toolbar: `SavedViews` "Saved order views": "All orders", "Needs quote" (state=submitted), "Needs assignment" (queued + unassigned), "In progress"; the exactly matching view is marked current. "Refresh orders" button (disabled while loading).
  - Filters (`ListFilters` "Filter orders"): search "Search game or full order ID"; "Order status" (same 11 states); "Game slug" (text, max 80); "Order type": All types / Custom boost / Fixed pack / Account purchase / Shop purchase; "Customer ID"; "Assignee ID or unassigned"; "Created from (UTC, inclusive)" and "Created until (UTC, exclusive)" (date inputs). Chips per active filter.
  - Columns: Order (link "Order <id8 mono>"), Customer (id8 mono or "Unavailable"), Game, Product (`orderKind`), Status pill, Total (money or quiet "Not agreed"), Assigned booster (id8 or quiet "Unassigned"), Payment (hidden by default: "No agreement", "Not paid yet", "Waiting for payment", "Payment received, being checked", "Paid", "Closed without payment", fallback "Being checked", or "No accepted price yet"), Updated (local date-time). Sortable columns: Game, Product, Status, Total, Updated.
  - Staff status tones (`staffTone`): shop failed → problem/rose; `submitted` → action/amber; `completed` → done; cancelled/rejected/expired → closed; everything else (incl. needs_information, quoted, awaiting_payment, queued, in_progress, on_hold, shop processing) → working.
  - Row actions menu: staff action by state (`staffAction`): "Review request" (submitted→request), "Review clarification" (needs_information→messages), "Review quote", "Check payment", "Review work" (queued/in_progress/on_hold→fulfillment), "Review history"; plus "Customer's orders" (filters by customer) when a customer id exists.
  - Display settings: density Comfortable/Compact, Columns chooser (Payment column toggle), "Sorting applies to this page".
  - `TablePagination` "Order pages" with Previous / numbered pages / Next and "Showing …" status.
  - Scroll restore to last opened row.
- Dialogs/drawers/disclosures: `ListFilters` dialog "Filter orders"; DataTable "Columns" popover; per-row "Actions for order …" menu.
- 3D: none
- API: GET `/api/v1/admin/orders?after=&search=&state=&game=&kind=&customer=&assigned=&from=&to=`. No mutations.

---

#### `/account/wallet` — Wallet (customer)
- Example: `/account/wallet`, `/account/wallet?action=topup&amount=2500&order=<uuid>`, `/account/wallet?topup=<uuid>`, `/account/wallet?withdrawal=<uuid>`, `/account/wallet?entry=<uuid>`, `/account/wallet?grant=<uuid>`
- Module: `frontend/app/routes/wallet.tsx` → `frontend/app/wallet/page.tsx` (`WalletPage`, `TopupRow`, `WithdrawalRow`, `AutoCheckout`), `wallet/actions.tsx` (`WalletActions`), `wallet/request-dialog.tsx` (`RequestDialog`), `wallet/request.tsx` (`WalletRequest`), `wallet/activity.tsx` (`WalletActivity`, `SelectedEntry`, `WalletEntryReceipt`), `wallet/summary.tsx` (`SpendingCreditSummary`), `wallet/grant-receipt.tsx` (`SelectedGrant`, `GrantReceipt`), `wallet/presentation.tsx` (`WalletHistory`, `WalletRecordLink`), `payments/preparation-dialog.tsx` (`PreparationDialog`)
- Access: customer (capability "account")
- Page: balance overview, top-up/withdraw actions, history disclosures, receipts in dialogs.
- States:
  - Loading: sr "Loading your wallet…"; balance grid shows "Available cash" "—" (`data-state="unavailable"`); history disclosures show "Loading top-ups…" / "Loading withdrawals…"; Withdraw disabled with reason "You can withdraw once your balance has loaded." (Top up still enabled).
  - Load failure: `RegionError` "We couldn’t load your wallet." + "Try again" inside the "Your wallet" panel; balance grid and histories hidden; Withdraw disabled with the same reason.
  - Loaded overview: h2 "Your wallet", "Refresh wallet" text action (disabled while loading); "Available cash" figure; "Held for withdrawals" secondary figure + "Already excluded from available cash".
  - Spending credit (cash vs credit): `SpendingCreditSummary` only when `promo_available_minor` ≠ 0: h3 "$X spending credit", "Used before cash for eligible purchases. Spending credit cannot be withdrawn and has no expiry." + disclosure "Eligible categories and shared limits" listing Shop / Accounts / Boosting "Up to $X" (non-zero only) and "Categories may share the same credit. These limits are not separate balances." Absent when credit is 0.
  - Frozen wallet: alert "Spending and withdrawals are paused while our team reviews a payment. Contact support"; Withdraw disabled.
  - Order return context (`?order=` or remembered top-up→order mapping): line "Back to your order · Pay for it from your wallet there."
  - Top-ups history (`WalletHistory` "Recent top-ups", count badge, "Payment status and receipts"): rows "$X top-up", date, status, link "Continue top-up" (awaiting_payment) or "View top-up"; empty "No top-ups yet."
  - Top-up status labels (`topupStatus`): new/creating "Preparing your invoice", awaiting_payment "Awaiting payment", confirming "Verifying payment", settled "Credited to wallet", review "Under review", terms_review "Invoice terms under review", uncertain "Checking invoice with NOWPayments", failed "Failed", expired "Expired"; unknown states print the raw state with spaces.
  - Withdrawals history ("Withdrawal requests", "Held funds, transfer status and proof"): rows "$X withdrawal", "<date> · BNB Smart Chain", status, "View withdrawal"; empty "No withdrawal requests yet."
  - Withdrawal status labels (`withdrawalStatus`): pending "Held for review", processing "With our team", completed "Withdrawal completed", failed "Failed · funds returned".
  - Polling: while any top-up is new/creating/awaiting_payment/confirming/uncertain or withdrawal pending/processing, refetch every 15 s (2.5 s while the selected top-up is preparing) and on window focus.
  - Balance activity (`WalletActivity`, "Recent balance activity", "Purchases, refunds and wallet changes"): "Refresh activity" button; `ErrorNotice` on failure; "Loading wallet activity…"; rows titled by source (or "Historical wallet activity") with kind label (Purchase, Refund, Wallet top-up, Account sale proceeds, Boost earnings, Spending credit, Withdrawal requested, Withdrawal sent, Withdrawal hold released, fallback "Wallet activity") · date, signed amounts "+$X cash" / "$X spending credit" / "$X withdrawal hold", link "View receipt"; empty "No wallet activity in this page."; pager "Newest activity" / "Older activity" (`activity_after` param).
  - Spending credit grants (only when `grants.length > 0`): "Your spending credit" disclosure, rows "$R remaining of $A", "For <categories> · No expiry · Cannot be withdrawn", "View credit grant".
  - Top-up / withdrawal receipt dialog states (`WorkspaceDialog` "Your top-up" / "Your withdrawal"): `TopupRow` (amount, status, "Fixed|Floating exchange rate · Processing fee paid by you|PLAYORA", for review/terms_review/uncertain "Keep this request for reference. Contact support if you need help.", "Continue to NOWPayments" when awaiting_payment with checkout URL, date · id); settled top-up with order context adds button "Back to your order"; `WithdrawalRow` (amount, status, "N USDT · BNB Smart Chain", disclosure "Destination and transfer details" with receiving address, "Transfer sent <time>", "Transaction hash recorded by staff …", "Reason from staff · …"); still loading "Checking the request…"; not found "We can’t find this request in your wallet. Contact support and include its reference." Dialog stays closed while an action/entry/grant dialog or auto-checkout is active.
  - Auto checkout (`AutoCheckout`, after a fresh top-up): `PreparationDialog wallet` "Preparing your wallet top-up." with loader; after 15 s "This is taking a little longer. We’re still checking your payment link." + "Contact support"; button "View wallet while we wait"; auto-redirects to the NOWPayments URL once `awaiting_payment` + checkout URL; ends silently on error/missing/review states or bfcache return.
  - Top up dialog (`RequestDialog kind="topup"`, h2 "Top up your wallet", close button): "Checking wallet terms…"; terms load failure `RegionError` "We couldn’t load the wallet terms." + Try again; top-ups unavailable "Wallet top-ups are currently unavailable. Check again for current funding terms." + "Check again"; form (`WalletRequest`) h3 "Amount to add": `MoneyInput` "Amount to add" (USD), "Minimum $X", prefill from `?amount=` "Set to the $X your order needs." or raised "Your order needs $X. The minimum top-up is $M, so the amount is set to that."; fee copy ("Your NOWPayments quote includes the processing fee on top of the amount you add." vs "PLAYORA pays the NOWPayments processing fee." + fixed "The crypto quote is fixed until it expires." vs floating "The exchange rate may change while the payment is processed." + "Your wallet is credited after payment verification."); "Wallet credit after verification $X" when valid; `ConsentCheckbox` "I accept the funding terms for this top-up." with scrollable terms region (titled by policy label) and "This box is the complete agreement."; re-tick message "The amount or terms changed. Please review and accept again."; button "Continue to NOWPayments" / "Checking…" / "Check same top-up".
  - Top-up validation errors: amount "Enter at least $X." (alert); missing consent shown on checkbox "Tick this to accept the funding terms before you continue."; stale terms alert "PLAYORA updated the wallet terms. Close this form and start again to see the current terms." (form disabled); uncertain result "We couldn’t confirm whether this went through. Check your wallet activity, or check this same request again." (amount locked); API errors via `errorMessage`.
  - Top-up submitting: request dialog hides and `PreparationDialog` "Preparing your wallet top-up." shows (dismiss → returns to wallet).
  - Withdraw dialog (`RequestDialog kind="withdraw"`, h2 "Withdraw from your wallet"): 3 stages — h3 "Withdrawal amount" ("Amount to withdraw", "Minimum $X · Available $Y", "Receive 1 USDT for each USD withdrawn on BNB Smart Chain. PLAYORA pays the network fee.", "Next"); h3 "Withdrawal address" ("Receive N USDT on BNB Smart Chain (BEP-20)…", text "BNB Smart Chain receiving address", help "Enter the complete 0x address from the destination wallet.", "Back" / "Review request"); h3 "Review your withdrawal" (facts: Amount held on request, You receive, Receiving address, Network fee "Paid by PLAYORA", Available after request; manual-review paragraph; "Edit request" / "Withdraw $X" / "Checking…" / "Check same withdrawal").
  - Withdraw validation/errors: "Enter at least $X.", "You can withdraw up to $Y.", "Enter a valid 42-character BNB Smart Chain address beginning with 0x.", balance changed "Your available balance changed. Review the amount and try again.", uncertain result (same copy as top-up), frozen alert "Withdrawals are paused while our team reviews your wallet.", no route "Withdrawals are unavailable. Try again later." (form disabled).
  - Withdraw submitting: status "Submitting your withdrawal. Check its status in wallet activity before starting another request."; header close becomes "View wallet activity". May trigger the global verification modal ("Request this wallet withdrawal").
  - Idempotent earlier request (same session request key already on server): panel h2 "Your request was received", "$X · <state>", "View this request".
  - Wallet receipt dialog (`SelectedEntry`, `WorkspaceDialog` "Wallet receipt"): "Loading this wallet receipt…", `ErrorNotice` + "Check this receipt again", or `WalletEntryReceipt` (eyebrow kind label, source title/link, description, time, Cash / Spending credit / Withdrawal hold signed amounts, optional "Original spending credit sources" list with "View this credit grant", disclosure "Balance and reference" with after-balances or "The balance after this older entry was not recorded.", "Source reference", "Wallet reference").
  - Spending credit receipt dialog (`SelectedGrant`, "Spending credit receipt"): "Loading this credit receipt…", error + "Check this credit receipt again", `GrantReceipt` ("$R remaining of $A", "For … One shared amount across these categories.", "No spending credit remains from this grant." when 0, optional customer message, "No expiry · Cannot be withdrawn", "Added <date>", "Grant reference: …").
- Dialogs/drawers/disclosures: `RequestDialog` "Top up your wallet" / "Withdraw from your wallet" (`Dialog`); `PreparationDialog` "Preparing your wallet top-up."; `WorkspaceDialog` "Your top-up", "Your withdrawal", "Wallet receipt", "Spending credit receipt"; disclosures `WalletHistory` "Recent top-ups", "Withdrawal requests", "Recent balance activity", "Your spending credit"; "Eligible categories and shared limits"; "Destination and transfer details"; "Balance and reference"; consent terms region; global verification modal (withdrawal).
- Note: `payments/deposit-instructions.tsx` (`DepositInstructions`: "Send your payment" / "Payment instructions need a refresh", QR, "Send exactly", "Payment address", memo, copy feedback) is NOT rendered by the wallet page or any non-test module (grep finds no importer); it is legacy/unused (unsure: may be reintroduced elsewhere). Top-ups now go to the NOWPayments hosted page.
- 3D: none
- API: GET `/api/v1/wallet` (optionally `?topup=:id&withdrawal=:id`; the request dialog reads plain `/api/v1/wallet`), GET `/api/v1/wallet/activity?after=`, GET `/api/v1/wallet/activity/:entryId`, GET `/api/v1/wallet/grants/:grantId`. Mutations: POST `/api/v1/wallet/topups`, POST `/api/v1/wallet/withdrawals`. External: navigation to the NOWPayments `checkout_url`.

---

#### `/favorites` — Saved items
- Example: `/favorites`, `/favorites?after=<cursor>`
- Module: `frontend/app/routes/favorites.tsx` → `frontend/app/orders/favorites.tsx` (`Favorites`; `FavoriteButton` is used on product pages, not here)
- Access: customer (capability "account")
- Page: plain list of saved offers with remove buttons.
- States:
  - Header: h2 "Your saved offers", "Saving an item doesn’t hold it or its price."; "Refresh saved items" (only once data loaded; disabled while loading).
  - Loading first page: status "Loading saved items…".
  - First-load failure: `RegionError` "We couldn’t load your saved items." + "Try again" (nothing else rendered).
  - Refresh failure with data: `RegionError` "We couldn’t refresh your saved items." (no retry), list still shown.
  - Remove failure: `ErrorNotice` in the same focusable group "Saved items could not be updated" (focus moves there after an action).
  - Empty: "No saved offers yet. Explore games."
  - Item available: link with item name (to account `/accounts/:package`, service `/games/:slug/boosting/:service`, package `/games/:slug/packages/:package`, else `/games/:slug`).
  - Item unavailable: plain text "<name> · Currently unavailable".
  - Each row "Remove" button (aria "Remove <name>"), disabled while busy/loading; after successful removal focus returns to the heading.
  - Pagination: "Next favorites" link; "Newest favorites" when `after` set.
- Dialogs/drawers/disclosures: none
- 3D: none
- API: GET `/api/v1/me/favorites?after=`. Mutation: POST `/api/v1/me/favorites/:id/remove`.

---

#### `/availability` — Package alerts
- Example: `/availability`, `/availability?after=<cursor>`
- Module: `frontend/app/routes/availability.tsx` → `frontend/app/availability/pages.tsx` (`Subscriptions`, `SubscriptionCard`; `Subscribe` is the product-page widget, not this route), `availability/model.ts`
- Access: customer (capability "account")
- Page: list of availability email alerts with on/off controls.
- States:
  - Header: h2 "Your availability alerts", "Alerts don’t reserve a package or price. Up to 50 active."; "Refresh alerts" (disabled while loading).
  - Loading: status "Loading availability alerts…".
  - Load failure: `ErrorNotice` + status "We couldn’t load your alerts. Select Refresh alerts to try again."
  - Empty: "No alerts yet. Explore games."
  - Card availability line: "Places are available now. Check the offer before you order." vs "Currently unavailable."; title links to the offer (`destination`).
  - Subscription state (enum `active` | `unsubscribed` | `suppressed`): "Email alerts on" + button "Stop emails for <label>"; "Email alerts off" (unsubscribed) or "Email alerts paused" (suppressed) + consent checkbox "Email me when this variant becomes available again. I understand this does not reserve a place or guarantee a price." + "Reactivate emails for <label>" (disabled until ticked).
  - Busy (buttons disabled) and per-card error (`ErrorNotice` inside `ActionFields`, field issues focus the field).
  - Pagination: "Next availability alerts"; "Newest availability alerts" when `after` set.
- Dialogs/drawers/disclosures: none
- 3D: none
- API: GET `/api/v1/availability?after=`. Mutation: POST `/api/v1/availability/:id` (body version/active/accept/consent_version).

---

#### `/support` — Messages (customer inbox)
- Example: `/support`, `/support?state=waiting&unread=true`, `/support?listing=<uuid>` (pre-sales about an account), `/support?account_request=mobile-legends`
- Module: `frontend/app/routes/support.tsx` → `frontend/app/support/inbox.tsx` (`Inbox` → `CustomerInbox`, `NewConversation`, `InboxFilters`, `InboxRow`), `support/new.tsx` (`NewSupport`, `AccountRequestStart`, `StartConversation`), `support/chat-state.ts` (`customerStateLabel`, `kindLabel`)
- Access: customer (capability "account")
- Page: conversation list with new-conversation panel.
- States:
  - Top: sr h2 "Your conversations"; button "+ New conversation" ↔ "Close new conversation" (secondary when open).
  - New conversation panel (`section.chat-new-panel`, h3 "New conversation", "Cancel"): opens automatically when `?listing=<uuid>` or valid `?account_request=<slug>` is present.
    - Plain start (`StartConversation`): legend "Start a conversation", "Questions before you order. Don’t share passwords or codes.", field "Conversation subject" with help "For an existing order, use its Messages tab.", button "Start conversation" / "Opening…".
    - Listing prefill: subject "Question about account <uuid>".
    - Account request (`AccountRequestStart`): "Loading…" while the game loads; on success legend "Request an account", "Next, describe the account you want in the chat. Don’t share passwords or codes.", subject "Account request — <Game name>", input focused/scrolled; on game load failure falls back to the plain empty form.
    - Validation: "Enter a subject of up to 160 characters." (field error + `Issues` list); server issues mapped to fields; `ErrorNotice`.
    - Uncertain create: status "We couldn’t confirm the conversation was created. Retry without changing anything to open the same one." + button "Retry same conversation" (fieldset locked).
    - Success navigates to `/support/:id`.
  - Filters (`ListFilters` "Filter conversations"): search "Search subject or full reference"; "Status": All statuses / "Waiting for you" / "With support" / "Resolved"; "Type": All types / "Order support" / "Shared order chat" / "Private seller review" / "Pre-sales support"; "Messages": All conversations / "Unread only". Chips.
  - `ResultsBar` "N conversation(s)" (+ "more on the next page") and Refresh/Refreshing…, hidden while an error is present. sr h3 "Conversation results" receives focus after a query change.
  - Loading: `ListSkeleton variant="rows"` "Loading conversations…".
  - Failure (no data): `RegionError` "We couldn't load your conversations." + Try again.
  - Empty variants: filtered "No conversations match these filters" + "Clear filters"; past last page "No more conversations" + "Back to the first conversations"; none "No conversations yet" + "Start one whenever you need help."
  - Row (`InboxRow`, whole-row link, chevron, `data-unread` styling): subject, date, status pill with customer wording and tone — `waiting` "Waiting for you" (action/amber), `open` "With support" (working), `resolved` "Resolved" (done/green); "N unread" badge; type label; reference "Order <id8>" or "Submission <id8>".
  - Pagination: "← First conversations", "Next conversations →".
- Dialogs/drawers/disclosures: `ListFilters` dialog "Filter conversations"; inline (non-modal) "New conversation" panel.
- 3D: none
- API: GET `/api/v1/conversations?state=&assigned=&customer=&search=&kind=&unread=&after=`; GET `/api/v1/catalog/games/:slug` (account request). Mutation: POST `/api/v1/conversations` (kind `presales`).

#### `/admin/support` (admin host `/support`) — Messages (staff inbox)
- Example: `/admin/support?assigned=me`, `/admin/support?state=open`
- Module: `frontend/app/routes/support-admin.tsx` → `support/inbox.tsx` (`Inbox admin` → `AdminInbox`), `support/deliveries.tsx` (`Deliveries`), `ui/data-table.tsx`
- Access: admin (capability "admin")
- Page: staff conversation queue table plus email delivery history.
- States:
  - sr h2 "Conversation results" (focused after query change).
  - Filters (`ListFilters` "Filter conversations"): search "Search subject or full reference"; "Conversation status": All statuses / "Needs staff reply" (open) / "Waiting for customer" (waiting) / "Resolved"; "Conversation type": All conversations / Order support / Private seller review / Pre-sales support / Shared order chat; "Read status": All messages / Unread only; "Staff assignment": All assignments / Assigned to me / Unassigned (+ the raw id when another assignee is in the URL); "Customer ID" (text). Note under filters: "Search matches the subject or a full reference. Message text isn’t searched."
  - Saved views: "All conversations", "Needs staff reply", "Unassigned", "Assigned to me", "Unread". Toolbar button "Refresh inbox" / "Refreshing inbox…".
  - DataTable loading/error (error text prefixed "Your filters are kept. "), rows.
  - Empty variants: filtered "No conversations match these filters" / "Clear or change the filters to see more conversations." + "Clear filters"; past last page "No more conversations" / "This page is past the last conversation." + "Back to the first conversations"; none "No conversations yet" / "Customer, seller and order conversations appear here."
  - Columns: Conversation (subject link), Status pill staff tones — `open` "Needs staff reply" (action/amber), `waiting` "Waiting for customer" (working), `resolved` "Resolved" (done); Unread ("N unread" badge or "None"); Type; Linked record ("Order <id8>" / "Submission <id8>" / "None"); Assigned (id8 or "Unassigned"); Updated. Unread rows carry `data-unread`.
  - Row actions: "Open conversation", plus "Open linked order" or "Open linked submission".
  - `TablePagination` "Conversation pages" (only when rows exist).
  - Delivery history disclosure (`Deliveries`, h2 "Activity email delivery"): explanatory copy about up to 50 pending/failed deliveries and possible duplicates; "Refresh deliveries"; `ErrorNotice`; empty "No pending or failed activity emails."; rows "<state> · N attempts · <last_error or 'No recorded failure'>" + time; "Retry delivery" only for `failed` (can trigger the global verification modal).
- Dialogs/drawers/disclosures: `ListFilters` dialog; DataTable Columns popover and row action menus; `Disclosure` "Notification delivery history".
- 3D: none
- API: GET `/api/v1/admin/conversations?state=&assigned=&customer=&search=&kind=&unread=&after=`; GET `/api/v1/admin/notifications/deliveries`. Mutation: POST `/api/v1/admin/notifications/deliveries/:id/retry`.

---

#### `/support/:id` — Conversation (customer thread)
- Example: `/support/3f2a…-uuid`
- Module: `frontend/app/routes/conversation.tsx` → `frontend/app/support/thread.tsx` (`Thread` → `ThreadSession`, `ConversationRail`, `ContextLinks`), `support/use-chat.ts`, `support/composer.tsx` (`Composer`), `support/forms/card.tsx` (`ChatFormCard`, `FormContent`), `support/forms/answers.tsx`, `support/forms/dialog.tsx` (`FormDialog`, `useFormGuard`), `support/forms/legacy.tsx` (`LegacyChatAccess`), `resale/secret.tsx` (`SecretReveal`), `media/attachment.tsx` (`UploadImage`, `DownloadImage`), `support/chat-state.ts`
- Access: customer (capability "account")
- Page: two-pane chat: conversation rail + chat room with composer.
- States:
  - Rail (`ConversationRail`, "Conversation switcher"): "Inbox" + link "All conversations" (keeps inbox filters from navigation state); "Loading inbox…"; `ErrorNotice`; recent conversation links with subject, customer status label ("Waiting for you" / "With support" / "Resolved"), "N unread"; current marked `aria-current`; "Refresh recent conversations".
  - Access loading / denied (`section.chat-access`): back link "← Conversations"; status "Loading conversation…" or, on error, `ErrorNotice` + "Conversation access is unavailable." + "Retry conversation access".
  - Room header: back "← Inbox"; h2 subject; participants (`participantsLabel`, e.g. "You, PLAYORA support" or "You, <alias> (booster)|your booster, PLAYORA support" for shared fulfillment chats); status chip (customer wording).
  - "Details" disclosure (Escape closes): subject; facts Chat = kind label, Status, Unread count; "Refresh conversation"; "View account submission" (→ `/sell/:id`) when submission-linked; "View linked order" (→ `/orders/:id`) when linked; fulfillment copy "The currently assigned booster can read shared messages and proof…" vs "Booster sharing is paused. Customer and administrator history is retained."; `LegacyChatAccess` disclosure "Previously shared access" (only when legacy links exist) with `SecretReveal` per link (h3 "Protected access", audited reveal notice, "Reveal protected details" → "Protected details ready" / "Hide protected details"; may trigger verification modal).
  - Connection trouble: after 8 s of error, banner "Connection lost. Your draft is safe." + "Try again".
  - History region ("Conversation messages", focusable): "Earlier messages" / "Loading earlier messages…" button when older pages exist; "Catching up with recent messages…" + "Continue updating"; empty "Start the conversation" / "Ask your question below. Replies and shared files will appear here."; day separators; "Unread messages" divider at first unread; messages grouped by sender within 5 min (grouped rows hide meta, keep sr name/time); own messages right side (`outgoing-message`, "You"); others with name + role chip ("Customer" / "Booster" / "Support", omitted for "PLAYORA support"); "Published proof" tag on public proof; attachments with "Get image download" → "Download image" (link expires after ~50 s).
  - "New messages (N) ↓" floating button when scrolled up and messages arrive; sr live announcement "N new message(s) in this conversation."; scroll position restored per thread; auto mark-read at bottom.
  - Chat form card (`ChatFormCard`, message with `form_id`): title, state wording — open: "Details sent" (share mode) / "Waiting for your answer" / "Waiting for the <recipient>"; answered: "Answer sent" / "Response received"; "Form cancelled"; "Form expired"; audience line ("For you.", "For you. PLAYORA support can see your answers.", "For you. Your booster and PLAYORA support can see your answers.", "For your booster."); button "Complete form" (can respond) or "View form"; loading "Loading form…"; failure "We couldn’t load this form. Try again." / denied "This form is not available to your account." + "Check access again".
  - Form dialog (`FormDialog` titled with form title, close "Close form"): fields (text/multiline/select "Choose…", protected fields with "Protected" badge and "Enter/Edit/Hide protected text" toggle); "Answer by <date>" or "Available until <date>"; inline field errors + focus on first; "Send response" / "Sending…" / "Retry same response"; success "Response sent. Continue the conversation below."; answered view shows answers ("Hidden" for protected until revealed, "Not provided"), "Reveal protected details" / "Verifying…" (audited POST, can trigger verification modal), or unavailable copy "Account access is unavailable while payment, delivery or case checks are unresolved." / "Protected details are unavailable until delivery and access requirements are met."; cancel flow "Cancel this form" → "Cancel this form and remove its protected answers?" + "Cancel form" / "Keep form" → "Form cancelled. Protected answers have been removed."; draft guard on close: "Discard this draft?" / "Your unsent entries will be cleared." ("Return to form" / "Discard draft") or uncertain "Delivery is still uncertain" ("Return to form" / "Close and check conversation").
  - Composer (`Composer`, customer): "To: PLAYORA support" (or booster audience for shared chats); textarea "Write your message…", counter "N / 4,000"; "Attach image" toggles the attachment panel ("Close attachments", `UploadImage` compact: "Choose image", "Image limits" disclosure, local preview "Local preview · uploaded privately|upload not yet confirmed", progress, "Upload image"/"Uploading…", states "Image checked and ready to send.", "Checking image safety…", "This image wasn’t accepted…", "The safety check is unavailable right now…", "The image didn’t upload…", file-type error "Choose a JPEG, PNG or WebP image up to 4 MB."); desktop checkbox "Press Enter to send" and help "Enter to send · Shift+Enter for a new line." vs "Use the send button when ready." + "Never send passwords in messages."; button "Send message" / "Sending…" / "Retry same message"; validation "Write a message of up to 4,000 characters."; uncertain "We couldn’t confirm your message was sent. It’s still here. Retry to check; it won’t be sent twice."; success notice "Message sent."; access lost → thread falls back to the access state.
- Dialogs/drawers/disclosures: `Disclosure` "Details"; `Disclosure` "Previously shared access"; `FormDialog` (form title) with discard/uncertain confirm states; `UploadImage` "Image limits" disclosure; global verification modal for protected reveals.
- 3D: none
- API: GET `/api/v1/conversations` (rail); GET `/api/v1/conversations/:id`; GET `/api/v1/conversations/:id/messages?before=0`, `?after=:seq`, `?before=:seq`; stream GET `/api/v1/conversations/:id/stream?after=:version&portal=customer` (EventSource); GET `/api/v1/conversations/:id/forms/:formId`; GET `/api/v1/conversations/:id/forms/legacy`; GET `/api/v1/media/:id`. Mutations: POST `/api/v1/conversations/:id/read`; POST `/api/v1/conversations/:id/messages`; POST `/api/v1/conversations/:id/forms/:formId/reply`; POST `/api/v1/conversations/:id/forms/:formId/cancel`; POST `/api/v1/conversations/:id/forms/:formId/reveal?revision=&state=`; POST legacy reveal paths (`/account-orders/:id/secret/reveal` etc.); media POST `/api/v1/media`, PUT `/api/v1/media/:id/bytes`, POST `/api/v1/media/:id/finalize`, POST `/api/v1/media/:id/remove`, POST `/api/v1/media/:id/retry`, POST `/api/v1/media/:id/grant` (then GET `/api/v1/media/:id/content?…`).

#### `/admin/support/:id` (admin host `/support/:id`) — Manage conversation (admin thread)
- Example: `/admin/support/3f2a…-uuid`, `/admin/support/<id>?form=<gameAccess preset>` (auto-opens the send-form dialog)
- Module: `frontend/app/routes/conversation-admin.tsx` → `support/thread.tsx` (`Thread admin`), `support/staff-controls.tsx` (`StaffControls`), `support/forms/create.tsx` (`CreateChatForm`, `FormEditor`), plus the shared modules listed for the customer thread
- Access: admin (capability "admin")
- Page: same chat layout with staff controls, internal notes, proof and form creation.
- States (differences from customer variant):
  - Rail uses admin list; status labels are staff wording ("Needs staff reply" / "Waiting for customer" / "Resolved").
  - Back link "← Inbox" to `/admin/support` with kept filters, or "← Media directory" when arrived from the media directory (`mediaReturn`); access-state back reads "Conversations"/"Media directory".
  - Participants: "You, Customer|Seller[, assigned booster|<alias> (booster)]" (no "PLAYORA support"); status always shown.
  - Disclosure summary "Details & actions": links "View account submission" (→ `/admin/submissions/:id`), "View linked order" (→ `/admin/orders/:id`); plus `StaffControls` section h3 "Manage conversation", fieldset "Staff controls": select "Set conversation status" (Needs staff reply / Waiting for customer / Resolved) + "Save conversation status"; select "Assign support staff" (Unassigned + MFA-enabled, non-suspended administrators/owners by alias/name/email) + "Save assignment" (disabled until staff list loads); fulfillment only: "Pause booster sharing" / "Resume booster sharing"; pre-sales without linked order: text "Link to customer order ID" (help "The order must belong to this conversation’s customer. The original conversation is preserved.") + "Link order", error "Enter the complete order ID."; stale edit "Conversation changed while you were editing. Review fresh controls before saving." + "Reload conversation controls"; `ErrorNotice` (also staff list error).
  - Messages: internal notes styled `internal-note` with tag "Internal · staff only"; proof tags "Staff proof · internal" / "Published proof"; sender ids used for grouping.
  - Form toolbar (`CreateChatForm`): "＋ Send a form" button, status "Form sent to <recipient>" (clears after 8 s). `FormEditor` dialog "Send a form" with steps "1. Write" / "2. Check and send": options loading "Checking available forms…", options error + "Retry form options", closed conversation "Reopen the conversation before sending a form."; fieldset "What do you need?" presets "Game sign-in (private)", "Ask a question", "Send details", "Seller account access", "Buyer account delivery" (each with hint); "Recipient" (Customer / Assigned booster, or Seller), checkbox "Also allow the currently assigned booster to view answers"; title, "Short introduction (optional)"; h3 "Fields" with per-field "Field label", type Short text / Long text / Choice, "Choices (one per line)", "Required", "Protected / sensitive"; "More options" disclosure "Expires after (hours)"; validation messages "Enter a title (up to 120 characters).", "Keep the introduction within 500 characters.", "Choose N–M hours.", "Name this field.", "Enter 2–20 different choices, one per line.", "Access forms need a protected field." (opens More options when needed); check step facts "Goes to", "Who else sees it", "Expires after", field summaries ("Protected value entered", "Protected field, required"…), outcome line; send "Send form" / "Sending…" / "Retry same form"; draft guard dialogs as above.
  - Form cards use staff audience wording ("For the customer. PLAYORA support can see the answers." / "…The assigned booster and PLAYORA support can see the answers.").
  - Composer admin: select "Message audience" (Reply / Internal note), notice "Separate drafts. Attachments reset when switching audience."; "To: <Customer and PLAYORA support | Seller and PLAYORA staff | Customer, assigned booster and PLAYORA staff>"; internal warning "Private note · visible to administrators only." placeholder "Write a private staff note…"; select "Message type" (Message / "Proof images" on fulfillment, "Internal proof" on shop-proof order chats) when proof allowed; buttons "Save internal note", "Save staff proof (internal)", "Publish proof"; validation "Choose the permitted audience before saving proof.", "Attach an approved image before saving staff proof." / "…before publishing proof."; notices "Internal note saved." / "Staff proof saved internally.". Admin upload/download use `/admin/media`.
- Dialogs/drawers/disclosures: `Disclosure` "Details & actions"; `Disclosure` "Previously shared access"; `FormDialog` "Send a form" (with "More options" disclosure); `FormDialog` per form card; draft-guard confirm states; global verification modal (protected reveals, form/fulfillment actions per `actionLabel`).
- 3D: none
- API: GET `/api/v1/admin/conversations` (rail); GET `/api/v1/admin/conversations/:id`; GET `/api/v1/admin/conversations/:id/messages?before=0|after=:seq|before=:seq`; stream GET `/api/v1/admin/conversations/:id/stream?after=:version` (no portal param); GET `/api/v1/admin/users`; GET `/api/v1/admin/conversations/:id/forms/options`; GET `/api/v1/admin/conversations/:id/forms/:formId`; GET `/api/v1/admin/conversations/:id/forms/legacy`; GET `/api/v1/admin/media/:id`. Mutations: POST `/api/v1/admin/conversations/:id/read`; POST `/api/v1/admin/conversations/:id/messages`; POST `/api/v1/admin/conversations/:id/state`, `/assign`, `/sharing`, `/link`; POST `/api/v1/admin/conversations/:id/forms`; POST `…/forms/:formId/reply`, `…/forms/:formId/cancel`, `…/forms/:formId/reveal?revision=&state=`; legacy reveal (`/admin/seller-offers/:id/secret/reveal`, `/admin/fulfillment/:id/secret/reveal`); media POST `/api/v1/admin/media`, PUT `/api/v1/admin/media/:id/bytes`, POST `…/finalize`, `…/remove`, `…/retry`, `…/grant`.

---

#### `/notifications` — Account activity (customer)
- Example: `/notifications`, `/notifications?after=<cursor>`
- Module: `frontend/app/routes/notifications.tsx` → `frontend/app/support/notifications.tsx` (`Notifications`)
- Access: customer (capability "account")
- Page: list of activity notices.
- States:
  - Intro: link "Manage email preferences" (→ `/account/preferences`) + ". Updates still appear here when email is off."; "Refresh activity" (disabled while loading).
  - Loading: "Loading activity…". Failure (no data): `ErrorNotice` + "We couldn’t load your activity. Select Refresh activity to try again." Mark-read failure: `ErrorNotice`.
  - Empty: "No activity notices yet."
  - Row (`data-unread` styling): link text = notice label, else fallback by kind ("Purchase review updated", "Account submission updated", "Order updated", "Session booking updated", default "New support reply") + " · Read" / " · Unread"; date-time; "Mark read" button for unread (disabled while busy). Opening a link does NOT mark it read for customers.
  - Pagination: "Next notices"; "Newest activity" when `after`.
- Dialogs/drawers/disclosures: none
- 3D: none
- API: GET `/api/v1/me/notifications?after=`. Mutation: POST `/api/v1/me/notifications/:id/read`.

#### `/admin/notifications` (admin host `/notifications`) — Activity (admin)
- Example: `/admin/notifications`
- Module: `frontend/app/routes/notifications-admin.tsx` → `support/notifications.tsx`
- Access: admin (capability "admin")
- Page: same list, staff variant.
- States (differences): preferences link → `/admin/account/preferences`; link text = label + " · Order <id8>" when the href targets an order (no Read/Unread suffix); separate "Read"/"Unread" state span; clicking an unread notice marks it read before navigating (waits up to 1.5 s; modifier-clicks mark in background); "Mark read" still shown for unread; pagination links under `/admin/notifications`.
- Dialogs/drawers/disclosures: none
- 3D: none
- API: GET `/api/v1/me/notifications?after=` (admin portal). Mutation: POST `/api/v1/me/notifications/:id/read`.

#### `/booster/notifications` (booster host `/notifications`) — Activity (booster)
- Example: `/booster/notifications`
- Module: `frontend/app/routes/notifications-booster.tsx` → `support/notifications.tsx`
- Access: booster (capability "booster")
- Page: same as the admin/staff variant.
- States: identical to the admin variant, with root `/booster` (preferences `/booster/account/preferences`, pagination `/booster/notifications?after=`); order reference suffix; mark-read-on-open.
- Dialogs/drawers/disclosures: none
- 3D: none
- API: GET `/api/v1/me/notifications?after=` (booster portal). Mutation: POST `/api/v1/me/notifications/:id/read`.

---

#### `/privacy` — Your data and privacy (customer)
- Example: `/privacy`
- Module: `frontend/app/routes/privacy.tsx` → `frontend/app/privacy/pages.tsx` (`Privacy`, `DataExport`, `RequestAction`), `identity/identity.tsx` (`Form`), `ui/form-validation.tsx` (`Confirmation`)
- Access: customer (capability "account")
- Page: data export, retention policy, deletion request and request history.
- States:
  - h2 "Data controls and retention".
  - Retention enabled vs disabled (from `/site/retention` `enabled`): enabled shows the holds paragraph ("Active orders, disputes, unsettled payouts… hold deletion…") and the deletion request form; disabled shows "Account deletion requests are currently unavailable." Policy load failure: `ErrorNotice`.
  - Retention policy disclosure "Retention policy · <label>" (when the policy parses): policy text, "Backup policy: …", "Minimum days: financial N; disputes N; audit N; support N; request grace N."
  - Data export (`DataExport` Form "Download your data"): copy "Download your data one category at a time (up to 100 records each)…"; select "Data category" (Profile, Orders, Quotes, Contracts, Order events, Submissions, Submission events, Offers, Conversations, Messages, Forms, Receipts, Wallet entries, Wallet topups, Wallet withdrawals, Wallet conversions, Wallet grants, Seller settlements, Transfers, Reviews, Favorites, Alerts, Notifications, Cases, Case events, Bookings, Media, Videos, Fulfillment); button "Download selected category" ↔ "Download next page"; status "N records downloaded. Audit <id>. More records remain in this category." / "…Category complete; select another category to continue."; Form generic success "Request completed.", error message, rate-limit cooldown.
  - Deletion request (Form "Request account deletion"): required `Confirmation` "I read the current retention policy and request removal…"; unticked → "Check the highlighted fields."; success "Request completed."; may trigger the verification modal ("Continue this privacy request").
  - Requests list: h3 "Your requests"; "Refresh privacy requests"; `ErrorNotice`; empty "No privacy requests."; card "Request <id>", "Status: <Sentence state>" — states `requested`, `reviewed`, `held`, `erased_pending_files`, `completed`, `cancelled` (from backend); hold reason; "Earliest retention date: <date>. Active records are rechecked before erasure."; `erased_pending_files` notice "Live-data erasure has started… This request can no longer be cancelled." (no action).
  - Cancel action (non-completed/cancelled, not erased_pending_files): Form "Cancel deletion request" with `Confirmation` "Cancel my pending request before erasure begins" + button "Cancel deletion request".
  - Pagination: "Next privacy requests" / "First privacy requests" (in-component state, not URL).
- Dialogs/drawers/disclosures: `Disclosure` "Retention policy · <label>"; global verification modal.
- 3D: none
- API: GET `/api/v1/privacy/requests?after=`, GET `/api/v1/site/retention`. Mutations: POST `/api/v1/privacy/export`, POST `/api/v1/privacy/requests`, POST `/api/v1/privacy/requests/:id` (action `cancel`).

#### `/admin/privacy` (admin host `/privacy`) — Privacy (owner review)
- Example: `/admin/privacy`
- Module: `frontend/app/routes/privacy-admin.tsx` → `privacy/pages.tsx` (`Privacy admin`)
- Access: owner (capability "owner")
- Page: owner review of privacy/deletion requests.
- States (differences):
  - h2 "Privacy request review"; holds paragraph always shown; link "Manage owner retention policy" (→ `/admin/content?kind=retention&section=editor`); no data export and no deletion request form; retention disclosure as customer.
  - Requests list h3 "Requests awaiting action and history"; card adds "Customer <user_id>"; same statuses.
  - Review action (Form "Review privacy request", shown for any request not completed/cancelled, including erased_pending_files): select "Action" — "Recheck holds and retention" (review), "Place owner hold" (hold), "Release owner hold with reason" (only when `manual_hold`), "Erase eligible profile and private data" (only when retention enabled and state `reviewed`), "Confirm private files have been purged" (only in `erased_pending_files`); bold "Selected action: <label>"; multiline "Owner hold reason" (max 2000); status hint per action (erase warning, finalize warning, default "Recheck current holds and policy before proceeding."); required `Confirmation` "I reviewed this action, current policy and retained records." (resets when action changes); submit labelled with the action; success "Request completed."; errors/"Check the highlighted fields."; verification modal possible.
- Dialogs/drawers/disclosures: `Disclosure` "Retention policy · <label>"; global verification modal.
- 3D: none
- API: GET `/api/v1/admin/privacy/requests?after=`, GET `/api/v1/site/retention`. Mutation: POST `/api/v1/admin/privacy/requests/:id` (actions review/hold/release_hold/erase/finalize).

---

## 10. Order record (customer and admin)

Both variants render `frontend/app/orders/detail.tsx` `OrderDetail`: `admin` → `AdminOrderWorkspace` (orders/admin-workspace.tsx), otherwise `OrderSession` → `CustomerWorkspace` (orders/customer-workspace.tsx). Both wrap the record in `RecordShell` (ui/record-shell.tsx). The shell has a back link, a status row, a banner slot and section tabs. A section the record lacks is replaced with `navigate(..., { replace: true })`: an account order at `/progress` lands on `/delivery`, a boost at `/delivery` lands on `/progress`, and an unknown admin `?section=` lands on Overview. Both poll the order every 30 s and on `visibilitychange`. Work and activity poll every 30 s as well.

Shared vocabulary (orders/model.ts):
- Order `state` enum (`states`), 11 values: `submitted`, `needs_information`, `quoted`, `awaiting_payment`, `queued`, `in_progress`, `on_hold`, `completed`, `rejected`, `cancelled`, `expired`. The status pill text is `orderStatusName`: "Submitted", "Needs information", "Quoted", "Awaiting payment", "In queue", "In progress", "On hold", "Completed", "Rejected", "Cancelled", "Expired". For shop orders `shop_resolution` overrides it: `failed` → "Delivery failed", `processing` → "Delivery processing".
- Order `kind`, through `orderKind`: `custom` "Custom boost", `package` "Fixed package", `account` "Account purchase", `shop` "Shop purchase".
- Contract `payment_state`, through `paymentStateName` (shown on the admin Overview fact grid): `no_agreement` "No agreement", `unissued` "Not paid yet", `invoice_pending` and `awaiting_payment` "Waiting for payment", `funds_detected` "Payment received, being checked", `settled` "Paid", `retired` "Closed without payment". Any other value reads "Being checked". No contract reads "No accepted price yet".
- Order steps (experience/order-progress.tsx `OrderSteps` / `orderStep`):
  - Custom: "Requested → Price accepted → Paid → Done".
  - Package, account and shop: "Ordered → Paid → In progress → Done".
  - Hidden (`null`) when the order is rejected, cancelled or expired, or a shop order's `shop_resolution` is `failed`.
- Banner (`OrderStatusBanner`):
  - It shows a turn chip ("Your turn" with a hand icon, "PLAYORA's turn", "Booster's turn", "Customer's turn", "In progress", "Paused", "Finished", "Closed"), a headline, a reason, one action (`ClarityLink`) and `LatestUpdate`.
  - `LatestUpdate` shows the "Latest update" eyebrow. Its "New" tag uses localStorage `playora:order-seen:<role>:<id>`. It shows a status-change chip pair "From → To", or the activity sentence with "By <who> · <date> · <relative>".
  - `data-blocked` adds a champagne edge.
  - The wording is pure: `orderClarity(role, …)` → `customerClarity` / `adminClarity` (orders/order-clarity-*.ts).
- Timeline (`OrderTimeline`, h2 "Order timeline"):
  - The newest 5 events show, with "Show earlier" for the rest. Status rows read "Status changed: X → Y", followed by the note and the who/when line.
  - Other states: loading "Loading order activity…", empty "Nothing has happened on this order yet.", error notice + "Try loading activity again".

---

#### `/orders/:id/:section?`: customer order record ("Order details")
- Example: `/orders/4f2a9c1e-0b7d-4c55-9a51-2d7e3f6a8b10/payment` (Overview is `/orders/4f2a9c1e-…`)
- Module and main component files:
  - Route and shell: `app/routes/order.tsx` → `orders/detail.tsx` (`OrderSession`) → `orders/customer-workspace.tsx` (`CustomerWorkspace`, `QuoteComparison`); `ui/record-shell.tsx`, `ui/record-section.ts`.
  - Order parts: `orders/order-status-banner.tsx`, `orders/latest-update.tsx`, `orders/order-timeline.tsx`, `orders/order-clarity*.ts`, `orders/parts.tsx` (`Agreement`, `Decisions`, `RequestDetails`, `ReorderForm`, `QuoteHistory`), `orders/request-confirmation.tsx`, `orders/shop-outcome.tsx`, `orders/following-disclosure.tsx`.
  - Payment and help: `payments/checkout.tsx` (`Checkout`, `PayCard`, `PayFromWallet`, `PaymentSummary`, `PaidCard`, `LegacyAttempt`, `PaymentRefunds`), `payments/cases.tsx` (`Cases`, `ActiveCaseCard`, `CaseConversation`, `ReportDialog`), `payments/case-labels.ts`, `payments/case-state.ts`, `payments/refund-rows.tsx` (`CustomerRefunds`), `payments/refunds.tsx` (`TransferRecord`).
  - Messages: `support/order-messages.tsx` (`OrderMessages`, `PrivateOrderThread`, `CoordinationThread`), `support/thread.tsx`, `support/composer.tsx`, `support/forms/card.tsx` (`ChatFormCard`), `support/forms/legacy.tsx`.
  - Progress: `fulfillment/panel.tsx` (`FulfillmentPanel`), `fulfillment/handoff.tsx`, `fulfillment/work-summary.tsx`, `fulfillment/bookings.tsx`, `fulfillment/coordination.tsx`, `fulfillment/order-details-card.tsx`.
  - Delivery and review: `shop/delivery.tsx` (`ShopDeliveryPanel`), `shop/supplier-delivery.tsx`, `shop/wallet-refund.tsx` (`CustomerFinancialOutcome`), `resale/delivery.tsx` (`AccountDelivery`), `reviews/form.tsx` (`PurchaseReview`).
  - 3D: `orders/moment-slot.tsx`, `orders/moment-wiring.tsx`, `orders/moment-signals.ts`, `scenes/moment-region.tsx`, `scenes/moment-state.ts`, `scenes/poster.tsx`, `scenes/stage.tsx`.
- Access:
  - Storefront `Identity capability="account"`, with an extra per-record check in `OrderSession`: session `portal === "customer"`, a user present, `!mfa_required`, and capabilities include `account`.
  - The loader issues redirects only. `?section=x` (known) → 302 `/orders/:id/x`, keeping other query params. An unknown section (path or `?section=`) → 302 `/orders/:id` (Overview), with `section` removed. `overview` maps to the bare `/orders/:id`.
  - Section names (`orderSections`): `overview`, `messages`, `progress`, `delivery`, `payment`, `help`.
  - The order list search is restored through `location.state.orderListSearch` for the "Order list" back link.
- Page: one order's status, quote, payment, work or delivery, messages and help.
- Sections: the tabs come from `sections` in CustomerWorkspace. `keepMounted` = overview, messages, progress, delivery, help; Payment remounts.
  - **Overview** (`overview`):
    - Toolbar: "Updated <time>", "Refresh order" ("Refreshing order…"), "Copy order reference" (status "Reference copied." / "Couldn’t copy. Select the reference above and copy it.").
    - `RequestConfirmation` (custom, no contract, submitted / needs_information / rejected): "No payment is due for this request." plus " You choose whether to accept the final quote before paying." (omitted when rejected), followed by the request moment.
    - `ShopOutcome` (#order-shop-outcome).
    - `OrderDetailsCard` "Order details" (h4s "The goal", "Player", "Options and add-ons", "Customer's notes"; caption "Your booster sees these details.") when work exists.
    - Current quote section "Current quote · revision N" with `Agreement`, `QuoteComparison` and a terms-changed alert.
    - Estimate line when there is no quote and no contract.
    - Accepted price section "Accepted total".
    - `Decisions` "Order options".
    - `FollowingDisclosure` "Selections & reorder" (boosts only; opens automatically when `needs_information`) → `RequestDetails`.
    - Disclosure "Order activity" (open by default) → `OrderTimeline` + `QuoteHistory` (boosts only).
  - **Messages** (`messages`): `OrderMessages`, h2 "Messages for this order".
    - Paid boosts only: a sub-nav "Private support" / "Shared chat" (`?channel=support|coordination`).
    - Private thread line: "Private: only you and PLAYORA support can read this."
    - Shared thread line: "Shared: you, your assigned booster and PLAYORA support."
  - **Progress & sessions** (`progress`, custom and package only): h2 "Progress & sessions" plus the intro "Your booster and PLAYORA post updates here. Progress is their estimate, not a live reading from the game."
    - Paid: `FulfillmentPanel`, then the completed moment.
    - Unpaid: "Progress and scheduling become available after your payment is verified." + "View payment status".
    - Completed: `PurchaseReview`.
  - **Delivery** (`delivery`, account and shop only):
    - Shop: h2 "Item delivery" + `ShopDeliveryPanel`, then the completed moment.
    - Account: `AccountDelivery`, with `paid` = settled and state in queued / in_progress / completed.
    - Completed: `PurchaseReview`.
  - **Payment** (`payment`; not rendered while `suspended`):
    - Contract: `Checkout`, then the payment moment.
    - No contract: "No payment due" with "You pay only after you accept a final quote. Sending this request doesn’t charge you." + "Review your request".
  - **Help** (`help`):
    - Contract: `Cases` (h2 "Help").
    - No contract: h2 "Help" with "Questions about this order? Chat with us." + "Open messages".
    - Contract and not completed: `PurchaseReview completed={false}`, which renders only if a review already exists.
- States:
  - Page-level access and loading:
    - Identity gate, signed out: the portal sign-in panel ("Sign in or create your account").
    - Identity gate, wrong portal or capability: "You do not have access to this portal."
    - Identity gate, booting: `Loading` "Loading your workspace…".
    - Identity gate, connection problem: "Connection unavailable" / "Please wait before trying again" + "Retry connection" ("Checking connection…").
    - First load: "Return to order list", "Refresh order", status "Loading order…".
    - First-load failure (non-access error): `ErrorNotice` + "Order unavailable. Refresh to check access again."
    - Access lost (`lost`): 401/403/404, `sign_in_required` / `permission_denied` / `not_found` / `mfa_required` (`denied()`), a session-changed event, or a session without the customer portal or `account` capability.
      - It shows section "Order access unavailable", h2 "Order access changed", alert "We need to check your access to this order. For safety, private details and unsent drafts were cleared. Check access again, or sign in to your account.", "Customer sign-in" (`/login?returnTo=`), "Check order access again" and "Return to order list".
      - **Not found and forbidden both land here**; there is no separate 404 view (unsure: no distinct not-found copy exists).
    - Verification required (session event carries a verification reason): h2 "Verify to continue", "Confirm it’s you, then come back to this order. For safety, private details and unsent drafts were cleared. We check your access again before showing them." + `VerificationLink` ("Verify to continue here" / "Verification open…").
    - Background poll failed (record still shown): quiet status "We couldn't refresh this order just now." + "Try again".
    - Manual refresh failed (`refreshFailed` → `suspended`): section "Order connection recovery", ErrorNotice, "Order details are hidden while access is checked. Your unsent drafts stay in memory.", "Retry order access" and "Return to order list". The workspace stays mounted but `hidden`.
    - Manual refresh in progress: the workspace fieldset is `disabled` ("Refreshing order…").
    - Paid boost before the first work read: the banner area shows "Checking this order…".
  - Banner by state (`customerClarity`):
    - Closed rows come first:
      - Shop with `shop_resolution` failed: "Closed" · "We couldn't deliver this item." · "The reason and your refund are below." · "See details" (Overview, focus #order-shop-outcome).
      - `completed`: "Finished" · "Your order is finished." · "See the proof and leave a review." · "Leave a review" (to progress or delivery).
      - `cancelled`: "Closed" · "This order was cancelled." · "Reason: <note> Refund updates are under Help." · "Open Help".
      - `rejected`: "Closed" · "We can't take this request." · "Reason: …" · "Start a new request" (`/games/<slug>`).
      - `expired`: "Closed" · "This price expired." · "Start a new request".
    - Before payment:
      - `submitted`: "PLAYORA's turn" · "We're reviewing your request." · "We'll send a price or ask a question." · "Open messages".
      - `needs_information`: "Your turn" · "We need more from you." · <note> · "Update your request" (focus #order-request).
      - `quoted`: "Your turn" · "Your price is ready." · "Accept it before <6 Nov, 14:32>." · "Review price" (focus #order-quote).
      - `awaiting_payment`: "Your turn" · "Pay to start your order." · "Work begins after payment." · "Pay now". The banner drops this action while the Payment tab is shown.
    - Open help case (any kind, paid; `useActiveCaseState`):
      - `decided`: "Your turn" · "Read our decision on your help request." · "See decision" (blocked).
      - `awaiting_customer`: "Your turn" · "We need a reply about your help request." · "Reply" (blocked).
      - Other open states: "PLAYORA's turn" · "Work is paused while we look into your help request." · "Open Help" (blocked).
    - Account and shop after payment (`deliveryRow`):
      - `on_hold`: paused row.
      - Account `in_progress`: "In progress" · "Account delivery is in progress." · "See Delivery for access updates and your next step." · "See delivery".
      - Account `queued`: "PLAYORA's turn" · "We're transferring your account." · "Follow your handover and confirm receipt in Delivery." · "See delivery".
      - Shop: "PLAYORA's turn" · "We're delivering your item." · "See delivery".
    - Paid boost, no booster yet:
      - `on_hold`: paused row.
      - Otherwise: "PLAYORA's turn" · "Paid. We're choosing your booster." · "Once a booster is assigned, we'll ask for your <fields>." · "Open messages".
    - Paused (`pausedRow`): "Paused" · "Your order is paused." · "Reason: … If this asks you for something, reply in Messages." · "Message us".
    - Booster says done (`completion_pending`): "PLAYORA's turn" · "<alias> says it's finished." · "We're checking the work." · "See proof".
    - Work `next.code`:
      - `add_details`: "Add your <fields>." · "Your booster can't start/continue without them." · "Add details" (focus #order-game-id).
      - `complete_access_form`: "Share your game sign-in using the private form." · "Never send it as a normal message." · "Open form".
      - `complete_access_form` after reassignment in account mode: "Your booster changed." · "Change your game password now, then share the new sign-in using the private form." · "Share sign-in".
      - `await_access_form`: "PLAYORA's turn" · "We'll ask for your game sign-in soon." (no action).
      - `await_access_form` after reassignment: "Your turn" · "Your booster changed." · "Change your game password now. We'll send a private form for the new sign-in; don't send it in chat." (no action).
      - `propose_session`: "Suggest a time to play." · "Work starts once a time is confirmed." · "Suggest a time" (focus #order-sessions).
      - `session_proposed`: "Booster's turn" · "<alias> is confirming your suggested time."
      - `next.case_open`: case row.
    - `in_progress`:
      - Normal: "Booster's turn" · "<alias> is working on your order: N%." · "Updates appear here." · "Open messages".
      - Sent back (`return_completion`): "We asked <alias> to finish more work." · <work note>.
    - Queued with booster, ready or pay pending (deliberately identical): "PLAYORA's turn" · "We're getting your booster ready." · "Nothing needed from you." · "Message booster".
  - Order-kind differences:
    - Tabs: custom and package have "Progress & sessions" with no Delivery tab. Account and shop have "Delivery" with no Progress tab and no "Selections & reorder". `RequestConfirmation` is custom-only.
    - Steps: custom has 4 steps including "Price accepted"; package, account and shop have 4 steps including "In progress".
    - Messages: only paid boosts get the Private support / Shared chat sub-nav. Account and shop have private support only.
    - Moment scene object: account → frame, shop → empty plinth, boost → token or path.
  - Quote and agreement:
    - Quote issued, no contract: "Current quote · revision N" + `Agreement`.
      - `Agreement` content: price, or `DiscountedPrice` + `PriceLines` "Quoted price"; scope; reason; lines.
      - Delivery line: "Agreed delivery: A–B hours. <agreedDeliveryClock>", "Delivery estimate: A–B hours after work can start." for older quotes, or the supplier delivery line.
      - "Quote acceptance deadline <time> · Terms <version>" (link `/terms?version=`).
      - Coupon line: "Coupon X · policy version N. We check eligibility again when you accept." or "Reserved for this quote.".
      - Discounted quote note: "Discount changes don’t affect this quote before it expires."
    - `QuoteComparison` disclosure "What changed from the previous price?" (states: "Loading quote comparison…", error + "Retry quote comparison"). Its table caption reads "Previous quote compared with the current offer" or "Original estimate compared with the reviewed quote".
    - Terms changed (`session.terms_version` differs from the quote's): alert "Terms changed. Request an updated quote before accepting."; Accept is disabled.
    - `Decisions`, quoted: "You’ll pay separately on the next screen.", `ConsentCheckbox` "I accept this quote and its terms" (terms dialog "Order terms"), "Accept quote".
    - Consent unticked on Accept: inline consent error "Accept this price and its terms to continue to payment." (`consentIssue("accept_terms")`). The order version changing clears the tick.
    - Quote expired (client clock): Accept disabled + status "This quote has expired. Ask support for an updated quote."
    - Decline: disclosure "Decline this quote" ("Your request goes back for review. Nothing is accepted.") + "Decline quote".
    - Accept success: navigates to `?section=payment` with `focusPayment: true` (the loader 302s to `/payment`).
    - No quote and no contract: "Original estimate: USD X. Our team confirms the final price." plus the discount-lock sentence while `discount_lock.until` is in the future.
    - Contract accepted: "Accepted total" USD X, then "Paid.", "This price was replaced." (`retired`) or "Not paid yet.".
      - Paid: "View payment" + "View progress & sessions" / "Review account delivery" / "Review shop delivery".
      - Disclosure "Accepted agreement" (`Agreement accepted`): "This is the price you accepted. Later price or discount changes don’t affect it."
    - `QuoteHistory` "Quote history": hidden when empty. Disclosures "Revision N · <state> · USD X"; "Older quotes" (page of 20) / "Latest quotes"; "Loading quote history…"; "Retry quote history".
  - Decisions and cancellation (customer):
    - The "Order options" block shows only when cancellable or `needs_information`.
    - Cancellable means submitted, needs_information or quoted, or awaiting_payment with payment_state `unissued`. It then shows disclosure "Cancel this unpaid order" ("This closes the unpaid order. A new order uses the current catalog and prices.") + "Cancel unpaid order".
    - `needs_information` hint: "Read what we need in the update above, then revise your selections below."
    - Contract line: "Payment is verified. Follow the updates above." / "This unpaid price was replaced." / "No payment has been verified for this order. See payment details below."
  - Request details (`RequestDetails`, boosts):
    - "Requested selections", "Catalog version N", the answers list (attachments as `DownloadImage`), "Requested coupon: X".
    - "Reorder with current catalog" → `ReorderForm` "New order from current catalog" ("Text answers and coupons aren’t copied, so enter them again.", issues, `DynamicForm`), or "This offering is unavailable.".
    - "Revise request" / "Close revision form": custom, no contract, submitted / needs_information / quoted. The form text reads "Saving your changes withdraws the current quote and sends the request back for review." and validates through `/orders/:id/validate`.
    - Edit conflict: "This order changed while you were editing. Your changes are still here. Check the latest above before you save."
    - After a 409: "Replace the latest with my changes" → "Save when you're ready. Your changes will replace the latest version."
  - Payment (`Checkout`): the pay card shows only when the order is `awaiting_payment`, there is a contract, history is loaded and there are no attempts yet.
    - Pay card: `PurchaseSteps` "Step 4 of 4 · Pay" ("Choose / Details / Review / Pay"), h2 "Payment" (focused on `focusPayment`), price lines + "Amount due" (`DiscountedPrice` when reduced). Below 1024 px the mobile `PayBar` shows the amount and steps aside while the on-screen keyboard is open.
    - Payments paused (`!enabled`, policy method not `wallet`, or contract currency not USD): "Payments are paused. Your order is saved, so you can pay when they resume."
    - Checking wallet: "Checking your wallet…" + Skeleton + a disabled "Pay USD X".
    - Wallet or funding read failed: "We couldn't check your wallet." + "Try again".
    - Wallet frozen (quote or wallet): "Your wallet is on hold. Message support before paying." + "Message support".
    - Insufficient funds: "You need USD X more. Top-ups have a minimum amount." + "Top up USD X" (`/account/wallet?action=topup&order=&amount=`) + the "Payment terms" disclosure.
    - Sufficient, cash only: "Wallet USD X cash · USD Y credit", "After payment USD … cash".
    - Sufficient with spending credit: adds "Credit used first USD Z" and the after-payment credit. Terms lead: "Credit is used first. A refund goes back to the same cash and credit."
    - Wallet check expired (funding quote `expires_at`, 1 s clock): "This wallet check expired." + "Check again". The tick clears.
    - Consent: `ConsentCheckbox` "I agree to the payment terms and to pay USD X this way." (terms dialog titled with the policy label or "Payment terms").
    - Pay pressed while unticked: consent error "Tick this to agree before paying." (`consentIssue("accept_policy")`); Pay stays enabled.
    - Paying: "Paying…" → "Payment recorded". On success, focus moves to `#order-banner` once the state leaves awaiting_payment.
    - Payment refused: generic "That didn't go through. Check the amounts and try again." or the server message; the tick resets.
    - After any attempt (`PaymentSummary`, h2 "Payment"):
      - Loading "Loading your payment…"; error "We couldn't load your payment." + "Try again".
      - `PaidCard`: "Paid USD X from your wallet · 6 Nov, 13:31" (check icon) + "Next: PLAYORA assigns a booster. Follow it on your order." for boosts, or "Next: delivery starts. Follow it on your order." for shop and account. Also "Made up of USD a cash and USD b credit." and "See it in your wallet".
      - Receipt not in `allocated` / `settled` / `confirmed`: "USD X · Being checked".
      - Wallet attempt without a receipt: "We're checking your payment. This takes a moment."
      - Nothing: "Not paid yet."
      - `LegacyAttempt` "Earlier crypto checkout": "<amount> · Paid / Waiting for payment / Expired / Being checked · <time>", plus "Don’t send another payment for this order. Support can check the original one." when unsettled.
      - Refunds (`PaymentRefunds` → `CustomerRefunds` "Refunds"; error "We couldn't check for refunds." + "Try again").
      - Accepted terms disclosure "Payment terms" (policy text + remedies "Cancellation terms", "Partial work terms", "No-show terms", "Missed target terms", "Refund calculation terms", "Refund fee terms", plus dispute/appeal windows).
      - Disclosure "Receipt details": Receipt ID, Payment ID, Paid at, Status "Being checked".
    - **No hosted invoice, no coin picker, no "preparing" dialog and no partial-payment state on this page.** `PreparationDialog` ("Preparing your secure checkout.") is imported only by `wallet/page.tsx` and `wallet/request-dialog.tsx` (unsure: whether any legacy path still opens it from an order; none found). "Partially paid" exists only as `payment_state` `funds_detected` ("Payment received, being checked", shown to admin only) and receipts still being checked. The customer Overview shows "Not paid yet." for anything not settled or retired.
  - Shop outcome and refund (`ShopOutcome` on Overview, `CustomerFinancialOutcome` in Delivery):
    - Failed: h3 "Delivery failed" + `shop_failure_reason` + "No refund issued", "Partially refunded USD X to wallet" or "Refunded USD X to wallet".
    - Refunded without failing: h3 "Wallet refund". The fact grid shows "Cash returned" and "Spending credit restored", followed by "Spending credit keeps its original restrictions and cannot be withdrawn."
    - Links: "View delivery and financial details" · "Ask for a review".
    - Delivery-tab "Financial outcome": "No refund issued" / "(Partially) refunded USD X to your wallet", disclosure "Refund record", "View the latest wallet credit" / "Wallet activity".
  - Shop delivery (`ShopDeliveryPanel`, manual or non-supplier):
    - h3 "Shop delivery", "Refresh delivery", "Loading delivery…".
    - Access changed (session event): "Delivery access changed. Check access again or sign in to your customer account."
    - Product title, variant · quantity · amount. Facts: Order state, Delivery state (raw state with `_` replaced; unsure: raw wording reaches customers here), Compatibility.
    - "Estimated delivery: A–B hours after verified payment.", delivery terms, disclosure "Accepted cancellation and refund terms".
    - Recipient: "Recipient details are on file and hidden here." or "Recipient details need review. Contact support before delivery." Button "View my authorized recipient details" ("Verifying access…") → list + "Hide recipient details". It hides on blur, on tab hide, or after 60 s, with "Recent verification is required. Details hide when you leave this section, switch windows, or after one minute."
    - "View delivery proof in Messages" / "Open order Messages".
  - Shop delivery, supplier (`SupplierDelivery` / `PrivateDelivery`):
    - The eyebrow is the method label. Customer h3 options: "Order expired", "Order not accepted", "Order cancelled", "Delivery couldn’t be completed", "Delivery processing", "Delivery needs support review", "Action needed to complete delivery", "Codes ready", "Awaiting payment", "Delivered".
    - Facts: "Accepted total", "Region & platform".
    - Supplier states: `awaiting_payment` ("Complete payment in this order…" + "Continue to payment"), `pending` (a 24–72 h account-verification note or a join-game note; "Check required action"), `unresolved` ("We are checking your delivery status. This does not mean your order failed…"), held / cancelled / needs_review / on_hold ("Support is reviewing this delivery. Don’t place or pay for a replacement…"), `delayed` / waiting for staff ("Your payment is confirmed and your delivery is processing. You don’t need to pay or order again."), `partial` ("Delivered X of Y requested. Support will review the remaining amount."), `completed` + codes ("Reveal my codes" → "Your delivery codes", per-code copy with "Could not copy…"), staff-failed (`failure_message`), and closed order ("This order is closed. Check the order’s refund history…").
    - Required action: "Delivery action" with `none` ("No additional action is currently required."), verification ("Continue secure verification", external link), join_game ("Open employee’s Roblox profile"), or unverifiable ("The action could not be verified. Contact support.").
    - The "Sandbox delivery" badge shows when testing. Codes and actions auto-hide after 60 s, on blur or on tab hide.
  - Account delivery (`AccountDelivery`, h2 "Account delivery" + "Refresh account delivery"):
    - Summary from `deliverySummary`:
      - Paused (active case): "Access paused".
      - Not paid: "Account access unavailable" ("Access opens after your payment is verified and any hold is resolved.").
      - `pending`: "Preparing account access".
      - `delivered` with chat access: "Account access ready" ("Follow the handover steps, test the account, then confirm receipt.").
      - `delivered` without chat access: "Private access unavailable".
      - `acknowledged`: "Receipt confirmed".
      - Any other state: "Delivery status unavailable".
    - "View your case" (active case → Help).
    - Step 1 "Open your private account access" / "Account handover": "View account access in chat" or "Ask about account access" + "Read handover steps".
    - Step 2 "Confirm receipt when access works" (`delivered`, paid, no case): "Your accepted N-hour inspection period starts after acknowledgement…" for commission listings, then "Review & confirm receipt".
    - Disclosure "Accepted account and sale terms". Result: "Your receipt acknowledgment was saved." plus refresh-state sentences. Chat access needs `form_id` and an active secret that hasn't expired.
  - Help and cases (`Cases`, customer):
    - "Loading…". `ActiveCaseCard` (section "Active service case") shows the kind label h3 + chip + line + latest support message blockquote "PLAYORA support · <time>" + decision + appeal text + button.
    - Case kinds (`caseKindLabel`): `dispute` "The work isn't right", `cancellation` "Cancel my order", `no_show` "The booster missed a session", `missed_target` "The target wasn't reached", `payment` "Payment problem", other "Other problem".
    - Case states (`customerCaseStatus`):
      - `awaiting_customer`: "Your turn", "We need a reply from you.", "Reply".
      - `decided`: "Your turn", "Read our decision, then accept it or appeal.", "See decision".
      - `appealed`: "We're looking", "We're reviewing your appeal.", "Open case".
      - Open and others: "We're looking", "We're looking into it. Work is paused meanwhile." (account: "Account access is paused meanwhile.").
      - `closed`: "Closed", "View".
    - Outcomes: `retain` "Keep the order as it is", `continue` "Continue the work", `rework` "Redo the work", `cancel` "Cancel the order"; others "See the note below".
    - Appeal: "You can appeal until <Mon 9 Nov, 12:44>.", "You've appealed once." / "You've appealed N times."
    - No active case: "Something wrong?" list with "Ask a question" ("Chat with us about this order." + "Open messages") and "Report a problem" ("We pause the work and look into it.").
    - Notices: "Case opened. We'll reply here and by email." (`notify_updates`) or "Case opened. We'll reply here."; then "Reply sent." / "Done. The case is closed." / "Appeal sent. We'll review it."
    - Disclosure "Past cases · N" (rows with "View").
    - Refunds (`CustomerRefunds` "Refunds"):
      - Wallet rows: "USD X to your wallet" + chip "Waiting for approval" / "Sent to your wallet" / "Cancelled".
      - Sent rows add "USD a cash and USD b credit back." + "See it in your wallet", plus disclosure "Refund terms".
    - Historical non-wallet refund (`TransferRecord`): "Awaiting staff approval…" / "Historical transfer completed." / "This proposal was cancelled.".
      - Wallet-credit offer: "Proposed wallet credit · USD X". Check "I agree to receive USD X in my PLAYORA wallet for the original … obligation" + "Accept exact wallet credit".
      - "Review transfer history" / "Hide transfer history".
    - Quiet "Refresh" button.
  - Messages (shared `Thread`):
    - Order support thread: "Opening this order’s support conversation…"; error + "Retry order support".
    - Shared chat: "Checking the shared chat…", "The shared chat isn’t open for this order yet.", error + "Retry shared chat".
    - Thread: "Loading conversation…", "Conversation access is unavailable.", empty "Start the conversation" ("Ask your question below. Replies and shared files will appear here."), "Loading earlier messages…" / "Earlier messages", unread divider, live-region "N new messages in this conversation.", "Connection lost. Your draft is safe." + "Try again".
    - Composer: placeholder "Write your message…", send hint "Enter to send · Shift+Enter for a new line." or "Use the send button when ready.", "Retry same message", 4,000-character limit, image attachments.
    - Disclosure "Details" (thread subject, context links, `LegacyChatAccess` "Previously shared access").
  - Chat form requests (`ChatFormCard`, staff-authored):
    - Card: title + state ("Waiting for your answer", "Waiting for the booster", "Answer sent", "Response received", "Details sent" for share mode, "Form cancelled", "Form expired") + audience ("For you.", "For you. PLAYORA support can see your answers.", "For you. Your booster and PLAYORA support can see your answers.", "For your booster.").
    - Button "Complete form" (`can_respond`) or "View form".
    - Card load: "Loading form…", "This form is not available to your account.", "We couldn’t load this form. Try again." + "Check access again".
    - Form dialog: "Who can see this: …", "Answer by / Available until <date>".
      - Ordinary and protected inputs; per-field errors; "Send response" ("Sending…") → "Response sent. Continue the conversation below."
      - Uncertain send: "We couldn’t confirm this was sent. Retry to check without sending it twice." + "Retry same action" / "Retry same response".
    - Answered form: answer list, protected fields badged "Protected" and showing "Hidden".
      - "Reveal protected details" ("Verifying…") → h3 "Protected details · hide after use" + "Hide details now", "Details hide after 30 seconds or when you leave this window."
      - Reveal blocked (buyer access): "Account access is unavailable while payment, delivery or case checks are unresolved. Ask support in this conversation."
      - Reveal blocked (other forms): "Protected details are unavailable until delivery and access requirements are met. Ask support in this conversation."
    - Cancel confirm (`can_cancel`): "Cancel this form and remove its protected answers?" + "Cancel form" / "Keep form" → "Form cancelled. Protected answers have been removed." (unsure: whether customers ever get `can_cancel`).
  - Progress and sessions (`FulfillmentPanel`, customer):
    - Not paid: blocked message (above).
    - Paid with no work (404): "We're choosing your booster.". Loading "Loading…". Work read error + "Try again" (the last copy is kept).
    - `Handoff` "Your game ID" (fulfillment fields):
      - Editable before `in_progress`: "Staff use these to confirm the exact account. Never enter a password here…" + "Save your game ID".
      - Saved: "Saved." plus a next line: "Still needed: the highlighted details.", "Next, share your game sign-in using the private form in Messages.", "Next, we'll ask for your game sign-in.", "Next, suggest a time to play.", "Next, we'll confirm your suggested time." or "Nothing else is needed from you for now.".
      - Locked once `in_progress`: "Locked now that work has started. Ask support to pause the order if you need to change them."
    - `WorkSummary`: "Reported progress: N%" + progress bar, `ForecastRange`, "Current delivery estimate: … This does not change the accepted agreement."
    - Bookings, play-together mode only (`#order-sessions`, h3 "Play-together sessions"):
      - Intro: "Propose a time, then wait for staff confirmation. Work can begin after…".
      - Session record states are raw (`replaceAll("_", " ")`): proposed, confirmed, cancelled, attended, no_show (unsure: the full server enum). "Replacement for an earlier session.", disclosure "Session history", "No sessions proposed.", "Newest sessions".
      - Proposal form "Propose a session" / "Propose a replacement session": "Availability period", "Available window", "Session time zone (IANA)", "Session start", "Session end", "Session note". Intro: "A proposal reserves nothing until staff confirms it. Rescheduling cancels the old session and keeps its history. No fee or price change is applied here."
      - Refused reschedule: "The session you were replacing can no longer be changed. Your times and note are still here, and this now sends as a new proposal."
      - "Your local time is the same."
    - `Coordination` "Shared chat and proof": "Open the shared chat"; "Sharing with the booster is paused."; "There's no shared chat for this order yet."
  - Review prompts (`PurchaseReview`, h2 "Your purchase review"):
    - Hidden unless the order is completed and eligible, or a review exists. "Loading review…"; error + "Refresh purchase review".
    - Editor: "Write purchase feedback" / "Edit purchase feedback", "Purchase rating" 1–5 ("Choose your rating"), "Purchase feedback", "Publication policy" + "I accept this review publication policy".
    - Editor errors: "Choose a rating from 1 to 5.", "Write your feedback (up to 4,000 characters).", "Accept the publication policy before submitting your review."
    - Existing review: "<state> · N/5", body, "PLAYORA response", "Review revision history", "Published customer reviews", "Withdraw my review".
    - Not eligible: "You can’t add new feedback for this purchase right now. You can still view or withdraw your review."
  - Protected-action verification (global `ActionVerificationDialog` in root.tsx, opened when the server requires recent verification):
    - h2 "Confirm it’s you", with Authenticator or email code ("Send email code" / "Requesting code…", "Verify and continue").
    - "Enter the six-digit code to continue.", "Code expired. Request a new one below."
    - Action labels used here: "Reveal your purchased codes", "Open your protected delivery action", "View protected account information" (`/reveal`), "Update this shop record" (recipient), "Update this fulfillment record", "Update this order’s quote", "Update this refund".
- Dialogs, drawers and disclosures:
  - Dialogs:
    - `ConsentCheckbox` terms viewer ("Order terms"; payment policy label / "Payment terms").
    - `FormDialog` "Report a problem" (`ReportDialog`): header "Order 4f2a9c1e". Fields "What's wrong?" (Choose one + kinds) and "Tell us what happened" ("At least 10 characters. Add photos in Messages."). Note: "Work pauses / Account access pauses while we look into it. If a refund is due, we'll show it here before we send it." Errors "Choose what's wrong." / "Write at least 10 characters.". Conflict 409: "You already have an open case. Reply there." + "Open case". Button "Send" ("Sending…").
    - `FormDialog` case dialog (`CaseConversation`), titled with the case kind label or "Your case":
      - Header chip.
      - "Our decision" (outcome, note, refund line, appeal window, appeals count).
      - Reply field "Your reply" ("At least 10 characters. Add photos in Messages.") or appeal field "Why you're appealing" ("Needed only to appeal. At least 10 characters.").
      - "Updates" timeline ("You" / "PLAYORA support" · Opened / Replied / Asked for details / Decision / Accepted / Appealed / Closed / Update), "More updates" / "First updates".
      - Disclosure "Your order's terms" (+ "Case reference"; account orders add "Account sale and transfer terms").
      - Footer "Send reply", or "Accept" + "Appeal" (while the appeal is open). Read state "Loading case…" / "Try again".
    - `FormDialog` chat form (form title).
    - `WorkspaceDialog` "Handover steps" (account).
    - `WorkspaceDialog` "Confirm account receipt": "Confirm only after you can access the purchased account." Disclosure "Read the full accepted agreement". Note field "Your acknowledgement note" (10–4,000 characters). Check "I received and tested account access and accept the acknowledgement terms". Error "Confirm you received and tested access before acknowledging receipt.".
    - `WorkspaceDialog` "Review session" (bookings): "Session action reason". Actions "Review cancellation", "Reschedule this session" (the customer has no confirm, attended or no-show; unsure: the exact customer action set). Exact-target review panel. "Saving this session update. Please wait for its result."
    - `ActionVerificationDialog` "Confirm it’s you".
  - Disclosures:
    - Order reference: "Full order reference".
    - Overview: "What changed from the previous price?", "Accepted agreement", "Selections & reorder", "Order activity", "Revision N · …" (quote history), "Decline this quote", "Cancel this unpaid order".
    - Payment: "Payment terms", "Receipt details".
    - Help and refunds: "Past cases · N", "Refund terms", "Refund proposal terms".
    - Messages: "Details" (chat), "Previously shared access".
    - Delivery: "Accepted cancellation and refund terms", "Accepted delivery and refund terms" (supplier), "Refund record", "Accepted account and sale terms", "Accepted ownership and transfer requirements".
    - Sessions: "Session history".
- 3D:
  - `MomentRegion` is reached only through `useMomentRegions` → `MomentRegionsContext`. That context is provided solely by the storefront `root.tsx` (`loadMoments = () => import("./orders/moment-wiring")`). Admin and booster builds have no provider, so the slot renders `null` and never loads scene code; `scripts/check-scene-budget.mjs --boundary` enforces this. The admin workspace does not call it at all. Moments are client-only.
  - Slots: **request** (Overview, last in `RequestConfirmation`), **payment** (after `Checkout` on Payment), **completed** (after `FulfillmentPanel` on Progress, or after `ShopDeliveryPanel` on Delivery).
  - Eligibility (`momentFor`): only the most advanced kind whose conditions hold (completed > payment > request) shows, and only within 24 h of its record time (or ≤ 5 min ahead).
  - No moment when the order is rejected, cancelled or expired, `shop_resolution` is failed, or `shop_refund` is not none.
  - **completed**:
    - State `completed` with events loaded; never for account orders.
    - Shop: `shop_resolution` completed and refund none.
    - Boost: `boostClear` (`useBoostClear` read `/orders/:id/refunds` and `/orders/:id/cases` for this revision and both were empty).
    - Time = latest `approve_completion` event.
  - **payment**:
    - Contract `settled`, state `queued`, events loaded, no `assigned` or `reassigned` event, and a `payment_verified` event.
    - Shop additionally needs resolution ""/processing and refund none.
    - Receipts must be `ready` and not uncertain. Time = latest paid receipt.
  - **request**: custom, no contract, state `submitted`; time = order `created_at`.
  - Played once per browser: `claimMoment` writes and reads back a hashed localStorage key `playora.moment.<sha>` before playback, and any failure means no moment. Only one moment kind shows per order per page view. The region is removed if the state moves on while shown.
  - The Static tier shows only the poster (or nothing when none exists).
  - Poster names (`momentPosterNames`):
    - `moment-request`.
    - For each of payment and completed: `moment-<kind>-mlbb-token-<family>` for families warrior, elite, master, grandmaster, epic, legend, mythic, honor, glory, immortal, plus `moment-<kind>-mlbb-path`, `-neutral-path`, `-mlbb-empty` and `-neutral-empty`.
    - `moment-payment-mlbb-frame` and `moment-payment-neutral-frame`.
    - Files are `/artwork/scenes/posters/<name>-<wide|narrow>-<w>.<ext>`.
  - Scene object: account → frame, shop → empty, boost → token (target rank family) or path. Variant is mlbb or neutral.
  - Controls:
    - "Skip animation" (`.stage-control[data-place=skip]`) shows while playing. If Skip had focus when it disappears, focus moves to the block text (".request-confirmation > p", ".order-paid-line", "#order-progress-title" or "#order-delivery-title").
    - Escape jumps to the final frame, and a hidden tab ends on the final frame.
    - The Stage's "Pause scene" / "Play scene" control appears only for ambient stages, not moments (unsure).
- API (all under `/api/v1`):
  - Order reads (GET):
    - `/orders/:id`, `/auth/session`.
    - `/orders/:id/events?after=&revision=`, `/orders/:id/quotes?before=&revision=`.
    - `/orders/:id/payments`, `/wallet/balance`, `/orders/:id/wallet-funding?contract_id=`.
    - `/orders/:id/refunds`, `/orders/:id/cases`, `/cases/:id?after=`, `/transfers/:id/history?after=` (unsure: noun path for customer refunds is `refunds/:id/history`).
    - `/fulfillment/:id` (paid boosts), `/fulfillment/:id/bookings?after=&revision=`, `/fulfillment/:id/slots?week=&after=`.
    - `/orders/:id/shop`, `/account-orders/:id/delivery`, `/orders/:id/review`, `/orders/:id/reorder`.
    - `/terms` document read for consent (`useTermsDocument`; unsure: exact path).
  - Chat (GET):
    - `/conversations/:cid`, `/conversations/:cid/messages?before=|after=`, `/conversations/:cid/forms/:fid`, `/conversations/:cid/forms/legacy`.
    - **Stream** `EventSource` `/api/v1/conversations/:cid/stream?after=&portal=customer`.
  - Mutations (POST):
    - Order: `/orders/:id/accept|decline|cancel` (`Decisions`), `/orders/:id/revise`, `/orders/:id/validate`, `/orders/:id/checkout` (`wallet: true`, `funding_token`).
    - Cases: `/orders/:id/cases`, `/cases/:id/reply|accept|appeal`.
    - Refunds: `/transfers/:id/wallet-conversion`.
    - Chat: `/conversations` (find or create the order thread), `/conversations/:cid/messages`, `/conversations/:cid/read` (`command`), `/conversations/:cid/forms/:fid/reply|cancel`, `/conversations/:cid/forms/:fid/reveal?revision=&state=`.
    - Fulfillment: `/fulfillment/:id/handoff`, `/fulfillment/:id/bookings`, `/fulfillment/:id/bookings/:bid/cancel|reschedule…`.
    - Delivery: `/orders/:id/shop/recipient`, `/orders/:id/shop/codes`, `/orders/:id/shop/action`, `/account-orders/:id/delivery/acknowledge`.
    - Review: `/orders/:id/review`, `/orders/:id/review/withdraw`.
    - Media upload for attachments (unsure: path, `media/attachment.tsx`).

---

#### `/orders/:id` (`admin?/orders/:id`): admin order record ("Order <first 8>")
- Example: `https://admin.playoragames.com/orders/4f2a9c1e-0b7d-4c55-9a51-2d7e3f6a8b10?section=payment` (also `/admin/orders/4f2a9c1e-…?section=payment`)
- Module and main component files:
  - Route: `admin-app/routes.ts` → `app/routes/order-admin.tsx`, `meta` title "Order 4f2a9c1e — PLAYORA" → `orders/detail.tsx` → `orders/admin-workspace.tsx` (`AdminOrderSession`, `Workspace`, `CustomerEstimate`).
  - Order and quote: `ui/record-drafts.tsx` (`RecordDraftBoundary`), `orders/quote-editor.tsx`, `orders/parts.tsx`.
  - Work: `fulfillment/panel.tsx`, `fulfillment/actions.tsx` (`Assignment`, `ExecutionActions`), `fulfillment/readiness.tsx` (`BeforeWorkChecklist`), `fulfillment/forecast.tsx`, `fulfillment/bookings.tsx`, `fulfillment/coordination.tsx`.
  - Payment and cases: `payments/cases.tsx` (admin branch), `payments/after-cancellation.tsx`, `payments/refunds.tsx` (`Refunds` layered, `WalletRefundApproval`, `Proposal`, `TransferRecord`), `payments/checkout.tsx` (summary only).
  - Shop delivery: `shop/delivery.tsx` (`DeliveryWork`), `shop/supplier-attention.tsx`, `shop/supplier-resolution.tsx`, `shop/wallet-refund.tsx` (`LaterShopRefund`), `shop/refund-decision.tsx`, `shop/delivery-evidence.tsx`.
  - Account delivery: `resale/delivery.tsx` (admin).
  - Messages: `support/order-messages.tsx` (`ShopProofThread`), `support/thread.tsx`, `support/forms/create.tsx` (`CreateChatForm`), `support/staff-controls.tsx`.
- Access:
  - `Identity capability="admin"` on the admin host. `AdminOrderSession` re-checks `identity.session.portal === "admin"`, a user, `!mfa_required` and the `admin` capability, and any `denied()` resource error.
  - The owner role (`role === "owner"`) unlocks owner-only controls: cancel refund proposal, shop "Take over delivery", account "Take over pending transfer…", recipient reveal without assignment.
  - Sections use `?section=` (not paths).
  - The back link and its label come from `location.state`:
    - `shopQueueSearch` → "Shop deliveries" (`/admin/shop/orders?…`).
    - `mediaReturn` → "Media".
    - `financeReturn` → "Finance".
    - Otherwise "Orders" (`/admin/orders?<orderListSearch>`).
- Page: staff record for quoting, deciding, assigning, delivering, cases and refunds.
- Sections (`sections`; keepMounted = request, quote, fulfillment, messages, payment; `RecordDraftBoundary` guards unsent drafts):
  - **Overview** (`overview`):
    - Fact grid: Reference, Service, Type, Payment (`paymentStateName`).
    - `BeforeWorkChecklist` "Before work can start" (when work exists).
    - `OrderDetailsCard` ("<alias> can see these details.").
    - `CustomerEstimate` (custom): "Customer’s original estimate" with the amount + "Saved with the customer’s request. This was a provisional estimate…" + disclosure "View original price breakdown", or "No numeric estimate was provided. The customer requested a manual price review.".
    - "Contact customer".
  - **Request & decisions** (`request`): h3 "Customer request & decisions".
    - Shop: "The accepted item, compatibility, quantity and delivery terms are retained in this order. Review shop purchase and delivery. Recipient identifiers stay protected there."
    - Other kinds: `RequestDetails` (no customer buttons).
    - Then `Decisions admin`.
  - **Quote & agreement** (`quote`): h3 "Quote & agreement".
    - `CustomerEstimate`.
    - h4 "Accepted agreement" or "Current quote · revision N" + `Agreement staff` ("Accepted price. Later price or discount changes don’t affect it."), or "No final quote has been issued.".
    - `QuoteEditor` when `canQuote` (custom, no contract, submitted or quoted).
  - **Work** (`fulfillment`):
    - Unpaid: "Verified payment is required before choosing a booster or delivering this order."
    - Shop: h3 "Delivery" + `ShopDeliveryPanel admin`.
    - Account: h3 "Delivery" + `AccountDelivery admin`.
    - Boost: final-pay callout + `FulfillmentPanel admin`.
  - **Messages & proof** (`messages`): `OrderMessages admin`.
    - Private line: "Private: the customer and PLAYORA support. Internal notes stay staff-only."
    - Shared line: "Shared: the customer, the assigned booster and PLAYORA support. Internal notes stay staff-only."
    - Shop orders use `ShopProofThread` (proof publishing allowed only when the delivery is assigned to this staff member, `processing`, with order `in_progress`; error "Retry delivery authority").
  - **Payment & cases** (`payment`):
    - Contract: `Cases admin`, which includes `AfterCancellation`, the `Checkout` summary, the case picker or review, and `Refunds layered`.
    - No contract: h2 "Payment & cases" + "No accepted agreement yet. Review the quote".
  - **Activity** (`history`): `OrderTimeline viewer="admin"` + `QuoteHistory` (boosts).
- States:
  - Page-level access and loading:
    - Identity gate as on the customer page (admin sign-in, mandatory staff MFA, "You do not have access to this portal.", "Loading your workspace…").
    - First load: "Loading admin order…".
    - Re-checking access after a loss: `Loading` "Checking current admin order access…".
    - Load error with no data: `ErrorNotice` only (unsure: there is no retry button in this branch).
    - Access lost (`denied`, including 404 = not found, session event or wrong portal): section "Admin order access removed", h2 "Order access changed", "Access changed. Private details and unsent drafts have been cleared. Check order access again or sign in to your admin account.", primary "Admin sign-in" (`/admin/login?returnTo=`), "Check admin order access", and "Back to Media" / "Return to source list".
    - Verification required: h2 "Verify to continue", "Confirm your identity to continue. Private details and unsent drafts have been cleared; check order access after verification to continue." + `VerificationLink`.
    - Background poll failed: "We couldn't refresh this order just now." + "Try again".
    - Manual refresh failed (`suspended`): ErrorNotice + section "Admin order connection recovery" ("Order details are hidden while the connection is unavailable. Ordinary unsent drafts stay in memory." + "Retry admin order"). Content hidden; fieldset disabled.
    - Paid boost before the first work read: banner "Checking this order…".
    - Readiness not yet read: banner `CHECKING` "PLAYORA's turn · Checking what this order needs."
  - Banner by state (`adminClarity`):
    - Closed rows:
      - Shop failed: "Closed" · "Delivery failed." · "Check the customer's refund." · "Open case".
      - `completed`, non-boost: "Finished" · "This order is finished." · "See activity".
      - `completed`, boost: "Approved." with either "The booster's pay has been released." or "The booster's pay still needs releasing." + "Review pay" (`/admin/finance/booster-earnings/:eid`, or the finance view filtered by `order_id`).
      - `cancelled`: "Closed" · "Cancelled by <who>." · "Reason: …" · "See activity".
      - `rejected`: "Declined by <who>." · "Reason: …".
      - `expired`: "The customer didn't accept in time."
    - Before payment:
      - `submitted`: "Your turn" · "New request to price." · "The customer is waiting." · "Prepare quote".
      - `needs_information`: "Customer's turn" · "Waiting for the customer to update their request." · "Message customer".
      - `quoted`: "Customer's turn" · "Price sent." · "It expires <date>." · "Message customer".
      - `awaiting_payment`: "Customer's turn" · "Waiting for payment." · "You can choose a booster once it's paid." · "Check payment".
    - Account and shop after payment:
      - `on_hold`: "Paused" · "On hold by <who>." · "Reason: …" · "Open delivery".
      - Shop: "Your turn" · "Deliver this item." · "Open delivery".
      - Account: "Your turn" · "Transfer this account to the buyer." · "Open delivery".
    - Paid boost, no work: "Your turn" · "Paid. Choose a booster." · "Nobody is working on this yet." · "Choose booster".
    - `completion_pending`: "Your turn" · "Check the finished work, then approve or send it back." · "Review work".
    - `in_progress`:
      - Pay blocker leads.
      - Sent back: "Booster's turn" · "Sent back to <alias>." · <note> · "Message booster".
      - Otherwise: "<alias> is working: N%." · "Nothing needed now." · "See activity".
    - Booster changed (account mode; pay accepted; sign-in not yet sent): "Your turn" · "Booster changed." · "New sign-in is needed from the customer." · "Send sign-in form".
    - Queued or on hold with blockers (`adminBlocker`):
      - Pay declined: "Your turn" · "Declined: <reason>." · "Propose again or reassign." · "Review pay".
      - Pay not accepted: "Booster's turn" · "<alias> hasn't accepted the pay yet." · "Message booster".
      - `service_hold`: "Your turn" · "An open case is stopping work." · "Close it so work can continue." · "Open case".
      - `details`: "Customer's turn" · "Waiting for the customer to add their <fields>." · "They've been asked on their order page." · "Message customer".
      - `game_access` `form_sent`: "Customer's turn" · "Form sent." · "Waiting for the customer.".
      - `game_access` `expired`: "Your turn" · "The sign-in expired." · "Send sign-in form".
      - `game_access` missing: "Your turn" · "The booster needs game sign-in." with action "Send sign-in form", which opens the shared chat with `form=game_access`, or Work for older orders.
      - `game_access` `unbound_form`: same headline, with the reason "The earlier form doesn't count for this booster, so send a new one.".
      - `confirmed_session` `proposed`: "Booster's turn" · "Waiting for <alias> to confirm the suggested time." · "You can also confirm it." · "Open sessions".
      - `confirmed_session` none: "Customer's turn" · "No play time suggested yet." · "Message customer".
    - No blockers:
      - `on_hold`: "Paused" · "On hold by <who>." · "Resume work".
      - `queued`: "Booster's turn" · "Ready." · "Waiting for <alias> to start." · "Message booster".
  - Order-kind differences:
    - Request tab: shop shows the retained-terms sentence instead of `RequestDetails`.
    - Quote editor: custom only. `CustomerEstimate`: custom only.
    - Work tab: shop gets the shop panel, account the account delivery panel, boosts the assignment and execution panel.
    - Messages: shop orders use the proof-capable thread. Shared chat appears for paid boosts only.
    - Activity: `QuoteHistory` for boosts only.
  - Decisions (admin, "Next steps"):
    - "Customer-visible explanation" (required for clarify, reject and cancel; `requireText`).
    - "Request clarification" + "Reject request" (submitted, needs_information, quoted).
    - Disclosure "Cancel this unpaid order" → "Cancel unpaid order" (also awaiting_payment with `unissued`).
    - Contract line as on the customer page.
    - Paid orders have no direct cancel; they are cancelled through a case decision with outcome `cancel`.
  - Quote editor (`QuoteEditor`):
    - Legend "Issue final quote", or "Issue a replacement quote" when a quote exists.
    - Fields: "Pre-discount price", "Quote currency" (USD / EUR / GBP), "Minimum delivery hours", "Maximum delivery hours", "Quote expires in hours", the "Delivery agreement" note with the requested range (or "No structured delivery-hours range was supplied."), "Agreed scope", "Quote explanation".
    - Discount-lock note. Line items "Line N" ("Line label", "Line price", "Remove line N") with "Add quote line" (max 20).
    - "Preview quote" ("Preparing…") → "Customer quote preview · not issued" ("This is the exact agreement proposed for this order. Previewing does not charge the customer or replace a quote.").
    - Preview extras: disclosure "Compare with current quote · revision N"; stale alert "This order changed. Preview again before issuing; your edited fields are retained."; check "I reviewed the customer-visible price, scope, deadline and terms"; "Issue quote" ("Working…").
    - Success: "Quote issued for customer acceptance."
    - Uncertain outcome: "Issuing was not confirmed. Do not create another quote until the latest order has been checked." + "Check latest quote" → "No new quote was found. Preview again before issuing." or "The order changed. Review its current agreement before preparing another quote."
    - Editing any field clears the preview. Validation issues show through `Issues` plus field errors.
  - Assign booster (`Assignment`, h3 "Assign a booster" / "Change booster"):
    - Booster list: "Loading boosters…"; "We couldn't load boosters." + "Check again"; "No booster can take orders yet. A booster needs an active account with an authenticator set up."
    - Fields: "Booster", "Booster's pay" (USD; "What the booster earns for this order. They accept it before starting."), "Work and pay terms" (≥ 10 characters), "Message to the customer", confirm check "I checked the booster and the pay of USD X.".
    - Change warning: "Changing the booster pauses the order and deletes the saved game sign-in. Ask the customer to change their game password before sharing it again."
    - Field errors:
      - Client: "Choose a booster.", "Enter an amount above USD 0.00.", "Write at least 10 characters.", "Keep this under 4,000 characters.", "Keep this under 2,000 characters.", "Write a short message for the customer.", "Tick this to confirm the booster and pay.".
      - Server: field-named `assigned_id`, `reason`, `pay_net_minor`, `pay_terms`, with focus on the first error.
      - Two or more server issues: alert "Fix N fields: Booster's pay, Work and pay terms, …".
    - Button "Assign booster" / "Change booster" ("Saving…").
  - Execution (`ExecutionActions`, h3 "Update status"):
    - Fields: "Customer-visible update", "Progress percent (0–99)" + "Save progress", "Start work", "Resume work", "Put on hold", "Submit completion for review", and "Approve work" / "Send back" when `completion_pending`.
    - Blocked start: "Can't start/resume yet. <blocker sentence>" + fix link; or "The booster hasn't accepted the latest pay yet." + "Review pay".
    - Readiness error: "We couldn't check whether this can start." + "Check again". Readiness pending: "Checking what's needed…".
    - Inline review panels: "Review hold" (+ `resumeNeeds`), "Review completion request", "Approve work", "Send back", with confirm buttons "Confirm hold", "Submit completion", "Confirm approval", "Confirm send back" and the from → to chips.
    - Disclosure "Update delivery estimate" ("Estimated start", "Estimated finish", "Save delivery estimate").
    - Errors: "Enter a whole number from 0 to 99.", "Choose a valid start date and time.", "Choose a finish after the start.".
    - Notices: "Completion submitted for administrator review.", "Delivery estimate saved.", "Status updated.".
  - `ForecastControls` "Calculate delivery range": preview → "Ready for review." / "Needs review." + "Delivery estimate reason"; apply.
  - Bookings (admin): "Review proposed times and confirm or cancel a session." "Review session" dialog actions "Review confirmation", "Review cancellation", "Reschedule this session", "Review attendance", "Review no-show". "No-show can be recorded only after the session ends." / "No action is available for the current session state."
  - `Coordination` (admin):
    - No thread yet and work active: "Open the shared chat" creates it.
    - "Request account access" (game_access form when allowed).
    - "Sharing with the booster is paused."
  - Final pay:
    - Work tab callout when the order is cancelled, rejected or expired, `earnings_id` is set and pay is not released: "This order ended. Decide the booster's final pay." + "Set final pay" (`/admin/finance/booster-earnings/:eid`).
    - Also the "All booster shares and order pay totals" link and the `AfterCancellation` booster rows.
  - Payment & cases (admin `Cases`):
    - h2 "Payment & cases", then the `AfterCancellation` checklist. It shows when the order is cancelled, any case has outcome `cancel`, or refunds exist.
      - "Case decision": Done / "Waiting for the customer" / "Not decided yet" + "Open case".
      - "Customer refund": "Checking…" / "We couldn't load refunds." / "USD X waiting for approval" + "Review refund" / "USD X sent" / "Not proposed" + "Propose refund".
      - "Booster pay · <name>": "Closed with no pay" / "Paid USD X" / "Set to USD X, waiting for refund" + "Open booster pay" / "Not set" + "Set final pay".
      - One primary button follows the order case → refund → pay.
    - Payment summary (`PaymentSummary admin`): "Paid USD X from their wallet", "See it in the customer's wallet" (`/admin/finance/wallets/:customer?entry=`), legacy attempts, accepted terms, receipt details. Staff never get a pay control.
    - "Loading cases…"; "No case on this order."; case `Select` "Service case" ("<kind> · <chip> · 6 Nov") when there is more than one.
    - Selected case summary chips (`staffCaseChip`): "Reply needed", "Waiting for customer", "Decision sent", "Appeal to review", "Closed".
    - Selected case lines (`staffCaseLine`):
      - "Reply needed from you."
      - "Waiting for the customer."
      - "The customer appealed. Reply needed from you."
      - "Decision sent; waiting for the customer or the appeal window to end on <date>."
      - "Decision sent. The appeal window has ended, so you can close the case."
      - "Decision sent; waiting for the customer."
      - "This case is closed."
    - "Review case" / "Close case review" (inline panel, not a dialog).
    - Inline case review:
      - "Updates" with staff notes.
      - Disclosure "Agreed terms".
      - "Respond to this case": "Message to the customer" and "Staff note (only staff see this)" ("At least 10 characters when you decide. Never paste passwords or codes."), "Decision" select when open or appealed (with the cancel hint "The customer must accept. Propose their refund separately in Refunds, then set the booster's final pay."), "Send reply", "Send decision", "Close case" (decided; disabled while the appeal window is open or there is no policy).
      - Helper lines: "You can close it after <date>, when the appeal window ends.", "The customer must accept this decision to close it.", "A case can't close while a refund is still open.". Notices: "Decision sent." / "Case closed." / "Reply sent.".
    - Refunds (`Refunds layered`, h3 "Refunds"):
      - "Checking refunds…"; on error "Refresh refunds" + "Your refund draft is kept. Refresh refunds before approving or submitting."; "No pending refund proposals.".
      - Pending wallet refund card "Refund · USD X" / "Awaiting approval" + "Review wallet refund" → `WorkspaceDialog`.
      - Disclosure "Propose another refund" (`Proposal`):
        - "Propose a refund from received funds": "Refund source receipt", "Exact refund amount", "Refund proposal terms" (≥ 20 characters), "Propose refund" / "Retry exact refund proposal".
        - "Refresh refund source evidence", "Checking refundable receipts…".
        - Case-changed notice: "This proposal belongs to case …".
        - "No active service case is available for a new refund proposal."
      - Disclosure "Refund history · N records" ("No completed or cancelled refund proposals recorded.").
      - Historical obligations: "Review historical obligation" ("Proposed wallet credit (USD)", "Terms and valuation", "Offer USD wallet credit").
      - Owner only: "Cancel refund proposal".
  - Shop delivery (admin):
    - Manual `DeliveryWork` "Next delivery action":
      - Assignment line: "Assigned to you." / "Claimed by another staff member." / "Unclaimed delivery.".
      - Action select by delivery state:
        - Unclaimed queued: claim, fail.
        - `submitted`: approve, return, fail.
        - `held`: resume, fail.
        - `processing`: hold, fail, and submit when assigned.
        - Owner: "Take over delivery".
      - Action labels: "Claim delivery", "Place delivery on hold", "Mark delivery failed", "Resume delivery", "Submit delivery for review", "Approve completed delivery", "Return for correction".
      - "Customer-visible update" (10–2,000 characters).
      - Fail: `RefundDecision` ("Refund the remaining paid amount of USD X to this wallet") or `NoRefundReview` ("I checked that the customer-facing update explains why this action issues no wallet refund").
      - Submit: `EvidenceChoice` "Delivery evidence" ("Choose internal staff proof").
      - "Confirm: <label>". Stale alert "Delivery changed. Your update is retained…" + "Review current delivery". "Delivery actions are unavailable for the current order state."
    - Recipient reveal (admin): requires active delivery assigned to self or the owner: "Recipient access requires paid active delivery assigned to you, or an owner account. Claim or take over eligible work first."
    - Failed shop order: `FailureCredit`, `LaterShopRefund` "Review a later refund" ("Reason shown to the customer", check "I reviewed the beneficiary, remaining amount and original funding split", "Confirm wallet refund" / "Check this refund request" / "Recording refund…"; reasons such as "No unreserved refundable amount remains.").
    - Supplier, staff view:
      - Admin `statusLabels`: "Checking delivery availability", "Starting delivery", "Checking delivery status", "Delivery in progress", "Partially delivered", "Delivery delayed", "Delivered", "Delivery needs support review".
      - `SupplierAttention` "Staff only":
        - "Needs attention · <classification>"; classifications include "Supplier refused the purchase", "Supplier balance was too low", "Purchase outcome unknown", "Partly delivered", "Price above this order’s limit", "No offer available" and 11 more.
        - "Resolved by staff" / "Supplier delivery status".
        - "Duplicate delivery risk." warning; "Customer sees"; "Purchase request" ("Nothing purchased" / "Unknown · may still be delivered").
        - Disclosures "Supplier evidence and references" and "Supplier diagnostics and history".
        - "Check supplier status" (unresolved) → "Status check requested…"; "Refresh delivery controls".
      - `SupplierResolution` "Resolve delivery": "Take over delivery", "Record completed delivery", "Mark order failed", each through a `WorkspaceDialog` titled with that label.
        - Checks: "I understand some or all of this order may still reach the customer", "I confirmed the customer received the full order".
        - Results: "Delivery is now managed by staff. Automated purchasing is stopped for this order.", "Completed delivery recorded.", "The delivery was marked failed. The approved refund was credited to the customer’s wallet." / "…without a refund."
        - Uncertain: "Couldn’t confirm the update. Refresh delivery before trying another action."
  - Account delivery (admin, h2 "Account ownership delivery"):
    - "Transfer: <raw state>", "Add delivery evidence or message the buyer", "Review payment & cases" when a case is active.
    - Disclosure "Buyer view preview" ("Customer view · this order").
    - Pending and paid: "Confirm protected transfer" ("Buyer ownership checklist", check "I verified the buyer bundle and ownership checklist", "Deliver account access" disabled unless the secret is `active`). Owner with version > 0: "Take over pending transfer and revoke prior bundle".
    - "Prepare or view access in chat". Result: "Account access was marked as delivered." / "The pending transfer takeover was saved.".
  - Messages (admin): same `Thread` states as the customer page, plus:
    - Composer "Message audience" / "Message type" with "Compose internal note" and "Write a private staff note…".
    - "Save internal note", "Save staff proof (internal)", internal proof errors "Attach an approved image before saving staff proof." / "…before publishing proof.", "Choose the permitted audience before saving proof."
    - Notices "Staff proof saved internally." / "Internal note saved.".
    - Disclosure "Details & actions" with `StaffControls` "Manage conversation" ("Set conversation status", "Assign support staff", "Link to customer order ID").
    - `CreateChatForm` dialog "Send a form" (chat form requests):
      - Templates: "Game sign-in (private)", "Ask a question", "Send details", "Seller account access", "Buyer account delivery".
      - Steps; "Recipient" (customer or "Assigned booster"); "Also allow the currently assigned booster to view answers"; "Title"; "Short introduction (optional)"; "Fields" ("Field label", "Input" ordinary / secure / select, "Choices (one per line)", "Required").
      - Preview: "Who else sees it", "Expires after".
      - "Retry same form".
      - Errors: "Enter a title (up to 120 characters).", "Name this field.", "Enter 2–20 different choices, one per line.", "Access forms need a protected field.".
      - "Checking available forms…", "Reopen the conversation before sending a form.".
    - `ChatFormCard` (staff wording): "For the customer. PLAYORA support can see the answers.", "Waiting for the customer".
  - Protected-action verification: the admin root mounts `ActionVerificationDialog` "Confirm it’s you".
    - Action labels: "Update this order’s quote", "Update this fulfillment record", "Update this shop record", "Retry this paid shop delivery", "View protected delivery diagnostics", "Approve this refund", "Cancel this refund", "Update this refund", "View protected account information", "Update this order’s shared conversation".
- Dialogs, drawers and disclosures:
  - Dialogs:
    - `WorkspaceDialog` "Keep your case draft?" ("Switching cases discards the unsent message and staff note for this case." + "Stay on this case" / "Discard draft and switch case").
    - `WorkspaceDialog` "Approve wallet refund" (Beneficiary, "Total refund", "Cash restored", "Spending credit restored", "Refresh refund review", "Approve the reviewed refund": "Approval reason", check "I reviewed USD X cash and USD Y spending credit for <name> (wallet <id>)", "Decide the active service case before approving this refund.", "This refund changed. Refresh the order before approving.").
    - `WorkspaceDialog` per `SupplierResolution` action.
    - `WorkspaceDialog` "Review session".
    - `FormDialog` "Send a form" (`CreateChatForm`).
    - `FormDialog` chat form (form title).
    - `ActionVerificationDialog`.
  - Inline (not dialogs): case review panel ("Review case"), execution review panels.
  - Disclosures:
    - Estimate and quote: "View original price breakdown", "Compare with current quote · revision N", "Revision N · …", "Cancel this unpaid order".
    - Work: "Update delivery estimate".
    - Cases and refunds: "Agreed terms", "Propose another refund", "Refund history · N records", "Refund terms and transfer history", "Refund proposal terms", "Accepted seller agreement".
    - Shop: "Supplier evidence and references", "Supplier diagnostics and history", "Internal decision note", "Accepted cancellation and refund terms".
    - Account: "Buyer view preview", "Accepted account and sale terms".
    - Messages: "Details & actions", "Previously shared access".
    - Payment: "Payment terms", "Receipt details".
    - Sessions: "Session history".
- 3D: none. `AdminOrderWorkspace` never calls `useMomentRegions`, and the admin root provides no `MomentRegionsContext`, so no scene or poster code loads. The boundary check (`check-scene-budget.mjs --boundary`) fails a build that contains it (invariant 21).
- API (all under `/api/v1`):
  - Order reads (GET):
    - `/admin/orders/:id`, `/admin/orders/:id/events?after=&revision=`, `/admin/orders/:id/quotes?before=&revision=`.
    - `/admin/orders/:id/payments`, `/admin/orders/:id/cases`, `/admin/cases/:id?after=`, `/admin/orders/:id/refunds`, `/admin/refunds/:id/wallet-review`, `/admin/{refunds|payouts}/:id/history?after=`.
    - `/admin/finance/booster-earnings?after=&order_id=`.
  - Fulfillment reads (GET):
    - `/admin/fulfillment/:id`, `/admin/fulfillment/:id/readiness`, `/admin/fulfillment/staff`.
    - `/admin/fulfillment/:id/bookings?after=&revision=`.
  - Delivery reads (GET):
    - `/admin/orders/:id/shop`, `/admin/orders/:id/shop/supplier?before=`, `/admin/orders/:id/wallet-refund`.
    - `/admin/account-orders/:id/delivery`.
  - Chat and session reads (GET):
    - `/admin/conversations/:cid`, `/admin/conversations/:cid/messages?before=|after=`, `/admin/conversations/:cid/forms/:fid`, `/admin/conversations/:cid/forms/options`, `/admin/conversations/:cid/forms/legacy`.
    - `/admin/users` (staff controls), `/auth/session`.
    - **Stream** `EventSource` `/api/v1/admin/conversations/:cid/stream?after=` (no portal param).
  - Mutations (POST):
    - Order and quote: `/admin/orders/:id/clarify|reject|cancel`, `/admin/orders/:id/quote/preview`, `/admin/orders/:id/quote`.
    - Fulfillment: `/admin/fulfillment/:id/assign`, `/admin/fulfillment/:id/start|resume|hold|progress|estimate|submit_completion|approve_completion|return_completion`, `/admin/fulfillment/:id/forecast/preview`, `/admin/fulfillment/:id/forecast/apply`, `/admin/fulfillment/:id/conversation`, `/admin/fulfillment/:id/bookings/:bid/confirm|cancel|attended|no_show`.
    - Cases: `/admin/cases/:id/reply|decide|finalize`.
    - Refunds: `/admin/cases/:caseId/refunds`, `/admin/refunds/:id/approve|cancel`, `/admin/transfers/:id/wallet-conversion`, `/admin/{refunds|payouts}/:id/{approve|cancel}`.
    - Shop: `/admin/orders/:id/shop/{claim|hold|fail|resume|submit|approve|return|take_over}`, `/admin/orders/:id/shop/recipient`, `/admin/orders/:id/shop/supplier/check`, `/admin/orders/:id/shop/supplier/diagnostics`, `/admin/orders/:id/shop/supplier/resolve`, `/admin/orders/:id/wallet-refund`.
    - Account: `/admin/account-orders/:id/delivery/deliver|takeover`.
    - Chat: `/admin/conversations` (find or create the order thread), `/admin/conversations/:cid/messages`, `/admin/conversations/:cid/read`, `/admin/conversations/:cid/forms`, `/admin/conversations/:cid/forms/:fid/cancel`, `/admin/conversations/:cid/forms/:fid/reveal`, `/admin/conversations/:cid/<status action>` (staff controls).

---

## 11. Booster app, plus the admin earnings detail and admin calendar

Shared notes for every booster route below:
- Route config: `frontend/booster-app/routes.ts` (`booster?/…` optional prefix) inside layout `frontend/app/routes/workspace.tsx`; the storefront `frontend/app/routes.ts` declares the same `booster/…` routes (path mode only).
- Every page is wrapped in `<Identity capability="booster" title="…">` (sign-in / permission / MFA states are covered elsewhere). Admin variants use `capability="admin"`.
- Shared error components: `ErrorNotice` (catalog/controls, API message plus field issues), `RegionError` (ui/feedback, message + retry button), `Skeleton` (ui/primitives), `Loading` (ui/loading).
- 3D: none on any route in this section. No import from `app/scenes/` in `fulfillment/`, `earnings/`, `wallet/booster.tsx`, the booster route modules or `workspace.tsx` (grep checked). The booster build must stay scene-free.
- API paths below are written as `/api/v1/...`. Code paths are relative to `/api/v1`.

---

#### `/booster` (booster?) — Today (booster home)
- Example: `/booster` (path mode) · `https://pro.playoragames.com/` (booster host)
- Module: `app/routes/booster-home.tsx` (id `booster`, meta "Today — PLAYORA", `<Identity title="Today">`) → `app/fulfillment/booster-home.tsx` `BoosterHome`, `app/fulfillment/agenda.tsx` `Agenda compact`, `app/wallet/balance.tsx` `useWalletBalance(true)`, `app/fulfillment/work-presentation.ts` (`workNextStep`, `workStatus`), styles `account/overview.css`, `fulfillment/booster.css`.
- Access: booster capability.
- Page: overview layout with four panels: next session, Needs you, Assigned orders, Pay.
- States:
  - **Agenda (compact) "Your next session"**: intro "Your nearest confirmed session for a current assignment."; loading `"Loading sessions…"`; failed with no data: `"Sessions could not be loaded. Refresh to check your schedule."` + ErrorNotice; empty `"No upcoming confirmed session."`; one row: game, status `"Confirmed"`, start–end `<time>` (sessionTime), `"{timezone} · Play together"`, link `"View assignment {id8}"` → `/booster/orders/:id?section=sessions` (state assignmentOrigin=overview); actions `Refresh sessions` (disabled while loading) and link `"Calendar & availability"`.
  - **"Needs you"** panel: only when items with `state` queued/on_hold and not `completion_pending` exist. Each `WorkRow` shows the `workNextStep` text as the heading ("Open it to see whether you can start." for queued, "On hold. Open it to see the reason and what resuming needs." for on_hold), game · "Assignment {id8}", and a secondary-button-styled span `"Open order"`. Hidden when no such items.
  - **"Assigned orders"** panel (header link `All orders`). The rest of the active items, max 5:
    - loading with no data: `Skeleton "Loading your assigned orders…"` (3 lines)
    - first load failed: `RegionError "We couldn’t load your assigned orders."` + retry
    - refresh failed with data kept: `RegionError "We couldn’t refresh your assigned orders."` (busy while reloading) above the old list
    - empty (no active items at all): `"No active assignments. Keep your availability current."` (link → `/booster/calendar`)
    - rows: game title, `workStatus` (`"In queue"`, `"In progress"`, `"On hold"`, or `"Awaiting approval"` when completion_pending) · Assignment id8, chevron `›`. In-progress and completion-pending items land here, not in Needs you.
  - **"Pay"** panel (header link `Earnings →`): figure `"{usd pending_earnings_minor} agreed, awaiting release"`; loading `Skeleton "Loading pay…"`; error `RegionError "We couldn’t load your pay."` + retry. The balance re-polls every 60 s, on focus and visibility change, and on the `walletChanged` event.
- Dialogs/drawers/disclosures: none.
- 3D: none.
- API: GET `/api/v1/booster/fulfillment?state=active`; GET `/api/v1/booster/calendar/sessions?after=&state=confirmed`; GET `/api/v1/booster/wallet/balance` (polled).

---

#### `/booster/orders` — Assigned work (queue)
- Example: `/booster/orders?state=active&search=mlbb` · booster host `/orders?state=active`
- Module: `app/routes/booster-orders.tsx` (meta "Assigned work — PLAYORA") → `app/fulfillment/panel.tsx` re-export → `app/fulfillment/booster-workspace.tsx` `BoosterQueue`; `ui/list-filters.tsx` `ListFilters`; `fulfillment/agenda.tsx` `sessionTime`; `wallet/model` `usd`.
- Access: booster capability.
- Page: intro text, filter bar, list of assignment cards, pagination.
- States:
  - Intro: "Only your assigned work appears here. Each assignment keeps its instructions, progress, messages and sessions together."
  - **ListFilters "Filter assignments"**: a visible search field `"Search game or full order ID"` with a submit button; a `Filters` button with a count badge; applied-filter chips (`"Applied filters"`, each removable, e.g. "Remove search filter: …"). Status options: All statuses / Active / Queued / In progress / On hold / Awaiting completion review (`review`) / Completed. Applying resets `after`.
  - Utilities: `Refresh queue` (disabled while loading), link `"My availability"` → calendar.
  - loading `"Loading assigned work…"`; error: `ErrorNotice` only, and the list is hidden whenever there is an error.
  - empty, filtered: `"No assignments match these filters."`; empty, unfiltered: `"No assigned work yet. Keep your availability current."`
  - **card** (`booster-work-card`): link `"{game} · {service}"` / "Assignment {id8}" (state carries assignmentSearch), status pill `workStatus`, mode line `"Play on account"` or `"Play together"`, the `workNextStep` line. Each state value has its own text:
    - completion_pending: "Sent for approval. We'll tell you if anything else is needed."
    - queued: "Open it to see whether you can start."
    - in_progress: "You're working on this. Keep the customer updated."
    - on_hold: "On hold. Open it to see the reason and what resuming needs."
    - completed: "Approved. Your pay is released separately."
    - cancelled: "This job was cancelled. No more work is needed."
    - any other: "This job is closed. No action is needed."
  - Pay link on the card, only with `earnings_id`: `"{usd} agreed net · Agreement accepted"` (accepted) / `"{usd} proposed net · You declined this offer"` (declined) / `"{usd} proposed net · Review pay agreement"` (other). When `pay_net_minor` is missing it reads `"Net amount unavailable · …"`.
  - With `next_session`: `"Confirmed session: {date} · {tz}"`.
  - Progress bar plus `"{n}% reported · {local time}"`.
  - Pagination links `"Newest assignments"` (when `after` is set) and `"Older assignments"` (when `next` is set).
- Dialogs/drawers/disclosures: the ListFilters filter dialog (`Dialog`, title "Filter assignments", close "Close filters", buttons `Reset filters`, `Cancel`, `Apply filters`).
- 3D: none.
- API: GET `/api/v1/booster/fulfillment?after=&search=&state=`.

---

#### `/booster/orders/:id` — Assigned order (assignment record)
- Example: `/booster/orders/0b9e4d2a-1c3f-4e5a-9b7d-2f6e8a1c4d00?section=messages` · booster host `/orders/0b9e4d2a-1c3f-4e5a-9b7d-2f6e8a1c4d00?section=sessions`
- Module: `app/routes/booster-order.tsx` (meta "Assigned order — PLAYORA") → `fulfillment/panel.tsx` re-export → `fulfillment/booster-workspace.tsx` `BoosterOrder` → `BoosterOrderSession` → `Assignment`. Other files:
  - `ui/record-shell.tsx` `RecordShell`
  - `orders/order-status-banner.tsx` `OrderStatusBanner` with `orders/latest-update.tsx` `LatestUpdate`/`StatusChange`
  - `experience/order-progress.tsx` `OrderSteps`
  - `orders/order-clarity.ts` → `orders/order-clarity-booster.ts` `boosterClarity`/`boosterBlocker`
  - `orders/order-activity.ts` `fromLastChange`/`activitySentence`
  - `orders/order-work.ts` `useWorkReadiness("booster")`
  - `fulfillment/order-details-card.tsx`
  - `fulfillment/readiness.tsx` (`BeforeWorkChecklist`, `AssignmentActions`)
  - `fulfillment/actions.tsx` `ExecutionActions admin={false}`
  - `fulfillment/work-summary.tsx` with `forecast.tsx` `ForecastRange`
  - `fulfillment/bookings.tsx` `Bookings audience="booster"`
  - `support/thread.tsx` `Thread booster embedded`, with `support/forms/card.tsx` `ChatFormCard`, `support/forms/legacy.tsx` `LegacyChatAccess`, `support/composer.tsx`, `support/use-chat.ts`

  Not rendered on this page: `fulfillment/handoff.tsx`, `coordination.tsx`, `ForecastControls` and the `Assignment` assign form live only in `FulfillmentPanel` (customer/admin). `fulfillment/secrets.tsx` (`CustomerSecret`/`StaffSecret`) is imported only by tests (unsure: dead code).
- Access: booster capability; the server returns only work assigned to this booster.
- Page: a record shell with a status banner and four section tabs.
- **Session-level states (`BoosterOrderSession`)**:
  - initial load: `"Loading assignment…"`
  - initial load failed (no saved copy): `ErrorNotice` only
  - quiet refresh failure with data shown: `"We couldn't refresh this job just now."` + `Try again`
  - manual refresh failed (`suspended`): ErrorNotice plus section "Assignment connection recovery". It reads "Assignment details are hidden while the connection is unavailable. Your unsent ordinary drafts stay in memory." with `Retry assignment`, and the record is hidden.
  - access lost (403/404 `denied`, or a `boosterplus:session-changed` event): "Assignment access removed" section, heading `"Assignment access changed"`, alert "Access changed. Private details and drafts have been cleared. Check assignment access to continue with your current permissions."
  - verification variant of access lost: heading `"Verify to continue"`, alert "Confirm your identity to continue. Private details remain hidden until access is checked again." + `VerificationLink`. Both variants show `Return to assigned work` + `Check assignment access`.
  - re-checking access: `Loading compact "Checking current assignment access…"`
  - background polling every 30 s and on visibility change (no UI change).
- **RecordShell header**:
  - back link label depends on origin: `"Assigned work"` (keeps the queue search), `"Booster overview"` (from home), `"Calendar & availability"` (from calendar)
  - eyebrow "Booster workspace", title "Assignment" + compact id
  - status row: `"{game} · {service}"`, `workStatus` pill, `"{n}% reported complete"`, `Refresh assignment`
  - tabs: Overview / Progress / Messages & proof / Sessions. Sessions appears only when `mode === "together"`. An `access` section is coded but never in the tab list (unsure: dead code).
  - Progress, Messages and Sessions stay mounted (keepMounted).
- **OrderStatusBanner (booster `boosterClarity`)**. A chip (`"Your turn"` highlighted with a hand icon; `"PLAYORA's turn"`, `"Customer's turn"`, `"Finished"`, `"Closed"`), a headline, a reason, one action button, `data-blocked` (champagne edge) on blocker rows, plus LatestUpdate and OrderSteps ("Ordered, Paid, In progress, Done"; current 2, or 3 when completed; hidden when cancelled). Values:
  - completed + `pay_released`: Finished · "Approved." · "Your pay has been released."
  - completed: Finished · "Approved." · "Your pay is released separately." · action `See earnings`
  - cancelled: Closed · "This job was cancelled." · "No more work is needed."
  - other non-active states (rejected/expired/…): Closed · "This job is closed." · "No action is needed."
  - completion_pending: PLAYORA's turn · "Sent for approval." · "We'll tell you if anything else is needed." · `See proof` (→ messages)
  - in_progress + pay blocker: same as the blocker rows below
  - in_progress after return_completion: Your turn · "More work is needed." · {staff note} · `Update progress`
  - in_progress: Your turn · "You're working on this: {n}%." · "Keep the customer updated." · `Update progress`
  - queued/on_hold, readiness not loaded: `CHECKING` PLAYORA's turn · "Checking what this order needs."
  - Blocker rows (`boosterBlocker`; pay comes first, then the booster's own task):
    - `pay_agreement`: Your turn · "Accept your pay first." · `Review pay` → `/booster/earnings/:eid`
    - `pay_agreement` (declined): PLAYORA's turn · "You declined this pay." · "We'll follow up."
    - `service_hold`: PLAYORA's turn · "We're looking into a problem with this order." · "We'll update you here." This neutral wording never mentions a case or payment.
    - `details`: Customer's turn · "Can't start/resume yet: waiting for the customer to add their {fields}." · "We've asked them on their order page." · `Message customer`
    - `game_access` (`form_sent`): Customer's turn · "Waiting for the customer to share sign-in."
    - `game_access` (`expired`): PLAYORA's turn · "The game sign-in expired." · "Support needs to request it again…" (+ `Open the shared chat` when a coordination chat exists)
    - `game_access` (other): PLAYORA's turn · "No game sign-in yet." · "We'll get it from the customer. Please don't ask in chat."
    - `confirmed_session` (`proposed`): Your turn · "Confirm the suggested time." · `Open sessions`
    - `confirmed_session` (none): Customer's turn · "No play time suggested yet." · "Keep your availability up to date." · `Set availability` → calendar
  - on_hold without blockers: Your turn · "On hold." · reason + "When you're ready, resume." · `Resume work`
  - queued, ready: Your turn · "Ready to start." · "Everything you need is in place." · `Start work`
- **LatestUpdate**: eyebrow "Latest update" with a `New` badge when unseen. Shows either a `StatusChange` From → To chip pair, or an activity sentence. Activity sentences include "Progress updated: n%", "Sent for approval", "Sent back for more work", "Play time suggested", "Play time confirmed", "Session missed".
  - Neutral booster review states: `review_hold` / `payment_reversed` / `case_opened` / `case_updated` all read **"Paused for review"**, and `case_resolved` / `review_finished` reads **"Review finished"**.
  - Also shows the note and "By {who} · {date} · {relative}".
- **Overview tab**:
  - `OrderDetailsCard` "Order details", hidden when nothing is answered. Groups: "The goal" (rank goal line "Epic III → Legend V"), "Player" facts, "Options and add-ons", "Customer's notes".
  - `BeforeWorkChecklist` "Before work can start": only for queued/on_hold with at least 2 blockers. Each item shows chip + headline + reason + a fix link, then `Check again`.
  - Pay agreement section "Your pay agreement" (when `earnings_id`): `"{usd} agreed net|proposed net for this assignment share"` (or "Net amount unavailable"). Link `"View accepted terms and earnings"` / `"See the offer you declined"` / `"Review and respond to pay agreement"`, then "Completion approval does not release funds automatically."
  - Legacy pay (no `earnings_id`, `legacy_pay`): "This older work has no new pay agreement. No earnings amount has been inferred."
- **Progress tab** (fieldset disabled while a manual reload runs or the record is suspended):
  - `WorkSummary`: "Reported progress: n%" with a progress bar.
  - `ForecastRange` (start window, finish window, operating zone/rule text) when present. If `forecast_review`: "Delivery forecast needs review: execution or assigned capacity changed. The previous range is retained for reference."
  - Otherwise, if estimates exist: "Current delivery estimate: … – …. This does not change the accepted agreement."
  - Text: "The customer sees your updates. Finished work goes to PLAYORA support for approval."
  - `AssignmentActions`. Closed jobs show "Progress updates are closed for this job. Its overview stays available."
  - Link `Add proof in messages`.
- `ExecutionActions` section "Update status":
  - Field "Customer-visible update" (required; `requireText`), help "Keep credentials out of this update."
  - in_progress and not completion_pending: `Progress percent (0–99)` + `Save progress`. Validation: "Enter a whole number from 0 to 99."
  - in_progress with pay not accepted: blocked line "Accept your pay first. Review pay".
  - Buttons:
    - `Start work` (queued) and `Resume work` (on_hold) stay visible. When blocked they are `aria-disabled` and described by the `#work-start-block` line.
    - `Put on hold` is hidden for queued work while pay is unaccepted.
    - `Submit completion for review`.
  - `#work-start-block` lines:
    - `startBlock` text "Can't start yet. {headline reason}" + fix link. For a details blocker the sentence appears without the prefix.
    - pay fallback "Can't start/resume yet. Accept your pay first. Review pay"
    - readiness error "We couldn't check whether this can start/resume. Check again"
    - pending "Checking what's needed…"
  - Inline review panels (not modals; heading focused):
    - **"Review hold"**: StatusChange {state} → on_hold, description + `resumeNeeds` ("Resuming needs accepted pay, the customer's details, no open help request and current game sign-in / a confirmed play time."), quoted note or "No customer-visible update entered yet.", "Uses the same update above. Closing this review keeps your draft.", `Confirm hold` / `Close review`.
    - **"Review completion request"**: "Submit the completed work for administrator review … does not release earnings." `Submit completion` / `Close review`.
  - Success notices:
    - "Progress saved: n%. Your update is visible to the customer. Add proof in the assignment conversation when needed."
    - "Completion submitted for administrator review."
    - "Status updated."
  - Errors (`ErrorNotice`): blocked-action codes `work_needs_pay_agreement` "Can't continue yet: the booster's pay must be accepted first.", `work_needs_details` (field issues stripped), `work_needs_game_access`, `work_needs_confirmed_session`, `work_service_hold` "Paused by an open service case." (unsure: whether the server sends this to boosters), `fulfillment_conflict` (409 → reload, note kept), `fulfillment_invalid`.
  - The whole section is hidden for inactive work unless a notice or error is pending.
- **Messages & proof tab**:
  - heading "Shared chat", text "The customer, you and PLAYORA support all read this chat. Sign-in details only ever arrive through a private form."
  - no shared chat, active job: "There's no shared chat for this job yet. Ask PLAYORA support to open it."
  - no shared chat, closed job: "Shared messages are closed for this job."
  - Otherwise the embedded `Thread booster`:
    - `"Loading conversation…"`; error `"Conversation access is unavailable."` + `Retry conversation access`
    - room header: subject, participants, status label
    - disclosure `Details`: facts Chat/Status/Unread, `Refresh conversation`, `View linked order`, sharing note "The currently assigned booster can read shared messages and proof…"
    - `LegacyChatAccess` disclosure "Previously shared access" with `SecretReveal` per link
    - connection banner "Connection lost. Your draft is safe." + `Try again`
    - `Earlier messages` / "Loading earlier messages…"; "Catching up with recent messages…" + `Continue updating`
    - empty "Start the conversation"; day separators; "Unread messages" divider
    - message tags "Published proof" (booster never sees internal notes)
    - `New messages (n) ↓`
    - Composer "To: {audience}". Message type select: Message / "Proof images" (proof is allowed for the booster in fulfillment chats). Proof requires an image ("Attach an approved image before publishing proof."). Sent notice "Message sent."
    - Chat form cards (`ChatFormCard`, viewer booster): state words "Waiting for your answer" / "Waiting for the {recipient}" / "Details sent" / "Answer sent" / "Response received" / "Form cancelled" / "Form expired". Audience lines "For you." / "For you. PLAYORA support can see your answers." / "For {recipient}. You and PLAYORA support can see the answers." Button `Complete form` / `View form`. Card errors "This form is not available to your account." / "We couldn’t load this form. Try again." + `Check access again`; "Loading form…".
  - **Protected credential reveal** (form dialog):
    - `Reveal protected details` / "Verifying…"
    - revealed heading "Protected details · hide after use", values shown in place of "Hidden", `Hide details now`, "Details hide after 30 seconds or when you leave this window."
    - unavailable: "Protected details are unavailable until delivery and access requirements are met. Ask support in this conversation."
    - Form response: "Response sent. Continue the conversation below.", retry "Retry same response".
- **Sessions tab** (together mode only; fieldset legend "Assignment sessions"), `Bookings audience="booster"`:
  - heading "Play-together sessions", intro "Review proposed times and confirm or cancel a session. Work can begin after the required player information is saved and a current session is confirmed."
  - `ErrorNotice`; success notice "Session {state}: {range}."
  - empty "No sessions proposed."; session record articles show the state (`proposed`, `confirmed`, `cancelled`, `attended`, `no_show`…, from raw strings), range + "Your local time…" line, "Replacement for an earlier session."
  - disclosure `Session history`; `Review session` button only when an action is available; "Unsent action reason retained for this session."
  - `Older sessions` / `Newest sessions`.
  - Booster actions: confirm (proposed), cancel (proposed/confirmed), attended (confirmed and started), no-show (confirmed and ended). No proposal form and no reschedule for boosters (both are customer-only).
- Dialogs/drawers/disclosures:
  - `WorkspaceDialog "Review session"`: context "Assignment order {id} · game · service", state, times, "Session reference", field "Session action reason" (validation "Enter a reason of 1–2,000 characters without account credentials."), `ValidationSummary`, buttons `Review confirmation` / `Review cancellation` / `Review attendance` / `Review no-show`. Inline sub-review headings "Confirm session" / "Cancel session" / "Mark attended" / "Record no-show" with "Exact target: …", confirm + `Back to session`. Also "No-show can be recorded only after the session ends.", "No action is available for the current session state.", busy "Saving this session update. Please wait for its result."
  - Chat form dialog (`support/forms/dialog.tsx` `FormDialog`, title = form title, "Who can see this: …")
  - Disclosures: chat `Details`, "Previously shared access", `Session history`
  - The shared action-verification dialog may open on reveal ("View protected account information") or on fulfillment POSTs ("Update this fulfillment record").
- 3D: none (the `orders/moment-slot` post-confirmation moment is a customer-only storefront loader and is not used here).
- API:
  - GET `/api/v1/booster/fulfillment/{id}` (polled 30 s); GET `/api/v1/booster/fulfillment/{id}/readiness` (re-read on change and every 5 min)
  - POST `/api/v1/booster/fulfillment/{id}/{start|resume|hold|progress|submit_completion}`
  - GET `/api/v1/booster/fulfillment/{id}/bookings?after=&revision=`; POST `/api/v1/booster/fulfillment/{id}/bookings/{bookingId}/{confirm|cancel|attended|no_show}`
  - Chat:
    - GET `/api/v1/conversations/{cid}`, `/api/v1/conversations/{cid}/messages?after=|before=`
    - stream (EventSource) `/api/v1/conversations/{cid}/stream?after=N&portal=booster`
    - POST `/api/v1/conversations/{cid}/read`, POST `/api/v1/conversations/{cid}/messages`
    - GET `/api/v1/conversations/{cid}/forms/{fid}`, POST `…/forms/{fid}/reply`, POST `…/forms/{fid}/reveal?revision=&state=`
    - GET `/api/v1/conversations/{cid}/forms/legacy`, POST legacy reveal `/api/v1/booster/fulfillment/{id}/secret/reveal`
    - proof uploads via `media/attachment` (`/api/v1/media`, `/media/{id}/bytes`, `/finalize`, `/remove`, `/retry`, content `/media/{id}/content`)

---

#### `/booster/support/:id` — Order chat redirect
- Example: `/booster/support/5c1d…-conversation-uuid` · booster host `/support/5c1d…`
- Module: `app/routes/conversation-booster.tsx` `AssignmentConversation` (meta "Order chat — PLAYORA", `<Identity title="Order chat">`).
- Access: booster capability.
- Page: a resolver that either redirects or shows a small access panel.
- States:
  - redirect: the conversation is `kind === "fulfillment"`, `booster_shared` is true and `order_id` is a valid UUID. It `Navigate replace` → `/booster/orders/{order}?section=messages`.
  - loading: status `"Finding the assignment for this conversation…"`; `Check conversation access` is disabled.
  - unavailable (error, not fulfillment, not shared, or bad order id): `ErrorNotice` + `"This conversation is unavailable to your current booster session."`
  - actions: `Check conversation access` (reload), link `"Return to assigned work"`.
- Dialogs: none.
- 3D: none.
- API: GET `/api/v1/conversations/{id}`.

---

#### `/booster/earnings` — Your earnings (pay agreement list)
- Example: `/booster/earnings?after=abc` · booster host `/earnings`
- Module: `app/routes/booster-earnings.tsx` (meta "Your earnings — PLAYORA") → `app/earnings/page.tsx` `EarningsList` → `EarningsListView admin=false`; `earnings/model.ts` (`earningsStatus`).
- Access: booster capability.
- Page: heading "Pay agreements" plus a list of agreement records.
- States:
  - intro "Each agreement records the net USD for your share of the work. Approved completion and wallet release are separate steps."; link `Open earnings wallet`; `Refresh earnings`. There are no filters for boosters; ListFilters is admin-only.
  - loading `"Loading earnings…"`; error `ErrorNotice` (list hidden)
  - empty `"No pay agreements in this view. Work assigned before earnings agreements were introduced does not create an inferred balance."`
  - record (`wallet-record`): link `"{game} · {service}"` and an amount `"{usd} agreed net"` or `"proposed net"`. The amount is the released amount, else the accepted amount, else the current one. Amendment pending: `"Proposed revision: {usd} net"`.
  - `earningsStatus` text values:
    - "Final pay · USD x"
    - "Credited to wallet"
    - "Agreement closed" (released 0)
    - "Amendment awaiting acceptance · work paused"
    - "Awaiting agreement acceptance"
    - "Agreement declined"
    - "Proposal cancelled"
    - "Settlement review"
    - "Awaiting staff release"
    - "Agreed · awaiting work review"
  - footer `"Agreement {id8} · Current assignment"` or `"Previous assignment share"`
  - pagination `First agreements` / `More agreements` (nav "Earnings pages").
- Dialogs: none.
- 3D: none.
- API: GET `/api/v1/booster/earnings?after=`.

#### `/booster/earnings/:id` — Pay agreement detail (+ admin variant `/admin/finance/booster-earnings/:id`)
- Example: `/booster/earnings/7e2f…uuid` · booster host `/earnings/7e2f…uuid`. Admin: `/admin/finance/booster-earnings/7e2f…uuid` (path mode) · admin host `/finance/booster-earnings/7e2f…uuid`.
- Module:
  - booster: `app/routes/booster-earning.tsx` (meta "Pay agreement — PLAYORA", `<Identity title="Pay agreement" capability="booster">`)
  - admin: `app/routes/earnings-admin.tsx` (no meta; `<Identity title="Booster pay agreement" capability="admin">`), declared in `admin-app/routes.ts` as `admin?/finance/booster-earnings/:id`
  - both render `app/earnings/page.tsx` `EarningsDetail` (`admin` prop) → `payStatus`, `AgreementActions`, `ReleaseDialog`, `WithdrawOffer`; `app/earnings/final-pay.tsx` (`FinalPayPanel`, `FinalPayOutcome`, `finalPayCause`, `agreedPay`); `app/earnings/history.tsx` (`AgreementHistory`, `EarlierAgreements`); `earnings/model.ts`; `ui/consent-checkbox.tsx`; `support/forms/dialog.tsx` `FormDialog`.
- Access: booster capability (own agreements) / admin capability.
- Page: agreement status, actions, facts, terms and history.
- States (shared):
  - utilities: back link `"← Your earnings"` (booster) / `"← Booster pay"` (admin → finance booster-earnings view), `Refresh` text button
  - loading `"Loading pay…"`; error `ErrorNotice` (content hidden)
  - heading `"{game} · {service}"`. Sub-line: booster `"Order {id8}"`; admin `"{booster_name} · Order {id8}"` (link to admin order).
  - **Status chip + line (`payStatus`)**, chip values `Done` / `Waiting` / `Your turn` / `Booster's turn`:
    - released > 0: Done · "Paid {usd} on {date}." (admin "{name} was paid …")
    - released = 0: Done · "Closed with no pay on {date}."
    - final (not released): Waiting · "Final pay is set to {usd}. It's paid once the customer's refund finishes."
    - final-pay cause + `service_review_open`: Waiting · "An open case on this order must close first."
    - final-pay cause (`refunded` / `replaced` / `cancelled`): booster: Waiting · "Staff are deciding your final pay for this order."; admin: Your turn · "The customer was refunded. / {name} was replaced. / This order was cancelled. Decide what {name} gets for the work done."
    - proposed: booster: Your turn · "Accept {usd}, or decline to keep {kept}." / "Accept or decline {usd}."; admin: Booster's turn · "Waiting for {name} to accept {usd}. Until then the agreed {kept} stays."
    - declined: booster: Waiting · "You declined this pay. We'll follow up."; admin: Your turn · "Declined: {reason}. Propose again or reassign."
    - release_eligible: booster: Waiting · "Work approved. Waiting for staff to pay you."; admin: Your turn · "Work approved. Pay {name} {usd}."
    - otherwise Waiting · `releaseBlockLabel`:
      - "Already paid out."
      - "Waiting for you to accept the pay." (admin: "Waiting for the booster to accept the pay.")
      - "Pay is released after the work is approved."
      - "A case on this order is open."
      - "Waiting for staff to decide the final pay." (admin: "Decide the final pay for this order.")
      - "The customer's refund is still processing."
      - fallback "Waiting for a staff review before pay."
  - Booster final pay (`FinalPayOutcome`, replaces the chip): chip "Final pay", big figure, "Agreed: {usd}", "Why: {reason}". Then one of: "Paid to your wallet on {date}. Open wallet" / "No pay for this order." / "Not paid yet: we'll pay it once the customer's refund finishes."
  - Facts `dl`: "Agreed pay" or "Final pay" (+ "(agreed {usd})"), "Paid out" (amount / "Not yet"), "Order status" (Waiting to start / In progress / On hold / Completed / Cancelled / Rejected / Expired / Updated), "Accepted on" (date / "Not yet").
  - declined line paragraph `earnings-declined`.
  - Admin quiet links: "{booster}'s wallet", "All booster pay for this order".
- **Booster actions (`AgreementActions`, admin=false)**:
  - hidden when released
  - proposed: `Accept {usd}` + `Decline`
  - Accept mode (legend "Accept this pay"): `ConsentCheckbox` "I accept {usd} for this work.", terms box "Terms for this pay" (version = revision, date, binding). Error "Tick this to accept the pay." Buttons `Accept this pay` / "Saving…" + `Back`.
  - Decline mode (legend "Decline this pay"): optional "Why (optional, staff see this)"; `Decline this pay` / `Back`.
  - stale version alert "This pay changed. Refresh to see the latest before deciding."; notice "Saved."
  - errors via ErrorNotice (e.g. `pay_offer_changed`)
- **Admin actions**:
  - release_eligible: `Pay {name} {usd}` → ReleaseDialog
  - active order: `Change pay offer` (proposals mode, legend "Change pay offer"):
    - fields `New pay` (MoneyInput, "Enter an amount, such as 12.50.")
    - "Work and pay terms" (≥10 chars)
    - "Why (the booster sees this)" (≥10)
    - "Staff note", required (≥10) when replacing an accepted agreement, else optional
    - quiet line "{name} must accept the new pay. Until then the old pay stays."
  - proposed original (no `replaces_id`): `Withdraw offer` (cancel mode; legend "Withdraw the offer", "Why" ≥10)
  - final + not released: `Pay {usd}`, disabled unless release_eligible, → ReleaseDialog
  - final-pay cause: `FinalPayPanel` "Set final pay":
    - never accepted: "{name} never accepted pay for this order, so there is nothing to pay. Withdraw the offer instead." + `WithdrawOffer` (`Withdraw offer`, fixed reason)
    - case open: alert "Close the open case on this order first. Open case"
    - otherwise "Agreed pay: {usd}"; radio group "How much does {name} get?" Full / Part / None. Errors: "Choose Full, Part or None."; Part amount "From USD 0.01 to {agreed-1}" ("Enter an amount, such as 8.50." / "For no pay, choose None." / "Enter less than {usd}, or choose Full."); "Why (the booster sees this)" ≥10; "Staff note (optional)" ≤2000.
    - summary lines: "{name} gets nothing. Their pay for this order closes." / "{name} gets {usd} once the customer's refund finishes." / "{name} gets {usd}, paid to their wallet now."
    - button `Set final pay` / `Close with no pay` / `Set final pay to {usd}` (refund pending) / `Pay {usd}`
    - errors `pay_offer_changed`, `pay_case_open`, `pay_final_not_allowed`, `pay_not_agreed` (reload)
- Dialogs/drawers/disclosures:
  - `ReleaseDialog` (FormDialog) "Pay {name} {usd}?": "This can't be undone. The money goes to {name}'s wallet.", "Staff note" ≥10, `Pay now` / "Paying…" / `Back`. Admin only.
  - Final pay confirm `FormDialog`: "Close {name}'s pay with nothing?" / "Set {name}'s final pay to {usd}?" / "Pay {name} {usd}?". Facts Order/Agreed/Final/Why; "It's paid once the customer's refund finishes…" or "This can't be undone…". Buttons `Close with no pay` / `Save` / `Pay now` + `Back`. Admin only.
  - Disclosure `Work and pay terms`: open by default for a booster with a proposed agreement. Shows accepted terms plus "New offer · {usd}" with the new terms when an amendment is pending.
  - Disclosure `History`: "Reference {id}"; `AgreementHistory` nested disclosures "Revision n · {usd} net · {state}" (terms, reason, "Proposed … · Accepted …", "Agreement {id}"); `Load older agreements` → "Loading earlier exact agreement terms…" / `Retry agreement history`.
  - Event records: `historyLabel` values Offer sent / Accepted / Declined / Offer withdrawn / Final pay set (booster: "Final pay set by PLAYORA support") / Paid out / Booster changed / Pay kept after review / Work approved / "Pay updated".
  - The shared action-verification dialog may open on financial POSTs.
- 3D: none.
- API:
  - booster: GET `/api/v1/booster/earnings/{id}`; GET `/api/v1/booster/earnings/{id}/agreements?before=N`; POST `/api/v1/booster/earnings/{id}/{accept|decline}`
  - admin: GET `/api/v1/admin/finance/booster-earnings/{id}`, `…/{id}/agreements?before=N`; POST `…/{id}/proposals`, `…/{id}/cancel`, `…/{id}/release`, `…/{id}/final`

---

#### `/booster/wallet` — Your earnings wallet
- Example: `/booster/wallet?action=withdraw` · booster host `/wallet?withdrawal=<uuid>`
- Module: `app/routes/booster-wallet.tsx` (meta "Your earnings wallet — PLAYORA") → `app/wallet/booster.tsx` `BoosterWallet`. Also:
  - `wallet/actions.tsx` `WalletActions booster`
  - `wallet/request-dialog.tsx` `RequestDialog`, `wallet/request.tsx` `WalletRequest kind="withdraw"`
  - `wallet/page.tsx` `WithdrawalRow`, `withdrawalStatus`
  - `wallet/activity.tsx` `WalletActivity`
  - `wallet/presentation.tsx` `WalletHistory`, `WalletRecordLink`
  - `privacy/pages.tsx` `DataExport booster`
- Access: booster capability.
- Page: balance overview, withdraw action, activity, export and withdrawal history.
- States:
  - Overview heading "Your earnings wallet" + `Refresh wallet`; page-level `ErrorNotice`.
  - "Available earnings" figure: `usd` / `"Loading…"` (data-state loading) / `"Unavailable"` (data-state unavailable).
  - With data:
    - "Held for withdrawals" {usd}, "Already excluded from available earnings"
    - pending notice "{usd} agreed earnings awaiting release · Not yet withdrawable · Accepted work earnings enter your wallet after staff approve a separate release." + link `View earnings and agreements`
    - without data only the link
  - frozen: status "Withdrawals are paused while Finance reviews your wallet." (the Withdraw button is disabled).
  - `WalletActions`: only `Withdraw` (no top-up for boosters).
  - **Withdrawal requests** (`WalletHistory`, count, "Held funds, transfer status and proof"):
    - "Loading withdrawals…" / "Refresh your wallet to check withdrawals." / empty "No withdrawal requests yet."
    - rows "{usd} withdrawal", "{date} · BNB Smart Chain", status `withdrawalStatus`: pending "Held for review", processing "With our team", completed "Withdrawal completed", failed "Failed · funds returned"; `View withdrawal`
  - **WalletActivity** "Recent balance activity" ("Purchases, refunds and wallet changes"):
    - `Refresh activity`, "Loading wallet activity…", ErrorNotice, empty "No wallet activity in this page."
    - rows labelled Boost earnings / Withdrawal requested / Withdrawal sent / Withdrawal hold released / … with signed amounts, `View receipt`
    - `Newest activity` / `Older activity`
  - **"Download earnings and wallet records"** (`DataExport booster`), form "Download your data":
    - category select profile / wallet entries / wallet withdrawals / booster agreements / booster releases / booster pay events
    - button "Download selected category" / "Download next page"
    - result "{n} records downloaded. Audit {id}. More records remain… / Category complete…"
  - **Withdraw flow** (`RequestDialog`/`WalletRequest`):
    - "Checking wallet terms…"; terms error `RegionError "We couldn’t load the wallet terms."`
    - Stages, each with its own heading:
      - "Withdrawal amount": "Amount to withdraw", "· Available {usd}", "Receive 1 USDT for each USD withdrawn on BNB Smart Chain.". Errors "Enter at least {min}." / "You can withdraw up to {available}.". Button `Next`.
      - "Withdrawal address": "Receive {n} USDT on BNB Smart Chain (BEP-20)…", field "BNB Smart Chain receiving address" (help "Enter the complete 0x address…"). Error "Enter a valid 42-character BNB Smart Chain address beginning with 0x.". Button `Review request`.
      - "Review your withdrawal": facts Amount held on request / You receive {n} USDT on BNB Smart Chain / Receiving address / Network fee "Paid by PLAYORA" / Available after request. Hand-review text. Buttons `Edit request` / `Withdraw {usd}` / "Checking…" / uncertain "Check same withdrawal".
    - alerts: stale terms "PLAYORA updated the wallet terms. Close this form and start again…"; frozen "Withdrawals are paused while our team reviews your wallet."; no USDT/BSC route "Withdrawals are unavailable. Try again later."
    - uncertain result "We couldn’t confirm whether this went through…"; `wallet_insufficient` "Your available balance changed…"
    - submitting status "Submitting your withdrawal. Check its status in wallet activity before starting another request.". While submitting, the header close button becomes `View wallet activity`.
    - earlier matching request: "Your request was received" "{usd} · {state}" `View this request`.
- Dialogs/drawers/disclosures:
  - `RequestDialog` ("Withdraw from your wallet", `DialogClose "Close"`); opened by `?action=withdraw`
  - `WorkspaceDialog "Your withdrawal"` (`?withdrawal=<uuid>`) containing `WithdrawalRow`: "{usd} withdrawal", status, "{n} USDT · BNB Smart Chain", disclosure "Destination and transfer details" (Receiving address, Transfer sent, "Transaction hash recorded by staff"), "Reason from staff · …". Not found: "This withdrawal could not be found in your wallet." / loading "Checking this withdrawal…".
  - `WorkspaceDialog "Wallet receipt"` (`?entry=<uuid>`): "Loading this wallet receipt…" / `Check this receipt again`; disclosure "Balance and reference" (cash, credit and held after; or "The balance after this older entry was not recorded."); spending-credit sources section (unlikely for boosters).
  - `WalletHistory` disclosures: Withdrawal requests, Download earnings and wallet records, Recent balance activity
  - The shared action-verification dialog may open on the withdrawal POST (unsure: label; `actionLabel` matches only `/wallet/withdrawals`, so a booster path likely falls back to "Confirm your requested action").
- 3D: none.
- API:
  - GET `/api/v1/booster/wallet` (+ `?withdrawal=<uuid>`), re-read on `walletChanged`
  - GET `/api/v1/booster/wallet/activity?…`, GET `/api/v1/booster/wallet/activity/{entryId}`
  - POST `/api/v1/booster/wallet/withdrawals` (`currency: usdtbsc`, `network: bsc`, address)
  - POST `/api/v1/booster/privacy/export`

---

#### `/booster/calendar` — Your staff calendar (+ admin variant `/admin/calendar`)
- Example: `/booster/calendar` · booster host `/calendar`. Admin: `/admin/calendar` · admin host `/calendar`.
- Module:
  - booster: `app/routes/booster-calendar.tsx` (meta "Your staff calendar — PLAYORA") → `app/fulfillment/calendar.tsx` `BoosterCalendar` = `Agenda` (full) + `Calendar base="/booster/calendar" grouped`
  - admin: `app/routes/admin-calendar.tsx` (meta "Calendar — PLAYORA", `capability="admin"`) → `AdminCalendar`, which wraps `Calendar base="/admin/staff/{id}/calendar" grouped onEditState`
  - supporting files: `fulfillment/agenda.tsx`, `availability-editor.tsx`, `calendar-range.ts`, `calendar-model.ts`, `time-input.tsx`, `validation.ts`, `calendar-disclosures.css`
- Access: booster capability / admin capability.
- Page: session agenda plus availability management (profile + dated windows).
- States:
  - **Agenda (full, booster only)** "Upcoming sessions":
    - text "Proposals need your response. A proposed time is not a confirmed booking."
    - "Loading sessions…" / "Sessions could not be loaded. Refresh to check your schedule." / empty "No upcoming sessions on this page."
    - rows: game, status `"Confirmed"` or `"Response needed"` (proposed), `calendarRange`, "Play together", `View assignment {id8}` (→ `?section=sessions`, origin calendar)
    - `Refresh sessions`, `Earliest sessions` / `More sessions`
  - **Calendar** heading `"Manage your availability"` (booster) / `"Staff calendar"` (admin):
    - `Refresh calendar`; "Checking calendar…"; ErrorNotice
    - access denied clears the data and drafts
    - admin-only retained-snapshot: "Calendar refresh failed. The previously loaded details and your drafts are retained. Refresh the calendar before making changes."
    - "Calendar profile saved." (+ "The save succeeded, but the refreshed calendar is unavailable…")
  - **Published availability**:
    - "Calendar timezone: {tz}. Accepting new session bookings / New session bookings are paused."
    - rule "A window with a future confirmed session cannot be removed until that session is explicitly cancelled."
    - empty "No dated windows yet."
    - windows list `calendarRange · Available` (with `Remove window`) or `· Removed`
    - `More windows` / `Earliest windows`
    - controls are disabled while loading/busy/error; in admin they are also disabled while a publication is uncertain
  - **CalendarSetup disclosure "Profile settings"** (admin: "Edit profile"), summary "{tz} · Accepting bookings|Bookings paused". It shows "Saving…" while saving and "Review the highlighted issue below." when flagged, and stays forced open while busy or flagged.
    - Contains `ProfileEditor` "Staffing profile" ("Tags help manual assignment; they do not grant permissions. Resolve confirmed future sessions before pausing the calendar.")
    - fieldset "Declared availability": "Calendar time zone (IANA)", check "Accept new session bookings", "Game capabilities (comma separated)", "Regions (comma separated)"
    - `Save calendar profile`; ValidationSummary
    - errors: "Enter an IANA time zone such as UTC, Europe/London or Asia/Tehran." / "Use up to 12 different tags, each 1–48 characters long."
  - **CalendarSetup "Add availability"** ("Choose dates, then review the exact windows"). Shown only when the profile is enabled; in admin also while a dirty draft exists. Contains `AvailabilityEditor` "Publish availability":
    - "Choose dates in {zone}: 15 minutes to 12 hours per window, within the next 90 days. Availability does not confirm a customer booking."
    - step 1, fieldset "First availability window": `TimeInput` "Window start" / "Window end" (date, time, "(local time)", repeated clock hour First/Second), check "Repeat weekly", "Number of weekly dates (1–12)", `Review dates`
    - step 2, "Review dates and exceptions": per-date "Date n" start/end + `Remove date n`, `Back to dates`, `Publish reviewed availability` / "Publishing…"
    - uncertain alert "Publication could not be confirmed. Your reviewed dates are locked. Retry this same publication safely before making changes." + `Retry same publication`
    - success "{n} availability window(s) published. This does not confirm any customer session."
    - validation: "Choose valid start and end dates.", "Choose between 1 and 12 weekly dates.", "Choose a valid calendar date.", "Choose a valid local time.", "End the window 15 minutes to 12 hours after its start."
    - admin with bookings paused: "New bookings are paused. Your unsent dates are retained; enable bookings before publishing new availability." (fieldset disabled)
  - **Admin-only (`AdminCalendar`) "Manage staff calendars"**:
    - staff ErrorNotice; select "Staff calendar to manage" ("Choose staff", "{alias} · {role} · {id8}")
    - nothing below until a person is chosen
    - selected person line (alias, role, "Staff reference: {id}")
    - switch-locked status: "Resolve this person's uncertain publication with Retry same publication before switching calendars." / "Wait for this person's calendar update to finish before switching calendars."
    - unsaved-draft guard (`useRecordDraft`)
- Dialogs/drawers/disclosures:
  - Disclosures `CalendarSetup` "Profile settings"/"Edit profile" and "Add availability"
  - Admin `WorkspaceDialog "Switch staff calendar?"`: "{alias} has unsaved calendar changes. Switching to {other} discards those changes. They will not be copied to another person." Buttons `Stay with {alias}` / `Discard changes and switch` (destructive).
- 3D: none.
- API:
  - booster:
    - GET `/api/v1/booster/calendar/sessions?after=&state=`
    - GET `/api/v1/booster/calendar?after=`; POST `/api/v1/booster/calendar` (profile)
    - POST `/api/v1/booster/calendar/window-series`; POST `/api/v1/booster/calendar/windows/{id}/remove`
  - admin:
    - GET `/api/v1/admin/fulfillment/staff`
    - GET `/api/v1/admin/staff/{id}/calendar?after=`; POST `/api/v1/admin/staff/{id}/calendar`
    - POST `…/calendar/window-series`, POST `…/calendar/windows/{wid}/remove`

---

Uncertainties:
- `fulfillment/secrets.tsx` (`CustomerSecret`, `StaffSecret`) is not imported by any non-test module. The protected credential reveal for boosters happens only through chat forms and "Previously shared access".
- The RecordShell `access` section branch is unreachable, because the sections list has no `access` entry.
- Whether the server ever returns `work_service_hold` to a booster action. The readiness `service_hold` blocker is what the booster sees, worded neutrally.
- The action-verification label for `/booster/wallet/withdrawals`.
- Booking state strings are raw server values rendered with `_` replaced (e.g. "no show"). The full enum is not in the client.

---

## 12. Admin, part 1: overview, people, media, alerts, content, accounts, wanted accounts, finance, wallets, reports, jobs

All routes are in `frontend/admin-app/routes.ts` with the optional `admin?/` prefix. Path mode serves `/admin/x`; the admin host (`admin.<domain>`) serves `/x`. Every page in this section is wrapped in `<Identity capability="admin">`, so sign-in, MFA and permission states are in section 5. The admin build contains no scene code. No route here renders 3D.

Shared building blocks used across many pages (states listed once here):
- **DataTable** (`ui/data-table.tsx`):
  - loading: skeleton rows, `role=status` "Loading <label>".
  - error: PanelState "<label> could not be loaded", with a **Try again** button.
  - empty: PanelState with the page's own title and description.
  - It also has a "Rows" density toggle (Comfortable/Compact, compact by default), a **Columns** menu for hidden columns, sortable headers, a row link and a row actions menu.
- **TablePagination**: next and first pages through `?after=` (with `from` / `pages` trail params).
- **ListFilters** (`ui/list-filters.tsx`):
  - a visible search field;
  - a **Filters** button with a count badge, which opens a modal titled with the filter title and has **Apply filters**;
  - removable chips plus **Clear all**.
- **RecordDialog / useRecordParam** (`admin/record-dialog.tsx`): a WorkspaceDialog opened from a URL param such as `?access=`, `?file=` or `?subscription=`. When the record is not on the loaded page it shows a "missing" message instead.
- **Form** (`identity/identity.tsx`): titled form with a busy state, success line, field issues and a retry countdown.
- **Confirmation** checkbox (`ui/form-validation`).
- **ActionVerificationDialog** (global, `identity/action-verification-content.tsx`): "Confirm it’s you", with "Verify and continue" / "Verifying…". It appears when a mutation needs recent verification and applies to every mutation in this section.
- **Editor lock below 768 px**: `isEditorPath` in `admin/shell.tsx` matches `/admin/content`, `/admin/wanted-accounts`, `/admin/finance/policy` and `/admin/finance/wallet-settings`, among others in section 13. On those pages the shell shows the note "Use a larger screen for editing." and `EditorLock` disables the form fieldset.

### Admin shell nav

- Files: `frontend/app/admin/shell.tsx` (AdminShell), `admin/modules.ts` (adminGroups, visibleGroups, currentModule, searchModules, adminBreadcrumbs), `admin/view-nav.ts` (useViewNav: a sideways-scrolling tab row with `data-more-start` / `data-more-end` edge hints).

**Groups and items** (sidebar "Staff navigation", each item has its own icon):
- **Workspace**: Overview `/admin`, Orders `/admin/orders`, Messages `/admin/support`, Calendar `/admin/calendar`, Activity `/admin/notifications`.
- **People**: Customers `/admin/customers`, Boosters `/admin/team/boosters`, Staff `/admin/team/staff`.
- **Catalog**: Catalog editor `/admin/catalog`, Coupons `/admin/coupons`, Discounts `/admin/discounts`.
- **Commerce**: Shop products `/admin/shop`, Shop deliveries `/admin/shop/orders`, Suppliers `/admin/shop/suppliers`, Accounts inventory `/admin/accounts`, Wanted accounts `/admin/wanted-accounts`, Submissions `/admin/submissions`.
- **Money**: Finance `/admin/finance`, Refunds `/admin/finance/cases`.
- **Content**: News `/admin/news`, Site content `/admin/content`, Media `/admin/media`, Reviews `/admin/reviews`.
- **Operations**: Reports `/admin/reports`, Jobs `/admin/jobs`, Alerts `/admin/alerts`, Privacy `/admin/privacy` (**owner-only**: hidden for other roles, never shown disabled).

**Badges:**
- Discounts shows a count of pending seller requests, read from GET `/api/v1/admin/seller-discounts?state=pending`. Its aria label is "N seller request(s) waiting".
- Activity shows an unread count, read from GET `/api/v1/me/notifications?after=`. Its aria label is "N unread".

**Shell states:**
- **Unauthorized frame**: no sidebar, only a top bar with the logo and "Visit storefront ↗". Children render inside it, which is where the sign-in states appear.
- **Authorized, wide**: sidebar plus header. The header holds the Menu button, the "PLAYORA admin" mark, the module search and the avatar menu.
- **Sidebar collapsed**: `data-collapsed`, toggled with "Collapse sidebar" and stored in `playora.admin.sidebar`. Labels hide and the rail shows icons only.
- **Phone, below 768 px**: the "Menu" button opens the sidebar as a modal sheet with focus trap and inert page, and the icon changes to X. Escape closes it.
- **Module search ("Find a module", Ctrl K / ⌘ K)**:
  - The results list is "Matching modules", with an empty state: "No matching module. Clear the search to see all tools."
  - Below 768 px a search toggle opens the field in a row under the header.
- **Avatar menu**:
  - Shows the name, then "Owner" or "Administrator", then "· MFA verified".
  - Links: Profile, Security, Sessions, Recovery codes, Preferences (`/admin/account/*`), and "View storefront".
  - Ends with the sign-out action.
- **Breadcrumbs**: shown only from depth 3, as Admin › Module › [view] › Page. Phones show only "← Parent". Finance views get the Finance › View crumbs.
- **Editor lock note**: "Use a larger screen for editing." on the editor paths below 768 px.

---

#### `/admin` (`admin?`), Overview
- Example: `/admin`, `/admin?view=audit` (admin host: `/`, `/?view=audit`)
- Module and main component files: `routes/admin.tsx`, then `admin/administration.tsx` (AdministrationEntry), `operations/overview.tsx` (OperationsOverview) and `admin/governance.tsx` (Governance / OwnerReview). The Identity title is "Overview".
- Access: admin. The owner-only view nav is "Operations overview" | "Audit & recovery review" (`?view=audit`).
- Page: staff home with queue metrics. Owners also get an audit log and account recovery approvals.
- States:
  - **Operations view (OperationsOverview)**:
    - Header: h2 "Operations overview", the quick links "Review orders" (`/admin/orders?state=submitted`), "Open support inbox" and "Review seller submissions", and a "Refresh operations" button (disabled while loading).
    - loading: "Loading operations…"
    - error: ErrorNotice.
    - **loaded**: "Refreshed <time>".
    - **withdrawal metric cards**: "Customer|Booster withdrawals · Awaiting staff|Processing", each with a count, "USD … held" and either "Oldest: N min/hr/days · <time>" or "No waiting requests".
    - **queue cards**: only cards with count > 0, showing the label, count and detail.
    - **all quiet**: "No activity in the monitored queues at this refresh."
    - **zero-count queues disclosure**: "Queues with no current items (N)", listing "<label>: 0".
    - **Oldest requests to review**: a list, or the empty text "No submitted orders are waiting for review." Link: "Open the complete order queue".
    - **Next confirmed sessions** (next 24 h): a list, or "No confirmed sessions start in this window." Link: "Open staff calendars".
    - **Background tasks needing attention**: "Oldest runnable task was scheduled for …", a list of failed jobs as `kindLabel — failureLabel`, or "No failed tasks are waiting." Link: "Inspect and recover background tasks".
  - **Audit view (owner only, `?view=audit`)**:
    - A non-owner who reaches it sees: "Audit and recovery review require an owner session."
    - **Audit filter form**: Exact actor ID or reference, Exact audit action, Exact target ID, From UTC day, Through UTC day, and the button **Filter audit**. Filters go into the URL params `actor/action/target/from/to/after`.
    - "Refresh audit"; loading "Loading audit evidence…"; error.
    - empty: "No audit entries match these filters."
    - audit list: entries "action · time", "Actor: … · Target: …".
    - Pagination links: "Newest audit entries" and "Older audit entries".
    - **Account recovery requests** section with an explanatory paragraph and the button "Load recovery requests". Loading "Loading recovery requests…"; error; empty "No pending recovery requests."
    - **Per-request Form "Recovery for <user_id>"** (button "Resolve recovery"): shows the requested destination, the field "Independent support case reference", a Decision select (Reject / "Approve after independent review") and the Confirmation "I reviewed ownership evidence and recorded the case".
    - **resolved**: status "Recovery for X approved|rejected." The resolved row disappears and focus moves to the heading.
- Dialogs/drawers/disclosures: Disclosure "Queues with no current items (N)". The global ActionVerificationDialog can appear on recovery resolve.
- 3D: none.
- API:
  - GET `/api/v1/admin/operations`
  - owner: GET `/api/v1/admin/audit?actor=&action=&target=&from=&to=&after=`, GET `/api/v1/admin/recoveries`, POST `/api/v1/admin/recoveries/{id}/resolve`

#### `/admin/customers`, Customers
- Example: `/admin/customers` (admin host `/customers`); `/admin/customers?access=<userId>`; `/admin/customers?search=x&state=suspended`
- Module and main component files: `routes/customers-admin.tsx`, then `admin/administration.tsx` (Customers), `admin/directory.tsx` (Directory / DirectoryView, audience="customer"), `admin/user-controls.tsx` (UserAccess) and `admin/record-dialog.tsx`.
- Access: admin. The owner-only "Change role" form appears only on admin-portal users, so it never shows here unless legacy params switch the audience.
- Page: customer directory table, with an access record dialog.
- States:
  - The heading "Customer directory" is visually hidden. Intro: "Find customer wallets, orders and support history."
  - **ListFilters "Filter customers"**:
    - Search field "Search email, display name or full user ID".
    - Filter "Account state": All accounts / Active / Suspended / Erased profiles.
  - DataTable "Customers":
    - Columns: Name, Email, Role (hidden), Account (StatusBadge **Active** positive / **Suspended** warning / **Profile erased**), Email Verified/Unverified (hidden), Authenticator (hidden for customers), User ID (hidden).
    - Toolbar button "Refresh directory".
    - loading: "Loading identities…" plus skeleton.
    - error: Retry.
    - empty: "No matching identities" / "Adjust the search, role or account state."
    - Pagination: "Directory pages".
  - **Row link**: goes to `/admin/finance/wallets/:id`, the person record.
  - **Row actions**: "Manage access" (opens `?access=`), "Order history" (`/admin/orders?customer=`) and "Support history" (`/admin/support?customer=`).
  - **Legacy params**: `?portal_filter=admin|booster` or `?role=administrator|owner|booster` switches the view to the staff or booster directory. In that case the heading becomes visible (showAudience).
  - **Access dialog states**:
    - found;
    - missing: "This person is not on the current page. Change the search or page to find them.";
    - after a change: status "<name>: <message>". Focus stays in the dialog, or the dialog closes if the person is gone.
- Dialogs/drawers/disclosures: **RecordDialog "Access: <name>"**, containing UserAccess. UserAccess shows:
  - the email heading and facts: display name, role, Suspended/Active, internal ID, verified email, "Profile erased/retained";
  - links: Order history, Support history and "Wallet and full activity" for customers; Earnings agreements and Assigned work for boosters;
  - an independent-identity note;
  - Form "Active sessions" (button "Load active sessions"), with the list "Started … · last active …";
  - Form "Revoke all active sessions" with the Confirmation "Confirm sign-out on all devices" (hidden when erased);
  - owner + admin-portal only: Form "Change role" (Administrator/Owner) with "Apply this role and revoke their sessions";
  - Form "Suspend account" / "Restore account" with "Confirm account access change". Success texts: "All active sessions revoked.", "Role updated and active sessions revoked.", "Account suspended." / "Account access restored."
- 3D: none.
- API:
  - GET `/api/v1/admin/users?search=&state=&role=&portal_filter=customer&after=`
  - GET `/api/v1/admin/users/{id}/sessions`
  - POST `/api/v1/admin/users/{id}/sessions/revoke`
  - POST `/api/v1/admin/users/{id}/role`
  - POST `/api/v1/admin/users/{id}/suspension`

#### `/admin/team/boosters` and `/admin/team/staff`, Boosters / Staff
- Example: `/admin/team/boosters`, `/admin/team/staff?role=owner` (admin host `/team/boosters`, `/team/staff`)
- Module and main component files: `routes/team-admin.tsx` (title "Boosters" or "Staff", chosen by the pathname suffix), then `admin/directory.tsx` (audience "booster" / "admin"), `admin/staff-invitation.tsx` (StaffInvitation), `admin/user-controls.tsx` and `admin/governance.tsx`. Governance is only reached through Overview; the team route does not render it. `directory-filters.tsx` is used by Media and Alerts, not by Team.
- Access: admin.
  - Owner-only: the "Add staff access" disclosure (StaffInvitation) and "Change role" inside the access dialog for staff.
- Page: booster or staff directory with access controls.
- States:
  - **Boosters**:
    - Intro: "Find booster work, earnings agreements and separate wallets."
    - Table "Boosters" with an Authenticator column, and filters "Filter boosters" (Account state only).
    - Row link goes to `/admin/finance/wallets/:id`.
    - Row actions: "Manage access", "Earnings agreements" (`/admin/finance/booster-earnings?user_id=`) and "Assigned work" (`/admin/orders?assigned=`).
  - **Staff**:
    - Intro: "Manage staff authority and account security. Staff access identities do not have wallets."
    - Table "Staff" with the Role column visible.
    - Filters "Filter staff": Account state, and Role (All roles / Administrator / Owner).
    - **Row link opens the access dialog** (`?access=`), because staff have no person record. There are no extra row actions.
  - Shared with Customers: loading, error/Try again, empty "No matching identities", pagination and the Active / Suspended / Profile erased badges.
  - **StaffInvitation (owner)**, inside Disclosure "Add staff access":
    - Form "Add a staff account", button "Create staff access". Fields: Staff email address, "Display name (optional)", and Workspace (Booster workspace / Admin workspace). The helper text changes with the Workspace choice.
    - Confirmation "Create this independent staff account".
    - error: "The returned account did not match this invitation…"
    - **success**: "Staff access created. No invitation email was sent." It shows the panel "Admin|Booster account ready for first sign-in" with the email, a link "Open the <portal> sign-in page in a new tab" and Disclosure "Account reference" (the id).
  - Access dialog: same as Customers. For admin-portal users an owner also sees "Change role".
- Dialogs/drawers/disclosures:
  - RecordDialog "Access: <name>"
  - Disclosure "Add staff access" (owner)
  - Disclosure "Account reference"
  - ActionVerificationDialog on create, role, suspend and revoke
- 3D: none.
- API:
  - GET `/api/v1/admin/users?…&portal_filter=booster|admin`
  - POST `/api/v1/admin/staff/invitations`
  - plus the session, role and suspension endpoints listed under Customers.

#### `/admin/media`, Media
- Example: `/admin/media`, `/admin/media?customer=<uuid>&state=rejected&file=<fileId>` (admin host `/media`)
- Module and main component files: `routes/media-admin.tsx`, then `admin/directories.tsx` (MediaDirectory, MediaRecord), `admin/directory-filters.tsx` (DirectoryFilters, useDirectoryFilters, mediaReturn) and `admin/record-dialog.tsx`.
- Access: admin.
- Page: private upload lifecycle (scan and cleanup) with remove and retry.
- States:
  - h2 "Private media lifecycle" with an intro about scan, cleanup and recent verification.
  - **ListFilters "Filter this list"**:
    - Search "Uploader account ID" (max 36).
    - Validation error: "Enter a complete account ID, or leave it blank for all accounts."
    - Status filter: All statuses / Pending / Uploaded / Queued / Ready / Rejected / Deleted.
  - DataTable "Media files":
    - Columns: File (`File <8 chars>`), Status, Attachment ("Bound evidence" / "Unattached upload"), Type, Size, Uploader account (hidden), Cleanup (hidden), Uploaded.
    - Status badge tones: ready positive, rejected danger, deleted neutral, other states info.
    - Cleanup texts: "Object purge confirmed/pending" and "Quarantine cleanup confirmed/pending".
    - Toolbar button "Refresh media".
    - error: "Your filters are kept. …" plus Try again.
    - empty: "No matching media" / "Change the account or status filter."
    - Pagination: "Media pages".
  - **Row actions**:
    - "View source order" (`/admin/orders/:id?section=request`) or "Open authorized conversation" (`/admin/support/:id`). Both carry `mediaSearch` state for the return trip.
    - "Remove upload…" when the file is unbound and not deleted.
    - "Retry scan…" when the file is unbound and queued.
  - **File dialog**:
    - found: facts are File ID, Status, Attachment, Type and size, Uploader account, Cleanup, Uploaded and Expires. Then the source link, or "This upload is not attached to a source record."
    - missing: "This file is not on the current page…"
    - Form "Remove unattached upload" (destructive), Confirmation "Revoke this unattached file and queue object cleanup".
    - Form "Retry exhausted scan" (secondary), note "The server rejects retries while a scan is active or when the upload has expired."
- Dialogs/drawers/disclosures: RecordDialog "File <8 chars>" and the ListFilters modal.
- 3D: none.
- API:
  - GET `/api/v1/admin/media?customer=&state=&after=`
  - POST `/api/v1/admin/media/{id}/remove`
  - POST `/api/v1/admin/media/{id}/retry`

#### `/admin/alerts`, Alerts
- Example: `/admin/alerts`, `/admin/alerts?state=active&subscription=<id>` (admin host `/alerts`)
- Module and main component files: `routes/alerts-admin.tsx`, then `admin/directories.tsx` (AlertDirectory) and `admin/directory-filters.tsx`.
- Access: admin.
- Page: availability-alert consent and delivery, with suppression.
- States:
  - h2 "Availability consent and delivery" with an intro.
  - ListFilters "Filter this list": search "Customer ID" with the same validation as Media; Status filter All / Active / Suppressed / Unsubscribed.
  - Status line (`role=status`), for example "Future deliveries stopped for <label>."
  - DataTable "Availability subscriptions":
    - Columns: Subscription, Status (active positive / suppressed warning / unsubscribed neutral), Customer, Consent, Latest delivery ("None" when empty), Last sent ("Never" when empty).
    - Toolbar button "Refresh alerts".
    - error (filters kept), empty "No matching subscriptions", pagination "Subscription pages".
  - Row actions: "Customer wallet" (`/admin/finance/wallets/:user`) and "Suppress emails…" (active only).
  - **Subscription dialog**:
    - facts: Status, Customer, Consent version, Latest delivery, and Suppression reason when present;
    - for active subscriptions, Form "Suppress availability emails" (destructive) with "Stop future deliveries for this subscription";
    - on success the dialog closes and the list status line updates;
    - missing state when the record is not on the page.
- Dialogs/drawers/disclosures: RecordDialog "<subscription label>" and the ListFilters modal.
- 3D: none.
- API:
  - GET `/api/v1/admin/availability?customer=&state=&after=`
  - POST `/api/v1/admin/availability/{id}/suppress`

#### `/admin/content`, Site content
- Example: `/admin/content?kind=home&section=editor`, `?kind=notifications`, `?kind=legal&section=preview`, `?kind=retention&section=history` (admin host `/content`)
- Module and main component files: `routes/content-admin.tsx`, then `site/editor.tsx` (ContentEditor, ContentSession, ContentWorkspace), `site/home-editor.tsx` (useHomeNavigation, HomeSectionNavigation, HomeSectionPanel), `site/content-fields.tsx`, `site/discovery-fields.tsx` (HomeDiscoveryFields, PolicyFields), `site/content-preview.tsx`, `ui/record-shell.tsx` and `admin/editor-lock.tsx`.
- Access: admin.
  - Owner-only: the "Account terms and privacy (owner)" (`legal`) and "Deletion retention policy (owner)" (`retention`) editors. They are hidden from the select for non-owners.
  - A non-owner who forces `?kind=legal` sees "Only the owner can review this policy."
- Page: versioned draft → preview → publish editor for site copy and policies. It is locked below 768 px.
- States:
  - **Editor select**: Homepage / Activity and availability email copy / Account terms and privacy (owner) / Deletion retention policy (owner). Changing it sets `?kind=&section=editor`.
  - **ContentSession**:
    - denied: ErrorNotice plus an "Admin sign-in" link.
    - loading: "Loading content…"
    - unavailable: "Content is unavailable." with **Retry content**.
  - **RecordShell "Content"** has the status line "<kind label> · Saved revision N · Unsaved changes | Draft saved", a back link "Back to operations" and section tabs (`?section=`):
    - **Write (`editor`)**:
      - "Check current draft".
      - **stale**: "A newer saved revision is available. Your local changes are still here…"
      - With stale or dirty changes: "Discard local changes and load latest draft", after which the status reads "Latest saved draft loaded; local changes discarded."
      - Form "Save private draft". Saving is refused while stale or offline: "Check the current draft before saving; your changes remain here."
    - **Home kind**:
      - HomeSectionNavigation offers a "Homepage section" select (narrow) plus a button nav "Homepage editing sections". Sections: Introduction, Story & artwork, Contact, Service introductions, Public statistics, FAQs, Featured offerings.
      - Field validation reveals the section that holds the invalid field.
      - Fields include: Headline, Headline accent, Introduction, Availability notice, Starting/Destination rank label, Rank journey description, and Hero artwork (PLAYORA artwork / No artwork).
      - Checkboxes: Show animated rank journey, Show boost pathways, Show order steps.
      - Contact fields: Business contact email, Support hours and timezone.
      - Service introductions: toggle "Use reviewed service introductions", with per-kind title and description fields.
      - Public statistics: MetricPolicyEditor.
      - FAQs: "Frequently asked questions · N of 20", with a per-item Disclosure holding Question and Answer.
      - Featured offerings: per-item Disclosure with Offering label and Internal offering path, plus "Add featured offering".
    - **Notifications kind**: activity and availability subject and intro fields, plus a footer field.
    - **Legal kind (owner)**: "Approved account terms and privacy text" and Policy sections (Policy section N: kind Terms/Privacy/Refunds/Account sales/Contact/Delivery…, title, text).
    - **Retention kind (owner)**:
      - Day fields: Financial records, Closed disputes, Security audit history, Resolved ordinary support, Grace period after request.
      - Text fields: "Customer-facing retention and retained-evidence policy" and "Backup retention and deletion policy".
      - Toggles: "I approve preserving financial, dispute and audit evidence…" and "Enable customer deletion requests under this published policy".
    - **Preview & publish (`preview`)**:
      - h3 "Review saved revision". When dirty: "Unsaved changes are not in this preview…"
      - ContentPreview.
      - fieldset "Publish this exact saved revision": "I reviewed this saved content preview", field "Unique published version", "I reviewed the complete content and approve publication." and **Publish reviewed content**. The button stays disabled until all are set; the fieldset is disabled while dirty, stale or busy.
      - **published**: "Reviewed content published."
    - **History (`history`)**:
      - "Published history" with "Refresh published history".
      - loading: "Loading published versions…"
      - empty: "No published versions."
      - Each release is a Disclosure "<label> · <time>" containing a preview.
      - Paging: "First history page" / "Next history page".
  - **Leave guard** (useBlocker): "Keep your content draft?" with "Keep editing content" / "Discard content draft and leave". It also triggers on a kind change. The browser beforeunload prompt also fires.
  - **offline**: the workspace is hidden behind "Content could not be refreshed. Your ordinary draft is preserved and hidden until access can be checked." with "Check content access".
  - **Editor lock below 768 px**: the shell note, and the form is disabled.
- Dialogs/drawers/disclosures:
  - FAQ and featured-item Disclosures
  - history release Disclosures
  - Discovery "Service introductions" groups (Disclosure when collapsed)
  - ActionVerificationDialog on publish
- 3D: none (the home "animated rank journey" is only a checkbox here).
- API:
  - GET `/api/v1/admin/site/{kind}`
  - GET `/api/v1/admin/site/{kind}/history?after=`
  - POST `/api/v1/admin/site/{kind}` (save with `publish:false`, publish with `publish:true` + label)

#### `/admin/accounts`, Accounts inventory
- Example: `/admin/accounts`, `/admin/accounts?owner=playora&state=published`, `/admin/accounts?new=1` (create panel) (admin host `/accounts`, `/accounts?new=1`)
- Module and main component files:
  - `routes/accounts-admin.tsx` (Identity title "Accounts inventory", with the header action AddPlayoraAccountLink);
  - `resale/inventory.tsx` (AccountInventory, AddPlayoraAccountLink);
  - `resale/ownership.tsx` (CreatePlayoraListing, OwnershipChip, sourceLabel, saleOutcome);
  - `discounts/discount-row.tsx` (DiscountBadges, RowDiscountBadge, RowRequestBadge).
- Access: admin.
- Page: account listing inventory, split by ownership.
- **Creating a PLAYORA-owned listing**:
  1. The header link **"Add a PLAYORA account"** (AddPlayoraAccountLink) points to `/admin/accounts?new=1`, keeping the other params. It is aria-disabled while the panel is open.
  2. That renders the inline form CreatePlayoraListing (legend "New PLAYORA-owned listing").
  3. Submitting POSTs `/api/v1/admin/account-listings` with `{request_key, game_id, title}`.
  4. On success it navigates to `/admin/accounts/<newId>?section=details` with `inventorySearch` state.
- States:
  - Intro: "PLAYORA-owned accounts are sold for PLAYORA. Seller consignment accounts are sold for their seller."
  - **Ownership tabs** (`?owner=`): All / PLAYORA-owned (`playora`) / Seller consignment (`consignment`), each with a count. An unknown value falls back to All (history is replaced).
  - **Status select**: All statuses / Draft / Published / Reserved / Sold / Paused (`withdrawn`), plus "Refresh inventory".
  - SR status line: "Showing N <ownership listings>." or "Inventory updated."
  - DataTable "Account inventory":
    - Account column: title, or "Untitled reviewed account".
    - Status badges: Published positive, Reserved warning, Sold info, Draft/Paused neutral.
    - Game column.
    - Ownership column: OwnershipChip "PLAYORA-owned" / "Seller consignment", plus the source "Created by staff" / "Bought from seller" / "Listed for a seller".
    - On sale column: "No seller payout.", "…seller is paid before publication", or "…paid after delivery and inspection". It adds "Seller payout not confirmed yet." for buy_first rows that are unconfirmed.
    - Buyer pays column: "Buyer pays USD x", or "Price not set".
    - Discount column: RowDiscountBadge for PLAYORA-owned published rows, RowRequestBadge "Discount request" for consignment rows.
  - Row link goes to `/admin/accounts/:id?section=details`. Row actions: "Listing media" and "Preview & publication".
  - loading: skeleton.
  - error: "Your filters are kept. …" plus Try again.
  - **empty variants**:
    - "Nothing in this view" with one of: "No account listings yet." / "No PLAYORA-owned listings yet. Add one, or accept a buy-before-resale seller offer." / "No seller consignment listings yet…" / "No <x> are <status>."
    - An empty filtered state offers "Show all statuses". An empty All view offers the link "Review seller submissions".
    - Past the last page: "No more listings" / "No more inventory in this view."
  - Pagination: "Inventory pages".
  - **Create panel states (CreatePlayoraListing)**:
    - Focus starts on the legend.
    - Game select "Game (required)" offers published, non-archived games; games with account sales paused show "(account sales off)". It shows "Choose game" until loaded.
    - Games error: ErrorNotice plus "Retry game choices". Game paging: "More games" / "First games".
    - Field "Public account title (required)".
    - Validation: "Choose a game.", "Enter a title of 1–120 characters."
    - Buttons: "Create private draft" (shows "Creating draft…" while busy) and Cancel.
    - **uncertain result**: "We couldn't confirm the draft was created. Try again; the same request won't create a second draft…" The game select locks.
    - **discard guard** (Cancel when dirty, or navigating away): "Discard this new listing?" with "Keep new listing" / "Discard new listing".
- Dialogs/drawers/disclosures: the inline create panel (not a modal) with its alert-section discard guard.
- 3D: none.
- API:
  - GET `/api/v1/admin/account-listings?state=&ownership=playora|seller&after=`
  - GET `/api/v1/admin/catalog/games?after=`
  - POST `/api/v1/admin/account-listings`
  - Discount badges: GET `/api/v1/admin/seller-discounts?state=pending` and GET `/api/v1/admin/discounts/effective?kind=account_listing&ref=` (DiscountBadges also reads discount rules; unsure of the exact path).

#### `/admin/accounts/:id`, Account listing
- Example: `/admin/accounts/3f2a…?section=details` (`details` | `images` | `terms` | `publication`) (admin host `/accounts/:id?section=…`)
- Module and main component files:
  - `routes/account-listing-admin.tsx` and `resale/inventory.tsx` (InventoryDetail, InventorySession, EditorFor, SellerEditor, PlayoraEditor, Editor);
  - `resale/ownership.tsx` (OwnershipPanel, OwnershipChip);
  - `resale/commission-fields.tsx` (BuyerPriceInput);
  - `resale/summary-fields.tsx` (SummaryFields);
  - `resale/agreement-template.tsx` (AgreementTemplate);
  - `resale/listing-media.tsx` (ListingMediaEditor, EarlierPictures, SellerOriginalsPanel);
  - `resale/listing-preview.tsx` (ListingPreview, MediaPreview, ArtworkPreview, GrantPreview, MissingCover);
  - `submissions/selling-progress.tsx` (ListingReadiness, useSellingProgress);
  - `discounts/discount-row.tsx` (DiscountRow, SellerRequestBanner);
  - `media/slot.tsx` (MediaSlot).
  - Not rendered here: `resale/offers.tsx` (used by `submissions/workspace.tsx`), `resale/seller-settlement.tsx` (used in finance payouts through `payments/refunds.tsx`) and `resale/payout-queue.tsx` (Finance › Seller earnings).
- Access: admin.
- Page: listing editor with four section tabs, a media editor and a publish step.
- States:
  - **Session**:
    - access check: Loading "Checking inventory access…"
    - **access lost** (wrong portal, MFA required, denied or session changed): "Inventory access changed. Private details and unsaved drafts have been cleared." with "Admin sign-in" and "Check inventory access".
    - refreshing: "Checking current inventory…"
    - **connection error**: the listing is hidden behind "The listing is hidden while the connection is unavailable…" with "Retry inventory".
    - Not found or error goes through ErrorNotice (no dedicated not-found copy; unsure).
  - **RecordShell "Account listing <id8>"**:
    - Sticky status shows the state label.
    - Back link is "Account inventory", or "Account sale" when the page was opened from a submission.
    - Status strip: title or "Untitled account", game, OwnershipChip, StatusBadge (Draft / Published / Reserved / Sold / Paused) and "Refresh inventory item".
  - **OwnershipPanel**: Ownership and "When it sells". For unconfirmed buy_first rows: "The seller payout is not confirmed yet, so this account can't be published."
  - Consignment only: the link "Seller agreement and sale progress" (`/admin/submissions/:id?section=agreement`).
  - **Variants**: the PLAYORA-owned origin (PlayoraEditor) versus the seller origin (SellerEditor, which also loads the submission and selling progress).
  - **Validation**: ValidationSummary plus field errors from productIssues. Invalid fields jump to their section. Upload-busy blocks publishing with "Wait for uploads to finish."
  - **Version conflict**: "This listing changed. Your draft is retained, but you must load the current version before saving or publishing." with "Discard draft and load current listing".
  - **Locked**: reserved or sold listings have a disabled editor and the note "Reserved or paid inventory is locked. Handle payment or delivery issues through the buyer order and its service case."
  - **Details section**:
    - Legacy price note: "This saved listing uses its earlier price. Enter an explicit base below to apply the new 5% buyer commission…"
    - BuyerPriceInput "Account base price (USD)" with consignment and PLAYORA help text.
    - DiscountRow (PLAYORA-owned). Its states:
      - "Checking discounts…"
      - "No discount on this item." with "Add a discount" (`/admin/discounts/new?kind=account_listing&ref=`)
      - discounted, with an OfferTag and "Manage discount"
      - floor-clamped text
      - 404: "Discounts can be added after this item is published."
      - error: "Discount details didn't load." with Try again
    - Consignment shows SellerRequestBanner instead: "Discount request waiting / The seller asked for N% off."
    - Text fields: Public account title, Public account description, Public region, Public rank.
    - **SummaryFields "Account card summary"**: "Use seller’s summary for review" (sellers only, when a summary exists), Hero count, Total skins (error when lower than the named skins), "Why choose this account?", the Public skin collection and its feedback ("Skins named below: x").
    - "Public account characteristics": per-item fieldset "Characteristic N" with name and value, "Remove characteristic N" and "Add account characteristic" (max 30).
  - **Listing media section (ListingMediaEditor)**:
    - h3 "Listing media", "Uploads stay private until the listing is published."
    - Thumbnail slot ("Shown on account cards."), Pictures 1–4 with "Move up" / "Move down", and a Video slot.
    - Earlier pictures panel "Earlier pictures (N)" with "Keep up to 4 pictures." and "Earlier card picture".
    - A deleted video shows "This video is no longer available. Replace it."
    - **Seller originals**: a side `aside` at 1024 px and wider, otherwise Disclosure "Seller originals (N)". View/download only, with a "Retry seller originals" error state.
    - **MediaSlot phases**: empty, invalid, preparing ("Preparing video…" / "Optimizing for streaming… x%"), uploading ("Uploading x%", "Replacing… x%", "Too many uploads. Continuing shortly"), paused, waiting ("Waiting for connection"), checking ("Checking file"), delayed ("Check delayed. We’ll keep trying."), ready, rejected ("Not accepted." plus a reason), stopped ("Upload stopped at x%", "Couldn’t save this file."), removing, removal_uncertain ("Removal not confirmed.").
    - Video length error: "Video is longer than 10 min."
  - **Buyer terms section**:
    - Text fields: Buyer sale terms, transfer requirements, dispute terms and acknowledgement terms.
    - AgreementTemplate button "Replace with approved buyer terms". While loading: "Loading approved wording…". After: "Approved wording applied. Review before saving."
    - Number fields: Initial buyer inspection hours, Earliest delivery hours, Latest delivery hours.
  - **Preview & publication section**:
    - **ListingReadiness**:
      - error: "Publication status unavailable" with "Retry publication status".
      - loading: "Checking publication requirements".
      - "Before publishing" checklist of blocker links, by code:
        - `handover`: "View requested information"
        - `seller_payment`: "Review seller wallet proceeds / payout agreement / Complete the agreed seller payout"
        - `listing_details`
        - `listing_price`
        - `listing_images`: "Add a thumbnail and listing media"
        - `listing_terms`
        - `game_unavailable`: "Enable account sales for this game", linking to `/admin/catalog`
      - Each blocker shows its actor: Admin / Seller / Owner / "Saved draft".
      - Always present: "Save your listing changes / Listing changes saved", "Preview the saved listing", "Confirm the public content and images", each marked To do/Done.
      - All done: "Ready for your final publication check."
    - Live listing: "This account is live. Publishing again replaces its public version…"
    - Paused listing: "This listing is paused. Complete the steps below to publish it again."
    - Review checkbox. Its wording differs for PLAYORA-owned ("I confirm PLAYORA owns this account…") and for consignment.
    - "Show/Hide listing preview", **Publish account listing** ("Publishing…") and "Pause public listing" (published only).
    - **First publish success**: "Published. Buyers can now find this account on the <game> Accounts page."
    - **ListingPreview "Customer preview · private draft"**:
      - MediaPreview (thumbnail, picture order, video; "Loading the private video preview…")
      - ArtworkPreview
      - GrantPreview ("Load / Refresh private preview images", "Loading private previews…"; the grants expire after 45 s)
      - MissingCover alert: "Choose an account title image before publication…"
  - Footer of every section: "Continue to listing media / buyer terms / preview & publication", "Save account listing" (disabled unless dirty), and the dirty note "You have unsaved changes. Save them before publication."
  - **Leave guard**: "Keep your listing draft?" with "Stay with this draft" / "Discard draft and leave". It also triggers while uploads are sending. The browser beforeunload prompt also fires.
- Dialogs/drawers/disclosures:
  - Seller originals Disclosure (narrow screens)
  - SellerMediaSet viewer ("Seller originals" media viewer)
  - ActionVerificationDialog on save, publish and withdraw (unsure: whether listing save requires it)
- 3D: none.
- API:
  - GET `/api/v1/admin/account-listings/{id}`
  - POST `/api/v1/admin/account-listings/{id}/save|publish|withdraw` with `{version, product, public_reviewed}`
  - Seller origin: GET `/api/v1/admin/submissions/{submission_id}` and GET `/api/v1/admin/submissions/{id}/selling-progress`
  - GET `/api/v1/admin/account-agreement-defaults`
  - Media: POST `/api/v1/media`, `/api/v1/media/{id}/finalize|retry|remove`, GET `/api/v1/media/{id}`, POST `/api/v1/admin/media/videos`, POST `/api/v1/admin/media/{id}/grant`, and the image route `/api/v1/admin/artwork/{id}/{wide|card|thumb}`
  - GET `/api/v1/admin/discounts/effective?kind=account_listing&ref=`
  - GET `/api/v1/admin/seller-discounts?state=pending`

#### `/admin/wanted-accounts`, Wanted accounts
- Example: `/admin/wanted-accounts?game=mobile-legends` (admin host `/wanted-accounts?game=…`)
- Module and main component files: `routes/wanted-accounts-admin.tsx`, then `resale/wanted-admin.tsx` (WantedAccountsAdmin, Workspace, WantedForm, wantedIssues).
- Access: admin.
- Page: per-game ordered list of wanted-account notices. It is locked below 768 px.
- States:
  - Intro: "Shown on each game's Accounts page. Up to 6 per game."
  - **Game picker**:
    - Select "Game", showing "Loading games…" / "Choose game" until loaded. The first game is auto-selected through `?game=` (history replaced).
    - "More games" paging. A bookmarked game on a later page auto-loads further pages.
    - games error: ErrorNotice plus "Try again".
    - unknown slug: "This game is not available."
    - loading: "Loading wanted accounts…"
  - **Workspace**:
    - h2 <game name>.
    - **closed**: "Not shown on the site: this game isn't accepting account sales."
    - Summary "N of 6 shown" with a link "View on site ↗" (new tab).
    - Live status messages, for example "Shown.", "Hidden.", "List reloaded."
    - **stale / 409**: "This list changed in another session." with "Reload list". Focus moves to it.
    - Error region: ErrorNotice.
  - Add: the button **"Add wanted account"** is disabled when full, while editing or when locked. Full note: "Up to 20 per game. Delete one to add another."
  - **empty**: "No wanted accounts for <game> yet."
  - **List** "Wanted accounts in order":
    - Each entry shows its title and description and a "Shown" or "Hidden" badge.
    - Actions: "Move up: x" / "Move down: x", "Edit: x", "Hide/Show: x" and "Delete: x".
    - Delete confirm group "Confirm delete": "Delete “x”? This can't be undone."
  - **WantedForm** (legend "Add wanted account" / "Edit wanted account"):
    - Fields: "Title (required)" (max 80) and "Description (optional)" (max 300, 4 line breaks). Check "Show on the site", disabled with hint "6 already shown." when the shown limit is full.
    - Buttons: Save ("Saving…") and Cancel.
    - Validation: "Enter a title of 1–80 characters.", "Use up to 300 characters and 4 line breaks."
  - Editor lock below 768 px: read-only.
- Dialogs/drawers/disclosures: the inline delete confirmation (no modal).
- 3D: none.
- API:
  - GET `/api/v1/admin/catalog/games?after=`
  - GET `/api/v1/admin/wanted-accounts?game={id}`
  - POST `/api/v1/admin/wanted-accounts` (create)
  - POST `/api/v1/admin/wanted-accounts/{id}` (update/visibility, with `version`)
  - POST `/api/v1/admin/wanted-accounts/{id}/move` (`{version, direction}`)
  - POST `/api/v1/admin/wanted-accounts/{id}/delete`

#### `/admin/finance/:view?`, Finance
- Example: `/admin/finance` (shows the default view **payments**), `/admin/finance/withdrawals?portal=booster`, `/admin/finance/reconcile?direction=incoming&reference=123` (admin host `/finance/<view>`)
- Module and main component files:
  - `routes/finance-admin.tsx`, with a loader that issues the 302 redirect;
  - `payments/finance.tsx` (Finance → RecordDraftBoundary → FinanceWorkspace);
  - `payments/finance-views.ts`;
  - `payments/case-queue.tsx`, `resale/payout-queue.tsx` (SellerPayoutQueue, PayoutCard);
  - `payments/refunds.tsx` (TransferRecord, WalletRefundApproval), `resale/seller-settlement.tsx` (SellerSettlementReview), `payments/manual-payout.tsx` (ManualPayoutEvidence), `payments/transfer-history.tsx`;
  - `payments/incoming-evidence.tsx`, `payments/reconciliation.tsx`;
  - `payments/policy-workspace.tsx`, `policy-editor.tsx`, `policy-preview.tsx`;
  - `wallet/finance.tsx` (WithdrawalQueue, WithdrawalReview, Takeover, TopupExceptions, OwnerWalletSettings, SettingsForm);
  - `wallet/staff-history.tsx` (Deposits, FinanceWalletActivity, PersonLink);
  - `earnings/page.tsx` (EarningsList admin).
  - `payments/cases.tsx` and `refund-rows.tsx` are used in the order workspace, not here. `payments/policy-routes.tsx` is not imported anywhere (unsure: dead or test-only).
- Access: admin.
  - Owner-only: the **Wallet settings** view, which is hidden from the tabs. A non-owner who requests it falls back to payments.
  - Owner-only inside views: Takeover of another staff member's held withdrawal, and "Cancel refund proposal" plus historical-obligation review (TransferRecord `owner`).
- Page: the money operations hub, as ten sub-route views.
- **Views (`financeViews`)** with their page titles (`financeTitle`; document title "<View> · Finance"):
  - `withdrawals`: "Withdrawals"
  - `deposits`: "Deposits"
  - `wallet-activity`: "Wallet activity"
  - `cases`: "Refunds". Its document title is plain "Refunds", and it is reached from the sidebar "Refunds" entry.
  - `payouts`: "Seller earnings"
  - `booster-earnings`: "Booster earnings"
  - `payments`: "Order payments". This is the default; bare `/admin/finance` has the title "Finance".
  - `wallet-settings`: "Wallet settings" (owner)
  - `policy`: "Payment policy"
  - `reconcile`: "Reconciliation"
- **Redirects** (`financeRedirect`, 302 in the loader):
  - `/admin/finance?view=x` goes to `/admin/finance/x`, keeping other query params.
  - An unknown `?view` is dropped.
  - A `?view` next to a path view is removed, and the path wins.
  - An unknown path segment, for example `/admin/finance/bogus`, goes to `/admin/finance`.
- States:
  - **Tab row** "Finance views": useViewNav sideways scroll with edge fades. The `payoutAfter` cursor is kept across views.
  - **Draft boundary** (RecordDraftBoundary "Finance"): leaving with unsaved policy, payout or settlement drafts shows "Keep your Finance drafts?" (unsure: exact action labels in `ui/record-drafts.tsx`).
  - **payments**:
    - Intro, h2 "Payment queue", select "Payment filter" (Needs attention [default, `filter=exceptions`] / All attempts [`filter=all`]) and "Refresh finance".
    - loading: "Loading payment queue…"; error.
    - empty: "No matching payment attempts."
    - Attempt cards: "Order <id8>" link (to `/admin/orders/:id?section=payment`), "USD x · Hosted checkout|route", then paymentMessage by state. The `state` values are new, creating, uncertain, awaiting_payment, confirming, settled, closed, exception, …, with a default fallback "Payment information is being reconciled…".
    - **IncomingPaymentEvidence**: per-payment Disclosure with Provider expected amount, Provider observed received ("No matching amount evidence" when empty), Observed network, "No completed check" and "No observation recorded". Notes: "A provider read is in progress…", "The latest provider check failed…" or "Evidence requires review: <issue>". Action: "Use payment N for reconciliation", which jumps to reconcile. Footer note when there are more: "Only the latest ten linked provider records are shown here…"
    - Paging: "Latest payments" / "Older payments".
    - **TopupExceptions** "Wallet top-ups requiring attention": "Refresh top-up exceptions". Empty: "No top-up exceptions." Rows: "USD x · Invoice creation uncertain | Payment review".
    - "Provider records requiring attention": empty "No unresolved provider records.", or rows "Payment N", "<issue> · Checked <date>".
  - **cases (Refunds), CaseQueue**:
    - "Open service cases" with "Refresh case queue". Empty: "No open cases." Rows: "<kind> · Order id8", then "<state> · time". Paging via `casesAfter`: "First cases" / "More cases".
    - "Outgoing exceptions": "Automatic provider transfers: enabled | paused | status unavailable." with "Refresh outgoing exceptions". Empty: "No outgoing exceptions recorded." Rows link "Inspect provider transfer N" to reconcile with direction=outgoing. Paging via `outgoingAfter`.
  - **payouts (Seller earnings), SellerPayoutQueue**:
    - "Seller payout obligations": "Checking payout obligations…", "Refresh payout queue" (disabled while any card is busy), and errors from the queue or session.
    - Stale-with-drafts note: "Your payout drafts are kept. Refresh the queue before recording a decision or releasing proceeds."
    - empty: "No outstanding seller obligations."
    - Paging: "More / First seller obligations" via `payoutAfter`.
    - Disclosure "Payout conditions".
    - **PayoutCard**:
      - Amount heading; state label "Settlement review needed" or the transfer state.
      - Beneficiary wallet link, "Accepted wallet amount… · Reviewed payable…" (with "Cancelled after review." when cancelled), and "Due <date>".
      - Eligibility: "Currently eligible for authorization" / "Conditions require review before authorization".
      - Settlement-required note.
      - Button "Review payout" / "Close payout review", which expands to the transfer id and version, the link "Review seller payout and agreement", and TransferRecord.
    - **TransferRecord states**:
      - confirmed: "Credited to wallet · USD x" or "Historical transfer completed."
      - cancelled: "This proposal was cancelled."
      - pending: "Awaiting staff approval for wallet credit." / "Staff review this historical obligation under its accepted terms."
      - Disclosure "Accepted seller agreement".
      - ManualPayoutEvidence "Payout completion recorded by staff".
      - Conversion proposal "Proposed wallet credit · USD x".
      - fieldset "Review wallet credit | Review historical obligation": "Proposed wallet credit (USD)", "Approval reason / Terms and valuation", the review checkbox, "Credit seller wallet", "Offer USD wallet credit", and the owner-only "Cancel refund proposal".
      - Validation: "Enter a positive USD amount with up to two decimal places.", "Review and confirm the amount first."
      - "Review/Hide transfer history" opens TransferHistory "Transfer evidence and history": "Checking transfer evidence…", "Provider attempts", "No outgoing attempt recorded.", destination lines.
    - **SellerSettlementReview**:
      - "Seller settlement review", toggled with "Review seller settlement" / "Close settlement review".
      - "Loading the current settlement evidence…"
      - Disclosure "Previous settlement decisions (N)", or "No settlement decisions recorded."
      - Empty: "No outstanding seller settlement decision…"
      - Fieldset "Record a reviewed seller settlement":
        - "Settlement decision": Preserve the accepted seller net / Reduce with accepted basis and evidence / Cancel the unpaid obligation.
        - "Reviewed payable amount (USD)", plus staff-only reason, basis, evidence and seller-response fields.
        - Button "Record settlement decision" / "Recording decision…".
        - Validation for the amount and the review confirmation.
  - **booster-earnings, EarningsList admin**:
    - h2 "Booster earnings".
    - ListFilters: booster ID search, plus states All agreements / Awaiting acceptance (`proposed`) / Agreed, not yet released (`unreleased`) / Released / closed (`released`).
    - `?order_id=` mode: "All booster shares for this order", with Accepted net / Released to wallets / Agreed, not yet released.
    - loading: "Loading earnings…"
    - Rows link to `/admin/finance/booster-earnings/:id`, a separate route.
    - Paging: "Earnings pages".
  - **withdrawals, WithdrawalQueue "Manual withdrawals"**:
    - Selected-withdrawal banner (`?withdrawal=`): "Showing the selected withdrawal. View all <portal> withdrawals".
    - Tabs "Customer withdrawals" / "Booster withdrawals" (`?portal=`).
    - Page summary: Awaiting staff on this page / Cash held on this page / Requests on this page.
    - ListFilters "Filter withdrawals": user_id search, plus Withdrawal status All / Awaiting staff (`pending`) / Claimed / processing (`processing`) / Sent (`completed`) / Failed / hold released (`failed`).
    - loading: "Checking withdrawal requests…"
    - empty: "No withdrawal requests."
    - Row status: Awaiting staff / Assigned to you / Claimed / processing / Transfer sent / Failed · hold released.
    - Paging.
  - **deposits, Deposits "Wallet deposits"**:
    - Selected-topup banner with "View all deposits".
    - ListFilters "Filter deposits": user_id search, plus status Preparing invoice / Awaiting payment / Verifying payment / Credited / Finance review / Needs investigation / Terms review / Failed / Expired.
    - loading: "Loading deposits…"
    - empty: "No deposits match these filters."
    - Cards show "USD x · <status>", PersonLink, the rate and fee mode, and "Top-up id · Accepted settings v". Review states (review, uncertain, terms_review) add the link "Open reconciliation".
    - HistoryPages ("Finance history pages").
  - **wallet-activity, FinanceWalletActivity "Wallet activity"**:
    - SegmentedControl "Wallet identity": Customers and boosters / Customers / Boosters.
    - ListFilters "Filter wallet activity": user_id, plus kind All activity / Purchases / Refunds / Deposits / Spending credit / Seller proceeds / Booster earnings / Withdrawal holds / Completed withdrawals / Released holds.
    - loading: "Loading wallet activity…"
    - empty: "No wallet activity matches these filters."
    - Rows include "Internal reason: …".
  - **wallet-settings (owner), OwnerWalletSettings / SettingsForm "Wallet settings"**, inside EditorLock:
    - loading: "Loading wallet settings…"
    - unavailable: "Wallet settings unavailable." with "Refresh settings".
    - Status: "Saved revision N · Unsaved changes | Current settings".
    - **stale**: "A newer revision is available." with "Use current settings". The form is disabled.
    - Fields: "NOWPayments processing fee paid by" (Customer / PLAYORA), "Top-up exchange rate" (Fixed / Floating), Minimum top-up, Minimum withdrawal.
    - Validation: "Enter a positive USD amount for each minimum."
    - Button "Save wallet settings" / "Saving…". Success: "Wallet settings saved. New requests use these terms."
  - **policy, PaymentPolicyWorkspace / PaymentPolicyEditor "Payment policy"**:
    - loading: "Checking payment policy…"
    - error: "Try payment policy again".
    - Status: "Merchant configuration: configured|pending · Checkout: enabled|disabled · Automatic provider transfers: enabled|disabled|status unavailable". Revision line "Saved revision N · Unsaved changes|Draft saved", plus "Published agreement: <id>".
    - **stale + dirty**: "A newer policy revision is available", with Disclosure "Compare with current saved policy" and "Discard local changes and use current policy".
    - After an error: "Check current policy revision".
    - fieldset "Edit saved revision N" with "Save policy draft" and "Preview saved payment policy" (disabled while dirty).
    - Disclosure groups:
      - "Payment wording": Policy title, Customer payment policy.
      - "Service remedies": nested Disclosures for Cancellation / Partial work / No-show / Missed target / Refund calculation / Refund fee terms.
      - "Review windows and checkout": Dispute window hours (1–8760), Appeal window hours (0–720), Maximum appeals (0–3), "Use these terms for wallet purchases", "Local checkout window in minutes (15–1440)", "Enable USD pricing".
    - **Preview panel** "Admin workspace · Private customer preview · Revision N", "Review before publishing", PolicyPreview (Order currencies, Processing fees paid by, Local checkout window, "Service remedies and appeal terms"). Fieldset "Publish the reviewed revision": the review checkbox and **Publish payment policy**.
    - Notices: "Policy draft saved. Preview and review this saved revision before publishing." / "Payment policy published. Existing agreements keep their accepted terms."
    - Leave guard: "Keep your policy draft?"
    - Editor lock below 768 px.
  - **reconcile, Reconciliation "Inspect and reconcile provider evidence"**:
    - fieldset "Find provider record": "Transfer direction" (Incoming customer payment / Outgoing refund or seller payout), "Provider payment ID" (validation "Enter the provider payment or payout ID using 1–32 digits…") and "Inspect provider reference".
    - Inspection "Incoming|Outgoing reference N": "Checking retained evidence…", "Provider state: x", order and submission links, "Linked transfer x", job status "<state> · N attempts" (pending, running, done, …), and "No retained manual check is available."
    - fieldset "Request a provider read": "Reason for reconciliation" (10–2000 characters) and "Reconcile payment".
    - Notice: "Provider check requested. Pending checks are reused…"
    - The panel takes focus when opened from evidence links.
- Dialogs/drawers/disclosures:
  - **WorkspaceDialog "Review USD x withdrawal"** (WithdrawalReview):
    - person or wallet link, "Request id · state · Assigned to you|<staff>", "X USDT · BNB Smart Chain · USD x cash held";
    - for the claimer: "Send exactly …" plus the "Receiving address";
    - recorded tx hash, sent time and reason;
    - conflict: "This request changed. Review the current status before acting.";
    - owner-only Takeover fieldset "Take over this held request" (reason ≥ 10 characters, the check "I checked the previous staff member’s transfer records…");
    - buttons "Claim for manual transfer", "Record completed transfer" and "Fail and release hold";
    - fieldset "Record a transfer already sent" (BNB Smart Chain transaction hash, "Time the transfer was sent") or "Release held funds" ("Reason shown to the wallet holder");
    - "Back", "Confirm completed transfer", "Confirm failure and release";
    - validation messages for the hash, the time and the reason.
  - Other disclosures: "Payout conditions", "Accepted seller agreement", "Refund proposal terms", "Refund terms and transfer history", "Previous settlement decisions (N)", per-payment evidence, "Compare with current saved policy", and the policy group Disclosures.
  - ListFilters modals on withdrawals, deposits, wallet-activity and booster-earnings.
  - Draft-boundary leave prompt, policy leave prompt, and the ActionVerificationDialog on every mutation (publish policy, claim and decide withdrawals, approve credit, settlement, reconcile).
- 3D: none.
- API:
  - GET `/api/v1/admin/finance?after=&filter=exceptions|`
  - GET `/api/v1/admin/finance/wallet-topups`
  - GET `/api/v1/admin/cases?after=`
  - GET `/api/v1/admin/finance/outgoing?after=`
  - GET `/api/v1/admin/finance/payouts?after=` and GET `/api/v1/auth/session`
  - POST `/api/v1/admin/payouts/{id}/{approve|offer|cancel}`
  - POST `/api/v1/admin/transfers/{id}/wallet-conversion`
  - GET `/api/v1/admin/payouts/{id}/history?after=` (refunds use `/admin/refunds/...`)
  - GET and POST `/api/v1/admin/finance/seller-settlements/{transferId}`
  - GET `/api/v1/admin/finance/booster-earnings?after=&state=&user_id=|order_id=`
  - GET `/api/v1/admin/finance/withdrawals?after=&person_portal=&state=&user_id=&withdrawal=`
  - POST `/api/v1/admin/finance/withdrawals/{id}/claim|decision|takeover`
  - GET `/api/v1/admin/finance/deposits?state=&user_id=&after=&topup=`
  - GET `/api/v1/admin/finance/wallet-activity?person_portal=&user_id=&kind=&after=`
  - GET and POST `/api/v1/admin/finance/wallet-settings` (owner)
  - GET and POST `/api/v1/admin/finance/policy` (`{version, action: save|publish, data}`)
  - GET `/api/v1/admin/finance/reconciliation?direction=&payment_id=`
  - POST `/api/v1/admin/finance/reconcile` and POST `/api/v1/admin/finance/outgoing/reconcile`

#### `/admin/finance/wallets/:id`, Wallet detail
- Example: `/admin/finance/wallets/<userId>`, `?grant=<grantId>`, `?entry=<entryId>`, `?activity_after=…` (admin host `/finance/wallets/:id`)
- Module and main component files: `routes/person-wallet-admin.tsx` (title "Wallet detail"), then `wallet/person.tsx` (PersonWallet, GrantCredit, GrantCategories, grantIssues), `wallet/summary.tsx` (SpendingCreditSummary), `wallet/activity.tsx` (WalletActivity, SelectedEntry), `wallet/grant-receipt.tsx` (SelectedGrant, GrantReceipt) and `wallet/presentation.tsx` (WalletHistory, WalletRecordLink).
- Access: admin. The owner-only **"Grant spending credit"** appears only for customer wallets.
- Page: one person's wallet balances, activity, grants and links.
- States:
  - Back link "← Finance wallet activity" and "Refresh wallet".
  - loading: "Loading wallet…"
  - error: ErrorNotice. Content is hidden on error.
  - **Overview**:
    - h2 <name or email>, with "Customer wallet" or "Booster earnings wallet" · email.
    - Available cash and "Held for withdrawals".
    - SpendingCreditSummary.
    - Booster only: "USD x agreed earnings awaiting release · Not yet withdrawable".
    - Disclosure "Wallet identity" (the id).
    - **frozen**: "Spending and withdrawals paused for Finance review."
  - Links:
    - Customer wallets: Withdrawal history, Deposits, Orders, Support.
    - Booster wallets: Withdrawal history, Earnings agreements, Assigned work.
  - **WalletActivity**: WalletHistory "Recent balance activity" ("Purchases, refunds and wallet changes"), "Refresh activity", "Loading wallet activity…", entries with cash / spending-credit / withdrawal-hold deltas, empty "No wallet activity in this page.", paging via `activity_after`.
  - Grants list (only when present): "Spending credit grants" with links "View credit grant", each "USD x remaining of USD y", "<categories> · No expiry · Cannot be withdrawn".
  - **GrantCredit (owner, customer)**:
    - Button "Grant spending credit".
    - Saved-request recovery note: "A credit request needs review. Open it to check the saved result."
- Dialogs/drawers/disclosures:
  - **WorkspaceDialog "Grant spending credit"**:
    - Intro: "Owner-only credit for <name>…"
    - Saved-request note: "An earlier request is saved. Check this same request to recover its result…" The fields lock.
    - Fields: MoneyInput "Shared spending-credit amount", fieldset "Eligible categories" (Shop / Accounts / Boosting), "Internal reason" (≥ 10 characters) and "Message shown to the customer (optional)" (≤ 300).
    - Review box "Review this credit grant", confirm check "I reviewed <name>, <amount> and the selected categories".
    - Button "Confirm spending credit", "Recording credit…" or "Check the saved credit request".
    - Validation: "Enter a USD amount above 0, such as 12.50.", "Choose at least one category.", "This reason is too short. Enter at least 10 characters.", "Keep this message within 300 characters."
    - Outcome: an error, or a success notice (unsure of the exact success copy). A `recent_auth_required` error leads to the ActionVerificationDialog and keeps the saved request.
  - **WorkspaceDialog "Spending credit receipt"** (`?grant=`): "Loading this credit receipt…", GrantReceipt, or an error with "Check this credit receipt again".
  - **WorkspaceDialog "Wallet receipt"** (`?entry=`).
  - Disclosure "Wallet identity". WalletHistory disclosures.
- 3D: none.
- API:
  - GET `/api/v1/admin/finance/wallets/{id}`
  - GET `/api/v1/admin/finance/wallets/{id}/activity?…`
  - GET `/api/v1/admin/finance/wallets/{id}/activity/{entryId}` (unsure: exact path for the entry)
  - GET `/api/v1/admin/finance/wallets/{id}/grants/{grantId}`
  - POST `/api/v1/admin/finance/wallets/{id}/grants` (with `request_key`)

#### `/admin/reports`, Reports
- Example: `/admin/reports` (admin host `/reports`). The state is all local; there are no query params.
- Module and main component files: `routes/reports-admin.tsx`, then `reports/pages.tsx` (Reports) and `reports/model.ts` (downloadReport, schemas).
- Access: admin. "Audit events (owner)" is listed for everyone, but the server restricts it to the owner, so an admin gets an error.
- Page: filtered report preview and JSON page export.
- States:
  - Intro: "Preview and download up to 100 records per page." Disclosure "How report totals work".
  - **Form "Report filters"**:
    - Report: Orders / Payment receipts / Refund obligations / Seller payouts / Catalog / Staff / Audit events (owner).
    - Date fields: "From date (UTC, inclusive)" and "Until date (UTC, exclusive)".
    - "Current status", options per kind:
      - orders: submitted, needs_information, quoted, awaiting_payment, queued, in_progress, on_hold, completed, rejected, cancelled, expired;
      - catalog: draft, published, paused, archived;
      - staff: active, suspended;
      - receipts: confirmed, detected, reversed;
      - refunds and payouts: recipient_pending, verified, approved, creating, created, verifying, uncertain, confirmed, failed, cancelled, exception;
      - audits: none.
    - Search: "Search name, alias, action or exact record ID".
    - Button "Preview report".
  - Validation: "Choose a valid start date.", "Choose an end date after the start."
  - busy: "Preparing report…"; error: ErrorNotice.
  - **Preview**:
    - "Preview: N record(s)", the basis text, "Generated at …".
    - empty: "No records match these filters."
    - TableRegion "Operational report table" with the caption "<kind> report page".
  - **Export**:
    - "Reason for export" (multiline) and the note "Downloading requires recent authenticator or email verification…"
    - Button "Download this page (.json)".
    - Success: "Report page downloaded. Audit reference: <id>".
    - Paging: "Next report page" / "First report page".
- Dialogs/drawers/disclosures: Disclosure "How report totals work", and the ActionVerificationDialog on export.
- 3D: none.
- API: POST `/api/v1/admin/reports/preview`, POST `/api/v1/admin/reports/export`.

#### `/admin/jobs`, Jobs
- Example: `/admin/jobs` (default `state=failed`), `/admin/jobs?state=pending&kind=payments.reconcile&task=<jobId>` (admin host `/jobs`)
- Module and main component files: `routes/jobs-admin.tsx`, then `operations/jobs.tsx` (BackgroundJobs, TaskDetail, Retry), `operations/attempts.tsx` (AttemptHistory) and `operations/model.ts` (kindLabel, stateLabel, failureLabel).
- Access: admin.
- Page: background task queue with an audited retry.
- States:
  - Intro: "Inspect task state without viewing payloads or secrets…"
  - **ListFilters "Filter jobs"**:
    - "Task state" (default failed): Scheduled (`pending`) / Running / Failed / Complete.
    - "Task kind": All task kinds, plus news.publish, payments.refund, payments.payout, payments.seller_obligation, payments.outgoing_reconcile, payments.invoice, payments.reconcile, system.ping, identity.email, activity.email, media.scan, availability.changed, availability.fanout, availability.email and supplier.price_sync, each shown with its human label (for example "Crypto invoice creation").
  - DataTable "Background tasks":
    - Columns: Task, State, Attempts "n of m", Failure, Created, Scheduled (hidden).
    - State ListPill tones: failed problem, complete done, other states working.
    - Toolbar button "Refresh background tasks".
    - loading, error/Try again.
    - empty: "No tasks match this view" / "Choose another state or task kind."
    - Pagination: "Task pages".
  - **Task detail** (`?task=`, an inline section that takes focus):
    - kind heading, "<state> · n of m automatic attempts", the failure label;
    - dl: Task reference, Created, Scheduled, Current lease ends;
    - AttemptHistory: Disclosure "Recorded attempt history", "Loading attempt history…", paged.
    - **retryable**: Disclosure "Review and retry this task", with fieldset "Audited task recovery", "Reason for retry" and "Queue another attempt".
    - **failed and not retryable**: "This task requires operator investigation before it can be recovered."
  - Selected task not on the page: "That task is not on this page. Choose it again from the list."
- Dialogs/drawers/disclosures: the ListFilters modal, Disclosure "Recorded attempt history", Disclosure "Review and retry this task", and the ActionVerificationDialog on retry.
- 3D: none.
- API:
  - GET `/api/v1/admin/jobs?state=&kind=&after=`
  - GET `/api/v1/admin/jobs/{id}/attempts?after=`
  - POST `/api/v1/admin/jobs/{id}/retry` (`{generation, reason}`)

---

## 13. Admin, part 2, plus the customer pages that share their components: reviews, selling, news, shop, catalog, coupons, discounts

Read-only inventory. Paths are relative to `frontend/app/`. Admin URLs are written in path mode (`/admin/x`); on the admin host the same page is `/x`. Every page here is wrapped in `<Identity title=... capability=...>`. Sign-in, MFA and permission-denied states are in section 5; this section only names the capability.

Shared mechanisms used by many routes below (described once):
- **RecordDraftBoundary** (`ui/record-drafts.tsx`): when you navigate away with unsaved work, an inline `role="alert"` panel appears with "Keep your {record} drafts?", the record's description, "Stay on {record}" and "Discard drafts and leave". A busy variant adds the pending description. A browser `beforeunload` guard also applies.
- **RecordShell** (`ui/record-shell.tsx`): a record header (title, ID, workspace label, status, back link) with section tabs addressed by `?section=`. An unknown section falls back to the first section.
- **Editor lock** (`admin/shell.tsx` `isEditorPath` plus `admin/editor-lock.tsx`): below 768 px, the editors at `/admin/catalog`, `/admin/coupons`, `/admin/discounts/new`, `/admin/discounts/:id`, `/admin/news/:id` and `/admin/shop/:id` are read-only. The note "Use a larger screen for editing." appears under the page header, and only the form region is disabled. `/admin/discounts/requests/:id`, `/admin/shop/orders` and `/admin/shop/suppliers` are excluded.
- **Recent verification**: when a protected mutation (`post()`) is answered with a reauth 403, the shared ActionVerificationDialog "Confirm it's you" opens (authenticator or email code; `identity/action-verification*.tsx`). The catalog publish copy states this explicitly.
- **DataTable / SavedViews / TablePagination / ListFilters** (`ui/data-table`, `ui/list-filters`): the standard admin list template. States: loading skeleton, error with retry (`onRetry`), empty title/description, row link, row-action menu, column visibility, filter modal with removable chips.
- 3D: none on every route in this section. No admin route renders `scenes/`. The storefront `/reviews*` and `/sell*` routes do not either.

---

### 1. Reviews

#### `/reviews` — Your purchase reviews (customer)
- Example: `/reviews?state=published`
- Module and files: `routes/reviews.tsx` → `reviews/pages.tsx` `ReviewList` → `PurchaseReviewList`; `reviews/model.ts`
- Access: customer (capability "account")
- Page: the customer's own purchase reviews list
- States:
  - Intro: "You can review a purchase once it is paid and complete. Edit or withdraw your feedback from that order."
  - `Select` "Review status": "All statuses" (default `state=""`), then `stateSchema` values `pending` "Pending moderation", `published` "Published", `hidden` "Hidden after moderation", `rejected` "Rejected after moderation", `withdrawn` "Withdrawn".
  - "Refresh reviews" button, disabled while loading.
  - Loading: `role=status` "Loading reviews…".
  - Error: `ErrorNotice` (no dedicated retry; Refresh serves as the retry).
  - List (`secondary-list review-list`): each row links to "{game} · {rating}/5 · {state label}" with a local time.
  - Empty: "No reviews in this view." plus the link "Open an eligible completed order to leave feedback" (→ `/orders`).
  - Pagination: "More reviews" (`?after=` cursor); "Newest reviews" resets the cursor.
- Dialogs/drawers/disclosures: none.
- 3D: none
- API: GET `/api/v1/reviews?after=&state=`

#### `/reviews/:id` — Purchase review history (customer)
- Example: `/reviews/3f2a…?section=history`
- Module and files: `routes/review.tsx` → `reviews/pages.tsx` `ReviewDetail` → `ReviewWorkspace` (no `Moderation`)
- Access: customer (capability "account")
- Page: read-only record of one of the customer's reviews
- States:
  - "Refresh review" button. Loading: "Refreshing review…". Error: `ErrorNotice`, and the record is hidden while the error lasts.
  - No data and not loading (not found or failed): the link "Back to review list" only, which keeps the list `state`/`after` from the location state.
  - Access denied while viewing (`denied(error)`): the saved copy is cleared.
  - Stale revision alert: "This review has a newer revision. Your unsaved moderation text is preserved…" with "Discard moderation draft and load current review". This is reachable on the customer side but practically shown to staff.
  - RecordShell "Review", workspace "My account". Status line: "{game} · {rating}/5 · {state label}". Back link: "Back to review list".
  - Sections (`?section=`): `overview` "Overview", `policy` "Accepted policy", `history` "History".
    - Overview: review body, a `dl` of the policy-field answers, the link "Edit or withdraw from your purchase" (→ `/orders/:order_id?section=progress#purchase-review`), the link "Published game reviews" (→ `/games/:slug/reviews`), and an optional "PLAYORA response" block.
    - Accepted policy: "Accepted publication policy" text.
    - History (`History`): "Review revision history". Each revision is a Disclosure titled "{action label} · {rating}/5 · time". Action labels: Feedback submitted / Feedback edited / Review published / Review hidden / Review rejected / Staff response updated…. The body shows the state and actor role, the text, the response and the accepted policy. Pagination: "Later revisions" (shown when a page has 50) and "First revisions". The history fetch error is an `ErrorNotice`.
  - The whole section is in a fieldset, disabled while loading or stale.
- Dialogs/drawers/disclosures: revision `Disclosure`s; RecordDraftBoundary "Keep your review drafts?"
- 3D: none
- API: GET `/api/v1/reviews/:id`, GET `/api/v1/reviews/:id/history?after=`
- Note: `reviews/form.tsx` (the purchase-review editor) is not rendered by these routes. It is used by `orders/customer-workspace.tsx` (the order page, `#purchase-review`).

#### `/admin/reviews` — Reviews moderation queue (admin)
- Example: `/admin/reviews`, `/admin/reviews?state=`, `/admin/reviews?state=hidden&after=…`
- Module and files: `routes/reviews-admin.tsx` → `reviews/pages.tsx` `ReviewList admin` → `AdminReviewList`
- Access: admin
- Page: "Review moderation queue" plus the policy note ("A low rating alone is not a reason to hide feedback.")
- States:
  - Default view: `pending` (no `state` param). `state=` (empty) shows all reviews.
  - `SavedViews` "Review status views": Pending moderation · Published · Hidden · Rejected · Withdrawn · All reviews.
  - `ListFilters` "Filter reviews", field "Review status" (All statuses plus the five enum values).
  - "Refresh reviews" button.
  - DataTable `admin-reviews` columns: Review (game), Rating "n/5", Status `ListPill` (tone: pending = action, published = done, others = closed), Order (first 8 characters, mono), Revision (hidden by default), Updated.
  - Row actions: "Moderate review" (for pending) or "Open review", "Revision history" (`?section=history`), "Open order" (→ `/admin/orders/:id`).
  - Loading, error with retry.
  - Empty when the pending view is empty: "Nothing waiting for moderation". Other views: "No reviews in this view". Both say "Reviews from completed paid purchases appear here."
  - Empty past the last page (`after` set): "No more reviews" with "Newest reviews".
  - `TablePagination` "Review pages", shown when there are rows.
- Dialogs/drawers/disclosures: the ListFilters modal.
- 3D: none
- API: GET `/api/v1/admin/reviews?after=&state=`

#### `/admin/reviews/:id` — Moderate purchase review (admin)
- Example: `/admin/reviews/3f2a…?section=overview`
- Module and files: `routes/review-admin.tsx` → `ReviewDetail admin` → `ReviewWorkspace` plus `Moderation`
- Access: admin
- Page: the review record with moderation controls
- States: all customer detail states above, plus:
  - Workspace label "Admin workspace". Overview section label: "Overview & moderation". Order link: "Review original purchase" (→ `/admin/orders/:id?section=fulfillment#purchase-review`).
  - "Internal moderation note: …" when one exists. Revision history also shows each revision's internal note.
  - `Moderation` panel "Publication decision", fieldset "Moderation controls":
    - `withdrawn` state: the panel is replaced by "The customer withdrew this review. Staff cannot republish it."
    - Fields: "Internal moderation explanation" (required for publish/hide/reject); checkbox "I checked this content against its accepted publication policy" (required for publish/respond); Select "Content-policy violation" (privacy / spam / abuse / off_topic, required for hide/reject).
    - Buttons by state: not `published` → "Publish customer review". `published` → "Hide customer review", plus the field "Public PLAYORA response" and "Publish staff response". Other states except `rejected` → "Reject customer review".
    - Client validation messages: `note` required; `policy_checked` "Review and confirm the publication policy."; `reason_code` "Choose the documented content-policy violation."; `response` required. Shown through `ActionFields`.
    - Busy (fieldset disabled), server error, and success (the saved record replaces the old one and reloads).
    - Unsaved moderation text registers with RecordDraftBoundary.
  - Stale revision alert (another moderator saved) with "Discard moderation draft and load current review".
- Dialogs/drawers/disclosures: RecordDraftBoundary prompt; revision Disclosures; recent-verification dialog when a moderation action requires it.
- 3D: none
- API: GET `/api/v1/admin/reviews/:id`, GET `/api/v1/admin/reviews/:id/history?after=`; POST `/api/v1/admin/reviews/:id/{publish|hide|reject|respond}`

---

### 2. Selling

#### `/sell` — Selling (customer list)
- Example: `/sell?state=needs_information`
- Module and files: `routes/submissions.tsx` → `submissions/pages.tsx` `SubmissionList` → `SellerSubmissionList`
- Access: customer (capability "account")
- Page: "Your account sales" list
- States:
  - Intro: "Send your account details, agree your payout, then let PLAYORA prepare the listing."
  - Button link "Sell an account" (→ `/sell/new`).
  - Select "Submission status": All statuses plus `draft` "Private draft", `submitted` "Awaiting review", `needs_information` "More information requested", `approved_pending_terms` "Review approved · agreement pending", `accepted` "Seller agreement accepted", `rejected` "Rejected", `withdrawn` "Withdrawn".
  - Error: `RegionError` "We couldn't load your account sales." with retry (it replaces the Refresh button). Otherwise: "Refresh submissions".
  - Loading: "Loading your submissions…".
  - List rows: title link, game, a status `<strong>` and "Updated {date}". Draft and needs_information rows link to `?section=details&edit=1` (the dialog opens); other rows link to `?section=overview`.
  - Empty: "No submissions in this view."
  - Pagination: "Older submissions" and "Newest submissions".
- Dialogs/drawers/disclosures: none.
- 3D: none
- API: GET `/api/v1/submissions?after=&state=`

#### `/sell/new` — Sell your account (game picker and stepped dialog)
- Example: `/sell/new`, `/sell/new?slug=mobile-legends`, `/sell/new?slug=mobile-legends&draft=<uuid>&step=media`
- Module and files: `routes/submission-new.tsx` → `submissions/pages.tsx` `NewSubmission` → `SellStart` → `SellHost` → `ReleaseLoader` / `DraftLoader` → `submissions/sell-dialog.tsx` `SellAccountDialog`; also `submissions/sell-media.tsx`, `media/slot.tsx`, `media/video-upload.ts`, `media/picture-upload.ts`, `support/forms/dialog.tsx` `FormDialog`
- Access: customer (capability "account")
- Page: "Sell your account" (back link "← Selling") with the intro "Choose your game. You'll need a profile screenshot and a video of your Elite and higher skins."
- Query params:
  - `slug`: preselects the game and opens the dialog. Validated by `/^[a-z][a-z0-9-]{0,79}$/`; an invalid value is ignored.
  - `draft`: a UUID that resumes a saved draft.
  - `step`: `account` | `media` | `review` (default `account`).
- States (picker):
  - Loading: "Loading games…". Error: `ErrorNotice` with "Retry available games".
  - Game buttons (`sell-game`): art from `LoadingImage`, or an empty art block when the game has no asset. Only games with `intake_enabled` that are not paused are shown.
  - Empty: "No games on this page are accepting accounts."
  - Pagination: "More games" and "First games".
  - Session changed (`boosterplus:session-changed`): alert "Access changed. Private details and unsent drafts have been cleared." with "Sign in to this workspace" (→ `/login`) and "Check submission access". The dialog is hidden in this state.
- States (ReleaseLoader, new draft): loading "Loading the sell form…"; 404 "This game is unavailable. Choose another game."; other errors `ErrorNotice` with "Try again"; paused or no intake: "This game is not accepting new submissions right now."
- States (DraftLoader, `draft=` param): loading "Loading the sell form…"; error `ErrorNotice` with "Retry submission". A non-editable draft (not draft or needs_information) redirects to `/sell/:id?section=overview`.
- States (SellAccountDialog, `FormDialog`):
  - Title "Sell your {game} account". If the offer or intake form is missing, the title is "Sell your account" with "This sell form is unavailable. Contact support."
  - Header `Stepper` with the steps Account → Photos & video → Review. A step is reachable once it has been visited; navigation is blocked while busy.
  - Step `account`, heading "Account":
    - Intro "Describe your account, then add your profile screenshot and skins video for private review." When the seller is resubmitting, a "Requested changes" box shows the staff note instead.
    - Optional Disclosure "Selling help" (the form description).
    - Fields: "Account title (required)" (help "Only you and our team see this."), the catalog intake fields (`Input` from dynamic-form, including linked choices and skin-group cosmetics), and the FollowingDisclosure "Optional details" with the optional fields and "Notes (optional)". The disclosure is auto-opened when values are present or there is an error.
    - Linked-choice restore notice (`choiceNotice`): "Categories match your saved choices. Use Limit choices to narrow them."
    - Required-field validation on Continue: "This field is required." under each missing visible required field (including fields required through `required_when`), a red outline, and focus moves to the first missing field.
    - Stale record alert: "This submission changed since you started editing…" with "Discard this draft and load current details".
    - Uncertain create (`unknown`): "We couldn't confirm your submission was saved. Keep this page open and retry…". The primary button becomes "Check the same submission request".
    - Paused game: "This game is not accepting new submissions right now." (create is blocked).
  - Step `media`, heading "Photos & video":
    - "Requested changes" compact Disclosure (with "Show").
    - Privacy line and file limits: pictures are JPEG/PNG/WebP up to PIC_MB. Legacy note: "Earlier screenshots stay in Messages."
    - `MediaSlotGrid` "Required uploads": Profile (Required) and "Video of Elite and higher skins" (Required; MP4 or MOV, VID_MB and VID_MIN limits).
    - Disclosure "Optional screenshots": "All seasons match & win rate" and "Any other".
    - Each slot's phase (`SlotPhase`): empty, `invalid` "File not added", `preparing`, `uploading` (progress), `paused`, `waiting` "Waiting for connection", `checking` "Checking file" (scanning), `delayed` "Check delayed", `ready`, `rejected` "Not accepted.", `stopped` "Upload stopped", `removing`, `removal_uncertain` "Removal not confirmed". Required slots are not removable while the submission is in needs_information (the file can only be replaced). Video uploads resume from a stored resume key.
    - Missing required media messages: "Add a profile picture." and "Add a video of your Elite and higher skins."
  - Step `review`, heading "Review":
    - Blocker summary `role=alert` "Check the highlighted details before continuing:" with links that focus each field or slot. Includes an "uploads pending" item.
    - Summary blocks "Account" and "Photos & video", each with an Edit button. `ReviewMedia` lists each slot with its phase label.
    - Privacy note and the checkbox "I control this account and have authority to submit it for review" (`ownership_declared`, required).
  - Footer: Back (disabled on the account step); primary "Save and add photos" / "Review submission" / "Submit for review" ("Resubmit for review" when the state is needs_information).
  - Save status: "Saving…", "Draft saved", "Not saved · Retry".
  - Success: the dialog closes and the browser navigates to `/sell/:id?section=overview` with `sellSubmitted`. The workspace shows "Submitted for review." there.
  - Close: with a saved draft, the browser navigates to `/sell/:id?section=details`; without one, back to `/sell/new`.
- Dialogs/drawers/disclosures: FormDialog "Sell your {game} account". Close-confirm variants: dirty "Discard unsaved changes?" (Return to form / Discard changes); busy "Upload in progress" (Keep uploading / Stop and close); uncertain "Submission not confirmed" (Return to form / Close anyway). Disclosures "Selling help", "Optional details", "Optional screenshots", the compact "Requested changes". RecordDraftBoundary "Keep your submission drafts?" with `sellPendingMessage` "Wait for the current request to finish. To stop an upload, use Close in the sell form."
- 3D: none
- API: GET `/api/v1/catalog/games?after=`, GET `/api/v1/catalog/games/:slug`, GET `/api/v1/submissions/:id`; POST `/api/v1/submissions` (create, `request_key`), POST `/api/v1/submissions/:id/edit`, POST `/api/v1/submissions/:id/media` (bind slot), POST `/api/v1/submissions/:id/submit`.
  - Picture uploads: POST `/api/v1/media`, `/api/v1/media/:id/finalize`, `/media/:id/retry`, `/media/:id/remove`; GET `/api/v1/media/:id`.
  - Video uploads: `/api/v1/media/videos` (create), `…/:id/chunks/:n/bytes` (PUT), `…/:id/finalize`, GET `…/:id/status`, `…/:id/retry`, `…/:id/remove`.

#### `/sell/:id` — Account sale workspace (customer)
- Example: `/sell/<uuid>?section=overview`, `?section=details&edit=1`, `?section=payout`
- Module and files: `routes/submission.tsx` → `submissions/workspace.tsx` (`Session`, `Workspace`); `selling-progress.tsx` `SaleProgress`; `seller-discount.tsx` `SellerDiscount`; `record-parts.tsx` `ReviewActions`, `History`; `sell-media.tsx` `SellerMediaSummary`; `resale/offers.tsx` `SellerOffers`; `support/thread`
- Access: customer (capability "account")
- Page: "Account sale" RecordShell, workspace "My account", back link "Selling"
- States (session level):
  - Access lost (portal or session changed, or denied): alert "Access changed. Private details and unsent drafts have been cleared." with "Sign in to this workspace", "Check submission access" and "Return to submissions". While it re-checks: `Loading` "Checking submission access…".
  - Refresh: "Refreshing submission…".
  - Connection error: `ErrorNotice`, then "Details are hidden until the connection recovers. Ordinary drafts stay in this tab." with "Retry submission".
  - The legacy `?section=handover` is rewritten to `messages`.
- States (header): title, game, and state label. The sticky status reads "Live for sale" when the listing is published. Button "Refresh account sale".
- Sections:
  - `overview`:
    - "Submitted for review." (focused notice after a submit).
    - "Requested changes" (needs_information with a note).
    - `SaleProgress` next-step card. Titles vary by state: "Complete your account details", "Update the requested details", "Your account is in review", "Review your sale proposal", "The proposal has expired", "Your account review is approved", "Review your payout agreement", "A buyer is checking out", "Live in Accounts", "Listing paused for this game", "Your account has sold", "This account sale is closed". Each card has an action link (Continue selling / Edit and resubmit / Message the team / Review sale proposal / View listing / Contact support…). When the progress fetch fails: "Sale progress unavailable".
    - `SellerDiscount` "Price and discount", shown only when a listing state exists:
      - Error "Your price details didn't load." with Try again; `Skeleton` "Loading price details…".
      - Hidden when the reason is `not_listed` or `playora_owned`.
      - Live discount card "Current discount" with a remove action that opens the `DiscountConfirmation` dialog "Remove discount?". A reserved listing shows a note.
      - "Request awaiting review" card: badge "Waiting for review" or "On hold" (buyer reservation), with "Withdraw".
      - `EndedCard` views: rejected "Not approved", closed "Closed", ended, removed, expired "Expired" ("not approved within 72 hours of review time"), withdrawn.
      - Button "Request a discount" or "Request a new discount".
      - `legacy_terms`: "This sale's agreement predates commissions…".
      - `DiscountPanel` "Request a discount": percent chips or input (1–50; error "Enter a whole number from 1 to 50."), "Ends" radios, "Calculating your new price…", an "If approved" preview (Buyers pay / Your listing price / Seller commission (10%) / Your payout), a consent check (error "Confirm the updated payout before sending."), "Retry price preview", "Send for approval" and "Cancel". Success: "Request sent for review."
    - `ReviewActions` (customer): Disclosure "Submission options" with "Withdraw account submission", then a confirm fieldset "Confirm withdrawal of {title}" with "Confirm account withdrawal" and "Keep this submission". Hidden when accepted, withdrawn or rejected.
  - `details`:
    - "Private account details" and "Requested changes".
    - Editable states (draft, needs_information): button "Continue selling" or "Edit and resubmit". It opens `SellAccountDialog` at `draftStep()`: media when a required file is missing or an upload is unfinished, otherwise review.
    - A `dl` of the answers, then "Seller notes" ("Not provided" when empty).
    - Authority line: "Seller declared authority…" or "Authority has not been declared." Hidden for drafts.
    - `SellerMediaSummary` with the replaced files (Disclosure "Replaced files (n)") and statuses Not ready / Not accepted.
  - `messages`: privacy copy and the embedded `Thread`, which includes admin-requested in-chat forms and protected fields. That component is covered elsewhere.
  - `agreement` (`SellerOffers view="agreement"`):
    - No offer: "No commercial offer yet. Review approval alone does not create a payout." with the Disclosure "Agreement and payout history".
    - Offer card titled "Buy before resale" or "Consignment after buyer delivery". Body copy by state: `offered`, expired ("This offer has expired…"), `accepted` ("Agreement accepted…"), or closed.
    - Disclosure "Read full offer terms" (or "Read the accepted terms").
    - Decision fieldset "Your decision": "Decision note" (10–2,000 characters), `ConsentCheckbox` "I confirm these exact terms and this decision", "Accept offer" and "Decline offer".
    - Disclosures "Compare offer amounts and timing" (comparison table), "Previous offers", "Payout history"; "Agreement decision history".
    - Loading: `Loading` "Loading seller agreements".
  - `payout` (`SellerOffers view="payout"`): "Your seller proceeds" (wallet credit copy) plus `SellerPayouts` / `TransferRecord`. Loading: "Checking seller payouts…".
  - `activity`: `History` "Submission history" with pagination.
- Dialogs/drawers/disclosures: `SellAccountDialog` (edit mode); `DiscountConfirmation` "Remove discount?"; Disclosures listed above; RecordDraftBoundary "Keep your submission drafts?"; recent-verification dialog when accepting an offer or discount actions require it.
- 3D: none
- API: GET `/api/v1/submissions/:id`, `/submissions/:id/selling-progress`, `/submissions/:id/history?after=`, `/submissions/:id/offers`, `/submissions/:id/payouts`, `/submissions/:id/discount`, `/seller-offers/:id/events?after=`, `/auth/session`; conversation messages.
  - Mutations: POST `/api/v1/submissions/:id/withdraw`, `/seller-offers/:id/{accept|decline}`, `/submissions/:id/discount/preview`, `/submissions/:id/discount`, `/seller-discounts/:id/{withdraw|remove}`, plus the sell-dialog endpoints listed under `/sell/new`.

#### `/admin/submissions` — Submissions queue (admin)
- Example: `/admin/submissions`, `/admin/submissions?state=approved_pending_terms`, `?state=`
- Module and files: `routes/submissions-admin.tsx` → `submissions/pages.tsx` `SubmissionList admin` → `submissions/admin-list.tsx`
- Access: admin
- Page: account sales queue (admin template A)
- States:
  - Default `state=submitted` (no param). An unknown value means all.
  - SavedViews: Waiting for review (`submitted`), Needs information, Terms sent (`approved_pending_terms`), All.
  - ListFilters field "Submission status".
  - "Refresh submissions" button.
  - Columns: Account (title), Game, Status pill (tone: submitted = action, accepted = done, rejected/withdrawn = closed, others = working), Updated.
  - Rows link to `?section=details` for draft and needs_information, otherwise `?section=overview`.
  - Loading, error with retry. Empty: "No submissions in this view" / "Choose another view to see other account sales."
  - TablePagination "Submission pages".
- Dialogs/drawers/disclosures: the ListFilters modal.
- 3D: none
- API: GET `/api/v1/admin/submissions?after=&state=`

#### `/admin/submissions/:id` — Review account submission (admin)
- Example: `/admin/submissions/<uuid>?section=agreement`
- Module and files: `routes/submission-admin.tsx` → `submissions/workspace.tsx` (admin) plus the same parts as the customer workspace; `sell-media.tsx` `AdminSellerMedia`; `resale/offers.tsx` propose form
- Access: admin. The owner flag changes payout controls in `SaleProgress` and `SellerPayouts`.
- Page: "Account sale" workspace, "Admin workspace". The back label depends on where the admin came from: "Submission queue", "Finance workspace" or "Account listing".
- States: session states as for the customer, with sign-in going to `/admin/login`. Button "Refresh submission". No edit dialog and no SellerDiscount.
  - `overview`:
    - `SaleProgress` admin titles: "Review this account", "Waiting for the seller", "Prepare a sale proposal", "Prepare the public listing" (button that creates the listing and navigates to `/admin/accounts/:id?section=details`), "Seller proceeds await approval", "Review the historical seller obligation", "Listing paused for this game" ("Open game settings").
    - Blocker list "Before this account can go live", linking to account, catalog and submission sections. Blocker codes: handover, seller_payment (wallet_pending / recipient_pending), listing, listing_details, listing_price, listing_images, listing_terms, game_unavailable, publication.
    - Publication sub-states "Publication status unavailable" and "Before publishing".
    - `ReviewActions` admin "Review decision": "Seller-visible review reason" (required), "Request account information" (hidden when already needs_information), "Reject account submission", "Approve review pending terms" (submitted only), and the disclaimer. Hidden for accepted, withdrawn, rejected and draft.
  - `details`:
    - `AdminSellerMedia` "Seller media": every upload with View (opens the `MediaViewer` lightbox) and Download (grant), the Replaced files disclosure and the legacy note. Hidden for drafts.
    - The answers `dl`, seller notes, the authority line, and `ReviewActions` again.
  - `messages`: Thread (admin), which can send requested forms.
  - `agreement`:
    - Propose form "Propose seller agreement": "Seller payment arrangement" (consignment "Pay after buyer delivery and initial inspection" / buy_first "Pay seller before publishing for resale"), the price input with `SellerBreakdown`, the custom-wording review check "I reviewed the custom wording for the selected payment arrangement", "Payout delay hours after eligibility", "Payout initiation target (hours after eligibility)", "Seller offer expires", and "Propose exact seller terms". Defaults come from `/admin/account-agreement-defaults`. Validation comes from `sellerIssues` and bounded text.
    - Offer card decision: "Seller agreement decision note" and "Withdraw unaccepted offer". The terms disclosure is open by default for offered states.
  - `payout`: "Seller payout" with wallet proceeds review and credit.
  - `activity`: history.
- Dialogs/drawers/disclosures: `MediaViewer` (zoom, previous/next, video); Disclosures; RecordDraftBoundary; recent-verification dialog on propose, decision and credit actions.
- 3D: none
- API: GET `/api/v1/admin/submissions/:id`, `/admin/submissions/:id/selling-progress`, `/admin/submissions/:id/history`, `/admin/submissions/:id/offers`, `/admin/submissions/:id/payouts`, `/admin/account-agreement-defaults`, `/admin/seller-offers/:id/events`, admin media grants (`/api/v1/admin/media/:id/grant`, `/content`).
  - Mutations: POST `/api/v1/admin/submissions/:id/{clarify|reject|approve_review}`, `/admin/submissions/:id/offers`, `/admin/seller-offers/:id/withdraw` (`/{action}`), `/admin/seller-offers/:id/listing`.

---

### 3. News admin

#### `/admin/news` — News (articles list and create panel)
- Example: `/admin/news`, `/admin/news?new=1`, `/admin/news?game=<id>&state=scheduled&kind=patch&q=…&author=…`
- Module and files: `routes/news-admin.tsx` → `news/list.tsx` (`Articles`, `NewArticleLink`, `CreateArticle`, the game filter)
- Access: admin
- Page: "Articles" with a header action "New article draft"
- States:
  - ListFilters "Filter articles": search "Search article title or reference" (`q`); Game (paged game select, which can show "Selected game from another page"); Author (`author`, max 120); "Article state" (Any / draft / scheduled / published / unpublished / archived); "Article type" (All / update / patch / guide).
  - DataTable "Articles" columns: Article, Game, Type, State (tone: published = positive, archived/unpublished = neutral…), Author, Updated, Scheduled.
  - Untitled rows show "Untitled article".
  - Loading, error with retry. Empty: "No articles found" / "No articles match these filters. Clear the filters or create a private draft."
  - Pagination "Article pages".
  - Create panel (`?new=1`, it stays open even if a filter later drops the param): heading "New article draft", fieldset "New private draft", "Article game" (paged; "Choose game"; when loading fails, "Retry game choices"), "New article title". Busy button "Creating draft…" / "Create article draft". On success it navigates to `/admin/news/:id`. Server errors are shown.
  - The header action is aria-disabled while the panel is open.
  - Discard prompt `role=alert` "Discard this new article?" / "The game choice and title have not been saved." (on Cancel or navigation).
- Dialogs/drawers/disclosures: the ListFilters modal; the inline create panel; the discard alert.
- 3D: none
- API: GET `/api/v1/admin/news?…`, GET `/api/v1/admin/catalog/games?after=`; POST `/api/v1/admin/news`

#### `/admin/news/:id` — Article editor
- Example: `/admin/news/<uuid>?section=publication`, `?section=publication&field=at`
- Module and files: `routes/news-editor-admin.tsx` → `news/editor.tsx` `ArticleEditor`; `news/editor-group.tsx` `ArticleGroup`; `news/blocks.tsx` `BlocksEditor`; `news/image-row-editor.tsx`; `news/video-block.tsx` `VideoBlockFields`; `news/validation.tsx` `ArticleIssues`; `news/content.tsx` `ArticleContent` (preview); `artwork/upload.tsx` `ArtworkUpload`
- Access: admin
- Page: "Article" RecordShell with the back link "Back to articles" (keeps the list query)
- States:
  - Access: "Checking article access…" (Loading); access lost: "Article access changed. Private details and unsaved drafts have been cleared." with "Admin sign-in" and "Check article access".
  - "Checking current article…"; connection error: "Article details are hidden while the connection is unavailable…" with "Refresh current article".
  - Status line after a save: "Saved revision N." or "Article {action} action saved."
  - Version conflict (`article_conflict` or stale data): alert "A newer article version is available" / "Your working text is preserved below…" with "Discard local edits and load revision N".
  - Leave guard (blocker): alert "Leave this article?" / "Unsaved changes will be discarded." with "Keep editing" and "Discard and leave".
  - Editor lock below 768 px; the fieldset is disabled when busy, loading, stale or locked.
  - Sections: `editor` "Write", `preview` "Preview", `publication` "Publication", `history` "History".
  - Write:
    - "Save draft" (disabled unless there are changes) and "Title" (up to 160).
    - `ArticleGroup` "Article details". Its summary is "{type} · {author or 'Author not set'} · {Sources added|Sources needed}", prefixed "Needs attention · " when there are problems. Fields:
      - "Article URL slug" (derived from the title when blank; lowercase letters, digits and hyphens; old published slug redirects)
      - "Article type" (update / patch / guide)
      - "Summary"
      - "Author attribution" (defaults to PLAYORA Editorial Team)
      - "Sources and rights"
      - "Source URL (optional)"
      - "Game / patch version (optional)"
    - `ArticleGroup` "Cover" (summary "Image added · description and rights required" and similar): `ArtworkUpload` (path "Cover image path (optional)"), "Cover image description", "Cover image attribution / rights".
    - `ArtworkUpload` states: choose ("Choose an image" / "Choose a replacement image"); file-type/size error ("Choose a JPEG, PNG or WebP image up to 4 MB…"); dimension error; "Checking image and preparing versions…" with `<progress>` "Preparing image versions"; "Safety checks passed. Loading image previews…"; focal-point selects (Horizontal / Vertical); crop previews (Phone crop / Card crop / Link preview crop / Wide hero / Full image); "Prepare image versions" / "Preparing…" / "Retry image upload". HTTP error messages: 401 session ended, 403 verification required, 409 still processing, 422 safety rejected, 429 busy, other / timeout "unavailable… current image is unchanged". Success: "Image added to this draft…". Cancelled: "Replacement cancelled. Your current draft image is unchanged."
    - `BlocksEditor` "Article body":
      - Select "New block type": paragraph, heading, quote, code, link, image, gallery ("Image row · up to 4 images"), list, table, video.
      - Per-kind fields: text / "Heading" (level Section / Subsection); "Link text" plus "HTTPS URL"; image (upload, "Image description", "Image attribution / rights", "Caption"); gallery `ImageRowEditor` "Images in this row" with "Image n" upload, description, attribution and caption; list "List items · one per line"; table "Column headings · one per line" plus "Table rows · … cells separated by |"; video `VideoBlockFields` (upload with resume, "Video description", "Video attribution / rights", "Caption (optional)").
      - Video statuses: "Video is still being checked.", "Video wasn't accepted. Replace it.", and the save blocker "Wait for the video to finish, then save."
      - Per-block move/remove controls (unsure: exact labels not read).
    - Checkbox "I reviewed accuracy, attribution and all media rights for this revision" (`reviewed`).
    - Validation summary `ArticleIssues` "Check these article details", with links to the fields: Title, Article URL slug, Summary, Author attribution, Sources and rights, Source URL, Cover image, Cover image description, Cover image attribution / rights, Accuracy and rights review, and block fields. Inline field errors appear and focus moves to the first wrong field.
  - Preview: "Private preview · saved revision". Note: "Save your changes to include them in the preview." (when dirty) or "Only administrators can open this preview." Then `ArticleContent`, loading "Loading saved preview…", and error.
  - Publication:
    - "Publication" with "Refresh publication state" and a link to `/admin/jobs?kind=news.publish`.
    - Schedule status ("Scheduled for {at} · revision {state}…").
    - Preview-check status: "Saved revision preview checked; no publication validation issues." or "Open Preview to review this exact saved revision…".
    - Approval check "I previewed and approve this exact saved revision and publication change".
    - Radios: Publish now / Schedule. Buttons "Publish saved revision now"; "Publish at · UTC" input (`?field=at` focuses it) plus "Schedule saved revision".
    - Disclosure "Lifecycle & schedule controls" (summary "Published article / Archived article / Private draft · Publication scheduled / No active schedule"): "Cancel scheduled publication", "Unpublish article", "Archive and remove public article" / "Restore as private draft".
    - "Save your draft before making a publication change." when dirty.
    - Controls are disabled when busy, loading, dirty, stale or locked.
  - History: "Revision & publication history", loading "Loading history…", pagination by `before`.
- Dialogs/drawers/disclosures: Disclosures "Article details", "Cover", "Lifecycle & schedule controls"; leave alert; recent-verification dialog on publish, schedule, unpublish and archive.
- 3D: none
- API: GET `/api/v1/admin/news/:id`, `/admin/news/:id/preview?revision=`, `/admin/news/:id/history?before=&current=`, `/auth/session`.
  - POST `/api/v1/admin/news/:id/{draft|publish|schedule|unschedule|unpublish|archive|restore}`.
  - PUT `/api/v1/admin/artwork/:id/bytes?purpose=&focus_x=&focus_y=` (artwork).
  - `/api/v1/admin/media/videos…` (video chunks, finalize, status, remove).

---

### 4. Shop admin

#### `/admin/shop` — Shop products
- Example: `/admin/shop`, `/admin/shop?new=1`, `/admin/shop?game=<id>&state=paused&availability=unavailable&q=…`
- Module and files: `routes/shop-admin.tsx` → `shop/list.tsx` (`ShopProducts`, `NewProductLink`, `CreateProduct`); `shop/price-alerts.tsx` (`PriceChecks`, `PriceBadges`); `shop/automation-status.tsx`; `shop/price-format.ts` `priceBadge`; `discounts/discount-row.tsx` `RowDiscountBadge`
- Access: admin
- Page: "Products" with a header action "New product draft"
- States:
  - Intro "Manage supplier deliveries and your own staff-delivered products…".
  - `PriceChecks` wraps the list with tabs "Shop product sections": "Products" and "Needs attention (n)".
    - Summary strip "Supplier check summary". Loading: "Loading supplier checks…". Error: "Supplier checks couldn't be loaded." Status line: "No items need your attention." / "Automatic supplier checks are off." / "Some supplier offers couldn't be checked…" / "Couldn't check the supplier." / "The last sync did not finish." / "No successful sync recorded yet." Also "Supplier delivery requirements need review."
    - Attention panel "Supplier checks": "Sync now" / "Queueing…"; "Supplier sync queued. Reload status to see the results."; error "Supplier sync could not be started."; "Alerts reloaded."
    - Per-alert cards with actions by kind: "Keep" / "Change fixed price" / "Review requirements" / "Open in supplier catalog" / links to the product or `?section=publication`, and "Dismiss".
    - Stale alert: "This alert changed since you loaded it."
    - Disclosures "Automatic updates (n)" and "Recent automatic updates · last 7 days (n)" ("Latest 20 shown.").
    - `AutomationStatus` lines: "Previous supplier check:" / "Last successful check:" / "No successful check recorded yet."
    - `alertBody` copy variants (archived, requirements_changed, needs_refresh, paused, check_failed, unavailable/recovering…).
  - ListFilters "Filter products":
    - search "Search products by title or reference"
    - Game
    - "Product state": All / draft / published / paused / archived
    - "Purchase availability": available "Available for new orders" / unavailable "Unavailable for new orders", with help text.
  - DataTable "Shop products" columns:
    - Product
    - Game
    - Delivery: "Supplier delivery" / "Manual delivery"
    - State `StatusBadge`: published = positive, paused = warning, others = neutral
    - Price checks `PriceBadges`: "Supplier price changed", "Requirements changed", "Needs refresh", "Availability check pending", "Supplier offer unavailable", "Couldn't check the supplier"; holds "Confirming availability" / "Supplier hold"; "Price updated {date}"
    - Discount `RowDiscountBadge` (published/paused only)
    - Revision
    - Updated (hidden by default)
  - Row actions include "Add a discount" (→ `/admin/discounts/new?kind=shop_product&ref=`).
  - Empty variants: "No products match these filters", "No more products", "No products yet" ("Create your first private draft with New product draft.").
  - Pagination "Product pages".
  - Create panel `?new=1`: "New product draft", fieldset "New private draft", "Product game" (paged; "Retry game choices"), "New product title", "Creating draft…" / "Create product draft". Discard alert: "Discard this new product?"
- Dialogs/drawers/disclosures: `WorkspaceDialog` per price alert (title = product title); the ListFilters modal; Disclosures above; recent-verification dialog on sync and acknowledge.
- 3D: none
- API: GET `/api/v1/admin/shop/products?…`, `/admin/shop/price-sync`, `/admin/catalog/games?after=`; POST `/api/v1/admin/shop/products`, `/admin/shop/price-sync`, `/admin/shop/price-sync/:product_id/acknowledge` (keep/dismiss). The discount badges read the discount effective endpoint (unsure: `RowDiscountBadge` data path not read).

#### `/admin/shop/orders` — Shop deliveries
- Example: `/admin/shop/orders?queue=attention`, `?queue=ready&search=…&after=…`
- Module and files: `routes/shop-orders-admin.tsx` → `shop/queue.tsx` `ShopQueue`
- Access: admin
- Page: shop order delivery queue (template A)
- States:
  - ListFilters "Filter shop deliveries": search "Find game or order reference"; "Delivery queue" options:
    - `""` All shop orders
    - `attention` Needs attention
    - `ready` Ready to claim (state=queued plus unassigned)
    - `processing` Processing
    - `supplier` Supplier deliveries
    - `held` Held
    - `submitted` Awaiting delivery review
    - `completed` Completed
    - `cancelled` Cancelled
    - `unpaid` Unpaid / payment support (awaiting_payment)
  - Columns:
    - Order
    - Game
    - Status (order status name)
    - Delivery pill (`deliveryLabel`): "Needs attention", "Needs attention · after staff decision", "Resolved by staff · failed", "Resolved by staff · delivered", "Staff delivering", the raw delivery state, "Not claimed". Tones: problem / done / closed / action (unclaimed queued) / working.
    - Payment
    - Total
    - Assignment ("Supplier delivery" / "Unclaimed" / assignee)
    - Updated
  - Rows link to `/admin/orders/:id?section=payment` (awaiting payment) or `?section=fulfillment`.
  - Loading, error with retry. Empty: "No orders match this queue" or "No shop orders yet" ("Paid shop orders appear here for delivery.").
  - Pagination "Shop delivery pages".
- Dialogs/drawers/disclosures: the ListFilters modal.
- 3D: none
- API: GET `/api/v1/admin/orders?kind=shop&search=&after=&delivery=|state=&assigned=`
- Note: `shop/delivery-evidence.tsx` is rendered from `shop/delivery.tsx` and `supplier-resolution.tsx` inside the admin order record (`/admin/orders/:id`), not on these shop routes.

#### `/admin/shop/suppliers` — Suppliers (private supplier library)
- Example: `/admin/shop/suppliers?connection=nexus-production&q=…&draft=not_added&game=…&category=…&after=…&import=…` (unsure: exact query key names other than `after` and `import`)
- Module and files: `routes/suppliers-admin.tsx` → `suppliers/library.tsx` (`SupplierLibrary`, `LibrarySession`, `ConnectionLibrary`, `DefaultMarkup`, `ImportControl`); `suppliers/automation.tsx` `ShopAutomation`; `purchasing.tsx` `PurchasingControl`; `prepare.tsx` `PrepareListing`; `editor.tsx` `OfferEditor`; `status.tsx`; `feedback.tsx`
- Access: admin
- Page: supplier connections, catalog import, private offers and shop automation
- States:
  - Access lost: alert "Admin access changed" with an admin sign-in link.
  - Connections loading: "Loading supplier connections…". Links to Shop products and Shop deliveries.
  - Select "Supplier environment". Catalog loading: "Loading private supplier catalog…".
  - Summary "Catalog status": "Test environment" / "Production catalog", connection name, last import or "No catalog imported yet". Purchasing badge: "Live purchasing disabled" / "Sandbox purchasing enabled" / "Live purchasing enabled" / "New Sandbox purchases paused" / "New live purchases paused". Funds note: "Test funds only." / "Live purchases use your supplier balance."
  - `ShopAutomation` (compact) "Shop automation":
    - Loading "Loading automation settings…".
    - Per-game rule card: "Automatic updates on" / off, link to Shop products, "Catalog refresh requested…", "Automation settings saved…".
    - Form: "Automatically publish matching products and update their prices", "Default markup (%)" (error "Enter a markup from 0 to 1,000%."), "Artwork and terms templates" (error "Choose at least one published product template before enabling automation.").
    - Disclosure "Other games".
  - Management Disclosure (settings):
    - `PurchasingControl`, disabled with "Purchasing is not enabled in this deployment." / "Import the catalog before enabling purchases."
    - `FormDialog` "Default markup": field "Default markup (%)" (error "Enter 0–1,000%, with at most two decimal places."), "Save default markup" / "Saving…", "Discard markup change" / "Close markup settings"; success "Default markup saved. Fixed prices and individual overrides were preserved."
  - `ImportControl` (summary "Import in progress"):
    - "Refresh supplier catalog" / "Import in progress". Polls run state `queued`/`loading`.
    - Failed: "Import failed. The previous complete catalog is still available…". Cancelled: "Import cancelled…".
    - Buttons "Import private catalog" / "Retry same import request" / cancel.
  - Filters: "Search supplier products"; Disclosure summary of the filters ("All offers · All games · All categories" or chosen values); "PLAYORA drafts" (Not added to drafts / Already added); "Supplier game"; "Supplier category".
  - Empty: "No matching products" ("Try another draft status…") or "Start with a private import".
  - Product list "Imported products": each product shows its name, game ("Game needs review"), category ("Category needs review"), delivery method ("Needs method review"), availability ("Supplier price available" / "Supplier unavailable" / "Unavailable"), "Added to PLAYORA" / "Not added to drafts", "Supplier unit cost", price rule "Fixed price" / "N% default|offer markup".
  - Per-offer actions: "Review {offer}" (opens OfferEditor) and `PrepareListing` "Prepare listing draft" / "Refresh draft from supplier settings" (navigates to `/admin/shop/:id`), or a link to the linked draft.
  - Pagination: "Next products" / "First products" / "N products on this page".
  - `OfferEditor` (replaces the list; eyebrow "{connection} · Private offer"; heading = product name):
    - `ProductNotices`; "Price rule" (markup / fixed "Set fixed selling price"), "Offer markup (%)", "Fixed unit selling price (USD)".
    - "PLAYORA game", "Reviewed account region", "Reviewed delivery method" (id "Player ID · automatic delivery" / account "Account sign-in · 24–72 hours" / code).
    - Disclosure "Supplier requirements and review notes" ("Global according to supplier" / "Requires supplier review"); "Required delivery information".
    - Validation: markup "Enter 0–1,000%…", price "Enter a positive USD price with at most two decimal places.", region "Use a short region label, up to 80 characters."
    - Discard prompt "Discard these offer changes?"
    - Saved notice: "Private offer saved. Nothing was published."
- Dialogs/drawers/disclosures: FormDialog "Default markup"; management, import and filter Disclosures; "Other games" disclosure; RecordDraftBoundary ("Save your private pricing changes or discard them before leaving this catalog."); recent-verification dialog on purchasing toggles, markup, import and automation.
- 3D: none
- API: GET `/api/v1/admin/shop/suppliers`, `/admin/shop/suppliers/:id/library?…`, `/admin/shop/supplier-imports/:run`, `/admin/shop/automation`, `/admin/catalog/games?after=`, `/admin/shop/products/:id`.
  - POST `/api/v1/admin/shop/suppliers/:id/markup`, `/admin/shop/suppliers/:id/imports`, `/admin/shop/supplier-imports/:run/cancel`, `/admin/shop/suppliers/:id/purchasing`, `/admin/shop/suppliers/:id/prices`, `/admin/shop/supplier-listings`, `/admin/shop/automation/:game_id`, `/admin/shop/automation/:game_id/run`.

#### `/admin/shop/:id` — Shop product editor
- Example: `/admin/shop/<uuid>?section=publication`, `?section=routing`, `?section=promotion`
- Module and files: `routes/shop-product-admin.tsx` → `shop/editor.tsx` (`ShopProductEditor`, `ProductSession`, `Editor`, `StockEditor`, `History`); `shop/fields.tsx` `ProductFields`/`VariantFields`; `shop/preview.tsx` `ProductPreview`; `shop/validation.tsx` `ShopIssues`; `shop/price-alerts.tsx` `EditorPriceNotice`; `suppliers/routing-workspace.tsx` `RoutingWorkspace`; `discounts/discount-row.tsx` `DiscountRow`; `artwork/upload.tsx`
- Access: admin
- Page: "Product" RecordShell, status "{game} · {title or 'Untitled product'}", back link "Shop products" (keeps `shopSearch`)
- States:
  - "Checking product access…"; access lost alert with "Admin sign-in"; "Checking current product…"; connection error.
  - Leave guard alert "Keep your product draft?"
  - `EditorPriceNotice` (above the toolbar in every section): "Supplier status" or the alert kind heading; done state "Your price was kept." / "Alert dismissed."; stale "This alert changed since you loaded it. Refresh the product."
  - Toolbar status "Unsaved changes" / "Saved revision N"; "Save product draft" (disabled when locked, routing dirty, not dirty or archived); "Refresh product".
  - Stale alert "A newer revision is available".
  - Sections: `basics` "Details", `variants` "Variants" (renamed "Supplier offer" for supplier products), `recipient` "Delivery information", `terms` "Terms", `stock` "Stock" (manual products only), `routing` "Supplier offers", `promotion` "Featured offers", `publication` "Publication", `history` "History".
    - Details: "Product title", "Product description", "Category", artwork upload ("Approved artwork path", "Artwork alternative text", "Artwork source and permission"), with the ArtworkUpload states listed under the news editor.
    - Variants: "Variants and prices"; per variant "Stable variant key", "Variant label", "Supported region", "Supported platform", "Supported server", "Price currency", "Unit price in minor units", "Minimum quantity", "Maximum quantity", "Offer this variant when published". Supplier products instead show the "Reviewed supplier offer".
    - Delivery information: "Required delivery details"; per field "Field label", "Customer guidance", "Maximum characters", "Required for delivery"; types player_id / server_id…
    - Terms: "Minimum/Maximum delivery hours", "Reservation minutes", "Replace policy text with approved shop terms", "Delivery terms", "Cancellation terms", "Refund terms", "Fees and included charges", the evidence note (supplier vs manual), "Allow verified customer reviews for this product", "Customer review terms".
    - Stock (`StockEditor`) "Stock capacity": per variant "Total capacity for {key}", "Capacity change reason…", and the check "I reviewed the stock commitments…"; alert on error.
    - Supplier offers (`RoutingWorkspace` "Supplier offers"):
      - Loading "Loading private source review…"; conflict alert "The product or import changed. Reload and review…".
      - Disclosure "Reviewed product identity" (Edition, Benefit, Guaranteed units per pack, Region, Delivery method, Exact purchase conditions), shown locked when the benefit is saved; Disclosure "Customer field labels".
      - "2. Review the supplier offer" with per-source badges "Source requirements need attention" / "Reviewed in this tab" / "Import changed · review required" and Disclosure "Source review notes".
      - Multi-offer error ("This product links more than one supplier offer…"); errors "Keep exactly one supplier offer before saving." and "Review every source before saving these links."
      - "Confirm source in this draft"; "Saved imported reference" ("Current price needs review"); check "Apply these reviewed requirements and price to the private draft" (adopt).
      - Disclosure "Choose an offer from the private catalog" (Supplier catalog select, "Search imported products", "Available/Unavailable in this import").
      - Success: "Private source review saved. The published product has not changed." / "The private product draft now uses the reviewed requirements…".
    - Featured offers: "Feature this product in its game", link to `/admin/catalog?game=…&section=catalog-offers&returnProduct=…`, plus `DiscountRow`.
    - Publication:
      - "Review and publish": check "I reviewed artwork rights, public details, compatibility, prices and terms", "Save your review, then preview that saved revision.", "Preview saved revision" (shows `ProductPreview`; error "Revision changed" when stale), "Publish reviewed revision".
      - "Availability": "Pausing blocks new purchases. Archiving hides the product…". Actions by state: archived → Restore; published → Pause, Archive; paused → Resume, Archive; draft → Archive. Each action opens an inline alert "Confirm {action}" ("Apply {action} to {title}…") with "Confirm {action}" and cancel.
    - History: "Published revisions" with paged Disclosures; "Loading publications…".
  - Validation summary `ShopIssues` "Check these product details" with section · field labels: Product title, Description, Category, Artwork, Artwork alternative text, Artwork permission, Public details and artwork review, Offered variants, Delivery identifiers, Minimum/Maximum delivery hours, Reservation minutes, Delivery/Cancellation/Refund terms, Fees, Customer review terms, Delivery evidence, plus variant/field sub-keys (Stable key, Label, Supported region/platform/server, Price currency, Unit price, Quantity limits, Maximum characters, Customer guidance). Focus moves to the first field.
  - Editor lock below 768 px.
- Dialogs/drawers/disclosures: inline confirm alert "Confirm {action}"; Disclosures in routing and history; the price-alert notice; leave alert; recent-verification dialog on publish, pause, archive, resume, restore and stock.
- 3D: none
- API: GET `/api/v1/admin/shop/products/:id`, `/admin/shop/products/:id/preview`, `/admin/shop/products/:id/releases?after=`, `/admin/shop/products/:id/routing`, `/admin/shop/products/:id/routing/source?…`, `/admin/shop/suppliers/:conn/library?…`, `/admin/shop/price-sync` (notice).
  - POST `/api/v1/admin/shop/products/:id/{draft|publish|pause|resume|archive|restore}`, `/admin/shop/products/:id/stock`, `/admin/shop/products/:id/routing`, `/admin/shop/products/:id/routing/adopt`, `/admin/shop/price-sync/:id/acknowledge`; artwork PUT.

---

### 5. Catalog

#### `/admin/catalog` — Catalog editor
- Example: `/admin/catalog`, `/admin/catalog?search=mlbb&state=published`, `/admin/catalog?game=<id>&section=catalog-pricing`, `?game=<id>&section=catalog-offers&returnProduct=<uuid>`
- Module and files: `routes/catalog-admin.tsx` → `catalog/admin.tsx` (`CatalogAdmin`, `Editor`, `Preview`, `History`).
  - Editors: `discovery-editor.tsx`, `hero-layout-editor.tsx`, `intake-editor.tsx`, `review-policy-editor.tsx`, `editor-parts.tsx` (`ServicesEditor`, `PackagesEditor`, `ReferencesEditor`, `FieldEditor`, `RuleEditor`, `OptionsEditor`, `ConditionEditor`, `DefaultEditor`, `PackageScopeEditor`), `fulfillment-editor.tsx`, `delivery-editor.tsx`, `delivery-request-editor.tsx`, `linked-choices-editor.tsx`, `pricing-editor.tsx`, `surcharge-editor.tsx`, `promotion-editor.tsx`, `faq-editor.tsx`, `metric-policy-editor.tsx`, `configuration-import.tsx`.
  - Previews: `dynamic-form.tsx` and `pricing-preview.tsx`. Artwork: `artwork/upload.tsx`.
- Access: admin
- Page: game catalog list, then the per-game draft editor
- States (list, no `game`):
  - Optional return link to the shop product (`returnProduct`, → `/admin/shop/:id?section=promotion`).
  - ListFilters "Filter catalogs": search "Search catalog name or slug"; "Catalog state": All / draft / published / paused / archived.
  - Status: "Loading catalog drafts…" / "Catalog unavailable. Retry loading drafts." with a retry action.
  - Game cards: name, state (Archived / Published / Unpublished), "Edit {game}". Empty: "No catalog drafts match these filters." Pagination on `after`.
  - Create fieldset "Create a game draft": "New game name", "New game slug" (help "Permanent lowercase URL slug; letters, numbers and hyphens."), with server validation errors.
- States (editor, `game=<id>`):
  - "Loading draft…" / error with "Retry draft". Eyebrow "Catalog editor · private draft". Published state (Archived / Published / Unpublished).
  - Status "Unsaved draft changes" / "Draft saved", with "Save or discard edits before leaving." / "Editing does not change published offerings."; "Save changes".
  - Action result group: "Changes saved." / "Catalog published."
  - Leave guard alert: "You have unsaved catalog edits." / "Wait for the current action to finish before leaving." with "Stay in editor" and "Discard edits and leave". The back action is disabled while busy or dirty.
  - Section nav "Catalog sections" (tabs on desktop, a "Catalog section" Select on narrow screens), via `?section=`:
    - `catalog-basics` "Game & ranks": "Game name", "Game description", Disclosure with `HeroLayoutEditor` (summary "Custom desktop and phone framing" / "Default artwork framing"; "Customize game artwork framing", "Desktop text placement", "Artwork could not load…"), ArtworkUpload plus "Image alternative text", `DiscoveryEditor` "Services on this game page" (per-service availability, "Draft service availability", "Service availability and public statistics", unavailable message help), `ReferencesEditor` "Reference catalogs" (ranks/options), and `MetricPolicyEditor` "Public statistics" (unsure: exact section placement of metric policy and discovery).
    - `catalog-offers` "Featured offers" (`PromotionEditor`):
      - Fields: "Offer type" (package / shop / account / news…), "Package", "Package variant", "Published account", "Offer title", "Offer description", "Priority (0–100, highest first)", "Starts at (UTC)", "Ends at (UTC)", "Purchase limit (optional)", stock options ("Show stock left from real inventory"), "Include this offer when the catalog is published", and Disclosure "Optional reviewed coupon" ("Coupon code", "Reviewed coupon version").
      - Validation: "Set an end time, a purchase limit, or both…", "An end time is required…", "Enter a whole number from 1 to 10,000, or leave it empty.", "Set an end time within the reviewed coupon's validity."
      - Saved selection: "Saved selection — choose again to replace".
    - `catalog-intake` "Seller intake": `IntakeEditor` "Account resale intake" ("Accept account submissions", "Intake form name", "Intake instructions", fields; Disclosure "Fields for the public account summary"; "These selections need correction.") and `ReviewPolicyEditor` "Verified-purchase review policy" ("Accept verified-purchase reviews", "Replace with approved review rules", "Review publication policy").
    - `catalog-services` "Boosting forms": `ServicesEditor` "Custom services and forms" with "Form fields" (FieldEditor, OptionsEditor, DefaultEditor "Default answer", ConditionEditor), `LinkedChoicesEditor` ("Relationship behavior": one parent per choice / shared optional parent; "Category to configure", "Find a child option", "Mapping coverage"; "All choices have a category."), "Combination rules" (RuleEditor), `FulfillmentEditor` "Fulfillment and staff sharing" ("Configure fulfillment", "Delivery mode", play-on-account / play-together keys, "Maximum game credential lifetime (hours)", legend "Fields shared with the assigned booster"), `DeliveryEditor` "Operational delivery rules" (forecast mode, IANA "Operating time zone", operating windows with Weekday and Opens/Closes HH:mm, queue minutes) and `DeliveryRequestEditor` "Requested delivery timing".
    - `catalog-pricing` "Price estimation": `PricingEditor` "Price estimates" (evaluator, base price, currency, min/max estimate, rank/units fields, quantity field, price operations and conditions) with Disclosure "Saved price examples" (example key, expected total and outcome); `SurchargeEditor` "Base-price surcharges" (percentage, count-selected).
    - `catalog-packages` "Packages": `PackagesEditor` "Fixed packages" (per-package variants "Variant n", artwork, `PackageScopeEditor`).
    - `catalog-faq` "FAQ": `FAQEditor` "Frequently asked questions" (Question / Answer).
    - `catalog-publish` "Review & publish":
      - Check "I verified the actual rank/option data, availability, prices and customer promises, including any win-rate terms."
      - Preview ("Saved draft preview"): "Publication checks passed." or an issues list; "Preview service" Select, "Preview collection stage" (Estimate / Order submission / After payment), live `DynamicForm` against validate-preview, and "Package preview".
      - "Publish catalog" is disabled when dirty, archived, unreviewed, without a preview, on a revision mismatch, or with preview issues.
      - Note: "If publishing needs confirmation, a dialog opens here…".
      - "View release history" (`History` "Published history" with paged Disclosures).
      - Disclosure "Ordering, archive and unpublished-draft controls" (summary "Archived game" / "Ordering paused"): "Pause ordering" / "Resume ordering", "Archive game" / "Restore as paused", check "Delete this unpublished draft permanently" plus "Delete unpublished draft"; "Discard unsaved edits".
  - `ConfigurationImport` (Disclosure "Import or export a prepared configuration"): errors "This is not valid JSON…", "Use a configuration smaller than 256 KB.", "Use a prepared configuration with game_slug, base_revision and configuration…", "The game name does not match this draft…", "The source draft revision is outdated…", "This configuration is too complex…"; success "Configuration loaded into the unsaved draft…".
  - Validation: `Issues` list. `focusValidationTarget` moves focus to the first invalid field across sections.
  - Editor lock below 768 px.
- Dialogs/drawers/disclosures: Disclosures (hero framing, optional coupon, public summary fields, saved price examples, import/export, ordering controls, history entries); leave alert; ActionVerificationDialog "Confirm it's you" on publish, pause, archive and delete.
- 3D: none
- API: GET `/api/v1/admin/catalog/games?search=&state=&after=`, `/admin/catalog/games/:id`, `/admin/catalog/games/:id/preview`, `/admin/catalog/games/:id/history?before=`; POST `/api/v1/admin/catalog/games` (create), `/admin/catalog/games/:id/{save|publish|pause|resume|archive|restore}`, `/admin/catalog/games/:id/delete`, `/admin/catalog/games/:id/validate-preview` (DynamicForm preview, unsure: POST); artwork PUT `/api/v1/admin/artwork/:id/bytes`.

---

### 6. Coupons

#### `/admin/coupons` — Coupon policies
- Example: `/admin/coupons`
- Module and files: `routes/coupon-admin.tsx` → `catalog/coupons.tsx` `Coupons` (with `CSV` fields), `catalog/coupon-validation.ts`
- Access: admin
- Page: "Coupon policies" (list plus an inline editor)
- States:
  - Intro "One code per order. Checks are provisional until a payable order…"; "Refresh coupon list"; notice `role=status` (e.g. "Current saved coupon loaded."); "Loading coupons…".
  - Newer revision panel "Newer coupon revision" ("Saved revision N: … Enabled/Disabled…") with "Discard local changes and load current coupon"; "Check current coupon revision"; draft-base note "Your draft is based on the latest saved revision."
  - Leave alert: "Leave this page and discard unsaved coupon changes?" with "Discard and leave" and "Keep editing".
  - Fieldset "Manage coupons" (disabled when busy or dirty): "New coupon", per row "Edit {CODE}" · Enabled/Disabled · revision; "More coupons" pagination.
  - Editor "Create coupon" or "Edit {code}", fieldset "Coupon definition":
    - "Coupon code" (create only), "Coupon name", "Enable coupon", "Discount kind" (Percentage / Fixed minor-unit amount), "Discount value", "Coupon currency", "Starts at", "Ends at", "Minimum subtotal in minor units", "Maximum discount in minor units".
    - "Global usage limit", "Per-customer usage limit", "Eligible game slugs" / "Eligible service keys" / "Eligible package keys" (CSV), "Boosting category", "Account resale category (platform funded)" (resale notes).
    - "Save coupon", "Discard changes / close".
  - Validation (field: message):
    - `code` "Use 3–40 uppercase letters, digits, underscores or hyphens…"
    - `name` "Enter a coupon name of 1–120 characters."
    - `kind` "Choose the discount kind."
    - `value` "Enter a positive whole amount, or a percentage above 0 and no more than 100."
    - `currency` "Choose the pricing currency."
    - `minimum_subtotal`, `maximum_discount`
    - `starts_at` "…from 2020 onward, including its timezone."
    - `ends_at` "Enter an end date after the start date…"
    - usage limits "Enter a whole number from 0 (unlimited) to 1,000,000."
    - eligibility "Use up to 40 unique supported eligibility keys."
    - `categories` "Choose at least one category."
    - `games` "Choose game slugs when limiting services or packages."
  - "Coupon revision history" (disabled when dirty) with Disclosures "Revision N" and pagination by `before`.
  - Editor lock below 768 px.
- Dialogs/drawers/disclosures: revision Disclosures; leave alert; recent-verification dialog on save.
- 3D: none
- API: GET `/api/v1/admin/catalog/coupons`, `/admin/catalog/coupons?after=`, `/admin/catalog/coupons/:id/history?before=`; POST `/api/v1/admin/catalog/coupons` (create), `/admin/catalog/coupons/:id/save`

---

### 7. Discounts

#### `/admin/discounts` — Discounts (rules list and seller-request queue)
- Example: `/admin/discounts`, `?tab=scheduled&category=shop`, `?tab=requests&status=paused`, `?tab=requests&after=…`
- Module and files: `routes/discounts-admin.tsx` → `discounts/admin-list.tsx` (`DiscountsList`, `Rules`, `NewDiscountLink`); `discounts/seller-requests.tsx` `SellerRequestQueue`; `discounts/request-count.ts`; `discounts/admin-model.ts`
- Access: admin
- Page: "Automatic offers and seller requests." with a header action "New discount" (→ `/admin/discounts/new`)
- States:
  - View nav "Discount views": "Discounts" and "Seller requests" (with a count badge "{label}, N waiting"). `status` remembers the rules tab while on requests.
  - Rules tab (`tab` = active default, scheduled, paused, ended, draft "Drafts", archived):
    - ListFilters "Filter discounts": Status (tab) and Category (boost "Boost services" / shop / accounts).
    - DataTable "Discount rules" columns: Discount (name), Applies to, Reduction, Schedule, Status badge (Draft / Paused / Ended / Archived / Scheduled / "Ended automatically" / Active), Edited.
    - Row link → `/admin/discounts/:id`; row action "Duplicate" (→ `new?duplicate=`).
    - Loading, error with retry. Empty title per tab (`empty(tab)`) with "Create one to lower prices for one item, a category or everything."
    - Pagination "Discount pages".
  - Requests tab (`SellerRequestQueue`):
    - Error "Seller requests didn't load." with retry; `Skeleton` "Loading seller requests…".
    - Empty "No seller requests waiting".
    - Table "Seller discount requests": Listing ("{game} · Seller consignment"), Requested %, Buyer price, Seller payout, Review deadline ("Expires within an hour" urgency, or the badge "On hold · buyer reservation").
    - Rows link to `/admin/discounts/requests/:id`. Pagination "Seller requests pages".
- Dialogs/drawers/disclosures: the ListFilters modal.
- 3D: none
- API: GET `/api/v1/admin/discounts?tab=&category=&after=`, `/admin/seller-discounts?state=pending&after=` (also the request count)

#### `/admin/discounts/new` — New discount
- Example: `/admin/discounts/new`, `?duplicate=<id>`, `?kind=shop_product&ref=<uuid>` (also `package` and `boost_service` refs)
- Module and files: `routes/discounts-admin-new.tsx` → `discounts/record.tsx` (`NewDiscount`, `NewEditor`, `DuplicateLoader`, `ItemLoader`); `discounts/editor.tsx` `DiscountEditor`; `preview.tsx` `PreviewPanel`; `target-picker.tsx` `TargetPicker`
- Access: admin. The owner can go up to 90%.
- Page: discount editor for a new rule
- States:
  - `duplicate=`: `Skeleton` "Loading discount…" / an error alert, then the editor prefilled (start "now", no end).
  - `kind`+`ref`: `Skeleton` "Loading item…", then the editor prefilled with that item (title from the effective price).
  - Back link: "Discounts", or the return origin (`discountReturn` state, e.g. a shop product).
  - Editor "Discount":
    - "Name", then `PercentField` with help "1–50%. Above 50% needs the owner." (owner: "1–90%.").
    - `Choices` "Applies to": items "Specific items" / category "A category" / all "Everything".
    - Specific items: `TargetPicker` "Items" (item type select, "Search {kind}", "No matching {kind}.", results list, chosen chips "Remove {title}", load error "Try again").
    - Category: "Category" choice plus a games picker ("Loading games…", "Games didn't load. Try again").
    - Disclosure "Exclude items (optional)" with a `TargetPicker` "Exclude items" and the note "Excluded items may still receive another discount."
    - Disclosure "Change schedule" (summary "Starts now / Starts later / Already started · Ends on a date / No end date"): "Starts" (Now / Later) with "Start date and time"; "Ends" with "End date and time", "An end date within 30 days is recommended.", "Show the end date to customers" ("Shown on product details.").
  - `PreviewPanel` "Price preview":
    - idle: "Complete the discount details to preview prices." / blocked: "Choose the discount and its items to preview prices." / error with "Try again" / loading "Updating preview…".
    - ready: "The best available price applies. Discounts do not combine."; overlaps "Also covered by N offers" (scheduled marked); "This discount does not lower any price right now."; table "Affected items" (Item / Regular price / Customer price / Result); floor labels "Limited by supplier cost" / "Limited by purchase cost" / "Minimum payable amount"; excluded labels "Seller account" / "Excluded" / "Item unavailable"; "Showing N of M (the preview covers the first items only)" with "Show more".
  - Validation summary (`ValidationSummary`):
    - `name` "Enter a name."
    - percent "Enter a whole number from 1 to {50|90}." and "Discounts above 50% need the owner. Enter 50 or less."
    - "Choose what this discount applies to."
    - `category` "Choose a category."
    - `items` "Choose at least one item."
    - `starts_at` "Choose a start time."
    - `ends_at` "Choose an end date." / "Choose an end in the future." / "Choose an end after the start."
    - Server: "Prices changed while you were editing. Check the preview and try again."
  - Actions: primary "Start discount" / "Schedule discount" (busy "Saving…" / "Checking prices…"), "Save draft", "Cancel". Note "New purchases use these prices. Existing orders keep their…".
  - Success: navigates to the new record (`/admin/discounts/:id`), e.g. with "Draft saved."
  - Editor lock below 768 px; RecordDraftBoundary "Leaving discards your unsaved discount changes."
- Dialogs/drawers/disclosures: Disclosures "Exclude items (optional)", "Change schedule"; RecordDraftBoundary; recent-verification dialog on create.
- 3D: none
- API: GET `/api/v1/admin/discounts/:id` (duplicate), `/admin/discounts/effective?kind=&ref=`, `/admin/discounts/targets?…`, `/admin/catalog/games?after=`; POST `/api/v1/admin/discounts/preview`, `/admin/discounts` (create), then `/admin/discounts/:id/activate` when starting (unsure: whether create-and-start is a second call; the copy "Changes saved, but the discount didn't start" implies it can be).

#### `/admin/discounts/:id` — Discount record
- Example: `/admin/discounts/<uuid>`
- Module and files: `routes/discounts-admin-record.tsx` → `discounts/record.tsx` `DiscountRecord`, `RecordActions`; `editor.tsx`; `preview.tsx`; `confirmation.tsx` `DiscountConfirmation`; `activity.tsx` `Activity`
- Access: admin (owner for >50%)
- Page: one discount rule, editable, with lifecycle actions
- States:
  - `Skeleton` "Loading discount…"; error alert "This discount no longer exists." (404) or "This discount didn't load." with retry.
  - Header: back link, name, `StatusBadge` (Draft / Paused / Ended / Archived / Scheduled / Ended automatically / Active), `OfferTag` "{n}% off" plus detail, "Revision N · Edited by …", and a status message `role=status`.
  - `RecordActions` "Discount status actions", available by status/phase:
    - active+live: Pause, End now
    - active+scheduled: Start now, Pause
    - active+expired: Archive
    - paused: Resume, End now
    - draft/ended: Archive
    - archived: none
  - Action busy labels "Checking prices…" / "Please wait…". "Duplicate" link. "Save or cancel your edits before changing the status." when dirty.
  - Action success messages: "Discount started.", "Discount paused.", "Discount resumed.", "Discount ended.", "Discount archived."
  - Conflict: "This discount changed since you opened it. Review the latest version." with "Load latest".
  - `DiscountEditor` (same states as New), with the primary button "Save changes". Editor conflict panel: "This discount changed since you opened it… Your changes stay here until you load it." with "Load latest". The mixed result "Changes saved, but the discount didn't start. …" is also possible.
  - `Activity` Disclosure "Activity": revision entries ("Created and started", field-change lists such as "Excluded items", "Chosen items changed", "End date shown to customers"), system entries "Started automatically" / "Ended automatically", actor "Staff member" fallback, pagination by `before`.
  - Editor lock below 768 px (EditorLock around RecordActions and the editor).
- Dialogs/drawers/disclosures: `DiscountConfirmation` (`ui/primitives/dialog` Dialog) "End {name} now?" ("This discount stops applying to new purchases…", with "End now" and "Keep it running"; an in-dialog conflict alert "…Close this dialog and load the latest version."); Disclosures "Exclude items (optional)", "Change schedule", "Activity"; RecordDraftBoundary; recent-verification dialog.
- 3D: none
- API: GET `/api/v1/admin/discounts/:id`, `/admin/discounts/:id/history?before=`, `/admin/discounts/targets?…`, `/admin/catalog/games?after=`; POST `/api/v1/admin/discounts/preview`, `/admin/discounts/:id/save`, `/admin/discounts/:id/{activate|pause|resume|end|archive}`

#### `/admin/discounts/requests/:id` — Seller discount request review
- Example: `/admin/discounts/requests/<uuid>`
- Module and files: `routes/discounts-admin-request.tsx` → `discounts/seller-requests.tsx` `SellerRequestReview`
- Access: admin
- Page: "Seller discount request" record (not editor-locked on narrow screens)
- States:
  - `Skeleton` "Loading seller request…"; error "This request didn't load." with retry. Back link → `/admin/discounts?tab=requests…`.
  - Header: eyebrow "Seller discount request", title (or "Seller account"), status badge (pending "Waiting for review", on_hold "On hold", approved/live "Approved", rejected "Not approved", withdrawn "Withdrawn", removed "Removed by the seller", ended "Ended", expired "Expired", other "Closed"), and a link to the account listing (`/admin/accounts/:listing_id?section=details`).
  - "Price change": table "Original agreement and proposed amounts" (Original agreement / Current / If approved / Change from original). Rows: buyer total ("Listing price + 5% buyer commission"), seller commission, payout ("After 10% seller commission").
  - Disclosure "Seller consent".
  - "Buyer preview": card ("Includes 5% buyer commission"), listing status "Reserved by a buyer" / "Published · not reserved" / ….
  - Open decision "Decision": "Approve discount" (described by the reserved note when on hold or reserved; reserved disables or explains, unsure which), "Reject", then the reason field "Reason for the seller" ("Shown to the seller. 10–300 characters."; errors "Add a reason for the seller." / "Use 300 characters or fewer."), "Reject request", and the note "Approval updates the listing price…".
  - Success messages: "Discount approved. The listing price is updated." / "Request rejected. The seller sees your reason."
  - Conflict: "This request changed since you opened it. It may have been reserved, sold or withdrawn." with "Reload request".
  - Closed decision "Decision": "Not approved on {date}." / "Approved on {date}. The seller payout follows the discounted sale…" / "This request is closed. No action is needed.", plus "Reason for the seller: "…"" when one exists.
- Dialogs/drawers/disclosures: Disclosure "Seller consent"; recent-verification dialog on approve and reject.
- 3D: none
- API: GET `/api/v1/admin/seller-discounts/:id`; POST `/api/v1/admin/seller-discounts/:id/{approve|reject}`

---

---

## 14. Counts and open questions

### 14.1 Route counts

| App | Route entries in the route file | Page routes a reviewer visits | Notes |
|---|---|---|---|
| Storefront | 62 | 42, of which 2 are redirect-only (`/games/:slug/services/:service` and `/accounts/:id`) | The other entries are 4 resources (sitemaps, robots), the 15 path-mode copies of the `booster/...` routes and the `*` 404. |
| Admin | 45 | 44 | Plus the `*` 404. |
| Booster | 16 | 15, of which 1 is redirect or unavailable only (`/support/:id`) | Plus the `*` 404. |

Pages with a live 3D scene: 6 routes, all in the storefront (`/`, `/games/:slug`, `/games/:slug/boosting/:service`, `/games/:slug/packages/:pack`, `/games/:slug/shop/:id`, `/orders/:id/:section?`), with 7 stage placements. The home page has two (hero and story), and the configurator has the Goal stage and the Details strip.

### 14.2 State counts

These are approximate. The authors of each section counted them by hand, and enumerated status values were counted once each.

| Section | Apps | States |
|---|---|---|
| 5. Identity, sign-in, account views, global UI | all | 175 |
| 6. Home, games, shell, hub, boosting list, reviews | storefront | 73 |
| 7. Configurator and packages | storefront | 112 |
| 8. Shop, accounts, news, policies, info, resources | storefront | 214 |
| 9. Lists, wallet, favorites, availability, messages, activity, privacy | storefront 8 routes, admin 5, booster 1 | 125 |
| 10. Order record | storefront and admin | about 240 |
| 11. Booster app, admin earnings detail, admin calendar | booster 8 routes, admin 2 | 214 |
| 12. Admin part 1 | admin | 420 |
| 13. Admin part 2, customer reviews and selling | admin 16 routes, storefront 5 | 512 |
| **Total** | | **about 2,085** |

Split by app, roughly:

- **Storefront:** about 700. This is sections 6–8, the customer half of 9 and 10, the customer pages in 13, and the customer share of 5.
- **Admin:** about 1,150. This is sections 12 and 13, plus the admin halves of 9, 10 and 11.
- **Booster:** about 230. This is section 11, plus the booster parts of 5 and 9.

These splits are estimates from the per-section counts, not a separate tally.

### 14.3 Open questions and possible dead code

Reviewers should know these before they start. Each is also marked "(unsure: …)" in its section.

**3D and motion**

1. **"Pause scene" may be unreachable.** The Stage shows Pause/Play only when the host reports `ambient`, and no scene module declares it. The WCAG 2.2.2 control may never appear.
2. **"Skip animation"** probably appears only inside order-page moments, not on the configurator or package stages.
3. **The home story** runs live only on the Full tier at 1024 px or wider. Light shows the same keyframe posters as Static.
4. **The configurator and package stages** build no scene for non-MLBB games, so those games show only the CSS poster.

**Routing and errors**

5. **`/games/:slug` error boundaries.** When the game load fails, the shell's `GameUnavailable` is expected to show rather than the page's `GameContentError`, because both loaders read the same data. React Router's precedence was not tested.
6. **Routes with no route error boundary.** `/games`, `/accounts` and `/accounts/:id` have none, so their errors fall through to the root `ErrorPage` (404, 401, 403, 429, 503, 500 and offline variants).
7. **The package page has no "boosting off" 404**, unlike the configurator. A package of a game with boosting turned off appears to render as "Currently unavailable."
8. **`/admin/account` and `/booster/account`** have no route, though the code accepts them as return paths, so they would 404. On the booster portal, the "Booster portal" branch in `portal.tsx` and the `booster-start` block in `identity.tsx` look unreachable, because `/booster` goes to `booster-home.tsx`.
9. **The `/availability/unsubscribe` token is in the URL hash.** The server render probably shows the "expired or already used" text until hydration reads it.
10. **No order page has a separate 404 or forbidden screen.** Both show "Order access changed". An admin order load error shows only an error notice, with no retry.

**Features expected but not present**

11. **No cookie or consent banner, and no site search,** in the storefront or booster app. The admin app has only a module finder.
12. **No floating activity launcher.** `account/activity.tsx` fills the header's wallet chip, bell and avatar slots.
13. **No visible toast ever appears.** `toast()` is never called in production code; only the screen-reader `announce()` is used.
14. **No deleted-account or suspended-account screen,** although `deleted` and `suspended` exist in the user schema. There is no invitation-acceptance route either; staff are added by email and then sign in normally.
15. **The home page** no longer renders the five-panel service explorer (`home/service-artwork.tsx` is not imported); the hero's service list replaces it. There is no reviews carousel: three static cards show, and only when at least three reviews are published. The home h1 is hard-coded, and some site-content fields (`headline`, `description`, `show_*`, `featured`) are not rendered.
16. **The order page has no hosted crypto invoice.** Payment there is wallet-only. `PreparationDialog` ("Preparing your secure checkout.") appears only in the wallet top-up flow. Partial payment shows only as `funds_detected` in the admin Payment fact.

**Components that look unused, or render elsewhere than expected**

17. **Not imported outside tests:**
    - `resale/filter-panel.tsx`
    - `payments/deposit-instructions.tsx`
    - `payments/policy-routes.tsx`
    - `fulfillment/secrets.tsx`
    - `news/blocks.tsx` and `news/video-block.tsx`, which are editor-only. Public article video is `ArticleVideo` in `news/content.tsx`.
18. **Rendered on other pages than their folder suggests:**
    - `resale/offers.tsx` appears only on the selling workspace.
    - `resale/seller-settlement.tsx` and `resale/payout-queue.tsx` are under Finance › Seller earnings.
    - `payments/cases.tsx` and `refund-rows.tsx` are in the order workspace.
    - `reviews/form.tsx` is in the customer order workspace.
    - `shop/delivery-evidence.tsx` is in the admin order fulfillment section.
    - `admin/governance.tsx` is reached only through Overview `?view=audit`.
    - `admin/directory-filters.tsx` is used by Media and Alerts.

**Raw values and server-supplied text**

19. **Raw server state strings reach the screen** with underscores replaced:
    - shop delivery facts
    - booking session headings (customer, admin and booster)
    - the admin "Transfer: <state>" line
20. **Some text comes only from the server,** so the frontend does not contain it: required-field messages, favorite errors and sign-in errors on the purchase flows, and the full list of booking states.

**Not checked**

21. **Details the authors could not confirm,** each marked "(unsure)" in its section:
    - the Finance leave-prompt button labels
    - the wallet activity-entry API path
    - the success wording after a spending-credit grant
    - the HTTP method of the catalog validate-preview call
    - the supplier-library query keys
    - whether saving (as opposed to publishing) an account listing needs recent verification
    - whether customers ever get the chat-form Cancel option
    - the API paths for the terms document, image uploads and customer refund history
22. **How the page behaves when the fixture API diverges.** The API lists in each block come from reading the client code. They should be checked against the fixture API before review; any endpoint the fixtures lack will show as an error state rather than real content.
