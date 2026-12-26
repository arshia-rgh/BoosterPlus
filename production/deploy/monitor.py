"""Private operator snapshot and stateful, credential-free alert payloads."""
import contextlib
from datetime import datetime, timezone
import hashlib
import hmac
import http.client
import json
import math
import os
from pathlib import Path
import re
import shutil
import signal
import socket
import smtplib
import ssl
import subprocess
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import urlsplit

from alert_text import TEXT, message
from artifacts import bounded
from manage import read_env, run
import state

# Initial alert thresholds; qualify/tune against measured traffic, never to hide failures.
THRESHOLDS = {"jobs_failed": 0, "jobs_oldest_runnable_seconds": 120, "jobs_expired_leases": 0,
              "auth_mail_oldest_seconds": 60, "notification_mail_oldest_seconds": 300,
              "media_scan_oldest_seconds": 120, "media_purge_oldest_seconds": 7200,
              "payment_exceptions": 0, "payment_reconciliation_oldest_seconds": 300,
              "outgoing_uncertain": 0, "outgoing_reconciliation_oldest_seconds": 300}

CONFIRM = 120  # a problem, or its end, has to last this long before it is reported
RELEASE = 600  # seconds after a release's last recorded step in which it still counts as running
OUTSIDE = 600  # the outside check runs every minute; older than this, it has stopped
ANSWER = 15  # seconds for one whole request; a socket timeout only limits each single read
REMIND, REMIND_CERTIFICATE = 6 * 3600, 7 * 86400
# Counts of things that stay until a person deals with them: told once, and again only when there are more, at most every MORE.
COUNTED = ("jobs_failed", "outgoing_uncertain", "smtp_queue_delayed")
SILENT = {"payment_exceptions"}  # no message: the bot (card #1153) reports each payment itself
MORE = 3600
# While the first code is on, codes that start with the others can't be judged: neither new nor solved.
HIDES = {"metrics_unavailable": tuple(THRESHOLDS), "metrics_invalid": tuple(THRESHOLDS),
         "http_samples_unavailable": ("http_",), "public_tls_unavailable": ("public_certificate", "http_"),
         "scanner_freshness_unavailable": ("scanner_",), "smtp_probe_unavailable": ("smtp_", "mail_certificate"),
         "service_api_unready": ("metrics_", "http_", *THRESHOLDS), "service_scanner_unready": ("scanner_",),
         "mail_certificate_store_unavailable": ("mail_certificate_stale",),
         "service_mailserver_unready": ("smtp_", "mail_certificate"), "service_gateway_unready": ("public_", "http_"),
         "service_pd_unready": ("sql_log_",), "service_tikv_unready": ("sql_log_",)}
HIDES["container_status_unavailable"] = ("service_", "sql_log_", *(p for hidden in tuple(HIDES.values()) for p in hidden if p != "public_"))
# The independent watchdog: without a heartbeat it knows nothing about the server itself.
HIDES["independent_heartbeat_unavailable"] = (*(code for code in TEXT if not code.startswith("independent_")), *THRESHOLDS, "certificate_", "public_", "mail_")


def hidden(code, alerts):
    for other in alerts:
        prefixes = HIDES.get(other, ())
        if other.endswith("_unavailable"):
            prefixes += (other[:-len("_unavailable")],)
        if other != code and (code.startswith(prefixes) or other == code + "_soon"):
            return True
    return False


def expiry(prefix, seconds_left, warn_days=30):
    """A first alert, then a distinct one at 14 days so delivery repeats."""
    return ([prefix + "_expires"] if seconds_left < warn_days * 86400 else []) + \
        ([prefix + "_expires_soon"] if seconds_left < 14 * 86400 else [])


def served_mail_certificate(manifest):
    """Leaf (DER) the mail daemon serves on port 25, and its expiry."""
    # Public transfer TLS probe sends no message and does not authenticate.
    with smtplib.SMTP(manifest["MAIL_HOST"], 25, timeout=10) as smtp:
        smtp.ehlo()
        smtp.starttls(context=ssl.create_default_context())
        return smtp.sock.getpeercert(binary_form=True), ssl.cert_time_to_seconds(smtp.sock.getpeercert()["notAfter"])


