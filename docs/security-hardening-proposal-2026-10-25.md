# PLAYORA security assessment and hardening proposal

25 October 2026. Prepared for the owner. Research and proposal only.

PLAYORA already has meaningful application and container security. The most urgent improvement is **recoverability**: the latest release has no qualified off-server application recovery, and the current server does not have enough free space for the existing continuous media-backup procedure. Independent alerting, protected administrative access and completed patch maintenance follow closely. Website work should then address specific gaps while preserving the controls already in place.

Recommended decision: approve a staged hardening program beginning with storage, independent encrypted backups and external alerting. Keep the present single-server application architecture initially; add independent recovery and monitoring services. Consider edge protection and moving mail later through separate reviewed changes. No production settings, accounts, firewall rules, application code or DNS were changed for this assessment.

## Assessment scope and confidence

Three independent AI reviewers worked in senior specialist roles: application security; infrastructure and cybersecurity; and recovery, incident response and software supply chain. The lead review reconciled their findings, checked selected source evidence and performed narrow live reads. These are independent review passes, not human professional certification or a completed penetration test.

The source snapshot was `7a738e1fb0e5722790dd11404c9800adfefa516a`. The latest documented deployed release was signed `99ddf08b7c80d677c374d56b7187af14412f69bb`, schema 52. The inspected identity, frontend security, media, payment, public shop/news and core infrastructure files match that deployed baseline. Newer supplier work is separate and is not treated as deployed security evidence.

Evidence labels used below:

- **Live:** narrow SSH configuration/status reads or ordinary DNS/HTTPS requests on 25 October. No customer records or secret values were retrieved.
- **Source:** behavior established in inspected code/configuration. This establishes implementation, not complete runtime effectiveness.
- **Recorded:** dated release or operational evidence, with its original limitations retained.
- **To verify:** an account, provider, operational or exposure check still needed before drawing a conclusion.

No intrusive scan, password attack, exploit attempt, load test, restore, reboot, live invoice, purchase, payment, email or notification test ran. The review did not establish a critical authentication bypass or a current compromise. A fresh vulnerability inventory and an independent penetration test remain useful next-stage verification; old scan totals are not today's vulnerability count.

## Confirmed starting position

| Area | Evidence and implication |
| --- | --- |
| Public services | Live host listeners are TCP 22, 25, 80 and 443 on IPv4/IPv6. Webmail 18443 and IMAPS 993 bind to loopback. Database and object-storage ports are not host-published. This is a host-side observation; a separate external reachability check is still required. |
| SSH | Live password and keyboard-interactive authentication are disabled; maximum authentication attempts are 3 and login grace is 30 seconds. Root key login remains possible. TCP and agent forwarding are enabled. |
| Operator privileges | The `playora` operator has unrestricted passwordless sudo and Docker membership. Both enable complete host administration. The private deployment and qualification directories are mode 0700. |
| Containers | All 13 inspected containers have `docker-default` AppArmor, no privileged mode and `no-new-privileges`. Application, frontend, database, storage, object gateway and webmail containers use non-root identities, read-only root filesystems and dropped capabilities. Scanner and mail have documented exceptions. |
| Firewall | UFW is active with default incoming deny; the four expected public TCP ports are allowed. The inspected `DOCKER-USER` chain is empty. Docker's effective forwarding rules need their own review; UFW alone is insufficient evidence. |
| Disk | At 22:24 Asia/Tehran, available space was **33,043,021,824 bytes, about 30.77 GiB or 21.33%** of the 144.25 GiB filesystem. The existing 20% free-space floor is close. The small-host media capture requires **64 GiB free**, so that operation would fail its current prerequisite. |
| Updates | Ubuntu automatic daily updates are configured; APT timers are enabled and the latest upgrade service completed successfully. The running kernel is `6.8.0-146-generic`; the reboot marker names `linux-image-6.8.0-147-generic` and `linux-base`. A planned restart is needed to complete that kernel transition. This does not establish a particular exploitable CVE. |
| Website headers | Ordinary HTTPS HEAD requests to the homepage and admin/booster login pages returned 200, a nonce-based CSP, HSTS, `nosniff`, frame denial, restricted browser permissions, `no-referrer` and `no-store`. HSTS appears twice; consolidating that is minor housekeeping. |
| DNS and email | Apex and admin DNS resolve directly to the origin server. Current DMARC is `p=none`. CAA permits several certificate authorities. One resolver returned no DS answer; confirm delegation with authoritative and independent resolvers before concluding DNSSEC is absent. |
| Monitoring | No PLAYORA monitor/watchdog, Prometheus, Grafana, Loki, Alloy, Netdata, Alertmanager or application backup/PITR service/timer was found in the inspected unit/container inventory. The package metadata backup timer is not an application backup. Provider/external monitoring and differently named jobs remain unverified. |
| Recovery | The latest delivered release explicitly records absent qualified off-host recovery and unqualified application rollback. Retained signed images cannot reconstruct lost database/media state. |

