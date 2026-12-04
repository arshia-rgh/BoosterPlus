# Local load test and backend scaling (4–5 December 2026)

Branch `perf/loadtest-scaling`, cut from `origin/main` at `04702478`. Not merged,
not pushed to `main`, not deployed. No frontend file changed.

Owner's request: "do the loadtest locally and find problems and fix it … dont
change the front or any design … you are free to add caching … also make sure
the backend can be scaled so maybe later we have more instances with load
balancer".

## How it was run

- **Loopback only.** Every target was `127.0.0.1`. Nothing was sent to
  `playoragames.com`, `185.110.191.22` or any other host. No purchase, invoice,
  mail or supplier call was made: payments, payouts and suppliers were disabled
  and SMTP pointed at a local Mailpit.
- **Not the isolated suite.** `loadtest/` describes a private environment (TLS
  origins, provider stubs, egress denial, k6 2.3.0) that cannot be stood up on
  this Mac in a session and has never been executed. A small driver in
  `loadtest/local/` was used instead, with k6 2.1.0. It imports the committed
  `k6/lib/core/hostguard.js` and adds a stricter rule (host must be exactly
  `127.0.0.1`). The other session's uncommitted guard edits in the main checkout
  were not used.
- **Stack.** A dedicated single-node TiDB v8.5.8 in Docker (4 CPUs, 6 GB,
  port 14600; the shared test TiDB on 14000 was not touched), schema 60 from
  the repository migrations, `cmd/server` with `GOMAXPROCS=1` (the production
  API container has one CPU) and one `cmd/worker`.
- **Data.** One active game with 200 shop products, 40 account listings and 30
  articles, five placeholder games, and 300 customers who signed in through the
  real e-mail challenge (`backend/internal/integration/load_seed_test.go`).
- **Load.** Arrival-rate journeys: anonymous browsing at the stated rate, a
  signed-in customer panel at a quarter of it, and a writer (estimate, custom
  order, conversation, message) at a twentieth. One journey is about seven
  requests. Each step ramps for 15 s and holds for 40 s.

## What broke on `origin/main`

| Journeys/s | Requests/s | p95    | p99   | Dropped journeys | Worst endpoint           |
| ---------- | ---------- | ------ | ----- | ---------------- | ------------------------ |
| 20         | 143        | 26 ms  | 68 ms | 0                | accounts list, p95 76 ms |
| 60         | 411        | 644 ms | 3.3 s | 116              | accounts list, p95 4.9 s |
| 120        | 468        | 1.24 s | 7.2 s | 3,395            | accounts list, p95 8.7 s |

No request failed in these runs; they queued. At 60 journeys/s the API process used 56% of
its one core while TiDB used 3.25 of its 4 cores, so the database was the limit.
TiDB's statement summary showed where the time went:

1. **Public figures** (`/api/v1/site/figures` and the per-game one, two calls
   per page view) each ran a 6.6 ms scan of every shop product's JSON plus two
   counts. This was the largest share of database time.
2. **Accounts list** read about four rows per card (release, game, catalog
   release, then pricing): roughly 100 statements for a 24-card page. Under
   load each statement waited for a pooled connection, which is why this
   endpoint went from 65 ms to several seconds.
3. **Every signed-in request wrote** `auth_sessions.last_seen_at`.
4. **Shop filter facets** ran a 9 ms aggregate on every shop visit.
5. **The database pool is 10 connections per process**, fixed in code.

## What was changed

All in `backend/`; no migration, schema stays 60; no response body changed.

- `internal/shortcache` (new, with a test): a per-process cache for public,
  visitor-independent reads. Used for 30 seconds by the figures endpoints and
  the shop filter facets, only in the API server. Tests, browser fixtures and
  the worker construct their stores without it and read live. Figures keep
  their own `as_of`/`stale_at` (five minutes), so a 30-second-old snapshot is
  still fresh for the page. Prices, stock, discounts and sessions are never
  cached.
- `internal/resale`: the accounts browse page loads its releases in one query
  and checks each game's availability once. The single-listing read is
  unchanged.
- `internal/identity`: `last_seen_at` is written at most once a minute per
  session. The idle limit (30 minutes for staff, 30 days for customers) can
  therefore end up to one minute early, never late.
- `DATABASE_MAX_OPEN_CONNS` (1–200, default 10, API server only): the pool size
  is now a setting. Unset, behaviour is as before.

## After

Same machine, same data, same driver.

