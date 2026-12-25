# PLAYORA backend

Independent Go project in the PLAYORA monorepo. R01–R09 include passwordless identity, catalog publication, orders, conversations, fulfillment, account resale, payment/refund/payout workflows and owner governance. Explicit SQL migrations, API/worker processes, local services and mandatory quality gates remain separate from the frontend. Go module paths, database history and executable names retain their compatible Booster Plus identifiers. DI00–DI14 add audience-isolated portals, published game discovery, native crypto instructions, manual shop delivery, staff editorial publication and safe recorded job attempts; R10/R11 production qualification and launch remain on hold.

## Requirements and setup

- Go 1.27.1 (the Go command can download the pinned toolchain), Docker with Compose, and a POSIX shell.
- From the repository root run `make bootstrap` to install the pinned checks and Git hook.
- Run `make dev-up` here to generate private local credentials, build the image, start TiDB and Mailpit, provision local database roles, run the explicit migration service, and start the API, worker and private S3 development service.
- Run `make pre-commit` here for the complete backend gate. Integration tests require TiDB and never silently skip it.

The integration suite creates random, isolated `boosterplus_test_*` databases and removes only those databases. It accepts only the configured local or CI test endpoint. `TEST_DATABASE_DSN` defaults to the local development TiDB root connection; never substitute production credentials.

## Migrations

SQL files in `migration/` are authoritative. Ent generates query code only. Generated Ent migration helpers exist as part of upstream code generation but are never called or imported by authored tests/application code.

Commands:

```sh
make build-cli
bin/boosterplus db migrate validate
bin/boosterplus db migrate create add_feature --dir migration
bin/boosterplus db migrate status
bin/boosterplus db migrate plan
bin/boosterplus db migrate up
bin/boosterplus db migrate verify
```

Commands that access a database read `MIGRATION_DATABASE_DSN` and `APP_ENV`. One command, with all its statements, may take up to 2 minutes; every other database connection drops a statement after 10 seconds. Provision the application database and least-privilege credentials separately; the runner does not create an arbitrary production database. Verified TLS is required outside development/test. Runtime connections use separate credentials without DDL privileges. The local bootstrap creates only fixed development identities on the dedicated local TiDB endpoint; it is unavailable in production.

`down --steps N --acknowledge-data-loss` is restricted to development/test. Production uses reviewed forward fixes. Status/verify do not create bookkeeping tables. Migration execution snapshots validated SQL, records SHA-256 digests, and checks the journal against Goose's version log.

A durable single-runner lock never expires automatically. A crashed runner therefore blocks a second runner until an operator confirms the old process and any DDL jobs have stopped. See the [migration recovery procedure](../docs/migration-recovery.md). Interrupted migrations are never blindly retried or marked successful.

## Quality gate

`make pre-commit` runs formatting checks, dependency tidy/verification, reproducible Ent generation, vet, the configured golangci-lint suite, standalone gosec, govulncheck, unit/race tests, real TiDB integration tests, migration validation, all three executable builds, Compose validation, a Docker build, and Trivy image scanning. Later feature tests are added to this same gate as implemented.

All tools are pinned in the Makefile. Gosec scans authored production and test code; generated upstream code is compiled and dependency-scanned. Narrow suppressions document random test identifiers, local development cookie configuration, and Go’s random-nonce encryption API.

The current Compose topology uses TiDB's single-node unistore mode for SQL compatibility testing, not production resilience. Distributed TiKV/PD load/recovery qualification belongs to the selected production topology and must be completed before launch.

## Run and operate

```sh
make dev-up
make dev-smoke
curl http://127.0.0.1:8080/health/ready
curl http://127.0.0.1:8080/api/v1/status
make compose-logs
make compose-down
```

Stopping Compose preserves the named TiDB/storage volumes. The scanner's virus definitions live in the external volume `boosterplus-local-scanner-definitions`, which even `down -v` keeps, so each test stack starts with recent definitions instead of downloading them again. `dev-up` creates it; before a manual `docker compose --profile storage up`, create it once with `docker volume create boosterplus-local-scanner-definitions`. Do not delete `.env` while retaining these volumes: existing local database/storage credentials are preserved. Local services are not a production deployment. TiDB listens on loopback port 14000, API on 8080, Mailpit UI/SMTP on 8025/1025, and S3 on 8333. S3's unauthenticated administrative/filer ports are not published. The `storage` profile is started explicitly by `dev-up`; `compose-up` starts only TiDB and Mailpit for lightweight tests. NATS is deferred because the durable database queue currently meets the requirements.

`make build` creates `bin/server`, `bin/worker` and `bin/boosterplus`. Host processes require the identity variables in `.env.example`, `APP_ENV`, `DATABASE_DSN`, and optionally `HTTP_ADDR` and `DATABASE_MAX_OPEN_CONNS` (the database pool of the API and of the worker, 1 to 200; unset, the API uses 10 and the worker 24; with several API instances the database sees that many per instance); migrations use `MIGRATION_DATABASE_DSN` instead. `config validate` performs offline configuration checks. Defaults bind the host server only to loopback. Production needs a TLS gateway and a verified TLS database connection. API/worker startup checks schema version, required column types, and critical unique constraints without running DDL. The API has bounded request size, connection/header timeouts, generic errors, fresh request IDs, security headers and graceful shutdown.

