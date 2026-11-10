# PLAYORA load and deployment-smoke suite

Prepared for a **future isolated environment**. Authoring and review use static
checks only. No traffic, browser tests, provider calls, database setup, services,
or load generators were run against an application during preparation.

This folder has its own pinned dependencies. It does not change the backend,
frontend, production configuration, application authentication, or release gates.
The first real run must qualify the future environment before its measurements
can support a launch or capacity decision.

## 11 November 2026 source refresh

The suite follows the current native USD wallet checkout, refund and seller
settlement contracts, booster pay agreements and staff final-pay decisions.
Funding a wallet and settling an order are separate measured steps. Purchase
races assert one wallet debit and one receipt; repeated callbacks assert one
wallet credit. New sequential finance scenarios cover restricted grants,
withdrawal holds, staff takeover, booster earnings and seller refund review.
Public reads include platform/game figures with service floors; browser source
checks cover current routes and indexable catalog details.

The comparison includes current committed source and relevant uncommitted
application changes, which this task does not modify. This is **static source
readiness only**: no load test or application request was run. Three historical
provider-transfer operations need a separately prepared legacy fixture and are
explicit coverage gaps, not passing scenarios. See [docs/REVIEWS.md](docs/REVIEWS.md).

## Start here

1. Read [SAFETY.md](SAFETY.md). Full suites require a dedicated database/storage
   namespace, synthetic accounts, private TLS, Mailpit, provider stubs and actual
   network egress denial. A production-looking hostname is never sufficient proof
   of isolation.
2. Use [config/environments/isolated.example.json](config/environments/isolated.example.json)
   as a template. Its marker, IPs and zero CA fingerprint are deliberately not
   usable credentials. Set actual private addresses, the random namespace marker,
   CA fingerprint, source-IP inventory and capacity label.
3. Follow [seed/README.md](seed/README.md) and [stubs/README.md](stubs/README.md).
   Normal email-code/OIDC/TOTP flows prepare accounts; normal application APIs
   create the records. Nothing inserts fake paid states or bypasses staff MFA.
4. Generate an exact fixture budget, prepare a fresh epoch, run functional smoke,
   then start with the smallest load profile. Each load profile consumes a fresh
   epoch. Reusing an already consumed catalog is refused.

**Do not run these commands on the current production server.** The commands
below are instructions for the future generator and isolated deployment.

## Tools and static checks

Pins are in [tools.lock.json](tools.lock.json), [package.json](package.json) and
`package-lock.json`: k6 2.3.0, Playwright 1.63.0, TypeScript 5.9.3 and the matching
repository browser/accessibility dependencies. Install the pinned k6 release
and verify its official checksum on the future generator. The launcher checks
the binary version and never downloads tools. No unverified container digest is
presented as an approved pin.

```sh
cd loadtest
npm ci --ignore-scripts
npm run check
npm run format:check
```

`check` parses JavaScript/JSON, checks k6 types, compares the current OpenAPI and
route inventory, and validates declared workflow payloads, response fields, lifecycle declarations and reproducible coverage references.
It does not import request entrypoints, resolve DNS, start a browser, run unit or
application tests, or execute setup/teardown. A static PASS is not runtime
qualification. k6 itself was unavailable on the authoring machine; no k6
execution or `inspect` against an application is claimed.

After a source change, regenerate and review the inventories rather than hiding
drift:

```sh
node validate/inventory.mjs --write
node validate/api-observations.mjs --write
node validate/coverage.mjs --write
npm run check
```

## Profiles

Rates are **journey starts per second**, not HTTP requests per second or a launch
forecast. Customer journeys use an arrival-rate model. Staff have small separate
populations and a minimum 15-second pause between journeys; think times also
apply. All values are starting engineering workloads to calibrate in isolation.

