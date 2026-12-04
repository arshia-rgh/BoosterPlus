# PLAYORA final infrastructure purchase list

26 October 2026. Select ParsPack for both servers, live media storage and CDN. Select a separate ArvanCloud account for backups, matching the owner's preference for payment in toman. Start with monthly commitments.

**Published recurring base total: 22,419,000 toman per month.** Of this, 20,919,000 toman is ParsPack and 1,500,000 toman is ArvanCloud. These are public list prices, not a final invoice: taxes, usage beyond allowances, optional services and the existing server's upgrade credit or proration remain to be confirmed. No order, support message, payment or infrastructure change has been made.

## Purchase list

| Item | Exact selection | Published monthly base price |
| --- | --- | ---: |
| Main server upgrade | ParsPack **deVPS7-Linux**, Germany; **16 vCPU, 32 GB RAM, 300 GB SSD**, dedicated IP, **2,000 GB monthly server traffic**. Upgrade the existing deVPS6-Linux; preserve Ubuntu 24.04 LTS x86-64, installation, IP and mail PTR subject to provider confirmation. | **15,690,000 toman** |
| Operations server | ParsPack **deVPS5-Linux**, Germany; **4 vCPU, 8 GB RAM, 100 GB SSD**, dedicated IP, **1,700 GB monthly server traffic**. Request Ubuntu 24.04 LTS x86-64 and placement on a different physical host from production. | **4,530,000 toman** |
| Live media storage | ParsPack Cloud Storage: **200 GB, HDD, Europe, one month**, using its S3 interface. Require private access and separate permissions for clean public-delivery assets, private files and quarantine. | **400,000 toman** |
| CDN | ParsPack **Premium / ویژه**, monthly: **200 GB traffic**, advertised unlimited requests, **30 firewall rules, 30 page rules, 5,000 cache purges, 500 MB file limit**; WAF and rate-limiting controls are included in the public comparison. | **299,000 toman** |
| Independent backup | ArvanCloud Object Storage **Growth / رشد**, monthly: **500 GB standard storage, 2 TB traffic**, advertised 20,000 read/write requests. Use a separate account with private buckets and encryption before upload. | **1,500,000 toman** |
| **Total** | **Two permanent servers, live media, CDN and independent backup** | **22,419,000 toman** |

