# PLAYORA review fixture API

A local stand-in for the PLAYORA backend, for the 15 November 2026 design review. It serves every path in `frontend/contracts/openapi.json` so all three apps (storefront, admin, booster) render with content. It never talks to production or any outside service.

- Port **8100**, bound to 127.0.0.1. Plain Node, no dependencies beyond what `frontend/node_modules` already has (the `qr` package, for the authenticator QR code).
- Fixture data only. Nothing here is a real customer, payment, address or account.

## Start

```sh
cd docs/redesign/review-2026-11-15/env/mock-api
nohup node server.mjs > mock-api.log 2>&1 &
```

Health check: `curl http://127.0.0.1:8100/healthz`. The running instance's PID and start time are under "Current instance" below. Restarting it clears every browser's sign-in, scenario and changes.

Point each app at it with the production server (build first with `npm --prefix frontend run build`):

```sh
cd frontend
FRONTEND_APP=storefront API_ORIGIN=http://127.0.0.1:8100 PROXY_SHARED_KEY=local-preview-proxy-key-for-fixture-only-0001 PORT=<port> NODE_ENV=production node server.mjs
FRONTEND_APP=admin      API_ORIGIN=http://127.0.0.1:8100 PROXY_SHARED_KEY=local-preview-proxy-key-for-fixture-only-0001 PORT=<port> NODE_ENV=production node server.mjs
FRONTEND_APP=booster    API_ORIGIN=http://127.0.0.1:8100 PROXY_SHARED_KEY=local-preview-proxy-key-for-fixture-only-0001 PORT=<port> NODE_ENV=production node server.mjs
```

`PROXY_SHARED_KEY` must be 32+ characters, otherwise the frontend answers every `/api` call with 503. Leave `ADMIN_PUBLIC_ORIGIN`, `BOOSTER_PUBLIC_ORIGIN` and `PUBLIC_ORIGIN` unset (path mode). `NODE_ENV=production` does not trigger the strict startup checks; only `APP_ENV=staging|production` does, so leave `APP_ENV` unset.

In path mode:

- **Admin** pages live under `/admin/...` (for example `http://unslop.localhost:5392/admin`). The admin server answers 404 at `/`.
- **Booster** pages must be opened under `/booster/...` (for example `/booster/orders`). The booster app also matches `/orders`, but there it signs in to the *customer* portal, because the portal is taken from the path.
- **Storefront** pages are at their normal paths.

## Per-reviewer isolation

All state (signed-in identity per portal, scenario, every change you make) belongs to one browser, keyed by an HttpOnly cookie `playora_review` that the mock sets on first contact. Nothing is global.

Cookies belong to a hostname, not a port. So that five reviewers sharing a machine or a browser profile don't share state, **each reviewer uses their own hostname**:

| Reviewer | Hostname |
|---|---|
| unslop | `unslop.localhost` |
| taste | `taste.localhost` |
| uxpro | `uxpro.localhost` |
| impeccable | `impeccable.localhost` |
| threejs | `threejs.localhost` |

For example `http://unslop.localhost:5391/`, `http://unslop.localhost:5392/admin`, `http://unslop.localhost:5393/booster`. Chrome, Firefox and Playwright resolve `*.localhost` to 127.0.0.1 without any hosts-file change. The frontend server accepts any Host header in path mode (it only checks hosts when the portal-origin variables are set), so this needs no product change.

All three apps on one hostname share that reviewer's cookie. Customer, admin and booster sign-ins stay separate inside it, as on the real site. Verified 15 November: signing in on `unslop.localhost` left `taste.localhost` signed out, and a scenario set on one did not affect the other.

A fresh browser is signed out. As with the real API, an anonymous `GET /api/v1/auth/portals/{portal}/session` returns 200 with `"user": null`, not a 401. Private endpoints answer 401 `sign_in_required` while signed out.

## Accounts

Sign in through the app's real sign-in pages. Email codes and authenticator codes are always **`000000`**.

| Who | Portal | Sign in at | Email | Notes |
|---|---|---|---|---|
| Maya Lestari | customer | `/login` | `maya@playora.test` | Rich history: 16 orders, wallet, chats, sales, reviews |
| New customer | customer | `/login` | `new@playora.test` | No orders, empty wallet, nothing anywhere |
| *any other email* | customer | `/login` | e.g. `someone@example.test` | Signs in as another brand-new customer. Tick the terms box. |
| Arash Karimi | admin (owner) | `/admin/login` | `owner@playora.test` | Owner role; authenticator step uses `000000` |
| Leila Navabi | admin (administrator) | `/admin/login` | `admin@playora.test` | Administrator role |
| Kairo Santos | booster | `/booster/login` | `kairo@playora.test` | Four assigned orders, earnings, wallet |

