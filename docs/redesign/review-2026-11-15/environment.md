# Review environment, 15 November 2026

Shared by all five reviewers and, later, the implementers. Set up by the parent session. Do not stop, restart or rebuild anything listed here; ask the parent.

## 1. Rules that still hold

Design, layout, copy, motion, 3D and visual identity are completely open. Earlier design rules (`CLAUDE.md`, `AGENTS.md`, `DESIGN.md`, `docs/redesign/**`) and earlier owner design decisions are history, not constraints. These still hold:

- No commits, pushes, deployments or live tests.
- No backend, database schema or API changes. If a design needs data the API does not provide, write it as a separate "needs backend" item.
- Don't break purchase, payment, wallet, refund, authentication or privacy behaviour. Prices, totals, order states and anything involving money or order status always come from real application data, never hard-coded text.
- Accessibility is a quality requirement: keyboard use, visible focus, contrast, screen-reader names, honouring the device's reduced-motion setting.
- Preserve other people's work: don't delete untracked files, earlier experiments or evidence. Move nothing out of the repository.
- Reviewers are read-only: no product code changes. Write only inside your own folder under `docs/redesign/review-2026-11-15/`.

If one of these blocks a better design, say so in your findings; the parent takes it to the owner. Don't work around it.

## 2. What is being reviewed

- Source: `main` at `427ba50f` ("Release-readiness review: ship 3D in one build and fix regressions"), clean tree apart from untracked `docs/redesign/prompts/` and this folder.
- Production build of all three apps, made with `npm --prefix frontend run build` on 15 November 2026: exit 0, every budget printed within limits, "admin bundle: no scene code", "booster bundle: no scene code". Log: `env/build.log`.
- Served by `frontend/server.mjs` with `NODE_ENV=production` (real CSP and headers), against a local fixture API. Never production.

## 3. Your URLs

Each reviewer has its own hostname. Cookies are host-scoped, so your sign-ins, scenarios and anything you submit stay separate from the other reviewers'. Always use your own hostname; never `localhost` or `127.0.0.1`.

| Reviewer | Hostname |
|---|---|
| unslop | `unslop.localhost` |
| design-taste-frontend | `taste.localhost` |
| ui-ux-pro-max | `uxpro.localhost` |
| impeccable | `impeccable.localhost` |
| threejs | `threejs.localhost` |

| App | Port | Example (unslop) | Notes |
|---|---|---|---|
| Storefront | 5301 | `http://unslop.localhost:5301/` | Customer sign-in at `/login` |
| Admin | 5302 | `http://unslop.localhost:5302/admin/login` | All admin pages are under `/admin/...`; `/` on this port is a 404 |
| Booster | 5303 | `http://unslop.localhost:5303/booster/login` | All booster pages are under `/booster/...` (the portal is chosen by path; `/orders` here would be the customer portal) |

The three apps on one hostname share your cookie jar, but customer, admin and booster sign-ins are separate sessions.

Processes (do not stop them):
- Fixture API: 127.0.0.1:8100, PID 66046, `env/mock-api/` (see its `README.md`). Restarting it wipes every reviewer's state.
- Storefront 5301 and admin 5302: first started from `.claude/launch.json`; those preview processes exited, so the parent restarted both with `nohup` on 15 November (PIDs in `env/storefront-5301.pid` and `env/admin-5302.pid`, logs beside them). If a port stops answering, tell the parent; don't restart it yourself.
- Booster 5303: started by the parent with `nohup` (PID in `env/booster-5303.pid`, log `env/booster-5303.log`), because the app's limit of five preview servers per folder was reached by three servers left from another chat (ports 5221, 5231, 8095; not ours, left running).
- Do not call `preview_start` for these apps: the folder is at its server limit. Open the URLs with the built-in browser's `navigate` / `tabs_create` instead.

## 4. Accounts

All email codes and authenticator codes are `000000`. Staff go through the authenticator step.