| Profile               | Purpose and behavior                                                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `smoke`               | Runs every mixed-workload journey once with outcome assertions; tiny correctness load.                                                                   |
| `baseline`            | Warmup, a ramp to five customer starts/second, a genuine steady plateau, and recovery.                                                                   |
| `stress`              | Ramps and sustained plateaus at increasing arrival rates, then a low-rate recovery period.                                                               |
| `spike`               | Stable traffic, a ten-second rise to 75 starts/second, a burst hold, then recovery.                                                                      |
| `soak`                | Warmup, eight hours at five starts/second, and a recovery tail. Fresh invoices and normal session renewal avoid expiry artifacts.                        |
| `breakpoint`          | Bounded increasing plateaus up to 160 starts/second, an error-rate stop, and stage analysis.                                                             |
| `scalability`         | Identical workload repeated against operator-provisioned, explicitly labeled capacities. It never resizes infrastructure.                                |
| `races`               | Concurrent idempotency, account/stock contention, callbacks, optimistic updates, booking confirmation and single supplier submission.                    |
| `worker-drain`        | Creates new provider evidence and queues reconciliation; changes a stub price, triggers sync and waits for the durable result.                           |
| `rate-limits`         | Bounded cooldown rejection and recovery with synthetic addresses; real limits stay enabled.                                                              |
| `resilience`          | Provider timeout after invoice creation, at-most-once checks, fault removal and fresh reconciliation.                                                    |
| `lifecycle`           | Account security, preferences, reviews, calendars, bookings, cases, privacy requests, protected media and availability links.                            |
| `lifecycle-extended`  | Staff fulfillment, forecasts, protected access, seller decisions, manual shop delivery, supplier access, chat forms and staff cases.                     |
| `lifecycle-suppliers` | Versioned supplier markup and imports, single-offer routing/adoption, MLBB automated publication and singleton content drafts. Run exclusively.          |
| `lifecycle-video`     | Single seller/staff upload, resumed chunks, a real scan, authenticated portal and cookieless stream grants, byte-range playback and denial after logout. |
| `lifecycle-finance`   | Native wallet refunds, seller settlement review, restricted grants, withdrawals and booster pay; sequential dedicated fixtures.                          |
| `lifecycle-manual`    | Explicitly synthetic manual wallet-withdrawal completion evidence; no external transfer is sent.                                                         |
| `lifecycle-aged`      | Booking no-show and case closure after their actual eligibility times.                                                                                   |
| `lifecycle-erasure`   | Retention review and erasure of a dedicated dormant synthetic subject after real retention expires.                                                      |
| `lifecycle-faults`    | Recover actual exhausted scanner/SMTP jobs through four normal retry controls; see [FAULTS.md](seed/FAULTS.md).                                          |

Additional lifecycle profiles and eligibility requirements are documented with
their source definitions. Real retention periods and calendar times are
respected; a test that requires an aged fixture must report NOT_READY until its
actual eligibility time, rather than manufacturing the date or counting a skip
as success.

Profile timelines are in `config/profiles/`; mix, latency budgets and limits are
in `config/mix.json`, `config/slo.json` and `config/limits.json`. The same computed
profile drives k6, fixture budgets, phase tags and the result metadata.

## Configure and prepare a future run

Keep private files outside Git, for example in
`/srv/playora-loadtest/private/data`. That directory is a canonical, owner-only
directory initialized by `seed/lifecycle.mjs`. Its random marker is also the
published synthetic legal version and the provider-control marker. Bootstrap
uses the distinct initial `TERMS_VERSION=loadtest-bootstrap-v1` because the
application correctly refuses publishing a legal revision over its bootstrap
label.

The environment needs:

- Distinct HTTPS customer/admin/booster origins, trusted private certificates,
  a distinct HTTPS media host, private API and Mailpit endpoints, and four authenticated stub controls (NOWPayments, Nexus, FazerCards and Google).
- Normal migrations, real TiDB/application/storage services and a real scanner
  with a pre-provisioned signature database. Tiny single-process staging database
  settings do not represent a production database capacity test.
