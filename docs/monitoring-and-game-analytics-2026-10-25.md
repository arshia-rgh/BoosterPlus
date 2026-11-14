# PLAYORA monitoring and game analytics

Research and proposed architecture, 25 October 2026. This report recommends the implementation scope; it does not activate monitoring, change production settings or authorize purchases or notifications.

Use **Prometheus, Grafana and Alertmanager for technical monitoring**, with **game and business analytics in the existing PLAYORA admin panel**. Add **Loki and Grafana Alloy for searchable, redacted operational logs**. Run the monitoring storage on a separate small server so the primary server going offline does not also remove its monitoring. The admin panel remains the place to investigate and act on orders, payouts and supplier failures.

## Current coverage and gaps

| Area | Present in PLAYORA | What is missing |
| --- | --- | --- |
| Operational checks | Private numeric SQL snapshots for jobs, mail, media scans, payment reconciliation and outgoing exceptions; container, storage, certificate and backup checks | Continuous time series, service dashboards, reliable external alert delivery and installed monitoring schedule verification |
| HTTP performance | Bounded five-minute API log samples with request rate, p95 and error counts | Persistent counters, route-level latency distributions, browser performance and long-term comparisons |
| Operator display | Private generated HTML snapshot and admin Operations worklists | Historical graphs, incident timeline and linked technical drilldowns |
| Reports | Authorized, paginated orders/catalog/staff/audit/payment receipt/refund/payout previews and audited exports | Per-game trends, financial definitions and reconciled aggregate dashboards |
| Game statistics | Verified active/completed-order counts with sample and freshness controls | Traffic/conversion measurement and authoritative gameplay data; current win-rate metric explicitly reports unavailable |
| Shop delivery | Durable supplier purchase/attempt records, actual cost field, retry classification and protected diagnostics | Backlog/age graphs, funding coverage, failure trends, catalog freshness and alert routing |
| Deployment | Versioned operational scripts and bounded container logs | A deployed monitoring stack and tested external notification chain |

The read-only server inspection found approximately **30.1 GiB free, or 20.88%**, on the primary filesystem, with approximately **6.7 GiB available memory** at that moment. Disk is the immediate constraint: the existing storage safety floor is 20% free. Adding time-series databases or log storage there would reduce already small headroom. These figures are a point-in-time observation, not a capacity guarantee.

`playora-monitor.service`, `playora-monitor.timer` and `playora-watchdog.timer` were not installed under their expected names. The broader unit/container-name inspection also found no named Prometheus, Grafana, Loki, Alloy, Netdata or alerting installation. This does not establish whether the hosting provider or another external service performs checks; it means PLAYORA's repository monitoring cannot currently be counted as an installed, verified alert chain.

Source inventory: [operational snapshots](../backend/internal/opsmetrics/metrics.go), [monitor](../production/deploy/monitor.py), [HTTP samples](../production/deploy/request_metrics.py), [offline dashboard](../production/deploy/dashboard.py), [operator guide](../production/OPERATIONS.md), [report model](../backend/internal/reports/model.go), [financial reports](../backend/internal/reports/finance.go), [public game metrics](../backend/internal/publicmetrics/metrics.go), [admin Operations](../frontend/app/operations/overview.tsx), [admin Reports](../frontend/app/reports/pages.tsx).

## Product and technology decision

| Option | Strength | Limitation for PLAYORA | Decision |
| --- | --- | --- | --- |
| Self-hosted Prometheus and Grafana, plus PLAYORA Analytics | Technical history and alerting; business screens preserve PLAYORA permissions and workflow links | Requires maintaining a small monitoring installation | Recommended |
| Grafana Cloud, plus PLAYORA Analytics | Removes most monitoring-storage administration and places telemetry off-host | External data service, usage limits and recurring charges beyond its free tier | Alternative if avoiding another server matters more than self-hosting |
| Netdata | Fast infrastructure visibility with many existing system charts | PLAYORA payment, seller and game business rules still need custom instrumentation and reports | Useful tool, but not the primary stack for this scope |
| Metabase | Flexible business questions and SQL-backed dashboards | Adds another application and permission model; does not replace infrastructure monitoring or PLAYORA actions | Reconsider when a dedicated analyst needs ad hoc analysis |
| Entirely custom backoffice | Full visual control | Rebuilds graphing, alerting, retention and operations tooling | Extend only the business part of the existing admin panel |

