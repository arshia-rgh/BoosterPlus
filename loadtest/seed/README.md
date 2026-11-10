# Isolated fixture preparation

These programs are prepared for the future load-test environment. They have not
been executed against an application. Do not run them on the live deployment.

The fixture factory uses ordinary application APIs, real portal cookies and CSRF,
Mailpit email verification, real TOTP enrollment, and the isolated Google OIDC
protocol. It never inserts a paid row or creates a session directly in SQL.
Wallet funding settles only after the application verifies a signed simulated
notification and reads the same payment through its normal provider adapter.
Checkout then obtains a fresh contract-bound funding token and spends that
wallet balance. Booster assignments include an immutable pay offer accepted
through the booster portal before work starts. Seller terms use USD wallet
settlement. No provider callback directly pays a new order.

Preparation is deliberately separate from measurement. Every consumed fixture
has a separate customer identity; work fixtures also have a separate booster.
Race stock/listing fixtures have eight independent buyers. No finite pool wraps
around. Exhaustion or a missing fixture recipe stops preparation or fails the
run; it cannot be reported as passing coverage.

## Future preparation sequence

1. Provision an empty, dedicated SUT database and storage namespace using the
   ordinary application migrations. Record their names and random environment
   marker in the infrastructure inventory. Do not restore customer data or copy
   live credentials. Configure production-shaped HTTPS and secure cookies,
   `TERMS_VERSION=loadtest-bootstrap-v1`, distinct private cryptographic keys,
   private CA trust, Mailpit STARTTLS and fixed provider DNS aliases. Disable all
   internet egress at the network boundary. Runtime invoice and Nexus/FazerCards top-up purchase
   flags are enabled only inside this isolated namespace with synthetic keys.
2. Initialize a new canonical absolute private directory (without symlink ancestors) with
   `node seed/lifecycle.mjs init /srv/playora-loadtest/private/data`. Its
   `owner.json` contains the environment marker, and `control-token` is mode 0600. Use that marker in the environment configuration and network evidence.
   Put `state.json`, `catalog.json` and stub state under this directory.
3. On the future isolated runner, provision and route the source IP aliases
   declared by `local_ips`. The seeder binds each identity's requests to its
   assigned address. It does not forge trusted proxy headers or turn off real
   application rate limits. Large fixture sets require correspondingly many
   source addresses and preparation time. A 429 stops the preparation; it is not
   hidden with automatic retries. Size and prepare data before the measured run.
4. Start the four isolated protocol fixtures following `../stubs/README.md`.
   Configure the guarded launcher with the exact CA fingerprint, permitted
   private CIDRs, portal origins, control origins and network evidence. Supply
   `LT_STUB_CONTROL_TOKEN` privately. No secrets belong in Git or a result report.
5. In the isolated SUT only, run its existing CLI:
   `boosterplus identity prepare-owner --email loadtest-owner-MARKERHEX@fixtures.invalid --operator loadtest-seed`.
   `MARKERHEX` is the 16 hexadecimal characters in the environment marker. The
   default seeder owner email uses this exact construction; alternatively set
   `LT_SEED_OWNER_EMAIL` to the prepared synthetic address.
6. Invoke `node bin/lt seed --config /absolute/private/config.json --phase owner`. It performs normal
   email sign-in, authenticator enrollment, and Google linking, then saves the
   private owner identity and prints its nonsensitive synthetic user ID. On the
   isolated SUT run
   `boosterplus identity bootstrap-owner --user USER_ID --operator loadtest-seed`.
   This is the existing audited owner bootstrap, not a new authentication hook.
7. Generate the exact plan offline with `node bin/lt plan --config /absolute/private/config.json --profile soak --out /absolute/private/plan.json`, then run `node bin/lt seed --config /absolute/private/config.json --phase data --plan /absolute/private/plan.json`.
   The plan records `marker`, `global_vu_slots`, `profiles`, `signin_addresses`
   and `pools` counts. It must cover the selected profile's computed budgets.
   The seeder publishes synthetic legal text with the environment marker,
   retention and payment policy, creates synthetic catalog, media, news,
   inventory and supplier bindings, provisions identities, and fills the pools.
   Both `LT_ALLOW_ISOLATED_WRITES=1` and
   `LT_ALLOW_ISOLATED_PUBLICATION=1` are mandatory.
8. Keep the resulting private state files outside the repository. Confirm the
   launcher's budget and freshness checks before measuring. Run `refresh` only
   while every load runner is stopped; it renews sessions through normal
   authentication without changing the fixture records. Consumed or changed
   fixtures need a fresh namespace, not a session refresh.