Sources: [ParsPack Germany VPS plans](https://parspack.com/vps/foreign/germany), [ParsPack storage calculator](https://parspack.com/cloud-storage), [ParsPack CDN plans](https://parspack.com/cdn), [ArvanCloud storage pricing](https://www.arvancloud.ir/fa/pricing/cloud-storage). Server and storage prices were read from the rendered public selectors with the stated monthly options.

The existing host is recorded as deVPS6-Linux in [production host setup](production-host-setup.md). The matching packaged VPS plans above are the purchasing recommendation. The separate custom cloud calculator showed higher 30-day equivalents of 16,612,200 and 4,632,600 toman; those prices are excluded from this total. The current public deVPS6 price is 7,970,000 toman, so the public monthly plan difference is 7,720,000 toman. This does not establish the amount due on the owner's existing contract.

The VPS page describes SSD. The owner previously obtained NVMe confirmation for the existing machine; reconfirm the expanded disk's storage type rather than treating the public SSD listing as an NVMe guarantee. Provider GB and operating-system GiB can differ.

## What the storage and CDN allowances mean

The 200 GB media allocation is a starting purchase allowance, not a measured launch requirement. Inventory all existing objects before migration, including drafts, quarantine and variants. Alert at 70% usage and expand before 80%, allowing for forecast upload growth. Keep original approved artwork bytes, resolution and effects unchanged.

Europe is selectable in ParsPack's storage calculator, but selecting it disables SSD and leaves HDD. Its FAQ still says all storage is in Iran. Obtain written confirmation of the ordered service's actual country, endpoint and availability before paying for a location-dependent migration. HDD-backed managed storage is an acceptable candidate for media behind a CDN, subject to measured upload and cache-miss latency.

**200 GB stored and 200 GB delivered are separate allowances.** A 2 MB image fetched 100,000 times transfers about 200 GB even though the stored image occupies only 2 MB. Server traffic allowances do not increase the CDN allowance. ParsPack's CDN terms reset traffic on the first day of the Gregorian month. [CDN terms](https://parspack.com/terms).

Premium is the first listed tier with WAF controls. It is a starting tier, not a traffic forecast. Ask for the cost of 1 TB and 2 TB monthly CDN delivery, the per-GB overage rate, and what happens when the allowance is exhausted. The listed Professional tier costs 999,000 toman/month and includes 400 GB; its additional 700,000 toman would make this configuration 23,119,000 toman/month. Choose a larger delivery allowance from actual expected visits and bytes per visit rather than buying rules that are not needed.

## Independent backup choice

Use **ArvanCloud Growth** as the toman-billed backup purchase candidate. Its 500 GB allocation replaces the earlier provisional 250 GB usage allowance; retained generations depend on measured archive size, changes and retention. The plan also includes versioning and bucket policies. Versioning does not by itself prove immutable retention or protection against a compromised administrator. [ArvanCloud plan features](https://www.arvancloud.ir/fa/pricing/cloud-storage).

Keep buckets and individual objects private; ArvanCloud documents those access settings separately. Keep administrative/retention credentials and independent recovery copies of decryption keys outside the production and monitoring servers. The backup producer still needs narrowly scoped storage credentials and protected runtime encryption material for Restic and database backups. Separate writing, restoration and retention/pruning privileges. Confirm the destination's physical region and underlying hosting separation from ParsPack during setup. [ArvanCloud private bucket guidance](https://docs.arvancloud.ir/fa/object-storage/).

Qualify the pinned Restic and TiDB backup workflows with an isolated upload/restore before relying on this destination. Confirm list, multipart, checksum and version behavior, and test a protected-generation design. Object Lock support has not been established; do not describe this purchase as an immutable backup solution until that protection is demonstrated. A separately held encrypted offline recovery copy can add protection while that design is settled.

Backups must include a consistent database recovery point, matching media, required mail/configuration, release artifacts and independently recoverable keys. Once media moves out of the server, a server-disk backup alone is incomplete. Measure retained bytes and restoration time before selecting deletion/retention automation; 500 GB is not a retention or recovery-time guarantee.

ArvanCloud meters requests beyond its included allowance. Its current detailed table lists 500 toman per 10,000 extra reads and 6,000 toman per 10,000 extra writes in the first paid Growth bands, and 850 toman per extra downloaded GB in the first paid transfer band. The page contains conflicting storage-overage rates in its table and FAQ; confirm the actual tariff and package accounting in the invoice. Fund the account for expected usage beyond the 1,500,000 toman base.

## Details for the supplier quote

Request a written quote covering these points before checkout:

1. Upgrade the existing Germany deVPS6-Linux to deVPS7-Linux without reinstalling. Confirm data preservation, IP/PTR, partition expansion, console/rescue access, restart/downtime and the exact amount due after credit or proration.
2. Quote deVPS5-Linux separately, with Ubuntu 24.04 LTS, physical-host separation, CPU sharing policy, sustained network and disk limits. State all setup, IPv4 and recurring charges and taxes.
3. Quote 200 GB European HDD S3 storage for one month. Confirm actual region, private scopes, application credentials, checksum compatibility, expansion procedure, request charges, and upload/download charges including traffic to the CDN and to independent backups.
4. Quote Premium CDN for the required website/media hostnames. Confirm domain/subdomain coverage, 200 GB allowance and reset rules, extra-traffic tariffs at 1 TB and 2 TB, purge API and quota semantics, cache bypass, origin TLS verification, and the ability to disable all image transformations. Confirm whether existing DNS delegation can be retained or a separately reviewed DNS migration is required.
5. Confirm ArvanCloud Growth's total after tax, selected region, storage/transfer/request allowances, overage behavior, restricted credentials and protected-version retention options.

These questions are prepared for the owner; they have not been sent to either provider. The base total excludes temporary restoration/load-test machines, migration overlap, optional snapshots/support and external uptime-check subscriptions.

## Provisioning order

First establish the independent backup destination and verify a recovery point on an isolated temporary restore machine. Then expand production and prepare the operations server. Qualify the 32 GB application resource profile, migrate media with checksums and recovery coverage, and introduce the CDN with safe caching rules. Continue with the security and monitoring implementation afterward.

The 8 GB operations host is for bounded monitoring and private technical tools. Keep the current business backoffice with the application initially; use temporary separate machines for substantial load tests and full restoration. This design still has one production application host, so hardware purchase alone does not establish high availability or public-launch readiness.

Follow the [infrastructure rollout plan](infrastructure-purchase-plan-2026-10-25.md) for access, recovery and release constraints. This purchase list supersedes that plan's earlier provider candidates; it authorizes no production resize, outage, migration or DNS change.

Independent infrastructure review passed for document accuracy after corrections to key custody, capacity wording and observation dating. Price arithmetic, local links and whitespace checks passed; the repository checks passed. Provider integration, restoration and production capacity remain to be qualified.