| Setup                      | Journeys/s | Requests/s | p95    | p99    | Dropped | TiDB CPU (of 400%) |
| -------------------------- | ---------- | ---------- | ------ | ------ | ------- | ------------------ |
| 1 instance                 | 20         | 143        | 24 ms  | 31 ms  | 0       | 51%                |
| 1 instance                 | 60         | 424        | 24 ms  | 29 ms  | 0       | 174%               |
| 1 instance                 | 120        | 733        | 966 ms | 1.35 s | 1,036   | 277%               |
| 1 instance, 30 connections | 120        | 834        | 372 ms | 529 ms | 86      | 325%               |
| 2 instances (round robin)  | 120        | 844        | 33 ms  | 43 ms  | 0       | 340%               |
| 2 instances (round robin)  | 200        | 928        | 973 ms | 1.35 s | 4,401   | 374%               |

At 60 journeys/s p95 went from 644 ms to 24 ms and p99 from 3.3 s to 29 ms.
Per endpoint at that rate: accounts list p95 4.9 s to 13 ms, figures about
300 ms to 8 ms, shop filters 277 ms to 0.5 ms, shop list 869 ms to 30 ms,
customer overview 791 ms to 28 ms.

One instance now degrades between 60 and 120 journeys/s, where baseline
degraded between 20 and 60. A second instance takes 120 journeys/s cleanly;
beyond about 900 requests/s this local database is saturated and more API
instances would not help.

API memory stayed between 46 and 87 MiB (the production limit is 384 MiB).
There was no 5xx and no worker error in any of these runs. The only refused requests were
46 `429` responses in the last three runs, from the 20-orders-an-hour limit per
customer after repeated runs; both instances enforced it from the shared table.

The table was measured on a quiet machine with the builds made while fixing
(`fix2`: caches, batched accounts page, session write; `fix3`: plus the pool
setting). The committed source differs from them only in passing the request
context into the cache loader, which the linter required.

### The final source, checked on a busy machine

When the final source was built, other sessions' databases were running hard in
the same Docker VM (one at up to 400% CPU), so absolute numbers roughly doubled
or worse. The final build was therefore compared back to back with the others,
on a freshly seeded database:

| Build, same conditions | Journeys/s | Requests/s | p95             | p99    | Dropped | Failed     |
| ---------------------- | ---------- | ---------- | --------------- | ------ | ------- | ---------- |
| `fix2`, run 1 / run 2  | 60         | 423        | 329 ms / 84 ms  | –      | ≤ 22    | 0          |
| final, run 1 / run 2   | 60         | 423        | 151 ms / 155 ms | –      | ≤ 22    | 0          |
| `origin/main`          | 60         | 229        | 2.43 s          | 13.6 s | 1,689   | 71 × `500` |
| final                  | 60         | 419        | 457 ms          | 689 ms | 40      | 0          |
| final, 2 instances     | 120        | 523        | 1.73 s          | –      | 2,856   | 0          |

So the last edits did not cost anything measurable, and under contention the
difference from `origin/main` is larger, not smaller: there the accounts list
averaged 11.6 s, reached the driver's 20 s timeout and answered `500` 71 times
(344 ms to 20 s each). The two-instance result on the busy machine is far below
the quiet one (844 requests/s, p95 33 ms); it shows the machine, not the build.

Two things were not explained:

- **One `500` on the final build** (594 ms, a GET) in an earlier two-instance
  run at 120 journeys/s on the busy machine, among 27,437 requests. The
  API logs a 500's status and duration but not its cause
  (`identity.respondError` maps any unlisted error to 500 without logging it),
  so neither this one nor the baseline's 71 can be attributed. A statement
  failing under database overload is the likely kind; that is a guess.
- **One migration attempt** stopped at migration 41 with "invalid connection"
  while the machine was that busy. The database was dropped and migrated again
  without error.

## More than one instance behind a load balancer

**Already shared or stateless (no change needed):**

- Sessions, the sign-in flow state, rate limits and idempotency keys are rows
  in the database. CSRF tokens are derived from `AUTH_KEY`. Every instance must
  run with the same `AUTH_KEY`, `PROXY_SHARED_KEY`, vault keys and terms version.
- No sticky sessions are needed. In the two-instance runs each journey's
  requests alternated between instances; 105,000 requests split 50/50 with no
  error, including order and conversation creation.
- The API writes no local files; uploads go to object storage.
- The conversation stream holds no shared state: each open stream re-reads the
  database every two seconds. The balancer must not buffer it or cut it early.
- Schema migrations are only run by the CLI. Startup only checks the schema.
- `/health/live` and `/health/ready` exist for balancer checks.
- Scheduled work and job handlers live only in `cmd/worker`, not in the API.

**Per process, and acceptable:**

- The new 30-second cache: two instances can show different figures or filter
  facets for up to 30 seconds after a catalog change.