The current application also has host-only Secure/HttpOnly sessions, separate portal identities, staff MFA, CSRF/origin checks, fresh authorization for sensitive actions, encrypted credential storage, quarantined/scanned uploads and verified payment evidence. Its release process binds source, image digests, schema and software inventories to an independently held signing key. Preserve these foundations.

## Prioritized findings and proposed acceptance

Priorities indicate proposed work order and business impact, not CVSS scores. **P0** means start immediately after implementation approval; **P1** means the first hardening phase; **P2** means planned strengthening after prerequisites.

### P0 Recover the business after server loss

**Finding:** qualified off-host application recovery is still absent in the latest delivery record. The existing small-host media-capture path requires 64 GiB free, more than twice the observed available space. Confidence: high, from recorded release evidence, source and live capacity.

Expand storage or move appropriate workloads/data to separately provisioned capacity. Size the change for production growth, backup capture, image downloads and working headroom; simply reaching 64 GiB free today is not a long-term capacity plan. Preserve the existing 20% floor and stricter operation-specific reserves. Do not delete evidence, data or retained releases to force a passing result.

Configure the existing Restic and TiDB recovery tooling with an independent destination and independently held recovery keys. Include SQL, private/public media, required runtime configuration, encryption keys, mail and signed releases. Keep backup administration separate from routine application credentials, with independently protected immutable/offline generations using a design compatible with Restic and BR operations.

Retention and pruning must preserve a usable SQL base, every required log segment, matching media and the necessary key versions. Qualify pruning/object-lock interactions and verify restoration after retention changes.

The current cold backup pauses the site and mail. It can establish an initial consistent recovery point in an approved maintenance window; it is not a 15-minute online backup strategy. Continuous SQL logs need matching media and required runtime/key state. The repository's **15-minute recovery point objective** means at most that much lost committed work; its **four-hour recovery time objective** means time to resume safely. Both remain targets until measured.

**Done when:** an independent clean machine restores a specific SQL/media point using separately held keys and the compatible release; integrity and representative business records are verified; restored sessions are invalidated; workers, mail and external purchases remain quarantined until reconciliation; measured recovery meets the agreed objectives. Test unavailable storage, missing/wrong keys and incomplete backups. A failed or stale backup must alert.

Owner: infrastructure/recovery engineer, with owner decisions on storage, custody, retention and downtime. Evidence: [latest release](loading-performance-2026-10-25.md), [backup procedure](../production/BACKUP.md), [recovery procedure](../production/RECOVERY.md), [small-host budgets](../production/deploy/capacity.py), [capture guard](../production/deploy/media_backup.py). The generic 100 GiB statement in `PITR.md` should be reconciled with the actual 64 GiB small-host profile during implementation, without weakening either profile.

### P1 Detect incidents when the primary server is unavailable

**Finding:** useful monitoring code exists, but its expected installed services and a working independent notification chain were not found. Confidence: high for the inspected local inventory; external provider coverage is unverified.

Use the separate [monitoring and game analytics proposal](monitoring-and-game-analytics-2026-10-25.md) as the shared architecture. Place monitoring storage and an external heartbeat outside the primary failure domain. Keep dashboards private and do not give them the Docker socket or general production SQL credentials. An initial lightweight external availability/heartbeat check should not wait for every dashboard.