| Who | Sign in at | Email |
|---|---|---|
| Rich customer (Maya Lestari): orders in all 11 states across all 4 kinds, wallet, ledger, 6 conversations, submissions in all 7 states | storefront `/login` | `maya@playora.test` |
| Brand-new customer, nothing yet | storefront `/login` | `new@playora.test` (or any other email; tick the terms box) |
| Owner | admin `/admin/login` | `owner@playora.test` |
| Administrator | admin `/admin/login` | `admin@playora.test` |
| Booster with active work | booster `/booster/login` | `kairo@playora.test` |

Review the real sign-in UI at least once per role. After that you may use the shortcut `/api/v1/__review/signin?as=maya|new|owner|admin|booster` (open it on the app port and hostname you want signed in).

## 5. States on demand

Open these through your own hostname and the app's port (they set a cookie for that hostname). Combine with commas.

- `/api/v1/__review/scenario?name=empty` lists and dashboards empty
- `/api/v1/__review/scenario?name=slow&ms=3000` adds latency so loading states show
- `/api/v1/__review/scenario?name=error` all data endpoints fail; `name=error&endpoint=/orders&status=500` for one endpoint
- `/api/v1/__review/scenario?name=notfound`, `name=rich` (default)
- `/api/v1/__review/reset` back to defaults and signed out; `/api/v1/__review/state` shows your current state
- Unknown IDs and slugs always return 404.

Limits of the fixture API (these are environment limits, not product defects; say so if you hit them):
- The server-side first render of public pages (catalog, game, shop, news, policies) reads the API without cookies, so it always uses full data. Scenarios apply to everything the browser fetches after that.
- Hosted crypto checkout: the frontend only accepts `https://nowpayments.io/payment/…` links, so the fixture returns in-page instructions with the fake address `FIXTURE-DO-NOT-PAY-0000000000000000`. No payment ever succeeds, and top-ups are never credited. Wallet payment of an order does work against the fixture wallet.
- Live message streams send keep-alives only; new messages appear after refresh or after you send one. Uploads are accepted but nothing is stored.
- Less-curated admin data (finance queues, reports, audit, media, catalog history) is generated from the API contract: it renders cleanly but reads less coherently.
- `/sitemap.xml` returns 503 because `PUBLIC_SITE_ORIGIN` isn't set.
- Contract-generated dates (progress/forecast windows such as finish earliest/latest, and other fields not hand-curated) are random per field, so a window can end before it starts. That is a fixture artifact, not a product defect. The date *format* shown (for example "11/6/2026, 12:52:01 PM GMT+7") is the product's own formatting and is a valid finding.

Known product issue found while building the fixture: the account availability-alert form on `/accounts`, `/accounts/:id` and the game accounts pages calls `GET /api/v1/games`, which is not in the API contract and has no backend route, so it 404s here as it would in production.

## 6. 3D: the Full tier, and how it was confirmed

Review the 3D experience as it runs, not the Static posters.

Tier rules (`frontend/app/scenes/gate.ts`): Static if the footer "Animated scenes" is Off, reduced motion (unless "On", which gives a minimal mode), Save-Data, forced colours, no hardware WebGL 2, or device memory < 4 GB. Otherwise Light if the width is under 1024 px, the pointer is coarse, or the device is small (≤ 4 GB and < 8 cores); else Full. So **Full needs a viewport at least 1024 px wide**. At 768 and 390 the live tier is **Light by design**; that is still the live experience to review at those sizes, not a fallback mistake. Static posters are what you get with "Animated scenes: Off" or reduced motion: review them too, deliberately.