Any other email on the admin or booster sign-in gets the real "Staff access is not available for this email" refusal (`staff_access_required`). A wrong code gets `invalid_verification`. Staff accounts need the authenticator step after the email code, as on the real site. A recovery code is any 10 letters or digits.

Shortcut that skips the UI, for setting up a state quickly: `/api/v1/__review/signin?as=maya|new|owner|admin|booster`. Sign out of everything with `/api/v1/__review/signout`.

## Scenarios

Open these URLs **through the app's own origin and your hostname**, so the cookie lands on the right host. For example: `http://unslop.localhost:5391/api/v1/__review/scenario?name=empty`. Each one applies only to that browser.

| URL | Effect |
|---|---|
| `/api/v1/__review/scenario?name=rich` | Default: full data |
| `/api/v1/__review/scenario?name=empty` | Every list, dashboard and wallet empty (sign-in still works) |
| `/api/v1/__review/scenario?name=slow&ms=3000` | Adds `ms` (0–15000, default 3000) plus up to 1 s of random latency to every API call |
| `/api/v1/__review/scenario?name=error` | Every data endpoint returns 503 `unavailable`; sign-in keeps working |
| `/api/v1/__review/scenario?name=error&endpoint=/orders&status=500` | Only paths containing `/orders` fail, with 500 |
| `/api/v1/__review/scenario?name=notfound` | Every record endpoint (anything with an ID or slug) returns 404 |
| `/api/v1/__review/scenario?name=slow,empty` | Scenarios combine with commas |
| `/api/v1/__review/reset` | Signs out of every portal, clears the scenario and restores all data |
| `/api/v1/__review/state` | Shows this browser's sign-ins and scenario |

Unknown IDs always return 404, whatever the scenario. For example `/orders/does-not-exist`, `/games/mobile-legends/news/no-such-article`, `/games/unknown-game`.

**Limit:** pages render on the server with anonymous, cookie-less API reads (the catalog, game pages, shop, news and policies). Those first renders always use the rich data and can't see your scenario. The scenario applies to every browser-side request: everything signed in, plus the client-side refreshes and retries on public pages.

## What is in the data

- **Games:** Mobile Legends is live with Boosting, Accounts, Shop and News all active. Dota 2, League of Legends, VALORANT, Wild Rift and World of Warcraft are published with every service off. MLBB uses the full catalog fixture: custom rank boost, four fixed packages, FAQs, intake and review policy.
- **Orders (Maya):** every state (submitted, needs information, quoted, awaiting payment, queued, in progress, on hold, completed, rejected, cancelled, expired) across all four kinds (custom boost, package, shop, account purchase). Each comes with quote and contract, events, cases, refunds, fulfilment and shop delivery where they apply. Order `...0002` has an issued quote to accept. Order `...0004` is the active boost with progress, sessions and chat. Admins also see 8 orders from other customers.
- **Wallet:** cash, spending credit and a held withdrawal; a ledger with top-ups, purchases, a grant, a refund and a hold; withdrawals and top-ups.
- **Messages:** six conversations (order, pre-sales, submission), with a booster proof message, an open secure in-chat form (Zone ID, password) and an answered handover form.
- **Also:** notifications; seller submissions in all seven states; purchase reviews (published, pending, hidden); favourites; sessions. Five public account listings, 12 shop products, 4 news articles with images, lists, a table and a quote, 6 public reviews, featured offers, wanted accounts, site and game figures, home content, FAQ, the full legal text in 8 policy sections, and the payment policy.
- **Admin:** customers, boosters and staff, orders, conversations, submissions, reviews, suppliers with libraries, jobs, finance and more. Booster: four work items (one play-together), earnings in offered, accepted and released states, calendar and wallet.
- **Artwork:** only images already in `frontend/public`. Account gallery and artwork endpoints serve those files.

Where nothing is curated, the response is generated from the contract schema. The values have plausible, page-aware vocabularies and are deterministic per URL. All amounts come from the mock; the UI hard-codes none.

## Changes you make