- Fixed provider hostnames resolved to private stub IPs inside the SUT network.
  The production provider adapters retain their host/issuer validation.
- New synthetic secrets, merchant binding and test supplier configuration. Never
  copy production keys, browser profiles, backups or customer records.
- Real source-IP aliases on the generator with routing back from the gateway.
  `local_ips` is not a spoofing feature: both Node and k6 bind actual local
  addresses. Rate-limit configuration is preserved.
- A recorded namespace resource inventory, installed egress policy and operator
  evidence. The evidence file is an operator attestation, not an automated proof
  that every possible egress path is blocked.
- Adequate generator and stub CPU, memory and storage. Observe them separately
  from the SUT; a saturated generator is not a server capacity result.

Base URLs, synthetic identities, fixture paths and seeds are selected through the
private configuration and launcher-generated environment. Supported overrides
are `LT_RATE_MULTIPLIER`, `LT_DURATION_MULTIPLIER`, `LT_MAX_VUS`, `LT_STAFF_VUS` and
`LT_THINK`, `LT_MEDIA_SIZE` and `LT_FOCUS_FLOW`. Apply all workload overrides during **both planning and running**;
the workload hash must match. Arbitrary ambient k6, proxy, TLS-disable and debug
variables are not forwarded to child processes. k6 receives an explicit private empty configuration, so personal k6 settings cannot add outputs or change the workload.

The private `LT_API_PROXY_KEY`, when the API probe lane is enabled, must be the
isolated deployment's own key. Most traffic uses the normal edge portals. API
lane results are tagged separately and must not be mixed into edge capacity.

```sh
# Offline: no DNS or application requests.
node bin/lt plan --config /absolute/private/config.json \
  --profile soak --out /absolute/private/soak-plan.json

# Later, only after isolated infrastructure and provider controls are ready.
# Load the private token into LT_STUB_CONTROL_TOKEN without putting it in Git
# or a shell command argument. Complete the normal owner bootstrap in seed/README.
export LT_ALLOW_ISOLATED_WRITES=1
export LT_ALLOW_ISOLATED_PUBLICATION=1
node bin/lt seed --config /absolute/private/config.json \
  --phase data --plan /absolute/private/soak-plan.json
```

The plan includes conservative identity and state-pool budgets. The seeder
verifies that plan against current source before creating records. It refuses
unknown pools, insufficient source IPs, ambiguous authentication, inconsistent
state or incomplete creation. A partial seed is retained for diagnosis; use a
fresh namespace after failure. Do not retry ambiguous provider writes.

The default soak plan budgets 146,280 arrival starts and 29,787 one-use pool
records, plus 404 global VU slots and their synthetic identities. This is an
intentionally substantial dataset; preparation can take hours and needs its own
capacity. The offline plan is the authority if the mix changes. It shows counts
before any setup occurs. Ordinary epochs must be less than 24 hours old when
started; long preparation is a reason to adjust the workload or environment,
not to bypass quote, secret or session lifetimes. Aged lifecycle profiles have
separate actual-eligibility gates. A `NOT_READY` result does not consume their
epoch.

The Node/browser catalog remains complete; k6 reads small metadata and separate
indexed pool files. Every pool is bound to the marker, exact plan, count and
SHA-256. Different flows never share mutable pool ordinals. Missing or exhausted
fixtures fail the run rather than silently reducing coverage.

## Future execution