Confirmed by the parent in the built-in browser on 15 November 2026:
- `http://parent.localhost:5301/` at 1440 × 900, device pixel ratio 2.
- Footer "Animated scenes" set to **On** (stored as `localStorage["playora.scenes"] = "on"`; set it again on your own hostname, since storage is per hostname).
- `prefers-reduced-motion: reduce` false, Save-Data false, pointer fine, `navigator.deviceMemory` 16, 14 cores.
- WebGL 2 renderer: `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`, hardware, not a software rasterizer.
- `.home-story` reports `data-tier="full"`; a live `<canvas>` with a WebGL 2 context (not lost) is mounted in `.stage.home-hero-art`, drawing at 1065 × 1576 for a 533 × 788 CSS box.

**Keep your browser pane visible while judging motion.** With the pane hidden the page runs as a background page: the parent measured only 3 animation frames in 2 seconds and the canvas did not mount until the tab was brought to the front. Timing, frame rate and scroll-driven motion observed with the pane hidden are not valid evidence. Check it in the page, not only with `tabs_context` (whose "hidden" label was seen to be wrong once the session had its own window): `document.visibilityState` must be `"visible"` and requestAnimationFrame must run at display rate (count frames over 2 s; the impeccable reviewer measured 242 frames in 2 s, about 120 fps, while `tabs_context` still said hidden). If rAF is throttled or the canvas does not mount, ask the parent to have the owner show the pane. A healthy rAF count alone is not enough (the taste reviewer saw 241 frames in 2 s while the page was not rendering). Also check that `document.timeline.currentTime` advances between two reads a second apart, that a test `IntersectionObserver` on a visible element fires within 1 s, and that the expected `<canvas>` mounts. All four must pass before any motion or timing is recorded; otherwise mark the evidence invalid and tell the parent.

Before reviewing any scene, check for yourself: `document.querySelector('[data-tier]')?.dataset.tier` and that a `<canvas>` is present where the scene should run. If you see a poster where a live scene should be, stop and tell the parent.

Headless or software-rendered browsers (plain Playwright) fall to the Static tier. You may use them for non-3D bulk captures, but label those screenshots "Static tier (headless)" and never use them as evidence about the live 3D.

## 7. Viewports

Minimum set: 1440 × 900 at DPR 2, 1024 × 768, 768 × 1024, 390 × 844 (phone). Use `resize_window` in the built-in browser; widths under 768 also emulate a phone (touch, mobile user agent): reload after switching. Add any other size you need and record it.

## 8. Screenshots and records