def stored_mail_certificate(manifest):
    """Leaf (DER) of Caddy's current certificate file for the mail host."""
    host = manifest["MAIL_HOST"]
    stored = Path(manifest["DATA_DIRECTORY"]) / "data/gateway/caddy/certificates/acme-v02.api.letsencrypt.org-directory" / host / (host + ".crt")
    chain = bounded(stored).decode()
    end = "-----END CERTIFICATE-----"
    # Caddy stores the leaf first, followed by its intermediates.
    return ssl.PEM_cert_to_DER_cert(chain[:chain.index(end) + len(end)])


def evaluate(snapshot, at):
    alerts = []
    if not isinstance(snapshot, dict) or not isinstance(snapshot.get("values"), dict):
        return ["metrics_unavailable"]
    try:
        stamp = datetime.fromisoformat(snapshot.get("observed_at", "").replace("Z", "+00:00"))
        if stamp.tzinfo is None:
            return ["metrics_invalid"]
        age = at - stamp.timestamp()
    except (ValueError, TypeError, OverflowError):
        return ["metrics_invalid"]
    if not 0 <= age <= 120:
        alerts.append("metrics_stale")
    for name, threshold in THRESHOLDS.items():
        value = snapshot["values"].get(name)
        if type(value) is not int or value < 0:
            alerts.append(name + "_unavailable")
        elif value > threshold:
            alerts.append(name)
    return alerts


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def post(url, body, headers, opener=None):
    """Returns the answer. Errors name neither the URL (Telegram's holds the bot token) nor the answer; a refusal's body is in their `body`."""
    client = opener or urllib.request.build_opener(NoRedirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context()))
    # Cloudflare refuses Python's own user agent.
    request = urllib.request.Request(url, data=body, method="POST", headers={"Content-Type": "application/json", "User-Agent": "PLAYORA-monitor/1", **headers})

    def expired(*_):
        raise TimeoutError("too slow")  # Python 3.9 can't handle one without arguments
    before = signal.signal(signal.SIGALRM, expired)
    signal.setitimer(signal.ITIMER_REAL, ANSWER, 1)  # repeats: connecting takes one as a dead address and goes on
    refusal = b""
    try:
        with client.open(request, timeout=10) as response:
            answer = response.status
            if 200 <= answer < 300:
                return response.read(65536)
    except urllib.error.HTTPError as error:
        answer = error.code
        with contextlib.suppress(OSError, ValueError, http.client.HTTPException):
            refusal = error.read(65536)  # only moved() looks at it
    except (OSError, ValueError, http.client.HTTPException):
        answer = None
    finally:
        signal.setitimer(signal.ITIMER_REAL, 0)
        signal.signal(signal.SIGALRM, before)
    failure = RuntimeError("The alert destination " + ("did not answer" if answer is None else "refused with HTTP " + str(int(answer))))
    failure.body = refusal
    raise failure


def moved(answer):
    """The group's new number, when Telegram refused because it made the group a supergroup."""
    try:
        chat = json.loads(answer)["parameters"]["migrate_to_chat_id"]
    except (ValueError, KeyError, TypeError):
        return None
    return chat if type(chat) is int and chat < 0 else None