- The FazerCards one-minute shared reads and the NOWPayments currency directory
  and token: each process keeps its own, so each extra process makes its own
  provider reads.
- The database pool: the database sees instances × `DATABASE_MAX_OPEN_CONNS`.

**Limits that more instances do not remove:**

- Every authorized write transaction first updates the single `auth_controls`
  row (about 250 call sites), so authorized writes across all instances run one
  at a time. It is a deliberate fence against role and suspension races and was
  not changed. Here, at up to 10 writes a second, it cost 1.1 ms on average
  (65 ms worst). Write throughput will not scale with instance count; measure a
  write-heavy profile before relying on that.
- The database. On one host the API, worker and TiDB share the same cores.

**Still single-instance:**

- Run exactly one worker. Its loops use database leases and keyed jobs, but two
  workers were not tested.
- `production/compose.production.yaml` has one `api` service and the frontends
  call `API_ORIGIN: http://api:8080`. Adding instances needs a balancer or
  replicas there. That is a deployment change and was not made.
- The storefront, admin and booster servers were not examined for in-process
  state.

## Not tested

- The frontend servers, the gateway, TLS and Cloudflare. The driver calls the
  API directly, as the storefront server does.
- Uploads, the scanner and object storage; wallet top-ups and purchases;
  suppliers; staff and booster flows; open message streams; sign-in under load.
- A real TiKV cluster. This was single-node TiDB in Docker on macOS, where the
  Docker network adds latency to every statement, so the pool size matters more
  here than it will on Linux. Treat the numbers as a before/after comparison,
  not as production capacity.
- Soak and spike profiles, and the isolated suite in `loadtest/`.

## Checks

The commit hook refuses any branch other than `main`, so it was skipped
(`--no-verify`) on the owner's word, 5 December 2026: "yes comit and push it".
Its backend part was run by hand in the worktree on the final source:

- `make -C backend stage-check`: **first run failed** lint with three findings
  in the new code (a cache loader that did not take the request context, two
  unchecked errors in the new test). Fixed; **second run passed**: format,
  `go mod tidy -diff`, scripts, generated code, vet, golangci-lint (0 issues),
  gosec, govulncheck (0 reachable; the known unimported-module advisory
  remains), race tests (48 packages), 60 migrations validated, builds.
  Lint and gosec were also run with the `loadseed` tag: 0 issues.
- Integration tests against the shared test TiDB (isolated random databases):
  `TestResaleBrowse*`, `TestResaleMarketGames*`, `TestPlatformFigures*`,
  `TestShopFigures*`, `TestCustomerLongSession*`,
  `TestIdentityCooldownTermsAndSessionBoundaries`, `TestIdentityHTTPBoundary`,
  `TestIdentitySharedLimitsAcrossInstances` and
  `TestIdentityStaffMFAAndOwnerControls` passed. A wider run of `TestResale*`,
  `TestSellerDiscount*` and
  `TestDiscountPlayoraAccountPriceBrowseAndReservation` passed 17 and failed 1:
  `TestResalePublicationRequiresSanitizedReviewedSubmissionImages`, with
  "private storage write unavailable" (the local object-storage fixture was not
  running). It does not touch the changed code, but it was not seen passing.
- **Not run:** the frontend and production parts of the hook's `deploy-check`
  (no frontend or deployment file changed; the worktree has no
  `node_modules`), the full integration suite, the browser journeys and CI.
- `loadtest/local/k6.js` and its README are Prettier-formatted. `loadtest`'s
  own `npm run check` fails on a clean `origin/main` export in the same way
  (see below), so it says nothing about this change.

## Left for later

1. **Shop list.** To sort by discounted price it reads the game's whole visible
   catalog on every page view (about 10 ms of database time for 200 products,
   growing with the catalog). It is now the largest read cost. Accounts already
   keep a stored browse amount; doing the same for shop needs a column and a
   job, so it is its own task.
2. **Rate limiter.** Each limited request runs a small transaction per key
   (about 2.5 ms here). It is correct across instances; it could be one
   statement.
3. **Discount rules** are read on every priced request (0.6 ms). Left alone
   because displayed prices follow them.
4. `loadtest`'s own `npm run check` already fails on `origin/main` with
   "Source inventory drift"; its inventory needs regenerating and review.
5. **A 500's cause is not logged.** Logging it needs a decision on what is safe
   to write (database errors can carry e-mail addresses), so it was left.
6. `AGENTS.md` and `docs/progress.md` were not edited on this branch, to avoid
   conflicts with `main`; add the record when the branch is merged.
7. Qualify two workers, and add the balancer or replicas to the production
   compose file, before running more than one instance live.
