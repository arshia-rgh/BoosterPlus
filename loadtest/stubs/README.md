# Local provider protocols

`server.mjs` implements the repository's fixed provider protocols without
changing production adapters. Run one process for each service on its own
private address. All use the same dedicated environment marker and a private
run token. The provider surface is TLS; the separate private control port is
authenticated. No control route is exposed on the provider surface.

| Service       | Private DNS aliases in the isolated SUT                  | Default control port |
| ------------- | -------------------------------------------------------- | -------------------- |
| `nowpayments` | `api.nowpayments.io`, `nowpayments.io`                   | 9080                 |
| `fazercards`  | `api.fzr.cards`                                          | 9083                 |
| `nexus`       | `nexus.amadeustech.dev`, `nexus-sandbox.amadeustech.dev` | 9081                 |
| `google`      | `accounts.google.com`                                    | 9082                 |

Use certificates signed by the isolated CA with the exact alias names. Bind
`LT_STUB_BIND` to each service's explicit private IP, never `0.0.0.0`. Provider
TLS defaults to port 443; a private namespace may map that port to
`LT_STUB_TLS_PORT`. The load generator and SUT must trust the same CA and pin
the aliases to these addresses. The network must independently deny internet
egress. DNS substitution on its own is not an isolation guarantee.

Required common configuration: `LT_MODE=isolated`, `LT_ENV_MARKER`,
`LT_STUB_SERVICE`, `LT_STUB_BIND`, `LT_STUB_CONTROL_TOKEN`,
`LT_STUB_STATE_DIR`, `LT_STUB_TLS_KEY`, `LT_STUB_TLS_CERT`,
`LT_PINNED_HOSTS`, `LT_ISOLATED_CIDRS` (JSON array), `LT_CA_FILE`, `LT_CA_SHA256`, and the three portal origins.
Use canonical owner-only directories (0700) and secret files (0600); symlink
redirects and shared state files are refused. The state directory must already contain the matching `owner.json` created by
the fixture lifecycle tool. Each process stores its own private state file and
must not share that file with a second instance. Mutations are appended synchronously to a private journal, with an fsync before
a successful response; the full in-memory state is not rewritten per request.
Invoice attempt, payment invoice/reference, supplier reference and product lookup
indexes keep common checks independent of previous transaction count. The startup
snapshot and journal must stay together. Replay is streaming, marker-bound and
sequence-checked; it refuses incomplete tails. Each service claims an exclusive
lock, so a crash requires confirming the old process stopped before removing its
stale lock. Never remove a journal to make a failed run pass.

Bounds are one million records per collection, 100,000 synthetic supplier
products, a one-MiB journal record and two GiB per service journal. Exceeding a
bound fails the service closed; use another marked epoch rather than silently
truncating evidence. Stats expose journal size/revisions and separate process
CPU/RSS/uptime. Stub CPU, disk latency, network and generator saturation must be
qualified and reported separately from SUT performance. These source-only checks
do not establish stub capacity.

NOWPayments additionally needs synthetic `LT_NOWPAYMENTS_API_KEY`,
`LT_NOWPAYMENTS_IPN_SECRET`, `LT_NOWPAYMENTS_EMAIL` (ending in `.invalid`) and
`LT_NOWPAYMENTS_PASSWORD`. Nexus needs syntactically valid `LT_NEXUS_TOKEN`
(`numeric-shop-id:synthetic-secret`). Google needs `LT_GOOGLE_CLIENT_ID` and
`LT_GOOGLE_CLIENT_SECRET`; its signing key is generated in the private state
directory. Use unique synthetic secrets. Never copy merchant or Google keys.

Configure the isolated SUT using its existing environment contract:

