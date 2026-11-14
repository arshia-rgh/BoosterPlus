# PLAYORA infrastructure purchase specifications and rollout plan

25 October 2026; provider selection updated 26 October. Purchase specifications requested by the owner before ordering. No purchase, server resize, deployment, DNS change or test workload has been performed.

The owner selected ParsPack for the core infrastructure and prefers toman billing for independent backups. Use the [final purchase list and published prices](infrastructure-purchase-list-2026-10-26.md): ParsPack deVPS7-Linux, deVPS5-Linux, 200 GB European HDD object storage and Premium CDN; separate ArvanCloud Growth storage for backup qualification. Public base total is 22,419,000 toman/month, with final invoice, regional availability and usage charges still requiring confirmation. This supersedes the earlier Cloudflare R2/CDN and native-S3 provider candidates without changing the recovery and migration requirements below.

Proceed with the proposed **16 vCPU, 32 GB RAM, 300 GB main server** and **4 vCPU, 8 GB RAM, 100 GB operations server**, with an important allocation change: reserve the second server for monitoring and private operational tools. Include managed object storage for growing live media, CDN delivery for eligible public assets, and independently protected backup storage. Rent separate temporary machines for substantial testing and full recovery rehearsals.

Media clarification from the owner's follow-up: live-media storage and backup storage are separate purchase/workload categories. The earlier recommendation to defer external live media is replaced by the target architecture below; existing local storage remains the source until a reviewed migration passes. This is a refinement of the purchase specifications, not a production migration authorization.

Infrastructure comes first. Basic access controls, private networking and a verified backup are part of safe infrastructure preparation; the broader security work and monitoring/business dashboards follow after the machines are ready. This layout improves capacity and recovery options but remains a single production application host, without automatic failover.

Related plans: [security assessment](security-hardening-proposal-2026-10-25.md), [monitoring and analytics](monitoring-and-game-analytics-2026-10-25.md).

## Purchase list

| Item | Specification to request | Purpose and recommendation |
| --- | --- | --- |
| Main server upgrade | **16 vCPU, 32 GB RAM, 300 GB persistent SSD/NVMe**, existing x86-64 Ubuntu 24.04 installation, Germany location, retain current IP/PTR if possible | Website, API, workers, PLAYORA admin, database, scan/processing workspace and current mail. Existing media remains here until verified migration to managed storage. Prefer an in-place resource expansion without reinstalling the OS. Provider must confirm the procedure and downtime. |
| Operations server | **4 vCPU, 8 GB RAM, 100 GB persistent SSD**, x86-64 Ubuntu 24.04 LTS, expandable disk | ParsPack deVPS5-Linux in Germany for Prometheus, Grafana, Alertmanager, bounded Loki/Alloy workloads, private operations tools and restricted backup coordination. Request physical-host separation and retain an external heartbeat elsewhere. |
| Managed live-media storage | **200 GB ParsPack European HDD S3 storage**, private by default, expandable; separate public-delivery, private and quarantine scopes | Monthly starting allocation, subject to actual region and SDK/checksum/access/recovery compatibility. Budget storage, requests and delivery separately from backups. |
| Managed backup object storage | **ArvanCloud Growth standard object storage**, independently administered, **500 GB** included, expandable | Encrypted Restic archives, SQL bases/logs and protected recovery generations. Replaces the provisional 250 GB usage budget with the selected bundled allowance; neither figure guarantees retention. |
| Temporary test and restore target | Hourly/on-demand machine; **16 vCPU, 32 GB RAM, 300 GB** when validating the proposed production profile | Full isolated restoration and representative application/database qualification. Size recovered storage from actual data and working-space requirements. Retain required evidence before retiring resources. |
| Temporary load generator | Start with **2–4 vCPU, 4–8 GB RAM, 20–40 GB disk**, on a separate machine from the target | Bounded HTTP load against synthetic fixtures. Scale from measured generator CPU/network/memory use; browser-heavy journeys need separate sizing. Do not reserve this permanently until usage warrants it. |
| CDN and web protection | **ParsPack Premium**, monthly, with 200 GB delivery allowance and WAF controls | Introduce after the infrastructure baseline, through a distinct routing/cache rollout. Confirm extra traffic and domain/DNS requirements before purchase; existing Cloudflare DNS remains until a reviewed change. |