- Built-in browser screenshots are saved under `~/.claude/projects/-Users-arshia-Projects-sites-boosting/<session>/tool-results/`; copy the ones you cite into your own `screenshots/` folder with a descriptive name, and cite that path.
- Route and state scope: `routes.md` (from reading the code, not from rendering; tell the parent if you find a route or state it lists that doesn't exist, or one it misses).
- Write findings to `<your folder>/findings.md`, assets to `<your folder>/assets.md`.

## 9. Motion passes run one at a time

Owner decision, 15 November 2026: "One at a time". Background windows get throttled, so only one reviewer window is in front, full-size and uncovered, at a time. The order is impeccable, threejs, design-taste-frontend, unslop, ui-ux-pro-max. The parent tells each reviewer when its turn starts. That reviewer runs the §6 checks, does its motion pass (about 15 minutes), then tells the parent it is done. Reviewers not in their turn record no motion or timing evidence.

## 10. Headless GPU browser as motion evidence

The unslop reviewer showed that Playwright Chromium in new headless mode, using the repository's installed Playwright, can render on the real GPU (`ANGLE Metal, Apple M4 Pro`). It reaches the Full tier at ≥ 1024 and the Light tier below, and it passes all four §6 checks (rAF 122 in 2 s, `document.timeline` advanced 2,017 ms, test IntersectionObserver fired, canvas mounted, context not lost). Evidence from such a run counts when the run itself records those four checks and the WebGL renderer string. Label it "headless GPU (checks passed)". It supersedes §6's "headless falls to Static" note when those checks pass. A headless run that shows a software renderer or fails any check is still invalid for 3D. The pane turns in §9 stay open as confirmation, especially for natural trackpad scrolling, which headless runs cannot reproduce.

## 11. Order confirmation moments: separate instance on port 5304

On the main fixture (8100 → 5301), the payment and completed-boost moments never qualify. Its order events used state names as `action` (the backend writes `payment_verified`, `approve_completion`, `assigned` and so on), and every completed boost is older than the 24-hour window. The fixture now uses the backend action names. The main API on 8100 was **not** restarted, so it keeps the old events until a coordinated restart, and nobody's state was touched. A second, independent copy runs the corrected fixture:

- Fixture API `127.0.0.1:8101` (`MOCK_MOMENTS=1`, PID in `env/mock-api-moments-8101.pid`), with storefront `http://<your host>:5304` (PID in `env/storefront-moments-5304.pid`). Same build and accounts. It has its own state, separate from 8100.
- Sign in as Maya (`/api/v1/__review/signin?as=maya` on port 5304).
- **Payment moment:** order `a211eed5-0de7-4000-8000-000000000005` (custom boost, queued, paid), at `/orders/a211eed5-0de7-4000-8000-000000000005/payment`.
- **Completed moment:** order `f188c5f3-0de7-4000-8000-000000000007` (package boost, completed 2 h before the 8101 start, no refunds or cases), at `/orders/f188c5f3-0de7-4000-8000-000000000007/progress`.
- **Request moment:** order `…0001` (custom request, submitted), on its overview.
- The parent confirmed with a headless GPU check that `.moment-region` mounts on both pages. Whether the scene itself plays is for you to judge.
- Moments play **once per browser per hostname per order**: the played flag is in `localStorage` under `playora.moment.*`. To watch one again, remove those keys on your own host. Nothing else is involved.
- On 5304, timeline wording comes from the backend action names, so it can differ from 5301. 5304 is closer to production.

Outcome of the rotation (15 November): only impeccable's pane ran at full rate, for its whole pass, and passed all four checks. Threejs's pane passed the checks but throttled on and off, so it warmed up before each run and excluded long stalls. The taste, unslop and ui-ux-pro-max panes stayed throttled, so they used headless GPU (§10) instead. **Natural trackpad scrolling has no valid evidence from any reviewer** (impeccable did not cover it). It stays an open gap, to be checked by the owner on a real device or in a later pass with a working pane.

## 12. Restart after the app restarted (15 November, during Phase 2)

Every server had stopped when the Claude app restarted. The parent restarted all six with `nohup`: fixture 8100 and 8101 (moments), storefront 5301, admin 5302, booster 5303, and moments storefront 5304. PIDs and logs are in `env/`. Fixture state started fresh, so everyone is signed out. The 8100 fixture now also writes the backend action names (see §11), so the order timeline wording on 5301 now matches 5304.

## 13. Restart script and implementers' own fixtures

- The review servers stopped again during Phase 4. The parent restarts them with `sh docs/redesign/review-2026-11-15/env/start-servers.sh`, which starts only what isn't already listening. Only the parent runs it.
- Implementers may start their own fixture copy for their own use: `MOCK_PORT=81xx node docs/redesign/review-2026-11-15/env/mock-api/server.mjs`. Implementer A uses ports 8150–8174 and implementer B uses 8175–8199. Each points its own preview servers at its own copy: A on 5450–5499, B on 5401–5449. 8100, 8101 and 5301–5304 stay the parent's.

## 14. Estimate expiry fix (16 November, during Phase 5)

The fixture's estimate `expires_at` used to be 30 minutes after the fixture **started**, so after half an hour every configurator estimate read "This estimate has expired". This was a fixture artefact, not a product defect, and implementer A found it. It is now 30 minutes after each request (`fromNow` in `gen.mjs`). The parent restarted fixtures 8100 and 8101 to apply it, which wiped every reviewer's fixture state, so sign in again. Any "estimate has expired" observation made before this restart is a fixture artefact.