The distroless runtime runs as UID 65532, with no shell; Compose adds a read-only root filesystem, dropped capabilities and resource limits. `/health/live` reports process liveness, `/health/ready` validates the database/schema, and `/api/v1/status` exposes only public prelaunch metadata. The Docker healthcheck assumes the container listener uses port 8080, as configured by Compose. Identity and commerce endpoints require the capabilities and verification defined in the published API contract.

See [background job guarantees and recovery](../docs/background-jobs.md). API responses are validated against [OpenAPI](api/openapi.json) in tests. The frontend consumes its own explicitly copied contract and generated types. Updating a contract requires `make -C frontend contract-update` from the repository root.

Image checks fail on fixable high/critical findings and retain a full JSON report in `.cache/image-vulnerabilities.json`. This threshold does not claim zero lower-severity or unfixed advisories. Application dependency scans have their own stricter gates. Only the application images are part of this scan; deployment/vendor-service audits, distributed failure testing and hardening remain release work.


## Passwordless identity

See [identity design and operations](../docs/identity-design.md) for email/Google setup, mandatory staff MFA, first-owner bootstrap, recovery and production inputs. SQL migration 4 introduces identities, server sessions, encrypted delivery state, throttles, audits and recovery records. Ent is used only for queries. Every connection selects TiDB pessimistic transactions; identity operations use READ COMMITTED for current authorization decisions after locking. The gate includes a simultaneous-owner-demotion regression.

Useful commands from `backend/`:

```sh
make setup-env
make dev-up
make pre-commit
# First installation only: prepare an independent admin account (prints its ID).
docker compose run --rm --entrypoint /app/boosterplus api identity prepare-owner --email <owner-email> --operator <operator-reference>
# Sign in at the admin portal and enroll its authenticator, then:
docker compose run --rm --entrypoint /app/boosterplus api identity bootstrap-owner --user <admin-account-id> --operator <operator-reference>
```

The operator reference is an auditable identifier, never a password or free-form case history. Setup appends missing identity keys without rotating existing secrets. Use `PUBLIC_ORIGIN=http://127.0.0.1:3000` in the local backend `.env` if testing Google with the production frontend server instead of Vite on port 5173.

## Catalog and SQL publication storage

SQL migrations 5–6 add `catalog_releases`, a current-release pointer on `games`, guarded upgrade/rollback visibility, and an unverified Mobile Legends draft. Ent maps queries; it never owns migration execution. P03 routes expose admin drafts/preview/publication/history and public catalog/selection validation. Staff mutations share the identity authorization transaction and publication requires recent verification of both factors. See [catalog operations](../docs/catalog.md) for configuration limits, exact-decimal answers, immutable revisions and remaining launch inputs.

## Crypto provider transport

The production NOWPayments adapter is in `internal/payments/nowpayments`, with durable invoice, callback, reconciliation, refund and payout workflows. `PAYMENTS_ENABLED` pauses new checkout; it never creates paid orders. Existing-payment reconciliation continues while checkout is paused, and funds movement has a separate explicit activation switch. Automated tests use isolated fixtures; real funds movement still requires controlled live qualification. See [provider decision and integration boundaries](../docs/crypto-provider-decision.md). No live keys belong in Git or chat.

## Customer overview

UX02 adds `GET /api/v1/me/overview`: up to five owned items in each attention, active work, unread conversation and upcoming-session category, with explicit additional-results indicators. Customer unread counts use public read markers, never internal staff notes. Authorization is rechecked before and after collection. No schema migration is required. See [account behavior and verification](../docs/ux/UX02_ACCOUNT.md).

New verification emails, sender display names, authenticator enrollments, default support notifications and hosted-invoice descriptions use PLAYORA. Existing authenticator secrets, accepted records, configured sender mailboxes and provider identities remain compatible; external merchant/Google branding uses owner-provided configuration.

If the canonical Go vulnerability service is unreachable, the same scan can explicitly use the Go project's official live storage endpoint: `GOVULNCHECK_DATABASE=https://storage.googleapis.com/go-vulndb make pre-commit`. The default remains `https://vuln.go.dev`; only these two HTTPS endpoints are accepted. Record the outage and database metadata in stage evidence. The command must still complete successfully; no cached/offline or arbitrary database is substituted by this target.

## Redesign application contracts

The current schema is 41; migrations 26–41 are explicit SQL, including portal invalidation, immutable commercial revisions, shop reservations/delivery, editorial publication and attempt metadata. Run `db migrate plan`, `up`, then `verify` before starting the matching API and worker. Runtime readiness never migrates. [DI14](../docs/redesign/DI14_QUALIFICATION.md) records the synthetic schema25→38 preservation rehearsal and recovery limits.