Prometheus is designed for numeric time series, and explicitly does not promise the completeness required for billing. This is why financial totals must be calculated from durable business records. TiDB already uses Prometheus and Grafana in its official monitoring framework, making this a particularly good fit for the existing database. [Prometheus overview](https://prometheus.io/docs/introduction/overview/), [TiDB monitoring framework](https://docs.pingcap.com/tidb/stable/tidb-monitoring-framework/).

Grafana Cloud currently lists a free tier with 14-day telemetry retention and a Pro platform fee starting at USD 19/month plus usage. It is a credible hosted alternative, not an assumed unlimited free replacement. Netdata supports independent agents and unified cloud views. Metabase provides a query builder and native SQL, with some finer permission controls limited to paid editions. [Grafana pricing](https://grafana.com/pricing/), [Netdata deployment](https://learn.netdata.cloud/docs/netdata-agent), [Metabase permissions](https://www.metabase.com/docs/latest/permissions/data).

## Architecture

```mermaid
flowchart LR
  A[PLAYORA services and host] -->|Private metrics| P[Prometheus on monitoring server]
  A -->|Allowlisted logs through Alloy| L[Loki on monitoring server]
  P --> G[Private Grafana dashboards]
  L --> G
  P --> M[Alertmanager]
  B[External HTTPS and DNS probes] --> P
  M --> N[Independent notification destination]
  H[Independent heartbeat receiver] -. monitors .-> M
  D[Durable PLAYORA business records] --> R[Bounded reporting aggregates]
  R --> U[Admin Analytics and game reports]
  U --> W[Existing order and finance workflows]
```

Use Prometheus alert rules and Alertmanager as the single initial technical alert pipeline. Grafana displays those alerts and dashboards; avoid maintaining duplicate equivalent Grafana-managed rules. Alertmanager provides grouping, deduplication, silences and inhibition, allowing one database outage to produce one actionable incident instead of dozens of notifications. [Alertmanager](https://prometheus.io/docs/alerting/latest/alertmanager/).

Instrument Go HTTP requests, database connection pools and durable job execution. Export bounded operational aggregates on a separate private endpoint, using a cached collection cycle rather than launching a container and running SQL for every scrape. Keep collection timestamps and failure signals. Exporters must not acquire broad business authorization locks or scan large tables on every request.

Use native TiDB, TiKV and PD metrics; host metrics through Node Exporter; and narrowly scoped container metrics where needed. Any collector requiring host filesystem or container-runtime access receives a separate least-privilege review. Do not give a web dashboard the Docker socket. Monitor the current SQL-backed queue; adding NATS is not needed for this work.

Alloy collects allowlisted application/system logs and sends them off-host to Loki. It supports Prometheus and OpenTelemetry pipelines, so later tracing can use the same collector. Start Loki in its simple single-process mode, not a distributed cluster. [Alloy introduction](https://grafana.com/docs/alloy/latest/introduction/), [Loki deployment modes](https://grafana.com/docs/loki/latest/get-started/deployment-modes/).

External probes check the public customer, admin and booster entry points, DNS resolution and TLS from outside the primary host. Add an independent heartbeat receiver for the monitoring server itself. A separate VPS in the same provider improves host-failure isolation but does not cover a provider-wide outage; prefer a different provider or add a probe in another provider. Blackbox Exporter supports HTTPS, DNS and TCP probes. [Blackbox Exporter](https://github.com/prometheus/blackbox_exporter).

## What the owner will see

The everyday entry point is **Admin → Analytics**, using the existing green/champagne design. The top controls are date range, comparison period, game and service. A compact overview shows the few numbers that need daily attention, followed by charts and a short actionable worklist. A separate **System health** link opens private Grafana.

Each graph displays its date basis, refresh time, units and sample size where relevant. Clicking a bar or problem count opens the existing filtered order, product or support list. Use line charts for trends, stacked bars for states, a funnel for customer journeys and tables for actionable records. Avoid a page of dozens of tiny charts. Use responsive single-column views, accessible data tables and colors that remain distinguishable without relying on red/green alone.

| Business dashboard | Graphs and statistics |
| --- | --- |
| Owner overview | Settled order value, paid orders, fulfillment backlog, refunds, unresolved cases, recorded contribution, game/service comparison and change against the previous period |
| Each game | Visits and conversion once instrumented, orders by service, settled value, repeat purchasing, delivery durations, refunds and support workload; include published games with disabled services as unavailable rather than broken |
| Boosting | Custom requests → quoted → accepted → paid → completed; fixed-package sales; requested rank changes; quote response time; waiting/active/overdue work; delivery commitments and recorded progress |
| Accounts | Submissions → approved terms → published → sold; time to sell; listing views once instrumented; owned versus consignment inventory; buyer commission, seller deductions, payout obligations and confirmed payouts |
| Shop | Product and region sales, paid orders awaiting dispatch, fulfillment age, retryable/terminal/uncertain results, actual supplier cost coverage, recorded contribution, discounts and price/availability freshness |
| Payments and finance | Invoice creation, hosted-checkout handoff, confirmed settlement, partial/late/uncertain receipts, reconciliation delay, refund obligations and completed refunds, crypto quantities separated by asset/network |
| Support | Open and waiting conversations, oldest unanswered message, first human reply time, resolution time and reopened cases; separate customer-waiting and staff-waiting states |
| Customers | New verified customer accounts, first and repeat purchases, order frequency and cohort retention, excluding staff identities and qualification data |
| News and guides | Published articles by game/category; measured reads and clicks into services once first-party analytics exists |
| Discounts | Discounted order count, discount value, recorded contribution, campaign/category/game comparisons and coupon competition outcomes; no claim of causal uplift without an experiment |
| Booster operations | Assigned work, workload, delivery timeliness, recorded progress and escalations; individual boosters see only their own authorized work |

"Game statistics" here means PLAYORA's operations for that game. A customer's promised win rate, entered account win rate, or selected rank is not evidence of match outcomes. A true achieved win rate needs an authoritative integration or a reviewed match-results recording workflow. Until then, display **Not measured**, never an invented percentage.

## Technical dashboards

| Dashboard | Coverage |
| --- | --- |
| Service overview | External availability, request volume, errors, latency, active incidents, data freshness and deployed version |
| Host and containers | CPU, available memory, OOM/restarts, disk/inodes, disk I/O latency, network and capacity trends |
| Website performance | API p50/p95/p99 by normalized route; product/image timings; browser errors; loading, interaction delay and visual stability split by desktop/mobile |
| Database | TiDB query/transaction latency and errors, connection pressure, TiKV storage/compaction, PD health and resource use; match dashboards to the deployed database version |
| Worker and jobs | Runnable backlog, oldest eligible job, leases, execution durations, failure rate, retries and reconciliation freshness by bounded job kind |
| Payments | Callback/reconciliation freshness, invalid signatures, provider request failure rates and delays, settled orders without expected workflow progress |
| Nexus | Read-only balance freshness, funding coverage, submission/status latency, blocked purchases, protected error classifications, uncertain attempts and catalog sync age |
| Media | Upload failures, scan queue/age, scanner definitions, storage errors, image delivery timings and unchanged-image responses |
| Mail | Login/notification queue ages, SMTP deferred/bounce rates, delivery latency and certificate status; remote acceptance is not proof of inbox placement |
| Security and access | Sign-in failures by panel, MFA failures, rate limiting, authorization errors and suspicious aggregate changes; exclude credentials and personal identifiers |
| Recovery and telemetry | Backup/restore verification state, missing scrapes, dropped telemetry, log ingestion limits and monitoring-server health; absent backups stay explicitly unavailable |

Measure browser experience with Core Web Vitals and image timing, so future improvements can be assessed without reducing image quality or effects. Initial reference goals are p75 LCP ≤2.5 seconds, INP ≤200 milliseconds and CLS ≤0.1, separated by device and accompanied by sample counts. These are measurement goals, not claims about current performance. [Google Web Vitals](https://web.dev/articles/vitals).

## Correct business numbers

- **Paid orders:** distinct business orders with verified settlement. Repeated callbacks, invoices, payment IDs, supplier attempts and replacement contracts do not add another sale.
- **Settled order value:** the agreed USD value for orders first settled in the selected period, using the immutable accepted price. Keep this separate from crypto receipt quantities, unsettled quotes and accounting revenue recognition.
- **Refunds and payouts:** show obligations separately from completed transfers. A pending seller payout is a liability, not money already sent. Use actual transfer evidence and its own date basis.
- **Contribution:** derive from the applicable ownership/settlement model, accepted seller terms, known supplier/acquisition cost, actual fees and allocated refunds. Consignment sales must not treat the entire account price as PLAYORA revenue. Unknown costs/fees make the figure provisional; never substitute zero. Show cash movements separately from earned contribution.
- **Historical prices:** use stored contract, discount, commission and cost snapshots, never today's catalog or markup. Do not sum unlike cryptocurrencies or convert them using today's exchange rate.
- **Funnel conversion:** use a defined cohort and observation window; do not divide unrelated counts of visits and payments from the same calendar day. Checkout handoff is not proof the provider page loaded or the customer paid.
- **Delivery duration:** measure the defined stage from its recorded start to confirmed completion; distinguish time awaiting payment, customer input and staff action. Show ongoing overdue work separately to avoid hiding slow unfinished orders.
- **Support response:** measure the first human staff response to a customer message, excluding system messages and reassignment events. Preserve a clear definition for business hours versus calendar time.
- **Time and history:** store UTC; display the selected timezone, including Asia/Tehran when desired. Distinguish current-state counts from events that occurred during a historical interval. Backfill only metrics supported by retained records.

Implement bounded incremental reporting aggregates with event deduplication, resumable watermarks and correction/rebuild support. Start with indexed reads and small aggregate tables in TiDB; a second analytics database is unnecessary at current scale. Use a reporting service identity with access only to the required projections. Grafana does not receive general production SQL credentials. Verify rollups against authoritative records and mark stale or incomplete data visibly.

Traffic, abandonment, article reads and real browser performance require new first-party instrumentation. Collect only necessary aggregate events, with privacy/consent handling appropriate to the deployment. Exclude admin/booster traffic from customer conversion. No session replay, form contents, credentials, chat content or fingerprinting. Browser blocking and consent mean visitor metrics are measured observations, not a census. Historical visits cannot be reconstructed reliably from the existing bounded log tail.

## Alerts and incident handling

Use severity, a duration threshold, evidence, an owner and a runbook for every alert. Start with a small actionable set and tune after a measured baseline. Historical failed jobs should remain visible without sending the same high-priority alert forever; alert on new failures, unresolved age and affected active work. Configuration-disabled features should display disabled, while unresolved historical obligations remain monitored.

| Situation | Initial response |
| --- | --- |
| Public HTTPS/API unreachable for repeated probes | Critical alert from the monitoring host; probe customer/admin/pro separately |
| Primary or monitoring heartbeat missing | Critical external notification; distinguish missing monitoring from healthy zero traffic |
| Primary disk below 30% free | Capacity warning; existing stricter absolute-space checks remain authoritative |
| Primary disk below 25% free, or forecast to hit its floor soon | Critical capacity alert before the unchanged 20% write-protection floor; the current snapshot already qualifies |
| New uncertain payment or supplier attempt | Immediate staff investigation; no automatic invoice/purchase retry |
| Nexus funds insufficient for already-paid ready work | Urgent operations alert with order drilldown in admin; never another customer charge |
| Nexus balance low but no paid work blocked | Warning based on expected demand and committed costs, with stale-balance detection |
| Paid order not dispatched or delivery aging beyond its defined expectation | Staff alert with the affected workflow; do not guess that a silent webhook means failure |
| Mail/job/media backlog ages exceed measured limits | Service-specific alert with age and count, avoiding noise from one isolated brief delay |
| TLS certificate approaching expiry | Warning at 14 days and critical at 7 days; private and public certificates included |
| Elevated errors or latency | Duration plus minimum request count; otherwise show insufficient traffic rather than a misleading percentage |
| Backup unavailable or restore verification stale | Persistent recovery-risk status and appropriate operational alert; monitoring does not provide a backup |

Choose a dedicated Telegram bot or private Discord alert channel as the primary destination, with an independent secondary channel if required. Do not rely on email sent by the same PLAYORA server for outage detection. Notifications contain service names and safe summaries, with authenticated dashboard links; no customer identifiers, financial addresses or secrets. Delivery tests need explicit authorization before messages are sent.

Use `up`, absence/freshness checks and collector-error signals for Prometheus rules. If Grafana-managed rules are introduced later, explicitly configure their No Data and Error behavior rather than treating missing data as success. [Grafana missing-data behavior](https://grafana.com/docs/grafana/latest/alerting/fundamentals/alert-rule-evaluation/nodata-and-error-states/).

## Access and privacy

Start Grafana behind a private VPN/SSH path, using individual accounts. A later browser-public monitoring hostname needs an MFA-capable access gateway with an explicit staff allowlist. Do not weaken PLAYORA's separate admin/customer/booster identities or reuse customer cookies for operations access.

The owner and designated technical administrators can view infrastructure dashboards. Business financial access follows explicit PLAYORA capabilities; boosters get their own performance views in their existing panel. Exports preserve authorization and audit controls. Public game counters remain a separate deliberately limited projection.

Grafana's dashboard/folder permissions are not sufficient to establish isolation of underlying data. Fine-grained data-source permissions are edition-dependent; keep the OSS technical installation restricted to trusted operators and keep sensitive financial/customer data in PLAYORA. [Grafana permissions](https://grafana.com/docs/grafana/latest/administration/roles-and-permissions/).

Use bounded labels such as service, normalized route, result class, game and job kind. Never use customer/order IDs, email addresses, raw URLs, exception text or tokens as metric labels. For logs, retain only allowlisted fields and optional opaque correlation IDs as searchable metadata, not indexed labels. Supplier raw responses remain in the existing protected diagnostics vault; do not copy them into Loki. [Loki label guidance](https://grafana.com/docs/loki/latest/get-started/labels/bp-labels/).

Keep all exporters, Prometheus, Loki and Alertmanager private. Pin and scan images; version dashboard JSON, alert rules and configuration in the repository. Collectors use bounded memory, queues, disk buffers and timeouts. Monitoring failures must not delay checkout, order submission or fulfillment.

## Capacity and retention

The preferred full setup is a **separate 4 vCPU, 8 GB RAM, approximately 80 GB SSD monitoring VPS**. A **2 vCPU, 4 GB RAM, 60–80 GB SSD** machine is a lower-cost metrics-first starting point, with logs enabled only after measured headroom supports them. These are engineering starting estimates for the present small deployment, not vendor minimums or a measured capacity result. The stack has no required hosted subscription; actual infrastructure/backup charges depend on the selected provider.

Keep only lightweight instrumentation/collectors on the primary host. Its current disk headroom needs restoration or expansion before adding local telemetry buffers; do not lower the 20% floor. A monitoring VPS can preserve troubleshooting history during a primary failure, but is not a substitute for a database/media backup destination.

Proposed initial retention and cadence:

| Data | Initial policy |
| --- | --- |
| Host/API/DB metrics | 30-second scrape; 30 days with an explicit size cap |
| Operational SQL aggregates | 60-second bounded refresh; expose collection age and failure separately |
| External availability | 30–60-second checks; no real purchases or sign-in messages |
| Supplier balance | Read-only refresh every 2–5 minutes, adjusted to documented provider limits; never one provider request per dashboard panel |
| Logs | Seven days, explicit retention, bounded ingestion and query concurrency; extend only after measuring volume |
| Business charts | One-to-five-minute refresh from durable rollups; longer history under the existing approved data-retention policy |
| Browser performance/events | Proposed 30-day aggregate analysis window; shorter bounded raw retention only if necessary and approved |
| Traces | Deferred initially; add sampled OpenTelemetry tracing if request/worker diagnosis warrants it |

Reserve space for operating system, images, indexes, write-ahead logs and compaction. Prometheus supports time and size retention, and recommends leaving storage headroom. Loki retention must be explicitly enabled; otherwise logs are retained indefinitely. Do not point monitoring log storage at the primary host's production media bucket. [Prometheus storage](https://prometheus.io/docs/prometheus/latest/storage/), [Loki retention](https://grafana.com/docs/loki/latest/operations/storage/retention/).

OpenTelemetry is an instrumentation and collection standard, not a database or dashboard replacement. Add tracing later for selected slow/error paths with aggressive redaction and sampling, rather than operating Tempo and a full tracing pipeline on day one. [OpenTelemetry](https://opentelemetry.io/docs/what-is-opentelemetry/).

## Implementation phases

| Phase | Deliverables | Completion evidence |
| --- | --- | --- |
| 1 Foundation | Confirm monitor hosting/access/notification route; deploy private Prometheus, Grafana and Alertmanager; external probes; host and database dashboards; disk and telemetry-loss alerts | Private access checks, capacity measurements, rule tests, authorized firing/recovery notification rehearsal and monitoring-host loss detection |
| 2 Application operations | Go/worker instrumentation; cached aggregates; Nexus, payments, media/mail dashboards; redacted Alloy/Loki pipeline | Scoped security/race tests, fixture error paths, redaction/cardinality checks, collector outage/backpressure and retention tests |
| 3 Business analytics | Metric dictionary, SQL aggregates, per-game/service/finance/support dashboards, comparison periods, authenticated drilldowns and exports | Isolated TiDB scenarios for duplicates, late payments, refunds, discounts, consignment/bought-first ownership, retries, timezones and rebuild reconciliation |
| 4 Customer experience | First-party funnel events, product/image timing, Web Vitals and frontend error grouping | Desktop/mobile browser checks, consent/redaction checks, verified sample labeling, blocked analytics and no impact on checkout |
| 5 Operational acceptance | Provisioned dashboard/rule versions, maintenance silences, runbooks, configuration recovery and measured storage/resource limits | Simulated metric/fixture incidents, external probe and alert recovery, source-to-dashboard reconciliation and owner walkthrough |

Use the owner's current **focused, server-side verification process**. No full repository suite unless separately requested. UI changes receive the scoped senior designer review; access, financial definitions and telemetry isolation receive senior engineering review. Failure drills use fixtures or isolated services; do not shut down production, create real payments/purchases or send test notifications without the applicable authorization. Normal signed deployment and fresh recovery approval still apply when implementation reaches release.

Monitoring is complete only when it can distinguish a quiet business from missing data, explain a delayed paid order without exposing private data, notify through an independent path, and reconcile business graphs to saved records. Attractive charts alone do not meet those conditions.

## Decisions needed before installation

1. Provide a separate monitoring host, or choose Grafana Cloud if avoiding another server is preferred. The recommended choice is the separate self-hosted VPS above.
2. Select Telegram or Discord for operational alerts and the people allowed to receive them. Any test messages will be separately authorized.
3. Approve the proposed telemetry-retention periods and private access method. Existing financial/legal retention and disabled customer deletion are unchanged.

No monitoring installation, alert delivery, financial operation or deployment was performed for this research. Only repository inspection, documentation research and bounded read-only server capacity/service checks were used.