Alert on loss of HTTPS or heartbeat, low disk/inodes, backup failure/staleness, certificate expiry, security-update backlog, unusual privileged authentication, new privilege changes, scanner failure, stuck payment reconciliation and uncertain supplier outcomes. Copy selected redacted security events off-host so host compromise cannot erase all evidence. Define an owner, escalation path and recovery message for each actionable alert.

Preserve the existing small-host disk warning of 72 GiB where that monitor applies. Percentage alerts in the monitoring proposal are supplementary; they must not replace stricter absolute-space requirements. Missing telemetry must not look like a healthy zero.

**Done when:** approved synthetic incidents produce independently received firing/recovery receipts, missed-monitor detection and retry behavior. Show that a web/mail-host outage still produces an alert. Agree log retention and access; exclude credentials, OTPs, raw private messages and payment/provider secrets.

Owner: operations engineer and named incident responder. Evidence: [operations guide](../production/OPERATIONS.md), [monitor implementation](../production/deploy/monitor.py), live inventory. Guidance: [NIST incident response](https://csrc.nist.gov/pubs/sp/800/61/r3/final).

### P1 Reduce the impact of a stolen administrative identity

**Finding:** a stolen operator key can provide unrestricted root access; staff application authentication uses manually entered email/TOTP factors, which do not resist real-time phishing. Confidence: high, live privileges and source. These are exposure and hardening findings, not evidence that credentials have been stolen.

Separate routine observation from full deployment and emergency administration. Use protected owner devices, hardware-backed SSH credentials where practical, and narrowly restricted automation keys. Review SSH access through a VPN or known-source policy. Disable agent forwarding for identities that do not need it; preserve the deliberate private webmail/IMAPS tunnels. Prove replacement operator access and provider-console recovery before changing root access or restrictive firewall rules.

Add WebAuthn/passkeys or hardware security keys for owner/admin application access and high-impact actions. Provide two enrolled authenticators and a reviewed recovery path. Ensure weak recovery or step-up paths cannot silently bypass the stronger requirement. This changes the current owner-approved authentication policy and needs a concrete design decision before implementation.

Also review MFA, independent recovery codes, access roles and active sessions for the registrar, Cloudflare, ParsPack, GitHub, Google/email identity, NOWPayments, Nexus, backup storage and monitoring. Those account controls were not inspected. A protected website cannot compensate for an unprotected DNS, hosting or payment-provider account.

**Done when:** replacement and emergency access work; revoked keys fail; restricted observer/automation identities cannot obtain Docker/root access; application authenticators reject wrong origins, replay and cross-portal use; recovery is rehearsed with fixture identities. Preserve the owner's direct-main development workflow unless separately changed.

Owner: infrastructure and identity engineers, with owner enrollment/custody. Evidence: [host access receipt](production-host-setup.md), [identity service](../backend/internal/identity/service.go), [MFA implementation](../backend/internal/identity/mfa.go). Guidance: [NIST authentication](https://pages.nist.gov/800-63-4/sp800-63b.html), [Ubuntu OpenSSH](https://ubuntu.com/server/docs/how-to/security/openssh-server/), [Docker administrative privileges](https://docs.docker.com/engine/security/).

### P1 Complete patch maintenance and track accepted vulnerabilities

**Finding:** a kernel restart is pending. Existing image scans intentionally filter to fixable HIGH/CRITICAL issues, and accepted vendor fingerprints have no enforced review expiry. The checked workflows do not schedule recurring scans of deployed images. Confidence: high, live and source.

Plan the kernel restart with working recovery access, service restart order and post-restart checks. Track Ubuntu, Docker's external package repository, manually installed tools and pinned vendor containers separately. Automatic Ubuntu updates do not prove the other components are current.

Keep the existing fail-closed release scans and exact owner acceptances. Add a separate full vulnerability inventory that includes unfixed issues and all relevant severities, then prioritize actual exposure, reachable code, exploit information and available mitigations. Rescan the deployed digests regularly and when important advisories arrive. Assign review dates and owners to accepted risks; an exception remains a risk, not a fix. Historical package counts must not be presented as distinct vulnerabilities or a fresh inventory.

Proposed policy for owner review: triage credible active exploitation immediately; target exposed critical fixes/mitigations within 24–72 hours and high-risk issues within seven days, with documented exceptions when compatibility or upstream availability prevents this. These are proposed response targets, not guarantees or existing policy.

**Done when:** the intended patched kernel is running, services recover correctly, vulnerability inventory is tied to actual digests, scan failures alert, and every materially exposed issue has a patch, mitigation or current reviewed acceptance. Use supported official vendor releases and focused qualification; do not adopt custom vendor builds contrary to repository policy.

Owner: platform/release engineer and risk owner. Evidence: [release scanning](../production/deploy/build_release.py), [vendor assessment](../production/deploy/scan_infrastructure.py), [historical vendor review](../production/security/VENDOR_REVIEW_2026-10-12.md). Guidance: [Ubuntu security updates](https://documentation.ubuntu.com/security/security-updates/), [Trivy filtering](https://trivy.dev/docs/latest/configuration/filtering/).

### P1 Bound expensive public requests before database work

**Finding:** selected public shop/news read routes use an authorization wrapper without rate limits; existing rate-limited paths perform session and database work before or during throttling. Confidence: high for source behavior. No denial of service was attempted, and provider-level protection is unverified.

Add early admission controls and route-specific request/concurrency budgets for expensive reads, authentication, search, uploads and exports. Preserve per-account/IP controls and introduce aggregate ceilings where needed. Measure normal browsing, shared-network users and crawler behavior before choosing thresholds. Keep financial, publication, inventory and private-data checks authoritative; do not solve load by caching sensitive responses across customers.

A reverse proxy/WAF is a separate optional layer. Current DNS-only routing does not place HTTP traffic behind Cloudflare's proxy protections. Since CDN work was explicitly deferred, do not enable proxying as part of an unrelated change. If later approved, qualify strict origin TLS, correct client-IP trust, direct-origin restrictions and route-specific bypasses. Provider callbacks must retain their raw bodies/signatures and must not encounter interactive browser challenges. Mail shares the origin IP, so hiding web DNS alone does not hide the host.

**Done when:** bounded synthetic staging traffic produces predictable rejection without starving login/checkout, no unbounded limiter state appears, ordinary users remain functional, and callback signature/reconciliation behavior stays correct. Any edge rollout separately verifies direct-origin bypass, OAuth, uploads and private/no-store routes. Verify upstream volumetric DDoS protection with the hosting provider.

Owner: backend/platform engineer. Evidence: [shop routes](../backend/internal/shop/purchase_http.go), [news routes](../backend/internal/news/http.go), [request protection](../backend/internal/identity/resources.go), [domain design](../production/DOMAIN_SETUP.md). Guidance: [OWASP resource consumption](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/), [Cloudflare proxy status](https://developers.cloudflare.com/dns/proxy-status/), [origin protection](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/).

### P2 Remove staff account discovery through login responses

**Finding:** staff email login returns `ErrStaffAccess` for unknown, suspended or wrong-portal accounts, mapped to HTTP 403, while a valid account proceeds to a challenge. This reveals whether an address is eligible for staff access. Existing 30/IP/hour and 5/address/hour limits plus cooldown reduce volume but not distinguishability. Confidence: high, source. It is an existing deliberate interface behavior.

Return a consistent public status/body for valid, absent, suspended and wrong-portal staff addresses. Keep useful guidance in authenticated onboarding/support. Avoid an obvious timing distinction. This is a small focused change with clear security value.

**Done when:** isolated mail-fixture tests show indistinguishable unauthenticated responses while valid staff still receive the intended challenge. Preserve existing rate limits, account namespaces and MFA. No live email test is needed.

Owner: identity engineer, with scoped design review. Exact evidence: `backend/internal/identity/email.go:137` and `backend/internal/identity/http.go:205`. Guidance: [OWASP authentication responses](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).

### P2 Restrict movement between services and scanner privileges

**Finding:** API, worker, gateway, scanner and mail share a general outbound bridge. The scanner deliberately retains default container capabilities and a writable root; mail uses a defined capability set. Confidence: high, source and live container settings. AppArmor and no-new-privileges are already present; this is not an absence of container isolation.

Split unrelated network peers, document permitted service connections and stage outbound restrictions for payment/supplier APIs, identity services, mail, DNS, certificate issuance and malware-signature updates. Account for vendor address changes. Restrict unnecessary private/metadata destinations where compatible. Review the actual Docker firewall backend and both IP families before implementing rules.

Qualify the scanner's smallest supported capability set and writable paths through its initialization, signature updates and fail-closed scanning lifecycle. Keep Docker's default seccomp protection and verify runtime enforcement; introduce tailored profiles only where tested. Do not grant privileged mode, host networking or a Docker socket to make an integration work.

**Done when:** isolated tests show unrelated services cannot reach management interfaces, legitimate dependencies continue functioning, and scanner updates/clean-file/malware-fixture/error paths pass. A separate external listener check matches the expected inventory, including after restart.

Owner: platform engineer. Evidence: [production Compose](../production/compose.production.yaml), [mail Compose](../production/compose.mail.yaml), [private data networks](../production/compose.self-hosted.yaml). Guidance: [Docker firewall and UFW behavior](https://docs.docker.com/engine/network/packet-filtering-firewalls/), [seccomp](https://docs.docker.com/engine/security/seccomp/), [AppArmor](https://docs.docker.com/engine/security/apparmor/).

### P2 Prepare key rotation and reduce session exposure

**Finding:** identity encryption uses a single unversioned key; changing it can make existing encrypted MFA/queued identity data unreadable and invalidate keyed hashes. The credential vault already has a versioned-key model. Customer sessions allow 90 days absolute/30 days idle, while staff sessions use 12 hours/30 minutes. Confidence: high, source. Neither observation proves a cryptographic failure.

Design separate versioned encryption/authentication key lifecycles, inventory dependent records and backups, and rehearse rotation before touching production. Keep old decryption keys only for documented retained ciphertext needs, independently protected. Rotate compromised credentials urgently through a planned sequence rather than blindly replacing every key.

Review customer session duration alongside recent verification for security changes and protected credential delivery. Keep session/device revocation understandable. Shorter lifetimes or new-device alerts are policy choices; they should not disrupt valid checkout without measured benefit. Review the owner laptop's disk encryption, operating-system/browser updates, password manager, SSH-agent practices and independent key recovery.

**Done when:** a quarantined restore can decrypt retained records and rotate keys, intentionally revoke sessions, reject retired credentials and preserve access to required history. Document lost-laptop and provider/signing-key compromise procedures without storing secret values in the report.

Owner: identity/security engineer and key custodians. Evidence: [identity crypto](../backend/internal/identity/crypto.go), [session policy](../backend/internal/identity/session.go), [versioned vault](../backend/internal/vault/keyring.go), [operations procedures](../production/OPERATIONS.md).

### P2 Protect the domain and mail identity

**Finding:** current DMARC is monitoring-only (`p=none`), website and mail share the host, and account-level registrar/DNS/provider protections were not inspected. Confidence: high for queried DNS, unverified for account controls.

Inventory legitimate senders and verify SPF/DKIM alignment. Choose a privacy-conscious aggregate-report destination and retention policy, then move toward DMARC quarantine/reject after evidence supports it. Review registrar transfer lock, renewal ownership, narrowly scoped DNS tokens and independently stored recovery codes. Verify DNSSEC delegation and CAA requirements before changing records; blindly narrowing CAA can break certificate issuance.

Keep authenticated mail submission and webmail private. Verify relay restrictions, mailbox quotas and certificate renewal reaching the mail daemon. Consider separating mail from the application host later to reduce a shared outage/compromise path and origin exposure.

**Done when:** legitimate senders are accounted for, agreed DNS policy is verified, recovery access works and certificate renewal is observed end to end. Any live delivery test needs the existing specific message authorization; none is included in this proposal's completed work.

Owner: domain/mail administrator. Evidence: [mail guide](../production/MAIL.md), [domain guide](../production/DOMAIN_SETUP.md), live DNS. Guidance: [Cloudflare origin protection](https://developers.cloudflare.com/fundamentals/security/protect-your-origin-server/).

### P2 Extend supply chain assurance and incident practice

**Finding:** the current secret gate scans current nonignored files, not all Git history. Release signatures and pinned workflows are strong, but repository rules, account MFA, push protection, access reviews and recovery-key custody are not established by source. Existing incident procedures have no demonstrated rehearsal in this assessment.

Run a separately scoped full-history secret scan, retain only redacted findings and rotate any exposed credential. Verify GitHub access, protected signing custody, token scopes, workflow changes and secret push protection where supported. Keep exact-source CI, immutable images, SBOMs, signed releases and independent trust-key provisioning. A signature authenticates an artifact; it does not prove the code has no vulnerabilities.

Maintain an incident runbook accessible away from the server. Cover host compromise, stolen owner identity, leaked provider key, data exposure, ransomware, DDoS and false payment/supplier signals. Identify who can contain services, preserve evidence, revoke access, coordinate provider support and approve recovery. For uncertain financial actions, preserve reconciliation and never retry blindly. Define communication and data-exposure review responsibilities without inventing jurisdiction-specific obligations.

**Done when:** an authorized responder completes a tabletop and isolated recovery/rotation exercise, records decisions and times, and updates the runbook. Review access and accepted risks monthly; propose quarterly clean-host restoration and after material recovery changes. These cadences are proposed, not scheduled automations.

Owner: release/security engineer and business incident owner. Evidence: [secret gate](../scripts/check_repository.py), [release trust](../production/RELEASE.md), [operations runbook](../production/OPERATIONS.md). Guidance: [GitHub Actions secure use](https://docs.github.com/en/actions/reference/security/secure-use), [NIST incident response](https://csrc.nist.gov/pubs/sp/800/61/r3/final), [Restic retention](https://restic.readthedocs.io/en/stable/060_forget.html).

## Website and API verification program

Use **OWASP ASVS 5.0 Level 2** as the application verification baseline, with stronger selected controls for privileged authentication, provider credentials, financial actions and recovery. Use **CIS Controls v8.1** to organize asset, access, patching, logging and recovery responsibilities. These are proposed baselines; this assessment does not claim compliance. [OWASP ASVS](https://asvs.owasp.org/), [CIS Controls v8.1](https://www.cisecurity.org/controls/v8-1).

| Verification area | Required evidence |
| --- | --- |
| Authorization and privacy | Each role can access only explicitly authorized records and actions; customer A cannot access customer B; unassigned boosters and unauthorized staff are denied; authorized staff workflows remain functional; revoked/suspended sessions fail. |
| Portal and browser security | Unauthorized cross-portal identity/cookie reuse and protected requests fail; intended public reads remain available; CSRF and origin checks hold, CSP blocks unauthorized execution, redirects and host/proxy headers cannot select trusted destinations. |
| Uploads and private media | Size/type/pixel limits, quarantine, malware/error handling, expired links, revoked publication and post-read permission changes remain enforced. |
| Payments and suppliers | Invalid/replayed callbacks, duplicate/partial/late funds, stale prices, changed permissions, concurrent dispatch and uncertain delivery do not create unauthorized success or duplicate purchases. Use fixtures. |
| Abuse and availability | Bounded read/auth/upload/export workloads respect resource budgets without blocking essential customer flows. Run on an isolated server after capacity planning. |
| Data and secrets | Logs/exports/backups do not disclose codes or game credentials; least-privilege database/storage identities hold; rotation and restore preserve required access and revocation. |
| Deployment and recovery | Candidate source, CI, digests, signatures and schema agree; failures stop safely; a clean restore stays quarantined until reviewed reconciliation. |

Reuse existing meaningful tests and add only missing cases. Follow the owner's server-only focused-check policy, independent scoped review and normal signed-release/preflight procedure. Do not run the full gate unless requested. Keep original failed evidence. Fresh exact recovery approval remains required for activation under the existing release rules; prior one-release exceptions are consumed.

Commission an independent human penetration test after the major controls are ready, with written scope, synthetic identities, rate limits and prohibited financial/message actions. A scanner result alone is not acceptance. Production validation should begin with bounded read-only checks and expand only under explicit rules of engagement.

## Recommended architecture

```mermaid
flowchart LR
  U[Customers and staff] --> E[Optional qualified web edge]
  E --> G[PLAYORA HTTPS gateway]
  G --> A[Application services]
  A --> D[Private database and media]
  O[Protected operator device] --> V[Restricted administration path]
  V --> G
  D --> B[Independent encrypted recovery storage]
  A --> M[Independent monitoring and redacted logs]
  M --> N[Independent alert destination]
  H[External heartbeat check] --> N
  B --> R[Isolated recovery host]
```

The edge is optional future work; the immediate architecture retains current web routing. Independent storage and monitoring must survive loss of the primary host and its credentials. A second VPS at the same provider reduces single-host risk but may still share provider/account failures. Separate backup custodians and an independent external probe reduce those shared risks.

Do not add Kubernetes, a large SIEM or a second analytics database merely to call the deployment secure. For this system, recovery storage, usable disk headroom, protected identities and independent detection have clearer immediate value. Keep monitoring data off the already constrained production filesystem. Separate build/qualification workloads and mail as resources justify it.

## Delivery plan and owner decisions

Timing below is a planning estimate after approval, depending on provider access, capacity and qualification results; it is not a fixed delivery promise.

| Stage | Proposed work | Exit condition |
| --- | --- | --- |
| First 1–2 days | Assign responsible people; confirm account recovery; inventory storage/backup/alert options; plan capacity expansion and pending reboot; define required permissions and retention. | Concrete purchases/configuration and maintenance plan ready for approval. |
| Week 1 | Expand capacity; establish independent alerting; configure encrypted backup; complete first clean-host restore; finish controlled patch/reboot checks; refresh deployed-image vulnerability inventory. | Demonstrated recovery and alert receipts, adequate headroom and explicit remaining risks. |
| Weeks 2–4 | Qualify continuous SQL/media recovery; strengthen staff/host access; generic staff login responses; early abuse budgets; versioned-key design; service containment; off-host security events and incident exercise. | Scoped tests and independent security review pass for each change; normal release evidence where applicable. |
| Subsequent phase | Qualified edge security, DMARC enforcement, mail/build separation, external penetration test and remediation retest. | Measured operational benefit with no regression in access, payments, privacy, artwork or performance. |

Owner decisions needed for implementation:

1. **Capacity and services:** approve a storage expansion, independent backup destination, monitoring destination and temporary restore host. Obtain current quotes; no vendor subscription or price is assumed here.
2. **Recovery objectives and retention:** confirm the existing 15-minute/four-hour targets, permitted initial backup downtime, retention/immutability periods and key custodians. Keep customer deletion disabled until its existing policy/recovery requirements are met.
3. **Privileged access policy:** approve the staff WebAuthn/hardware-key design and choice of restricted SSH/VPN access, with replacement access demonstrated before old paths are closed.
4. **Alerts and communications:** select a destination independent of the primary mail host and authorize the exact delivery tests during implementation.
5. **Optional routing changes:** decide separately whether to introduce a web proxy/WAF and separate mail. Existing CDN deferral remains in force until changed.

There is no need to approve every individual research recommendation immediately. The first implementation package should make capacity, backup custody, maintenance steps, costs and acceptance checks concrete before requesting any purchase or consequential production change.

## Independent review record

| Reviewer role | Independent conclusion | Reconciliation in this proposal |
| --- | --- | --- |
| Senior application security | Strong existing browser/auth/media/payment boundaries; confirmed staff-account discovery; prioritize phishing resistance, early resource budgets and key rotation. | Account discovery is identified as a concrete behavior; other items retain their hardening/policy status. No high-severity bypass is invented. |
| Senior infrastructure and cybersecurity | Preserve private data services and hardened application containers; improve recovery, host privilege, patch completion and network containment. | Live inventory confirms AppArmor and automatic Ubuntu updates. Forwarding changes preserve mail tunnels; DNS-only hosting is not described as proxied protection. |
| Senior recovery and supply chain security | Existing recovery/release tooling is substantial; operational qualification and capacity are the key gaps. Improve ongoing vulnerability review and incident practice. | The actual 64 GiB small-host capture limit is used; historical vendor counts and documentation-only backup capability are not presented as fresh successful checks. |

The final ordering reflects all three reviews and the live observations. No remediation, security certification, full scan or disaster-recovery pass is claimed by this report.

Final review: all three reviewers passed the consolidated proposal. Application review first requested two wording corrections to preserve authorized staff access and intentionally shared public reads; both corrections were incorporated and independently rechecked. These review verdicts apply to proposal accuracy, not implementation or production certification.