```sh
# Read/render deployment smoke using separate dedicated browser fixtures.
node bin/lt smoke --config /absolute/private/config.json

# Each line represents a separate freshly prepared fixture epoch.
node bin/lt run --config /absolute/private/config.json --profile smoke
node bin/lt run --config /absolute/private/config.json --profile baseline
node bin/lt run --config /absolute/private/config.json --profile stress
node bin/lt run --config /absolute/private/config.json --profile spike
node bin/lt run --config /absolute/private/config.json --profile soak
node bin/lt run --config /absolute/private/config.json --profile breakpoint
node bin/lt run --config /absolute/private/config.json --profile races
node bin/lt run --config /absolute/private/config.json --profile worker-drain
node bin/lt run --config /absolute/private/config.json --profile rate-limits
node bin/lt run --config /absolute/private/config.json --profile resilience
node bin/lt run --config /absolute/private/config.json --profile lifecycle
node bin/lt run --config /absolute/private/config.json --profile lifecycle-video

# Separate epochs and deliberate lifecycle choices:
LT_ISOLATED_EXCLUSIVE_WORKERS=1 node bin/lt run --config /absolute/private/config.json --profile lifecycle-extended
LT_ISOLATED_EXCLUSIVE_WORKERS=1 node bin/lt run --config /absolute/private/config.json --profile lifecycle-suppliers
LT_ALLOW_STUB_PAYOUTS=1 node bin/lt run --config /absolute/private/config.json --profile lifecycle-finance

# Repeat on the next independently provisioned capacity with the same source,
# mix, timeline, target data cardinalities and fresh equivalent fixtures.
node bin/lt run --config /absolute/private/config.json \
  --profile scalability --capacity-label main-16cpu-32gb
node analysis/compare.mjs /run-a/report.json /run-b/report.json
```

Lifecycle-specific flags are also needed during fixture preparation where the
runbook requires them. `lifecycle-manual` needs both `LT_ALLOW_STUB_PAYOUTS=1` and
`LT_ALLOW_ISOLATED_MANUAL_RECORDS=1`, with the isolated application's automatic
outgoing disabled. `lifecycle-erasure` needs `LT_ALLOW_ISOLATED_ERASURE=1`, the
real deletion journal configuration, and a dormant subject old enough for the
actual retention policy. Never refresh that subject's session. Booking/case
age gates normally require about 50 hours; erasure currently requires at least
30 days. These are future eligibility checks, not clock manipulation.

Fault preparation requires exact marker opt-in and a captured local Docker
namespace, stops only explicitly labelled scanner/Mailpit targets, records a
durable recovery journal, and restores healthy dependencies before measurement.
Use [seed/FAULTS.md](seed/FAULTS.md) for its complete preparation and interrupted
recovery commands. The k6 retry phase never controls containers.

To qualify an infrequent mixed-workload flow, `LT_FOCUS_FLOW` selects exactly one
existing journey and runs it through the arrival-rate executor, without separate
staff loops. Its original normal account role and fixture protections remain.
This is a scoped result for that flow; it cannot certify whole-site capacity.
For example, on a fresh future epoch:

```sh
export LT_FOCUS_FLOW=readiness
export LT_RATE_MULTIPLIER=10
node bin/lt plan --config /absolute/private/config.json --profile baseline \
  --out /absolute/private/focused-plan.json
# Prepare that exact plan using the earlier seed instructions, then:
node bin/lt run --config /absolute/private/config.json --profile baseline
unset LT_FOCUS_FLOW LT_RATE_MULTIPLIER
```

This example schedules 1,200 recovery journeys; actual completions and request
counts still determine qualification. For upload-size sensitivity use a fresh
focused `media` epoch with `LT_MEDIA_SIZE=small`, `medium` or `max` (128, 512 or
1,170 pixel square valid PNGs). Only the selected image template is retained per
VU. The metric measures upload-to-ready once; deliberately unattached files are
removed after verification. Baseline size is `small`; larger sizes are separate
labelled runs. Think-time multiplier is bounded to 0.1–10. Focus, size, pacing,
profiles and effective mix are recorded in the immutable workload hash.

Video requires a distinct private HTTPS `media_origin` with trusted TLS and the same media-host routing as the application. The isolated frontend must advertise that origin. Its edge accepts only public video and signed stream GET/HEAD and strips cookies. The seeder uploads the repository’s 271,445-byte synthetic H.264/AAC clip, waits up to 120 seconds for a real scan, and publishes a news article that references it. Keep the reviewed backend test fixture with the generator checkout.