Request explicit sustained network limits and monthly transfer/overage terms for both servers. A 1 Gbit/s port is preferred, but the advertised link speed is not guaranteed sustained bandwidth. Ask for CPU sharing/fair-use policy, storage IOPS/throughput limits, console access, snapshot options and expansion limits. Dedicated CPU resources are preferable where affordable; shared-vCPU behavior must be measured.

Provider GB and operating-system GiB may differ. Record usable filesystem size and actual available RAM after provisioning, and budget from those values. Do not assume a plan advertised as 32 GB exposes exactly 32 GiB.

Current public list prices are recorded in the final purchase list. Account-specific upgrade charges, final invoice, physical placement and downtime remain unconfirmed. These are specifications for obtaining a quote, not an order or acceptance of commercial terms.

## Main server suitability

The read-only sample at **22:58 Asia/Tehran on 25 October 2026** found:

- Root filesystem capacity: 154,894,188,544 bytes, about 144.25 GiB.
- Used: 122,051,325,952 bytes, about 113.67 GiB; available: 32,826,085,376 bytes, about 30.57 GiB.
- Application installation directory: 6,604,201,984 bytes, about 6.15 GiB.
- Qualification directory: 24,299,401,216 bytes, about 22.63 GiB.
- Deployment uses the current `single-16gb` profile and self-hosted database/storage.

The installation-directory size is a useful preliminary recovery-data measurement, not a complete backup inventory or compressed archive estimate. Required runtime files, keys, release bundles, protected evidence, database logs and retained generations must also be accounted for. The whole used filesystem is not the same as business data; source, tests and historical evidence remain preserved.

At unchanged usage, a 300 GB usable filesystem would offer roughly 178 GB free before filesystem overhead/reservations and subsequent growth. Actual capacity must be checked after expansion. This should materially improve the present tight storage position and clear the existing 64 GiB media-capture prerequisite, but it does not remove the capture's 32 GiB/eight-minute bounds or prove future growth is safe.

The repository currently defines only `single-16gb` and `single-64gb`. The latter requires 60 GiB RAM and 900 GiB disk; it is unsuitable for the proposed machine. Initially retaining the existing conservative container limits during the hardware expansion is possible. A distinct **32 GB deployment profile** must then be designed and qualified to use the additional resources deliberately, preserving operating-system headroom, database configuration, resource ceilings and storage guards.