| Isolated SUT setting                                                                         | Fixture value                                                                                                   |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `APP_ENV`, `SUPPLIER_ENVIRONMENT`                                                            | `production` (required for the unchanged secure-cookie and Nexus production adapter contracts)                  |
| `PUBLIC_ORIGIN`, `ADMIN_PUBLIC_ORIGIN`, `BOOSTER_PUBLIC_ORIGIN`                              | The three private HTTPS portal origins                                                                          |
| `PAYMENTS_ENABLED`, `SUPPLIER_PURCHASES_ENABLED`                                             | `true` only inside the verified no-egress namespace                                                             |
| `PAYOUTS_ENABLED`                                                                            | `false` by default; enable only for an explicitly selected isolated outgoing scenario together with stub opt-in |
| `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`, `NOWPAYMENTS_EMAIL`, `NOWPAYMENTS_PASSWORD` | Exact matching synthetic `LT_NOWPAYMENTS_*` values                                                              |
| `NOWPAYMENTS_ACCOUNT_ID`                                                                     | A newly generated synthetic UUID, never a live account identifier                                               |
| `FAZERCARDS_CATALOG_ENABLED`, `FAZERCARDS_PURCHASES_ENABLED`                                 | `true` only inside the verified isolated network                                                                |
| `FAZERCARDS_API_KEY`, `FAZERCARDS_WEBHOOK_SECRET`, `FAZERCARDS_ACCOUNT_PIN`                  | Match their synthetic `LT_FAZERCARDS_*` counterparts in the simulator                                           |
| `NEXUS_SHOP_TOKEN`                                                                           | Exact synthetic `LT_NEXUS_TOKEN`                                                                                |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                                                   | Exact synthetic `LT_GOOGLE_*` values                                                                            |
| `TERMS_VERSION`                                                                              | `loadtest-bootstrap-v1`; normal fixture publication creates the distinct environment-marker release             |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_TLS`                                            | The private Mailpit STARTTLS endpoint, a synthetic sender, and `required`                                       |

Leave `VENDORIA_SHOP_TOKEN` and obsolete provider mode overrides unset. API and
worker processes must share these isolated settings, private CA trust and DNS
pins. Supply independent random application auth/proxy/vault/storage keys using
the normal deployment secret mechanism. The word `production` here selects the
existing validation rules; the deployment, data, hosts and secrets are entirely
separate. Establish and verify the network egress deny before starting the SUT.

Start a future prepared process with `node stubs/server.mjs`. The current task
does not start these services or make requests to any application.

Every control request needs `Authorization: Bearer <run token>` and
`X-Loadtest-Marker: <exact marker>`. `GET /__control/health` returns the service
and marker. `GET /__control/stats` returns only finite aggregate counters and supports attempt/reference
filters. `?attempt_id=<UUID>` additionally returns only that attempt's
`invoice:<UUID>` and `payout:<UUID>` counters; `?reference=<UUID>` returns only
its `create:<UUID>`, `order:<UUID>` and native `read:<UUID>` counters. A create request counts even if it failed before an order was stored. It never serializes every historical
purchase counter. Secret cookies, codes and response payloads must not enter reports.

NOWPayments supports hosted invoice creation, authoritative payment reads,
authenticated paginated discovery, and currency-network discovery. Invoice
creation validates and echoes the requested fixed-rate and payer-fee booleans
so the wallet adapter can compare its saved funding terms. Control
`POST /__control/invoices/{id}/pay` creates/updates authoritative synthetic
evidence, signs canonical JSON with HMAC-SHA512 and either returns the exact
`body`/`signature` or pushes it to the single configured customer callback.
Arguments include `status`, optional exact-decimal `amount`, `payment_id`,
`deliver` (`return` or `push`), `duplicates` (1–8), `delay_ms` (0–30000), and
`bad_signature` and `wire_only`. Invalid signatures and explicit `wire_only`
notifications never update the authoritative payment store; a discovery worker
cannot accidentally settle a negative-signature fixture. The callback destination cannot be replaced by request data.
`GET /__control/invoices?attempt_id=...` exposes exact invoice count for an
idempotency assertion. `POST /__control/config` supports
`invoice_failure=unavailable|timeout_after_create|""` and bounded latency.

Nexus supports complete catalog/import reads, fresh quantity quotes, sandbox
marker, merchant balance, one-attempt creation, authoritative order lookup and
paginated reference discovery. The fixture deliberately does not deduplicate
duplicate POSTs: a faulty application retry creates observable extra orders.
Control configuration supports `order_failure=funding|unavailable|timeout_after_create|""`,
`order_status=pending|completed|failed|partially_completed` and catalog outage.
Product prices change through `/__control/prices/shift` with
`{product_id,price}`; a request to `/__control/products` adds one uniquely named
synthetic `lt-game:items:<UUID>` product. `/__control/orders/{id}` changes a
pending synthetic order's state so the real reconciliation worker can observe it.

Google implements issuer discovery, RS256 JWKS, one-use authorization codes,
nonce, audience, authorized party, PKCE S256, exact portal redirect binding,
verified `.invalid` email and fresh `auth_time`. Create a one-use identity grant
with `POST /__control/grants {email}`. For browser tests, append `lt_grant` to
the real application's authorization URL and visit the local issuer. HTTP tests
can call `/__control/authorize {url,grant}` to obtain the same callback URL and
then call the application's real callback. The token exchange still verifies
the stored challenge and client secret; no authentication bypass endpoint exists
in PLAYORA.

Outgoing payment endpoints are denied by default. Only
`LT_ALLOW_STUB_PAYOUTS=1` enables synthetic address validation, one-attempt payout,
manual six-digit fixture verification (`123456`) and authoritative status reads.
Addresses must start with `synthetic-`; these fixtures never contact a blockchain.
This explicit flag must also be enabled in the guarded runner when exercising
outgoing scenarios. Finance read/reconciliation tests do not require it.

Keep fault injection in a dedicated serialized supplement run. Global latency
or outage settings affect every caller of that service and must not leak into
an ordinary baseline. Restore the settings or start a fresh fixture epoch after
each fault profile. No successful source inspection constitutes provider or
application runtime qualification.

### Synthetic FazerCards account

Give the simulator its own random `LT_FAZERCARDS_API_KEY` starting with `fc_` and a separate random `LT_FAZERCARDS_WEBHOOK_SECRET` of at least 32 characters. Set `LT_FAZERCARDS_ACCOUNT_PIN` and the isolated application's matching `FAZERCARDS_ACCOUNT_PIN` to the lowercase SHA-256 of the exact UTF-8 bytes below, excluding the terminating newline:

```json
["fazercards-account-pin-v1", "https://api.fzr.cards", "loadtest-merchant@fixtures.invalid", "2026-01-01T00:00:00.000Z"]
```

The TLS certificate must cover the privately routed `api.fzr.cards`. Provision the normal owner purchasing control only for the isolated top-up account. The simulator models account, subscription, balance, catalog, two MLBB Indonesia offers, a separate synthetic top-up, and native order POST/GET evidence. It rejects gift-card creation and all subscription or funding changes. A query for one exact attempt reports both failed create calls and accepted orders. A second create request is visible even if its key repeats. The native callback signs exact bytes with the separate webhook secret; callbacks only trigger authenticated reads of a known order.

For measured FazerCards reconciliation, the seeder creates one synthetic pending native order per fixture. The scenario completes it only in the stub control plane, sends a corrupt hint and a valid hint twice, requests GET-only reconciliation, verifies completed delivery, and checks that neither provider received another create request. The supplier race uses a refused Nexus order to exercise competing staff claims, protected recipient access and a customer-visible staff decision.