POST/PUT/PATCH/DELETE calls are accepted and kept in your browser's memory until reset or restart. Required fields from the contract are checked first, so you can see form errors: a missing field returns 422 with `issues`, in the API's own error shape. Flows that visibly progress:

- **Placing orders:** package or custom orders via "Review order" → "Continue to payment" (Maya's new order lands at `/orders/...0040`). Account reserve and shop reserve also create awaiting-payment orders.
- **Wallet payment:** "Pay USD …" moves the order to In queue, debits cash and credit, and adds a ledger entry and receipt.
- **Order actions:** accepting a quote moves the order to Awaiting payment; decline and cancel move it to Cancelled.
- **Chat:** messages appear in the thread, mark-as-read works, and in-chat form replies require the form's required fields and post a "Form answered" message.
- **Top-ups and withdrawals:** a withdrawal request appears as requested. A top-up stays awaiting payment.

**Payment never pretends a provider succeeded.** A top-up is never credited. Crypto checkout returns in-page "native" instructions with the obviously fake address `FIXTURE-DO-NOT-PAY-0000000000000000`, the memo `FIXTURE ONLY - NO REAL PAYMENT` and a QR code that encodes the same words. The frontend only follows `https://nowpayments.io/payment/?iid=…` links, so a hosted-checkout redirect to a localhost page is impossible without a product change. Every `checkout_url` is therefore empty. A labelled fixture page still exists at `/api/v1/__review/checkout` for anything that wants a link.

Other mutations return a contract-shaped success and are logged; they don't change what lists show.

## Unknown endpoints

Paths that aren't in the contract return 404 and are appended to `unknown-endpoints.log` in this folder. One known gap: the account availability-alert form (on `/accounts` and game account pages) calls `GET /api/v1/games`. That path is not in the contract and the real backend has no route for it either, so it 404s here as it would in production. This is a product bug, not a fixture gap.

## Known limits

- `/sitemap.xml` returns 503 unless the storefront server is started with `PUBLIC_SITE_ORIGIN` (frontend configuration, not the mock).
- SSE streams (`.../stream`) stay open and send only keep-alives, so new messages show up on refresh or after you send one, not live.
- Uploads are accepted but store nothing. Media and video reads return a repository image.
- Generated (non-curated) admin screens are structurally correct but less coherent than the curated ones: finance queues, reports, audit, catalog history, media and similar.

## Files

- `server.mjs`: HTTP server, contract routing, per-browser state, scenarios, validation.
- `gen.mjs`: contract-driven data generator.
- `world.mjs`: accounts, sign-in, catalog and public content handlers.
- `private.mjs`: customer data and handlers (orders, wallet, chat, sales, reviews).
- `staff.mjs`: admin and booster data and handlers.
- `data/`: copied fixtures (MLBB catalog, placeholder games, shop and account samples, legal release, payment policy).

## Current instance

- PID **66046**, started 15 November 2026 02:05 (Asia/Tehran), with:
  `cd /Users/arshia/Projects/sites/boosting/docs/redesign/review-2026-11-15/env/mock-api && nohup node server.mjs > mock-api.log 2>&1 &`
- Stop: `kill 66046` (or `kill $(lsof -nP -t -iTCP:8100 -sTCP:LISTEN)`).
- Log: `mock-api.log` in this folder.

## Verification (15 November 2026)

Against the production build (`build.log` EXIT 0), with temporary servers on 5391/5392/5393 (since stopped), headless Chromium:

- 153 route visits across public, Maya, new customer, owner, administrator, booster and signed-out portals: 146 rendered with content, with no failed data call, console error, contract-validation failure or error page. The other 7 are expected: 4 accounts pages log the `GET /api/v1/games` 404 described above; `/sitemap.xml` needs `PUBLIC_SITE_ORIGIN`; and two intentional unknown-ID 404s.
- A second pass of 177 deeper visits: every order section for 8 customer orders, admin order sections, all 10 finance views, every submission, conversation, earning, listing, article and shop editor, and booster order sections. 176 passed; the one failure is the intentional 404 for `/games/mobile-legends/services/rank-boost` (the legacy key is `rank_boost`, which 301s correctly).
- Real-UI sign-in passed for customer, new customer, owner, administrator and booster (email code plus authenticator step).
- Scenarios `empty`, `error`, `error&endpoint`, `slow`, `notfound` and `reset` behave as described, and per-hostname isolation holds.
- Package order → wallet payment and chat send were checked end to end. Form validation returns field issues.