The mixed `video_playback` journey reads the first 64 KiB and seeks to the last 16 KiB using the same ETag. It measures start and seek HTTP latency. The isolated browser smoke separately checks actual playback. The sequential `lifecycle-video` profile also uploads a seller clip with a valid MP4 padding box spanning two real 4 MiB-protocol chunks, probes the retained session after logout, and verifies staff privacy and the unbound upload lifecycle. Use a fresh marked namespace for this profile. Its additional upload data is under 4.3 MiB. It is a correctness check. Range latency has its own 500 ms p95 / 1500 ms p99 engineering budgets, separate from eight-second conversation streams.

For browser smoke, configure both application public-origin settings for the private customer URL so the robots and sitemap responses advertise the test host. Install a Chromium build that can decode the reviewed H.264/AAC fixture. The browser case checks playback and a seek on the published article.

Chromium requires the private CA in its actual trust store. Node's
`NODE_EXTRA_CA_CERTS` does not establish Chromium trust. Do not work around a
certificate failure with `ignoreHTTPSErrors` or insecure k6 TLS options. Browser
traces, screenshots, video and response-body logging are disabled to avoid
persisting synthetic credentials and protected delivery content.

The isolated browser suite measures rendered routes and allowed synthetic read
markers. k6 exercises the state-changing business journeys. Browser navigation,
API observation, fixture setup and measured business actions are distinct in
the [coverage inventory](config/coverage.json). Source inventory alone is never
reported as executed coverage.

## Post-deployment anonymous smoke

`smoke-readonly` works against a configured environment with **no credentials or
fixture state**. Production is refused unless the owner supplies the dated
`LT_PRODUCTION_SMOKE=get-head-only:YYYY-MM-DD` value for the current UTC day.
Only the dedicated smoke command accepts it:

```sh
# Future explicit owner-authorized production smoke only:
LT_PRODUCTION_SMOKE=get-head-only:YYYY-MM-DD \
  node bin/lt smoke --config config/environments/production-readonly.json
```

This checks anonymous public HTML, public API availability and portal login
pages using a pinned Node transport. It follows no redirects, accepts no
cookies/credentials, sends at most 40 GET/HEAD requests at one per second, and
has a two-minute overall deadline. It does not qualify checkout, staff access,
internal readiness, database recovery or the full load suite. Internal
liveness/readiness probes belong to the isolated authenticated network lane.

## Results and pass/fail

Each run gets a private result directory with metadata, source/workload hashes,
profile/capacity, effective mix and SLO snapshots, sampled metrics, k6 summary, process exit status and JSON/HTML
reports. Browser smoke writes its own bounded report. Result exports omit URLs,
cookies, CSRF values, TOTP secrets, emails, response bodies and delivery secrets
from load-metric tags. Treat private state and raw local logs as confidential.

Initial SLOs are engineering budgets, not measured promises: API p95 750 ms / p99
1500 ms, pages 1500/3000 ms, writes 1500/3000 ms and upload paths 5000/15000 ms.
Per-flow budgets, error limits, minimum observations and completion ratios are
explicit in `slo.json`. Checkout, payment visibility, scanning and supplier
completion have separate end-to-end deadlines. SSE's buffered eight-second
connection duration is not presented as per-message delivery latency. The retained
`lt_checkout_ready_ms` name measures hosted wallet-funding instructions becoming
ready, once per top-up; it does not mean the order has been paid.

- **FAIL:** wrong business outcome, failed thresholds, missing required flow,
  failed authentication, exhausted pool, skipped required work, dropped arrivals,
  interrupted journey, inadequate completed throughput or nonzero process exit.
- **INCONCLUSIVE:** observations are insufficient to qualify the requested
  percentile/phase. Rare staff actions often need a longer targeted run.
- **PASS:** the requested checks passed with the required observations. Tiny
  smoke validates correctness and does not qualify p95/p99 capacity.