The guarded process supplies `LT_CONFIG_FILE`, `LT_PREFLIGHT`, `LT_RUN_ID`,
`LT_ENV_MARKER`, `LT_PINNED_HOSTS`, `LT_CA_FILE`, `LT_CA_SHA256`, the three
`LT_ORIGIN_*` values, the isolated media origin, Mailpit and four stub control origins,
`LT_DATA_DIR`, `LT_STATE_FILE`, and `LT_CATALOG_FILE`. The client validates
the marker, private CA, permitted CIDRs, network evidence and private stub
proofs before using these values. Do not manufacture those launcher values to
skip the network preflight.

Staff sessions have the application's real 12-hour absolute lifetime. The state
manifest records the earliest expiry; it never claims a longer synthetic
lifetime. Every identity is linked to the isolated OIDC fixture so sensitive
long-running flows can obtain a fresh first factor without exceeding the real
email address limit. Staff still provide a fresh TOTP. The factory records the actual expiry from
`GET /api/v1/me/sessions` and renews staff sessions after preparation. Staff also
have a 30-minute idle expiry; the runner must use normal OIDC sign-in plus MFA
when a disjoint fixture identity is first used after becoming idle. No
authentication timeout is disabled or extended by a hook.

Checkout-related pools contain unpaid orders. The measured journey creates a wallet top-up
invoice immediately before simulated funding, avoiding a pre-created invoice
expiring during an eight-hour soak. Quotes, seller offers and ordinary chat forms
are prepared for 72 hours; protected work credentials use 48 hours within an
explicit synthetic 72-hour catalog retention policy. Booking slots are at least
48 hours ahead. Manual inventory is sized from the exact consuming pool budget.
Each profile uses a fresh fixture epoch; longer campaigns need another complete
plan and namespace between runs, never wrapping or silently replenishing a
consumed pool. Dedicated browser fixtures are separate from those pools and include actual
wallet entries, a grant, booster earnings, an unpaid funding review and a
consignment settlement review. Foundations set the isolated withdrawal minimum
to USD 1.00 through the normal owner settings API; other wallet settings are
preserved. The native finance scenarios use separate customer/staff/booster
identities and do not fabricate pre-wallet crypto transfer records.

Preparation writes the complete private `catalog.json` for Node/browser tools,
plus `k6-catalog.json` and one private `pools/<name>.json` file for each exact
plan pool. The small k6 index contains metadata, pool counts, paths and SHA-256
bindings to every pool and the complete catalog. k6 can then share each pool
individually without copying all fixtures on every lookup. All these files
belong to the same epoch; keep them together. Session refresh changes only
authentication state and never rewrites or replenishes these catalogs.

The fixture data is not a substitute for runtime qualification. A successful
factory marks only data generation complete; source syntax checks do not prove
that a future database, scanner, worker or TLS topology is correctly configured.

## Cleanup and interrupted preparation

An interrupted preparation leaves its namespace and partial records intact for
inspection. It does not retry ambiguous financial writes or silently resume
after a partial mutation. Discard that dedicated SUT namespace using the
infrastructure owner's explicit database/volume inventory and start a fresh
epoch. Never run an unrestricted database or Docker-volume prune.

For a dedicated local Docker deployment, put both labels on every container,
network and named volume: `com.docker.compose.project=lt-MARKERHEX` and
`org.playora.loadtest.marker=EXACT_MARKER`. Volumes must use the `local` driver,
empty driver options, and names beginning `lt-MARKERHEX_`. Bind-backed, remote,
external and unlabeled storage are refused.

Set `LT_DOCKER_ENDPOINT=unix:///var/run/docker.sock` to the actual local socket
(use the correct explicit local socket for your host), then capture a private
inventory with
`node seed/namespace.mjs capture /absolute/private/namespace.json EXACT_MARKER`.
Capture records the daemon ID, resolved endpoint and socket identity, full
resource IDs, and each volume's creation time, driver and options. Ambient
Docker contexts, remote endpoints and Docker environment settings are ignored.
After preserving results and stopping runners, set
`LT_ALLOW_NAMESPACE_TEARDOWN=EXACT_MARKER` and invoke
`node seed/namespace.mjs remove /absolute/private/namespace.json EXACT_MARKER`.
The daemon and every resource must still match before any stop/removal. A daemon
restart, replaced volume or changed inventory requires inspection and a fresh
capture. This removes only the captured resources; it never prunes or deletes
host bind paths.

After all runners and stubs are stopped and needed measurements are retained,
create `run-stopped` in the marked private directory. Then
`node seed/lifecycle.mjs remove /srv/playora-loadtest/private/data EXACT_MARKER`
removes only that owned local fixture directory. It refuses a symlink root, an
unmatched marker, or a directory not marked stopped. Database and storage-volume
removal uses the separately captured namespace procedure above, never this
private-file removal script.