This remains PLAYORA's custom single-host deployment. It is not PingCAP's standard distributed production topology, and larger hardware alone does not prove a concurrent-user limit or high availability. Validate representative workload and recovery behavior before making capacity promises. [PingCAP hardware requirements](https://docs.pingcap.com/tidb/stable/hardware-and-software-requirements/).

## Operations server boundaries

The 4 vCPU/8 GB/100 GB machine is a reasonable starting candidate for modest, bounded monitoring. Begin with essential host/database metrics and alerts; introduce logs with strict ingestion/cardinality/retention limits. Measure before extending history or adding more services.

An initial planning envelope is 15 GiB for the OS/tools, a 25 GiB metrics area, 20 GiB for logs, 5 GiB for operations/cache and at least 20 GiB left free. This is not a preconfigured partition layout. A 100 GB decimal disk provides about 93 GiB before overhead, so measured usable size determines the final allocations. In a 25 GiB Prometheus area, start its retained-block ceiling no higher than about 20 GiB; WAL, head chunks and compaction need their own room. Initial targets might be 14 days of metrics and 7 days of logs, with size/ingestion bounds able to shorten history. [Prometheus storage guidance](https://prometheus.io/docs/prometheus/latest/storage/), [Loki deployment modes](https://grafana.com/docs/loki/latest/get-started/deployment-modes/).

The server may host private technical dashboards and small operational tools. The existing PLAYORA business backoffice stays with the application/API initially. Moving it introduces another availability/network boundary and does not itself isolate its database permissions. Business analytics can be added through the existing admin application as proposed; heavy reporting should receive bounded queries/aggregates rather than unrestricted SQL access from Grafana.

Do not use this server for stress testing, browser-worker farms, large builds, a second full TiDB stack or the only backup archive. The current full small-host profile requires at least 15.5 GiB physical memory including headroom, already exceeding this machine's 8 GB. A test can exhaust CPU, disk or network precisely when monitoring is needed to observe it. Even a larger secondary would retain that shared-failure problem.

Backup coordination here means restricted status/receipt checks and narrowly scoped orchestration. The database/media backup producers still need appropriate access to their source services. Dashboards must not receive an unrestricted root key, production SQL credentials, backup deletion authority or the only copy of recovery keys.

## Backup storage specification

Add independent managed object storage now for recovery. S3 is a storage interface; configuring a backup destination and migrating live media are separate changes. The media migration below must update recovery coverage explicitly.

The selected purchase candidate is **ArvanCloud Growth standard object storage**, paid in toman, subject to account availability, physical separation, commercial terms and the pinned Restic/TiDB BR workflows passing. Keep the first recovery copy immediately accessible. [ArvanCloud storage plans](https://www.arvancloud.ir/fa/pricing/cloud-storage), [Restic repository backends](https://restic.readthedocs.io/en/stable/030_preparing_a_new_repo.html), [TiDB backup storage](https://docs.pingcap.com/tidb/stable/backup-and-restore-storages/).

Request these capabilities before selecting the service:

- Private buckets, verified HTTPS, scoped identities, separate administrative recovery and account MFA.
- Support for the actual list/read/write/delete/multipart operations used by the pinned tools, plus separately restricted restore credentials. An S3 marketing label alone is insufficient.
- Independent failure domain from the primary server, transparent storage/API/download charges, and enough retrieval bandwidth for the recovery-time target.
- Versioning and an immutable-generation option that can be qualified without breaking active backup locks, temporary objects, pruning or SQL-log retention.
- Expandable capacity and usage/billing alerts. Do not set a low hard quota that silently prevents the next backup.

Use separate namespaces and identities for Restic archives, SQL bases/logs, and any future Loki objects. Backups and public CDN media must never share public access policies. Hold decryption material independently of the host and of the archive it decrypts. Do not enable an irreversible retention policy across an active repository without testing the design; Object Lock protects object versions and interacts with deletion/versioning behavior. [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html).

The selected 500 GB backup allowance replaces the earlier 250 GB planning budget and remains expandable. Final storage and transfer forecasts require the first complete archive, daily changed data, SQL-log generation, retention periods and protected-generation count. Measure these before setting retention automation. A 100 GB secondary disk might hold some current archives but is not the recommended durable archive or proof of recovery.

## CDN recommendation

Include ParsPack Premium CDN/web protection in the rollout after the base infrastructure is stable. Confirm its hostnames, DNS integration, traffic/overage terms and application compatibility before activation. The provider choice is not permission to change DNS immediately.

Start with verified public static build assets. Preserve exact artwork bytes and disable image transformations/recompression. Keep authenticated HTML, APIs, checkout, admin/booster pages, credentials and private uploads outside shared caches. Uploaded artwork whose availability depends on current publication checks should continue bypassing shared caches until revocation/invalidation is explicitly qualified. Avoid a broad “cache everything” rule.

Use verified origin TLS, preserve trusted client-IP handling and test origin restrictions before relying on the edge. Keep provider callback signatures/raw bodies intact and avoid interactive challenges on those routes. A CDN does not replace backups or make a failed application database available. Mail sharing the origin IP also means web proxying alone cannot conceal the server. Confirm the selected provider's actual configuration and controls through its [CDN documentation](https://docs.parspack.com/cdn/).

Prepare managed live media as part of the expanded infrastructure scope, then migrate it through the separate qualification below. A CDN can also accelerate eligible objects from the existing origin during transition; external storage is not a technical prerequisite for caching.

## Live media storage and separation

**Recommended target: main application server + operations server + managed live object storage + CDN + independently protected backup storage.** This does not require purchasing a third always-on VPS to run a storage service ourselves.

Object storage keeps the durable working files. The CDN caches eligible public bytes nearer visitors to improve delivery and reduce origin traffic. Backups retain recoverable history after accidental deletion, compromise or application failure. None of these functions replaces the other two.

| Media class | Storage and delivery policy |
| --- | --- |
| Bundled site artwork and public build assets | Preserve exact bytes. Deliver eligible versioned public assets through the CDN; keep a reproducible release/source copy. |
| Published game, shop, article and account-listing images | Managed object storage with only explicitly approved clean renditions eligible for public delivery. Preserve existing publication and revocation behavior before enabling shared caching. |
| Private customer/staff attachments, order evidence and drafts | Private managed storage, no anonymous bucket/custom-domain access. Keep session-bound access checks and no-store delivery through the application initially. |
| New or rejected uploads | Separate private quarantine scope. No public/CDN delivery; retain size/type/checksum/pixel checks, malware scanning and the existing fail-closed transition to clean objects. |
| Recovery copies | Encrypted storage with a separate administrative identity/account and preferably a different provider from live media. The application and CDN must not be able to delete the only recovery generations. |

Public and private media can use the same managed storage provider with separate buckets and least-privilege identities; they do not need separate servers. The operations server keeps only its bounded telemetry and configuration. Neither its local disk nor the live-media bucket is the sole recovery archive.

Use the selected ParsPack object-storage service with ParsPack CDN, subject to region confirmation and qualification of the actual pinned SDK, SHA-256 upload behavior, reads/deletes, error handling and recovery tools. A generic S3 label does not establish AWS feature parity. Public storage and CDN charges are separate, and download/request tariffs require confirmation. [ParsPack storage](https://parspack.com/cloud-storage), [ParsPack CDN](https://parspack.com/cdn).

Keep private buckets private. A direct public bucket domain exposes objects outside PLAYORA's request-time authorization, so it must not be attached to the existing mixed/draft/private storage. Current artwork and listing-image routes recheck publication/access on each request; caching must retain that protection or remain bypassed. Purge/invalidation, withdrawal and direct-origin access require explicit verification. Previously downloaded bytes cannot be recalled.

The current application already uses an S3 client against self-hosted storage. It currently has one configured media endpoint/bucket, so introducing bucket separation and a CDN publication path needs reviewed application/configuration work, not simply changing an endpoint. Preserve private downloads' session binding; a shareable presigned storage URL alone would change that security model. [Storage implementation](../backend/internal/media/storage.go), [media configuration](../backend/internal/config/media.go), [private upload design](private-media-design.md), [artwork checks](../backend/internal/artwork/store.go), [listing-image checks](../backend/internal/media/listing_images.go).

Start with the selected 200 GB monthly live-storage allocation, usage alerts and a verified expansion procedure before the quota can interrupt uploads. Forecast from original/quarantine objects, clean outputs, artwork variants, retained drafts and growth. For scale only, 10,000 files averaging 2 MB equal roughly 20 GB before those additional copies; this is an illustration, not PLAYORA's measured media size. The previously measured 6.15 GiB installation includes more than media and cannot determine the live-media allocation. The separate 500 GB backup allowance must grow with retained live data and SQL history.

Migration acceptance: inventory all referenced objects and checksums; copy privately; reconcile writes during the copy; verify object counts, sizes, hashes and access behavior; switch reads/writes under a controlled cutover; retain a recovery path that accounts for new writes. Preserve image bytes, resolution, crops, publication state and existing private-media processing. Do not delete the old storage merely because uploads work on the new service.

Update backup capture/restore to include remote media at the matching SQL recovery point. After migration, a filesystem backup of the main server alone no longer contains the complete media state. Prove restoration from the independent backup when live object storage is unavailable. Versioning can help with accidental overwrites/deletions, but versioning under the same compromised administrative account is not an independent backup. [S3 versioning behavior](https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html).

## Infrastructure rollout order

| Step | Work | Evidence before continuing |
| --- | --- | --- |
| 1 Quote and provider confirmation | Obtain the two server quotes and separate live-media/backup storage terms. Confirm in-place expansion, IP/PTR preservation, disk/partition procedure, expected restart/downtime, console/rescue access and provider snapshot support. | Exact selected products, charges and maintenance procedure are reviewable. No provider change is assumed from a generic upgrade advertisement. |
| 2 Prepare independent recovery | Create the selected private backup destination and independent key custody; provision a temporary restore target. Prepare the existing consistent cold-backup procedure and supplemental provider snapshot. | Backup source inventory, permissions and maintenance plan checked before taking the snapshot. Cold backup deliberately pauses the site/mail and does not require making a full local archive first. |
| 3 Protect the existing state | In an agreed maintenance window, capture and verify an encrypted recovery point and rehearse restoration on the separate host. Keep restored workers/mail/external actions quarantined. | A usable recovery result before resizing; snapshot-only assurance is insufficient. Do not substitute an old application's schema for the current one. |
| 4 Expand the main server | Perform the approved provider resize; verify disk expansion, memory/CPU, networking, current services and kernel state. Retain initial conservative container limits. | Fresh access works; filesystem/backup data remain intact; expected ports/TLS/services work; storage guards remain enforced. |
| 5 Prepare the operations host | Install the supported base OS, key access, private connectivity, restricted service access, updates, time synchronization and bounded logs. Start minimal independent HTTPS/heartbeat checks without waiting for the full monitoring stack. | Host and connection inventory, independent recovery access and no accidental public metrics/database interfaces; notification delivery testing remains separately authorized. |
| 6 Qualify the infrastructure profile | Implement/review the explicit 32 GB resource profile and exercise startup/resource/recovery behavior in isolation before applying it through the normal release path. | Focused server checks and independent review; recorded headroom and compatible signed artifacts. |
| 6a Qualify and migrate live media | Prepare private storage scopes and independent backup coverage; verify the selected provider with fixtures; copy/check existing objects and perform a controlled cutover. | Permissions, scanning, bytes/checksums, publication/revocation, concurrent writes, recovery and rollback behavior pass before retiring any source copy. |
| 7 Start security and monitoring implementation | Implement essential external checks/alerts, then the two documents' hardening and monitoring stages. Introduce the CDN as its own reviewed change. | Independent alert delivery, monitored backup freshness, targeted security evidence and cache/routing checks. |
| 8 Review broader public launch | Measure the agreed workload and review unresolved launch risks against the actual deployed release. | Explicit owner decision based on current evidence, rather than the purchased server specification. |

The backup-before-resize order is a recommendation for protecting the existing live service. The earlier initial-launch backup deferral remains historical context; this document neither reuses consumed release exceptions nor silently claims unfinished recovery is complete. No outage, live message or financial transaction is authorized by the purchase-specification step.

## Capacity and launch acceptance

The latest repository delivery record is **7a738e1 at schema 53**; the earlier security report's schema 52 baseline is historical. Re-read the active release at implementation time because concurrent MFA195 and other work may advance it. Never restart a schema 52 application against schema 53. Preserve ongoing work and existing checkout/Nexus settings.

The website is already publicly reachable with purchases enabled. Treat the requested public launch as readiness for a wider launch/promotion. The proposed infrastructure is a reasonable candidate, but the purchase itself is not a readiness pass.

Retain the existing planning targets: 100 active sessions and 20 API requests/second, ordinary API p95 below 500 ms and estimates below 750 ms under the defined fixture conditions, persisted chat visibility within two seconds, 15-minute recovery point and four-hour safe recovery time. These are targets requiring measurement; they are not promises supported by the hardware table.

Run significant application/database load against an isolated representative target using synthetic data and provider fixtures. Keep the load generator separate and observe its headroom so it does not distort results. A small on-demand generator is a starting candidate, not a guarantee for every browser/API workload. The existing fixture harness is loopback-bound; do not tunnel production into it or disable its guard to use another machine. A remote generator requires a reviewed isolated-network runner arrangement, or a separate temporary setup that preserves equivalent restrictions. [Existing qualification contract](../production/QUALIFICATION.md), [k6 load-generator guidance](https://grafana.com/docs/k6/latest/testing-guides/running-large-tests/).

Use focused server checks and the normal signed-release/preflight procedure. This plan does not restore automatic full-gate runs or authorize live payments, purchases or external test messages. Reconcile older launch documents with the owner's later decisions before defining the final launch checklist.

## Provider questions to settle before ordering

1. Can the existing main server become 16 vCPU/32 GB/300 GB without reinstalling, losing data or changing its IPv4/PTR, and what downtime is required?
2. Is the 300 GB disk persistent and expandable, what usable size will the guest see, and who expands the partition/filesystem?
3. What are the CPU-sharing policy, storage limits, network limits, monthly allowance and total recurring/upgrade charges?
4. Is browser console/rescue access available if SSH fails, and what exactly does a provider snapshot cover and retain?
5. Can the operations machine be physically separated from the main host, and are all required outbound connections and private networking supported?
6. For storage, what are API/download charges, versioning/immutability behavior, access controls and expansion terms?

The independent infrastructure reviewer passed the original two-server/backup allocation and flagged two important constraints: the new main profile must be qualified, and the 8 GB secondary cannot serve as the full recovery/test host. Its suggestion to start minimal independent checks as soon as the operations host is ready is incorporated above. The later live-media/CDN refinement is based on the owner's follow-up and source/provider-document review; the earlier verdict does not qualify that new migration. Purchase terms and selected providers remain to be confirmed; no account-specific price is invented here.