Customer, admin and booster have separate `/api/v1/auth/portals/{portal}/...` endpoints and cookies. A customer session never authorizes a staff portal. Staff need both factors on every sign-in, including after migration invalidates old sessions. OAuth/email action returns are bounded to the matching portal. Shop processing requires confirmed payment and published delivery terms; scheduling an article does not bypass current author permission. Registered worker handlers are documented in [background jobs](../docs/background-jobs.md).

### Dedicated staff hosts

Set `PUBLIC_ORIGIN`, `ADMIN_PUBLIC_ORIGIN` and `BOOSTER_PUBLIC_ORIGIN` to the
customer, admin and booster origins. Both staff origins must be configured
together; production requires HTTPS and three distinct hostnames. Leave
`ALLOWED_ORIGINS` empty in this mode. Staff home/login URLs become `/` and
`/login` on their own hosts. Leaving both staff origins blank retains local
`/admin` and `/booster` development routes.

Register these exact Google redirect URLs for the production OAuth client:

- `https://playoragames.com/api/v1/auth/portals/customer/google/callback`
- `https://admin.playoragames.com/api/v1/auth/portals/admin/google/callback`
- `https://pro.playoragames.com/api/v1/auth/portals/booster/google/callback`

The server-side proxy overwrites `X-Playora-Request-Origin` with the configured
origin for the validated incoming host and authenticates that value with
`X-Booster-Proxy-Key`. Send both headers for server-side bootstrap/SSR requests
as well, and the visitor's address in `X-Booster-Client-Ip`: public limits count
per address. Proxied requests without one share a single bucket of their own,
never the proxy's address. The backend checks the selected portal before
reading or issuing cookies; mutation Origin/CSRF validation remains separate. Only explicitly public
read handlers may accept another configured portal host. Secure cookies remain
host-only (`__Host-`, no Domain attribute), and staff MFA is unchanged. A host
move requires a new staff sign-in; it never transfers customer or old-host
cookies. The worker resolves staff notification links to the current configured
portal when delivering queued notices.

### Full-suite fixture memory

The local `unistore` database defaults to a 4 GiB container limit. Override
`DEV_TIDB_MEMORY_LIMIT=6g` for complete qualification on the 16 GiB server:

```sh
DEV_TIDB_MEMORY_LIMIT=6g make dev-up
DEV_TIDB_MEMORY_LIMIT=6g make pre-commit
```

Qualification95 hit the former 3 GiB container limit during repeated schema
setup. Its retained heap profile attributes roughly 1 GiB to unistore lock
arenas, with additional metadata and storage caches. This is test-engine
evidence, not evidence of a production application leak. Keep a bounded limit,
record container/kernel OOM events and peak memory during full runs, and retain
the failed logs. Recreating the test container preserves its development data
volume; never delete a data volume just to rerun verification.

The production stack uses TiKV and separate memory configuration; this override
does not alter its capacity limits or qualify production performance.


## Independent account namespaces (schema 41)

Customer, admin and booster accounts have independent IDs, profiles, email/Google
links, MFA enrollments/recovery codes, sessions and notification preferences. The
same email or Google subject can exist independently in each namespace. Changing
or revoking one account never changes a sibling account by mailbox matching.
Staff accounts are provisioned explicitly by an owner with recent first and second
factors through `POST /api/v1/admin/staff/invitations`; provisioning does not send
mail, copy factors, promote a customer, or create a session. The invited person
verifies their email (or first verifies an unverified invitation using Google)
and completes staff MFA on the intended portal. Returning email accounts link
Google explicitly within that account. A migration-created, unverified customer
may first verify through Google only after its exact deterministic migration
mapping and untouched factor state are checked. Role changes stay within a namespace;
boost assignments use booster accounts, while shop/support staff use admin accounts.

Run migration 41 with API/worker writers stopped. It preserves original staff IDs,
factors and historical staff actors, creates independently verifiable customer
accounts for their historical customer ownership, and separately moves former
admin-held boost assignments where needed. It retains commercial snapshots,
receipts, agreements and audit history. New customer/booster records do not copy
Google/MFA credentials or terms acceptance. Original admin/owner sign-in remains
available after fresh authentication. All prior sessions/challenges are invalidated. Pending legacy recovery cases are
expired with audit evidence because their original portal was not recorded.
Ambiguous media/secret ownership, malformed staff identities and mapping collisions
fail closed for explicit investigation; a dirty migration journal must never be
replayed blindly.

Historical customer vault ciphertext is retained with a narrowly validated,
deterministically bound legacy owner marker. Authorization uses the new customer;
AAD still authenticates the original resource/purpose/owner. Replacement clears
the marker and encrypts under the current owner. Historical privacy recovery
entries resolve only through the exact migration mapping. There is no runtime
cross-account alias or email-based identity merge.

Schema 41 is forward-only. An image downgrade cannot merge newly independent
accounts or safely restore schema 40. A return to the previous identity model
requires a separately verified pre-migration restore and reconciliation plan.
The normal runtime readiness check rejects mismatched schema versions.
