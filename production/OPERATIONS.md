# Operator monitoring, incidents and rotation

Owner/operator contacts and escalation destinations are configured at deployment. No recipient is invented. All commands run from the trusted operator checkout with a protected `DEPLOY_ENV`. SSH/Docker membership grants administrative access; do not give it to ordinary boosters or customer-support staff.

## Private monitoring

`make monitor` collects read-only numeric SQL aggregates, service state, disk/inode capacity, private/public certificate expiry, scanner signature age, self-hosted mail queue/TLS and backup freshness. It writes a private `operations/<project>-monitor.json` snapshot. `make monitor-status` reads it without probing. This is the initial private operator status view; it has no public metrics port or customer identifiers/payloads.

`make monitor-notify` is what the timer runs. It also tells the owner in Telegram, and gives the outside check (card #1155) its sign of life. The server sends directly, so a message arrives when the API, the worker or the database is down. See "Alerts in Telegram" below for how it behaves, how to install it and how to switch it off.

**The monitor can't see its own server go down.** The outside check covers that, and a monitor that stops. The older independent-host watchdog below is an alternative to it. Do not call basic container health a worker heartbeat: job age/expired leases are separate signals.

Initial operational thresholds are visible in `deploy/monitor.py`: runnable jobs120s, login mail60s, ordinary mail300s, scans120s, purge backlog2h, finance reconciliation300s, any failed job/uncertain outgoing attempt, scanner signatures3days, certificate expiry30/21 and 14days, free disk20%/100GiB, and backups by the owner's schedule (03:00 and 15:00 Tehran, reported when the run is still missing 2 hours later). The verified recovery point of 15 minutes is judged only where the cold backup is used (`PITR_ENABLED` is not `true`). These are engineering alert defaults, not customer promises or retention rules. Tune from measured service behavior and record the reason; do not raise thresholds merely to make an unhealthy service appear healthy.

## Alerts in Telegram

Owner, 26 December 2026: the bot "should send other alerts like when something breaks" (card #267). This replaces "server logs only" for failures, backups included.

**How it behaves**

- One message when a problem has lasted 2 minutes, one when it has been over for 2 minutes. Shorter blips send nothing. A service that keeps restarting counts as one lasting problem.
- A reminder after 6 hours, for certificates after 7 days. Failed background jobs, unclear outgoing payments and stuck emails are told once, and again only when there are more, at most once an hour.
- One outage is one problem: while the API is down, "the monitor can't read its numbers" is left out. Something that can't be read is never called solved, and a failed backup is solved only by a good one. Slow or failing requests are judged only with 20 or more in 5 minutes.
- `payment_exceptions` sends no message: the bot (#1153) reports each payment that needs a person. The monitor only records it, so switch this on together with the bot or look at Finance by hand until then.
- Every other code has its sentence in `deploy/alert_text.py`. A message holds no amounts, names, addresses or IDs.
- **A failed backup is reported and never started again.** The next scheduled run is the next attempt.
- **The monitor never takes the project lock**, so a backup, a release or a certificate renewal can't fail because of it, and it goes on reporting while a backup or a renewal runs. It has its own lock against a second monitor run.
- **During a planned release** (a pending release receipt, at most 10 minutes after its last recorded step) it runs no command on the server and sends no problem. Its sign of life goes on and tells the outside check to stay quiet for the same time. A release that stays unfinished after that is reported. If a release takes longer than 10 minutes in one step, stop the timer first. The monitor looks only once a minute, so every release kit calls `monitor-quiet` just before it starts (step 7). The outside check stays quiet for at most 60 minutes in total.
- A message that can't be sent is tried again by the next run. The sign of life carries `undelivered`, so that the outside check can say it.
- The owner's messages go out before the sign of life, and every request ends after 15 seconds. Nothing the outside check answers can hold an alert up.
- The worker's known line "outgoing discovery requires attention" (#278) is not read by the monitor and raises nothing.

**Not live yet.** Everything below is for the release manager, on the owner's yes in the release manager's session. It touches neither the applications nor the database, and no release is needed. Each block is one command. `/srv/playora/monitor` is a new folder with its own copy of `production/`, so the release tools and the backup tools stay as they are.

### 1. Can the server reach Telegram? (changes nothing)

Nobody has checked this yet, and some networks block Telegram. The request holds no token:

```bash
ssh playora 'curl -sS -o /dev/null -w "%{http_code}\n" --max-time 10 https://api.telegram.org/'
```

Any three-digit answer except `000` is good (Telegram normally answers `302`). With `000` or an error, **stop here and tell the owner**: no message could arrive. A relay of our own can pass the requests on: its https address goes into `TELEGRAM_API_URL` in step 4, for this monitor and for the bot in the application (`docs/telegram-bot.md`, #1152). Repeat this check with the relay's address. A relay sees the token and every message: never use a public one, and it must not log request addresses.

### 2. Look first (changes nothing)

```bash
ssh playora 'systemctl list-timers --all "playora-*"; systemctl cat playora-monitor.service playora-monitor.timer playora-backup.service playora-backup.timer playora-backup-retention.service 2>&1'
```

```bash
ssh playora 'id playora; python3 --version; python3 -c "import zoneinfo; print(zoneinfo.ZoneInfo(\"Asia/Tehran\"))"; timedatectl show -p NTPSynchronized; ls -ld /srv/playora /srv/playora/monitor /etc/playora /srv/playora/installation/operations; ls -l /etc/playora/operations.env'
```

Expected:
- `playora-monitor.*` does not exist, or its files are the old ones from this repository. Anything else: stop and compare.
- The two backup timers are active with their drop-ins (#276): `playora-backup.timer.d/50-playora-capture-frequency.conf`, `playora-backup.service.d/40-playora-backup-serialization.conf` and `60-playora-backup-timeout.conf`, `playora-backup-retention.service.d/40-playora-backup-serialization.conf` and `60-playora-backup-retention-timeout.conf`. This installation changes none of them. Write down what is really there on #276.
- The clock is synchronized. Python is 3.9 or newer. `/etc/playora/operations.env` does not exist yet; if it does, keep a copy.

### 3. Install the code

From a checkout, with `COMMIT` set to the merged `main` commit. Not while a backup, the cleanup or a release runs.

```bash
ssh playora 'sudo install -d -o playora -g playora -m 0700 /srv/playora/monitor /srv/playora/monitor/config'
```

```bash
git archive "$COMMIT" production | ssh playora 'sudo -u playora sh -c "umask 077; cd /srv/playora/monitor && test ! -e production && tar xf - && install -d -m 0700 production/.cache"'
```

For a later version, stop the timer (step 11), move `production` aside (`mv production production-<date>`), repeat the second command and start the timer again.

### 4. Settings

The owner enters the token once, with the helper of #1152, which must be on `main` first (`docs/telegram-bot.md`, "Switch it on"). It shows neither the token nor the chat, and leaves them in `/srv/playora/telegram.env`. The chat can be a group; the monitor only sends, so it does not need the group's `TELEGRAM_OWNER_ID` and this command leaves it out. This command takes them from there without showing them, and keeps the outside check's settings if there are any:

```bash
ssh playora 'sudo sh -c "umask 077; cd /srv/playora/monitor/config && { grep -E \"^TELEGRAM_(BOT_TOKEN|CHAT_ID|API_URL)=.\" /srv/playora/telegram.env && { grep -sE \"^OUTSIDE_CHECK_\" telegram.env || true; }; } > telegram.new && chown playora:playora telegram.new && mv telegram.new telegram.env && wc -l telegram.env"'
```

The answer is `2`, with a relay `3`, and 2 more once the outside check is set. If `/srv/playora/telegram.env` is already deleted because the application's bot runs, put the live release's protected backend file in its place in this command. Never print, open or copy either file in a session. Don't look for the chat id with a `getUpdates` address in a browser or a terminal: that address contains the token.

The outside check (#1155) gives an address and a key; its runbook says where the key comes from. Until it runs, skip this command; no sign of life is sent then. After its first setup, wait 20 minutes: until its first round it answers "never checked", and the owner would get one early message that it has stopped. The owner runs it in a **separate terminal app, not in a panel of a Claude session**. Paste the address first, press Enter, then paste the key, which isn't shown:

```bash
ssh -t playora 'printf "Address of the outside check: "; read -r url; stty -echo; printf "Key (not shown): "; read -r key; stty echo; printf "OUTSIDE_CHECK_URL=%s\nOUTSIDE_CHECK_KEY=%s\n" "$url" "$key" | sudo -u playora sh -c "cat >> /srv/playora/monitor/config/telegram.env"'
```

A second pair makes the file invalid ("Invalid or duplicate configuration entry"). To replace the pair, first remove it:

```bash
ssh playora 'sudo -u playora sed -i "/^OUTSIDE_CHECK_/d" /srv/playora/monitor/config/telegram.env'
```

All settings are explained in `alerts.env.example`. Name the file for the timer:

```bash
ssh playora 'printf "%s\n" DEPLOY_ENV=/srv/playora-recovery/backup-20261101/config/deployment.env ALERT_ENV_FILE=/srv/playora/monitor/config/telegram.env | sudo sh -c "umask 077; cat > /etc/playora/operations.env"'
```

`DEPLOY_ENV` is the scheduler's file. Every release already updates it, so the monitor follows releases by itself. The alert file is named here and **not** in `deployment.env`, whose checksum the release kits compare.

### 5. A first look without messages

```bash
ssh playora 'cd /srv/playora/monitor/production && sudo -u playora env DEPLOY_ENV=/srv/playora-recovery/backup-20261101/config/deployment.env python3 deploy/manage.py monitor'
```

It prints the numbers and `"alerts"`. "Operational alerts are firing" only means that the list isn't empty. Go through the list with the owner before the timer starts: everything in it except `payment_exceptions` becomes the first message. Fix what is real. Old failed background jobs are told once.

### 6. Delivery test: a problem and its end

```bash
ssh playora 'cd /srv/playora/monitor/production && sudo -u playora env DEPLOY_ENV=/srv/playora-recovery/backup-20261101/config/deployment.env ALERT_ENV_FILE=/srv/playora/monitor/config/telegram.env python3 deploy/manage.py monitor-test'
```

The owner receives two messages, "Test alert: it works" and "Solved after 1 min: test alert". The owner confirms both in the session. "HTTP 401" is a wrong token; "HTTP 400" or "HTTP 403" is a wrong chat id, or the owner has not pressed Start in the bot, or the bot is not in the group.

### 7. Switch on

```bash
ssh playora 'sudo install -m 0644 /srv/playora/monitor/production/systemd/playora-monitor.service /srv/playora/monitor/production/systemd/playora-monitor.timer /etc/systemd/system/ && sudo systemd-analyze verify /etc/systemd/system/playora-monitor.service /etc/systemd/system/playora-monitor.timer && sudo systemctl daemon-reload && sudo systemctl enable --now playora-monitor.timer'
```

After three minutes:

```bash
ssh playora 'systemctl list-timers --all "playora-*"; sudo journalctl -u playora-monitor.service -n 20 --no-pager'
```

The timer has run and shows its next run. The service shows as failed whenever a problem is open, also for `payment_exceptions`, which sends no message; the journal then says "Operational alerts are firing". "Message not sent" is a delivery failure.

From then on every release kit quiets the outside check right before it starts, once that check runs. A failure of this command must never stop a release, so the kit ignores it:

```bash
ssh playora 'cd /srv/playora/monitor/production && sudo -u playora env DEPLOY_ENV=/srv/playora-recovery/backup-20261101/config/deployment.env ALERT_ENV_FILE=/srv/playora/monitor/config/telegram.env python3 deploy/manage.py monitor-quiet'
```

### 8. Prove that silence is noticed (after the outside check runs)

```bash
ssh playora 'sudo systemctl stop playora-monitor.timer'
```

Within 5 minutes the outside check reports that the server's monitor is silent. Then:

```bash
ssh playora 'sudo systemctl start playora-monitor.timer'
```

It reports the end. Record both times in the release record.

### 9. The backup job waits instead of failing

The scheduled backup now waits up to 10 minutes for a release or a certificate renewal, and then fails with `backup_lock_busy`. It also keeps a failure open until a backup succeeds, so that "Solved" is true. The server's backup tools are an older copy with single files replaced, so this is a separate step, between two backups, with the originals kept:

```bash
ssh playora 'cd /srv/playora-recovery/backup-20261101/tooling4/production/deploy && sha256sum backup_job.py state.py monitor.py'
```

Compare with `git show 4d788e6:production/deploy/<file> | shasum -a 256`; `backup_job.py` may also be the one of `5b89ae9d` (#931). If a file differs from these, someone changed it on the server: stop and compare by hand. If they match (the command refuses to run twice, because that would overwrite the saved originals):

```bash
ssh playora 'cd /srv/playora-recovery/backup-20261101/tooling4/production/deploy && sudo -u playora sh -c "umask 077; test ! -e before-267 && install -d before-267 && cp -p backup_job.py state.py monitor.py before-267/ && for name in backup_job state monitor alert_text; do cp /srv/playora/monitor/production/deploy/\$name.py . || exit 1; done && python3 -c \"import backup_job, media_backup, pitr, backup_retention\""'
```

The next scheduled backup is the test; check its receipt. After an error here, or if that backup fails because of the new files, go back between two backups:

```bash
ssh playora 'cd /srv/playora-recovery/backup-20261101/tooling4/production/deploy && sudo -u playora sh -c "cp -p before-267/backup_job.py before-267/state.py before-267/monitor.py . && rm alert_text.py && mv before-267 before-267-undone && python3 -c \"import backup_job, media_backup, pitr, backup_retention\""'
```

Without this step the monitor still reports backups correctly, except that a failure looks solved while the next backup is running.

Leave `BACKUP_JOB_ALERT_ENV_FILE` empty: the monitor reads the backup job's record every minute and reports it. With that setting the job sends its own message as well, and the owner gets two.

### 10. Change or remove the token

A new token from BotFather: the owner runs the helper again, then the release manager runs the first command of step 4 again. The next run uses it; nothing has to be restarted. The bot in the application has its own copy of the token.

### 11. Switch off

For a while, for example before long work on the server:

```bash
ssh playora 'sudo systemctl stop playora-monitor.timer'
```

The outside check then reports the silence, so pause it first. The timer starts again with `start`, or by itself when the server restarts. For good:

```bash
ssh playora 'sudo systemctl disable --now playora-monitor.timer && sudo rm /etc/systemd/system/playora-monitor.service /etc/systemd/system/playora-monitor.timer /etc/playora/operations.env && sudo -u playora rm /srv/playora/monitor/config/telegram.env && sudo systemctl daemon-reload'
```

If nothing else uses the bot any more, the owner also revokes its token in BotFather (`/revoke`).

## Incident response by alert family

| Code family | First response | Recovery evidence |
| --- | --- | --- |
| `metrics_*`, `service_*`, `public_tls_*` | Check host clock, exact running images, private service logs and schema readiness; preserve failed release receipts. | Matching-schema ready API, HTTPS smoke and stable process state. |
| `jobs_*`, `notification_mail_*` | Inspect private staff job console; check DB leases and downstream dependencies. Never blindly retry money movement. | Backlog drains; only the reviewed failed generation retried; no duplicate effects. |
| `auth_mail_*`, `smtp_*` | Inspect private Postfix queue, DNS/PTR/TLS, disk and delivery failures. Do not print queued login content. | Real owner-selected recipient receives a fresh login; expired codes remain unusable. |
| `payment_*`, `outgoing_*` | Pause new checkout/outgoing issuance as appropriate. Keep incoming reconciliation running. Match merchant evidence and immutable local obligations. | Independent provider receipts resolve uncertainty; audit/amount caps remain intact. |
| `media_*`, `scanner_*` | Keep uploads quarantined. Repair storage/scanner access and update signatures using the official updater. | Clean/infected fixtures classify correctly; no private media becomes public. |
| `disk_*`, `inode_*` | Reduce new writes, investigate bounded logs/queues/data growth; expand capacity. Do not prune unknown Docker volumes or DB files. | Verified free space, healthy DB/object writes and backup integrity. |
| `certificate_*`, `mail_certificate_*`, `public_certificate_*` | `_expires` fires 30 days before a private leaf expires (21 days for Caddy certificates, which Caddy renews at 30) and `_expires_soon` at 14 days. Private leaves: `DATA_TLS_COMPONENTS=<name> make data-tls-renew`. `mail_certificate_stale`: Caddy renewed the mail certificate but the mail daemon still serves its start-up copy; run `make mail-tls-reload`. `certificate_<name>_unavailable` or `mail_certificate_store_unavailable`: the monitor could not read `pki/<name>/server.crt` or Caddy's mail certificate file; check that it exists, its owner and its permissions, and regenerate nothing. | Verified client connections, expiry margin, no insecure TLS fallback. |
| `sql_log_checkpoint_unavailable` | The copy of database changes is paused, has errors or can't be read. Run `pitr-status`. If that is fine, a stopped check may have left its container: `docker ps -a --filter name=monitor-br`; remove it if it is older than 5 minutes. | `pitr-status` succeeds and the next monitor run reports no such code. |
| `release_unfinished` | A release receipt is older than 10 minutes and not complete. Read `operations/<project>-release.json` and the release kit's README; scheduled backups refuse to run until it is resolved. | The receipt says `complete`, HTTPS smoke. |
| `outside_check_silent` | The outside check refused the sign of life, did not answer, or has not run for 10 minutes. Compare `OUTSIDE_CHECK_KEY` on both sides and the server's clock, then follow the outside check's own runbook. | The next monitor run reports no such code. |
| `backup_*`, `recovery_point_*` | Check independent destination, recovery credentials, latest complete snapshot and log/media coverage. | Verified consistent recovery point plus current isolated restoration evidence. |

Record UTC times, release/schema, scope, decisions and redacted evidence. Keep audit records separate from bounded operational logs. If the app is unavailable, use an independently accessible copy of these runbooks. Do not move live funds as fault injection. Failures caused by the qualification environment remain failures until repeated successfully.

## Secret and certificate rotation

| Material | Required sequence and recovery boundary |
| --- | --- |
| Private data TLS | `make data-tls-renew` as UID 1000, with the owner's approval for production. For one component at a time (all six by default, or `DATA_TLS_COMPONENTS`) it signs a new 90-day leaf for the existing key with the existing CA, keeps CN and SANs, checks chain, identity, key match and a 60-day margin, keeps the earlier leaf as `server.crt.previous` (a re-run keeps it while it is still valid), swaps `server.crt` with one atomic rename, and runs `dependencies check` before moving on. PD picks the new leaf up by itself; `tikv`, `tidb`, `storage` and `object-gateway` are restarted, so SQL pauses briefly during the TiKV and TiDB restarts: choose a quiet time. It stops at the first failed probe. Rehearse first with `GATEWAY_IMAGE=<local gateway image> make data-tls-rehearsal`. Renew before 30 days remain. Key rotation needs a restart-based procedure and is not done by this command. A CA change needs an overlapping trust bundle and a separately rehearsed migration. Never simply rerun first-install preparation. |
| SQL runtime/migration accounts | Create replacement least-privilege identities privately, verify TLS/grants, update only their corresponding runtime files, restart clients, verify dependencies, then revoke old identities. Preserve the previous account until validation; no password in CLI arguments. |
| Object identities | Stage old/new IAM identities, verify scoped read/write/delete and deny administrative access, rotate app configuration, restart clients, revoke old identity. Backup/admin keys stay separate. |
| Proxy shared key | Maintenance window: update customer/booster storefront, admin and API together, restart, verify forged-header rejection and legitimate requests. A mismatch fails closed. |
| Auth/session key | Planned global sign-out; rotate secret, invalidate active sessions/challenges, require fresh Google/email plus staff MFA. Review account recovery and notify via the approved channel. |
| Vault encryption keys | Add a new version while retaining all referenced old versions. Rewrap/re-encrypt using reviewed application tooling, count references and verify test decryption before removing an old key. Never delete a key solely because it is no longer the active writer. Tooling/rehearsal remains an explicit qualification item. |
| NOWPayments API/IPN/outgoing credentials | Coordinate merchant-side rotation, pause new issuance where needed, retain/reconcile ambiguous attempts, update protected configuration and test signed callbacks/read-only reconciliation. Do not assume old/new IPN secrets can coexist unless the adapter/provider explicitly supports it. |
| Restic/recovery key | Add a replacement repository key/password, test it from a clean restore host, update independent custody, then remove the retired key. Changing the password does not erase already exposed repository data. |
| Release signing key | Independently distribute the new public-key fingerprint, sign/verify a known bundle, preserve old trusted artifacts for recovery, revoke compromised signing trust. The private signing key never enters CI or the server. |
| Mail account/DKIM | Rotate application submission credentials separately from staff mailboxes. Publish the new DKIM selector, verify aligned delivery before retiring the old selector, account for DNS caches, and update encrypted recovery copies. |

Each rehearsal must use isolated test credentials/data, cover failed/partial rotation and record actual recovery. Written procedures do not count as exercised rotation. Staff compromise uses the audited suspension/session revocation/recovery workflows with both-factor requirements; never promote an owner by direct SQL edits.

## Independent-host watchdog installation

The check chosen for PLAYORA is the one in the owner's Cloudflare account (card #1155): `OUTSIDE_CHECK.md`. It needs no second host. The watchdog below was never installed and stays available for a host of our own.

`deploy/watchdog.py` is implemented for the separate backup/monitor host. It probes the real HTTPS customer entry without keeping content/cookies and reads a fresh allowlisted primary heartbeat through a restricted SSH identity. It rejects redirects/non-HTML/error responses, stale/future/malformed heartbeat data and SSH failures. Its probe latency is a black-box sample, **not** an application-request p95 or load-test result. It sends deduplicated firing/recovery alerts through the independently configured receiver; actual delivery remains a deployment test.

1. Create a dedicated unprivileged account on the independent host, a private state directory `/var/lib/playora-watchdog` and a private `watchdog.env` following the example. Confirm physical host independence explicitly. No NOWPayments, application, database or mail-submission secrets belong there.
2. Generate a separate SSH key for this one probe. Provision the primary's host key fingerprint through a trusted administrative channel; write a mode0600 known-hosts file. Do not trust an unauthenticated `ssh-keyscan` result by itself or enable `accept-new`/`StrictHostKeyChecking=no`.
3. On the primary, restrict that authorized key with `restrict,command="/usr/bin/python3 /opt/playora/production/deploy/heartbeat.py /srv/playora/installation/operations/<project>-monitor.json"`. Replace the exact reviewed paths/project. The monitor identity may only read this allowlisted snapshot and required code; it must not join Docker/admin groups or read backend/runtime files. Use a dedicated read-only snapshot copy/ACL outside the installation if needed; never make the installation or operations directory public. The forced command ignores the client's requested command.
4. The heartbeat emitter requires a primary snapshot no older than180seconds and preserves its source timestamp. It cannot make a stale file appear fresh. Configure the primary one-minute timer before the independent probe.
5. Install the reviewed `playora-watchdog.service/timer` on the **independent** host after adapting paths. Its `/etc/playora/watchdog-service.env` contains only `WATCHDOG_ENV=/absolute/private/watchdog.env`. Keep referenced keys/config outside `/home` because the unit protects home directories. Start a single manual probe, then enable the timer after the selected alert destination is authorized.
6. Rehearse primary shutdown, web-only failure, stale monitor, changed SSH host key, alert receiver outage and recovery. Verify actual firing/recovery receipt and retry behavior. Keep an independently accessible incident runbook. No such external message or SSH probe is sent during local preparation.

A failure of the watchdog timer/host itself also requires an operator check or another independently hosted missing-heartbeat receiver. Two files in systemd are not proof of monitoring coverage. Historical request-rate/error/latency dashboards and delivered alert evidence remain qualification work.

## Request samples and private dashboard

`monitor` now reads at most a bounded five-minute/40,000-line tail of existing redacted API completion logs, discards request IDs and retains numeric request rate, p95,4xx/5xx counts and malformed-line count. These are **sampled windows**, not exact persistent counters or per-route histograms. An empty window reports no p95 rather than healthy latency. Missing/malformed logs alert; with20samples, p95 above1000ms or at least five5xx exceeding2% alerts. These operational thresholds do not replace the stricter ordinary/estimate load acceptance targets.

Set `DASHBOARD_FILE` to a new absolute private HTML file and run `make dashboard` after a fresh monitor collection. The report includes numeric queue/finance/request samples and alert codes; it loads no remote scripts/assets and opens no public port. Regenerate to refresh; do not publish or serve the file. Keep long-term independently retained numeric monitor snapshots under the approved retention policy. See `QUALIFICATION.md` for isolated load and real alert/incident evidence.