The HTML/JSON analyzer uses bounded histograms with conservative upper-edge
quantiles (approximately 2.2% bin width), reports phase/flow observations and
compares planned arrivals with successfully completed journeys. A failed journey records its outcome without adding to completed throughput; a missing outcome is reported as an interruption. Raw samples remain available for
independent analysis. A breakpoint's capacity stages require arrival-workload sample sufficiency,
correctness, achieved load and completion throughput; observed staff failures
still count, while undersampled staff percentiles remain explicitly inconclusive.
`last_passing_stage` is the continuously qualified prefix.
`highest_observed_passing_stage` reports a fully observed passing plateau
separately, alongside earlier unqualified stages; it never upgrades the whole
run or certifies the missing lower-stage evidence. Generator, stubs, database,
worker and recovery observations must also qualify before a capacity decision.

k6 enforces correctness, safety, completion and absolute business deadlines.
The analyzer enforces sample-qualified per-flow latency in steady, stress/spike
holds, recovery and capacity plateaus. Warmup, transition and helper samples are
descriptive. Many small mixed runs correctly lack p99 evidence for rare flows;
use the focused mode or adjust the reviewed workload, never lower the sample
requirement to manufacture PASS.

The mixed workload now includes the native FazerCards top-up and public video start/seek journeys. Supplier tests count create attempts per paid obligation and verify reconciliation, callbacks and staff resolution. The isolated `lifecycle-suppliers` profile also uses the simulator’s two supported Indonesia top-ups to publish an MLBB template, reject a second linked offer or stale version, and verify the worker publishes a different listing visible in the storefront. Use a fresh namespace with an unconfigured MLBB rule for this profile.

During soak, inspect memory growth, disk/free-space trend, database connections,
queue age, scanner backlog, connection errors, source-IP exhaustion and worker
drain. Expected synthetic data growth is different from a resource leak. Keep
the same monitoring configuration across scalability comparisons.

## Stop and cleanup

Interrupting k6 does not permit a passing result or automatic purchase retries.
Preserve evidence. Remove an injected stub fault before any follow-up run, verify
all runner processes stopped, and inspect the isolated queue before disposal.
The suite never prunes arbitrary Docker volumes or deletes rows from a shared
database.

Use the marker-bound lifecycle instructions in [seed/README.md](seed/README.md).
Only the dedicated namespace inventory may be destroyed. Keep reports outside
the disposable data directory before cleanup. Database/storage teardown must
target the recorded isolated resources; local fixture-directory removal alone
does not erase the SUT data.

## Review and source coverage

See [docs/REVIEWS.md](docs/REVIEWS.md) for the independent performance and security
review rounds, and [docs/COVERAGE.md](docs/COVERAGE.md) for coverage meaning.
The inventory covers 479 API operations and 121 route records, producing 180 source-derived navigation and resource cases and 202 GET observation cases. Eleven compatibility auth aliases, two inactive Vendoria callbacks and three historical-fixture-required operations remain explicitly distinguished from written scenario coverage. The eight specialized video and routing reads use scenario assertions. These counts describe code coverage, including fixture preparation and provider protocols. Runtime results require executing the suite in the isolated environment.
Both Nexus webhook adapter paths are declared, but each epoch exercises only
its explicitly configured isolated adapter. No real supplier is contacted.

## References

- [k6 test types](https://grafana.com/docs/k6/latest/testing-guides/test-types/)
- [k6 arrival-rate allocation](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/arrival-rate-vu-allocation/)
- [k6 execution identifiers](https://grafana.com/docs/k6/latest/javascript-api/k6-execution/)
- [k6 local IPs and option precedence](https://grafana.com/docs/k6/latest/using-k6/k6-options/reference/)
- [Playwright network interception and service workers](https://playwright.dev/docs/network)
- Application authority: `backend/api/openapi.json`, the three frontend route
  files, backend services and integration fixtures. No runtime endpoint is
  invented by this harness.