def https(url):
    parsed = urlsplit(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or parsed.fragment:
        raise ValueError("Alerts require an explicitly configured HTTPS address without URL credentials")
    return url


def deliver(config_file, event, opener=None):
    settings = read_env(config_file)
    token, chat = settings.get("TELEGRAM_BOT_TOKEN", ""), settings.get("TELEGRAM_CHAT_ID", "")
    if token or chat:
        # A group's number is negative. The monitor only sends, so it needs no TELEGRAM_OWNER_ID.
        if not re.fullmatch(r"[0-9]{5,20}:[A-Za-z0-9_-]{30,100}", token) or not re.fullmatch(r"-?[1-9][0-9]{0,18}", chat):
            raise ValueError("Configure the bot token and the chat id together")
        api = settings.get("TELEGRAM_API_URL") or "https://api.telegram.org"
        if not re.fullmatch(r"https://[A-Za-z0-9.-]+(:[0-9]+)?(/[A-Za-z0-9._/-]*)?", api):
            raise ValueError("TELEGRAM_API_URL must be an https address without credentials, or empty")
        body = {"chat_id": int(chat), "text": event["text"], "parse_mode": "HTML", "link_preview_options": {"is_disabled": True}}
        url = api.rstrip("/") + "/bot" + token + "/sendMessage"
        try:
            return post(url, json.dumps(body).encode(), {}, opener)
        except RuntimeError as error:
            refused = error
        body["chat_id"] = moved(refused.body) if body["chat_id"] < 0 else None
        if body["chat_id"] is None:
            raise refused
        print("The Telegram group has a new number. Alerts still arrive; change TELEGRAM_CHAT_ID.", file=sys.stderr)
        return post(url, json.dumps(body).encode(), {}, opener)
    url = https(settings.get("ALERT_WEBHOOK_URL", ""))
    token = settings.get("ALERT_WEBHOOK_TOKEN", "")
    if not token or any(c in token for c in "\r\n"):
        raise ValueError("Configure the private independent alert bearer token")
    return post(url, json.dumps(event).encode(), {"Authorization": "Bearer " + token}, opener)


def sign_of_life(config_file, quiet_until, undelivered, at, opener=None):
    """Tell the outside check (card #1155) that the monitor runs. False when that check itself has stopped."""
    settings = read_env(config_file)
    if not settings.get("OUTSIDE_CHECK_URL"):
        return True
    key = settings.get("OUTSIDE_CHECK_KEY", "")
    if not re.fullmatch(r"[0-9a-f]{64}", key):
        raise ValueError("The outside check needs its own key of 64 hexadecimal characters")
    body = json.dumps({"at": int(at * 1000), "quiet_until": int(quiet_until * 1000), "undelivered": undelivered}, separators=(",", ":")).encode()
    signature = hmac.new(key.encode(), body, hashlib.sha256).hexdigest()
    checked = json.loads(post(https(settings["OUTSIDE_CHECK_URL"]), body, {"X-Playora-Signature": signature}, opener))["checked_at"]
    return type(checked) is int and -120000 <= int(at * 1000) - checked <= OUTSIDE * 1000


def opened(path):
    return json.loads(bounded(path)).get("open", {}) if path.exists() else {}


def pause(root, project, at):
    """During a planned release: forget what was not reported yet, and hold what was as it is."""
    path = root / (project + "-alert.json")
    state.write(root, path.name, {"open": {code: dict(item, last=at) for code, item in opened(path).items() if item["told"]}})


def notify(root, project, alerts, sender, at, counts=None, confirm=CONFIRM):
    path = root / (project + "-alert.json")
    known = opened(path)
    counts = {code: (counts or {}).get(code, 0) for code in COUNTED}
    seen = {code for code in alerts if code not in SILENT and not hidden(code, alerts)}
    for code in seen:
        known.setdefault(code, {"since": at, "told": 0, "count": 0})["last"] = at
    news = {"firing": [], "reminder": [], "resolved": []}
    for code, item in list(known.items()):
        if code not in seen:
            if hidden(code, alerts) or code.startswith("backup_") and any(other.startswith("backup_") for other in seen):
                item["last"] = at  # a failed backup is solved by a good one, not by another reason
                continue
            item["count"] = 0  # whatever comes next is new
            if at - item["last"] >= confirm:
                if item["told"]:
                    news["resolved"].append(code)
                else:
                    del known[code]  # a short blip
            continue
        count, remind = counts.get(code, 0), REMIND_CERTIFICATE if "certificate" in code else REMIND
        if item["told"]:
            if count > item["count"] and at - item["told"] >= MORE:
                news["firing"].append(code)
            elif code not in COUNTED and at - item["told"] >= remind:
                news["reminder"].append(code)
            else:
                item["count"] = min(item["count"], count)
        elif at - item["since"] >= confirm:
            news["firing"].append(code)
    state.write(root, path.name, {"open": known})
    for kind, codes in news.items():
        if not codes:
            continue
        items = {code: dict(known[code], count=counts.get(code, 0)) for code in codes}
        still_open = sum(1 for code, item in known.items() if item["told"] and code not in codes)
        event = {"project": project, "state": kind, "codes": sorted(codes), "text": message(kind, items, at, still_open),
                 "observed_at": datetime.fromtimestamp(at, timezone.utc).isoformat(), "runbook": "production/OPERATIONS.md"}
        identity = [project, kind, sorted((code, known[code]["since"], known[code]["told"]) for code in codes)]
        event["event_id"] = hashlib.sha256(json.dumps(identity).encode()).hexdigest()
        sender(event)  # Do not advance delivery state when the receiver fails.
        for code in codes:
            if kind == "resolved":
                del known[code]
            else:
                known[code].update(told=at, count=counts.get(code, 0))
        state.write(root, path.name, {"open": known})


def releasing(root, project, at):
    """A planned release stops services on purpose. Until when it counts as running, or 0."""
    try:
        receipt = state.pending(root, project)
        until = datetime.fromisoformat(receipt["updated_at"]).timestamp() + RELEASE if receipt else 0
        return until if at < until <= at + RELEASE else 0
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return 0


def collect(manifest):
    from capacity import budget, selected
    capacity = budget(selected(manifest))
    at = time.time()
    alerts = []
    details = {}
    from backup_job import alerts as backup_alerts
    alerts += backup_alerts(manifest)
    try:
        snapshot = json.loads(run(manifest, ["exec", "-T", "api", "/app/boosterplus", "operations-snapshot"], capture=True, timeout=40))
        alerts += evaluate(snapshot, time.time())
        # Store only allowlisted numeric fields; never arbitrary CLI output.
        details["values"] = {k: v for k, v in snapshot.get("values", {}).items() if k in THRESHOLDS and type(v) is int}
    except (ValueError, RuntimeError, OSError):
        alerts.append("metrics_unavailable")
    try:
        # Running services only: --all adds one-off containers, such as the one a backup starts from the api image.
        output = run(manifest, ["ps", "--format", "json"], capture=True, timeout=15)
        containers = json.loads(output) if output.strip().startswith("[") else [json.loads(line) for line in output.splitlines()]
        expected = {"api", "worker", "storefront", "admin", "gateway", "scanner", "pd", "tikv", "tidb", "storage", "object-gateway"}
        if manifest.get("MAIL_MODE") == "self-hosted":
            expected.add("mailserver")
        by_name = {item.get("Service"): item for item in containers}
        for name in sorted(expected):
            item = by_name.get(name, {})
            if item.get("State") != "running" or item.get("Health") in {"unhealthy", "starting"}:
                alerts.append("service_" + name + "_unready")
    except (ValueError, RuntimeError, OSError):
        alerts.append("container_status_unavailable")
    try:
        from request_metrics import collect as request_metrics
        requests = request_metrics(manifest)
        details['requests'] = requests
        if requests['malformed_lines']:
            alerts.append('http_samples_invalid')
        if requests['requests'] >= 20:
            if requests['p95_ms'] > 1000:
                alerts.append('http_latency')
            if requests['server_errors'] >= 5 and requests['server_errors'] / requests['requests'] > .02:
                alerts.append('http_errors')
    except (ValueError, RuntimeError, OSError, subprocess.SubprocessError):
        alerts.append('http_samples_unavailable')
    disk = shutil.disk_usage(manifest["DATA_DIRECTORY"])
    details["disk_free_bytes"] = disk.free
    if disk.free / disk.total < .20 or disk.free < capacity["warning_free"]:
        alerts.append("disk_pressure")
    filesystem = os.statvfs(manifest["DATA_DIRECTORY"])
    if filesystem.f_files and filesystem.f_favail / filesystem.f_files < .10:
        alerts.append("inode_pressure")
    from provision import COMPONENTS, describe
    for name in COMPONENTS:
        try:
            alerts += expiry("certificate_" + name, describe(Path(manifest["DATA_DIRECTORY"]) / "pki" / name / "server.crt")[2] - at)
        except (OSError, ValueError, KeyError, ssl.SSLError):
            alerts.append("certificate_" + name + "_unavailable")
    try:
        with socket.create_connection((manifest["SITE_ADDRESS"], 443), timeout=10) as connection:
            with ssl.create_default_context().wrap_socket(connection, server_hostname=manifest["SITE_ADDRESS"]) as tls:
                # Caddy renews at 30 days left; warn once it has failed to for 9 days.
                alerts += expiry("public_certificate", ssl.cert_time_to_seconds(tls.getpeercert()["notAfter"]) - at, 21)
    except (OSError, ValueError, KeyError):
        alerts.append("public_tls_unavailable")
    try:
        version = run(manifest, ["exec", "-T", "scanner", "clamdscan", "--version"], capture=True, timeout=15).strip()
        stamp = datetime.strptime(version.rsplit("/", 1)[1], "%a %b %d %H:%M:%S %Y").replace(tzinfo=timezone.utc).timestamp()
        if not 0 <= at - stamp <= 3 * 86400:
            alerts.append("scanner_definitions_stale")
    except (OSError, ValueError, RuntimeError, IndexError):
        alerts.append("scanner_freshness_unavailable")
    if manifest.get("MAIL_MODE") == "self-hosted":
        try:
            # Inspect queue counts in memory only; recipients/subjects never enter snapshots.
            queue = run(manifest, ["exec", "-T", "mailserver", "postqueue", "-j"], capture=True, timeout=15)
            entries = [json.loads(line) for line in queue.splitlines()]
            details["smtp_queue_count"] = len(entries)
            details["smtp_queue_delayed"] = sum(at - int(item["arrival_time"]) > 300 for item in entries)
            if details["smtp_queue_delayed"]:
                alerts.append("smtp_queue_delayed")
            served, expires = served_mail_certificate(manifest)
            alerts += expiry("mail_certificate", expires - at, 21)
            try:
                # The mail daemon keeps its start-up copy; Caddy renewals need make mail-tls-reload.
                if served != stored_mail_certificate(manifest):
                    alerts.append("mail_certificate_stale")
            except (OSError, ValueError):
                alerts.append("mail_certificate_store_unavailable")
        except (OSError, ValueError, RuntimeError, KeyError, smtplib.SMTPException):
            alerts.append("smtp_probe_unavailable")
    root = Path(manifest["DATA_DIRECTORY"]) / "operations"
    if (root / (manifest["DEPLOY_PROJECT"] + "-release.json")).exists():
        try:
            if state.pending(root, manifest["DEPLOY_PROJECT"]):
                alerts.append("release_unfinished")
        except (OSError, ValueError, AttributeError):
            alerts.append("release_unfinished")
    if manifest.get("PITR_ENABLED") == "true":
        # The database services have to be up: a br container that waits for them would be left behind.
        if not {"container_status_unavailable", "service_pd_unready", "service_tikv_unready"} & set(alerts):
            try:
                from pitr import checkpoint, command, location
                status = command(["log", "status", "--task-name=playora", "--json"])
                # A fixed name: while one hangs after its time limit, the next one fails instead of adding a container.
                status[1:1] = ["--name", manifest["DEPLOY_PROJECT"] + "-monitor-br"]
                raw = run(manifest, status, capture=True, timeout=40)
                details["sql_log_age_seconds"] = checkpoint(raw, location(manifest, "logs"), time.time())["age_seconds"]
            except (OSError, ValueError, RuntimeError):
                alerts.append("sql_log_checkpoint_unavailable")
    else:
        # The cold backup is judged only where the scheduled one (backup_job) isn't used.
        try:
            receipt = json.loads(bounded(root / (manifest["DEPLOY_PROJECT"] + "-backup.json")))
            age = at - float(receipt.get("consistent_at", 0))
            details["backup_age_seconds"] = age if math.isfinite(age) else None
            if receipt.get("state") != "verified" or not 0 <= age <= 900:
                alerts.append("recovery_point_stale")
        except (OSError, ValueError):
            alerts.append("backup_unavailable")
    return {"observed_at": datetime.fromtimestamp(at, timezone.utc).isoformat(), "alerts": sorted(set(alerts)), **details}


def reason(error):
    # Only our own texts: a file error can name a path, a parse error can quote a setting.
    return str(error) if isinstance(error, RuntimeError) else type(error).__name__


def monitor_lock(project):
    return "boosterplus-monitor-" + hashlib.sha256(project.encode()).hexdigest()[:32]


def main(manifest, action):
    project = manifest["DEPLOY_PROJECT"]
    operations = Path(manifest["DATA_DIRECTORY"]) / "operations"
    if action == "monitor-status":
        print(bounded(operations / (project + "-monitor.json")).decode())
        return
    config = os.environ.get("ALERT_ENV_FILE") or manifest.get("ALERT_ENV_FILE", "")
    if action == "monitor-quiet":
        # For a release kit, just before it starts. No lock: it must not wait for a running monitor.
        if not read_env(config).get("OUTSIDE_CHECK_URL"):
            raise ValueError("No outside check is configured")
        sign_of_life(config, time.time() + RELEASE, False, time.time())
        print("The outside check is quiet for " + str(RELEASE // 60) + " minutes")
        return
    # Its own lock, never the project lock: a backup, a release or a certificate renewal must not fail because of the monitor.
    with state.locked(operations, monitor_lock(project)) as root:
        if action == "monitor-test":
            # Separate state: real problems stay as they are.
            (root / (project + "-test-alert.json")).unlink(missing_ok=True)
            for alerts in (["delivery_test"], []):
                notify(root, project + "-test", alerts, lambda event: deliver(config, event), time.time(), confirm=0)
            print("Sent a test problem and its end")
            return
        # Runs no command during a release, so it can neither disturb it nor report its stop.
        snapshot = None if releasing(root, project, time.time()) else collect(manifest)
        quiet_until = releasing(root, project, time.time())  # it may have started meanwhile
        if quiet_until or not snapshot:
            snapshot = {"observed_at": datetime.now(timezone.utc).isoformat(), "alerts": [], "release": True}
        name = project + "-monitor.json"
        failure = None
        if action == "monitor-notify":
            # The owner's messages go first, so that nothing the outside check answers can hold them up.
            # What it answered last time is therefore reported by this run.
            before = json.loads(bounded(root / name)).get("alerts", []) if (root / name).exists() else []
            alerts = snapshot["alerts"] + [code for code in before if code == "outside_check_silent"]
            try:
                if "release" in snapshot:
                    pause(root, project, time.time())
                else:
                    notify(root, project, alerts, lambda event: deliver(config, event), time.time(),
                           dict(snapshot.get("values", {}), smtp_queue_delayed=snapshot.get("smtp_queue_delayed", 0)))
            except (OSError, ValueError, KeyError, RuntimeError) as error:
                failure = "Message not sent, the next run tries again: " + reason(error)
            try:
                if not sign_of_life(config, quiet_until, failure is not None, time.time()):
                    snapshot["alerts"].append("outside_check_silent")
            except (OSError, ValueError, KeyError, TypeError, RuntimeError) as error:
                snapshot["alerts"].append("outside_check_silent")
                print("Sign of life not accepted: " + reason(error), file=sys.stderr)
        state.write(root, name, snapshot)
        print(json.dumps(snapshot, sort_keys=True))
        if failure:
            raise RuntimeError(failure)
        if snapshot["alerts"]:
            raise RuntimeError("Operational alerts are firing; inspect the named runbook codes")
