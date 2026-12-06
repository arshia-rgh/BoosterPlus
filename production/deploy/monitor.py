"""Private operator snapshot and stateful, credential-free alert payloads."""
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import socket
import smtplib
import ssl
import subprocess
import time
import urllib.request
from urllib.parse import urlsplit

from artifacts import bounded
from manage import read_env, run
import state

# Initial alert thresholds; qualify/tune against measured traffic, never to hide failures.
THRESHOLDS = {"jobs_failed": 0, "jobs_oldest_runnable_seconds": 120, "jobs_expired_leases": 0,
              "auth_mail_oldest_seconds": 60, "notification_mail_oldest_seconds": 300,
              "media_scan_oldest_seconds": 120, "media_purge_oldest_seconds": 7200,
              "payment_exceptions": 0, "payment_reconciliation_oldest_seconds": 300,
              "outgoing_uncertain": 0, "outgoing_reconciliation_oldest_seconds": 300}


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


def deliver(config_file, event, opener=None):
    settings = read_env(config_file)
    url = settings.get("ALERT_WEBHOOK_URL", "")
    parsed = urlsplit(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or parsed.fragment:
        raise ValueError("Alerts require an explicitly configured HTTPS webhook without URL credentials")
    token = settings.get("ALERT_WEBHOOK_TOKEN", "")
    if not token or any(c in token for c in "\r\n"):
        raise ValueError("Configure the private independent alert bearer token")
    client = opener or urllib.request.build_opener(NoRedirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context()))
    request = urllib.request.Request(url, data=json.dumps(event).encode(), method="POST",
                                     headers={"Content-Type": "application/json", "Authorization": "Bearer " + token})
    with client.open(request, timeout=10) as response:
        if not 200 <= response.status < 300:
            raise RuntimeError("Alert destination did not acknowledge delivery")


def notify(root, project, alerts, sender, at):
    path = root / (project + "-alert.json")
    previous = json.loads(bounded(path)) if path.exists() else {"alerts": [], "sent_at": 0}
    alerts = sorted(set(alerts))
    if alerts == previous["alerts"] and (not alerts or at - previous["sent_at"] < 3600):
        return
    event = {"project": project, "state": "firing" if alerts else "resolved", "codes": alerts,
             "observed_at": datetime.fromtimestamp(at, timezone.utc).isoformat(), "runbook": "production/OPERATIONS.md"}
    event["event_id"] = hashlib.sha256((project + json.dumps(alerts) + str(previous["sent_at"])).encode()).hexdigest()
    sender(event)  # Do not advance delivery state when the receiver fails.
    state.write(root, path.name, {"alerts": alerts, "sent_at": at, "event_id": event["event_id"]})


def collect(manifest):
    from capacity import budget, selected
    capacity = budget(selected(manifest))
    at = time.time()
    alerts = []
    details = {}
    from backup_job import alerts as backup_alerts
    alerts += backup_alerts(manifest)
    try:
        snapshot = json.loads(run(manifest, ["run", "--rm", "--no-deps", "--entrypoint", "/app/boosterplus", "api", "operations-snapshot"], capture=True))
        alerts += evaluate(snapshot, time.time())
        # Store only allowlisted numeric fields; never arbitrary CLI output.
        details["values"] = {k: v for k, v in snapshot.get("values", {}).items() if k in THRESHOLDS and type(v) is int}
    except (ValueError, RuntimeError, OSError):
        alerts.append("metrics_unavailable")
    try:
        output = run(manifest, ["ps", "--all", "--format", "json"], capture=True)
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
        version = run(manifest, ["exec", "-T", "scanner", "clamdscan", "--version"], capture=True).strip()
        stamp = datetime.strptime(version.rsplit("/", 1)[1], "%a %b %d %H:%M:%S %Y").replace(tzinfo=timezone.utc).timestamp()
        if not 0 <= at - stamp <= 3 * 86400:
            alerts.append("scanner_definitions_stale")
    except (OSError, ValueError, RuntimeError, IndexError):
        alerts.append("scanner_freshness_unavailable")
    if manifest.get("MAIL_MODE") == "self-hosted":
        try:
            # Inspect queue counts in memory only; recipients/subjects never enter snapshots.
            queue = run(manifest, ["exec", "-T", "mailserver", "postqueue", "-j"], capture=True)
            entries = [json.loads(line) for line in queue.splitlines()]
            details["smtp_queue_count"] = len(entries)
            if any(at - int(item["arrival_time"]) > 300 for item in entries):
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
    try:
        receipt = json.loads(bounded(Path(manifest["DATA_DIRECTORY"]) / "operations" / (manifest["DEPLOY_PROJECT"] + "-backup.json")))
        age = at - float(receipt.get("consistent_at", 0))
        details["backup_age_seconds"] = age if math.isfinite(age) else None
        if receipt.get("state") != "verified" or not 0 <= age <= 900:
            alerts.append("recovery_point_stale")
    except (OSError, ValueError):
        alerts.append("backup_unavailable")
    if manifest.get("PITR_ENABLED") == "true":
        try:
            from pitr import checkpoint, command, location
            raw = run(manifest, command(["log", "status", "--task-name=playora", "--json"]), capture=True)
            details["sql_log_age_seconds"] = checkpoint(raw, location(manifest, "logs"), time.time())["age_seconds"]
        except (OSError, ValueError, RuntimeError):
            alerts.append("sql_log_checkpoint_unavailable")
    return {"observed_at": datetime.fromtimestamp(at, timezone.utc).isoformat(), "alerts": sorted(set(alerts)), **details}


def main(manifest, action):
    project = manifest["DEPLOY_PROJECT"]
    with state.locked(Path(manifest["DATA_DIRECTORY"]) / "operations", project) as root:
        if action == "monitor-status":
            print(bounded(root / (project + "-monitor.json")).decode())
            return
        snapshot = collect(manifest)
        state.write(root, project + "-monitor.json", snapshot)
        if action == "monitor-notify":
            notify(root, project, snapshot["alerts"], lambda event: deliver(manifest["ALERT_ENV_FILE"], event), time.time())
        print(json.dumps(snapshot, sort_keys=True))
        if snapshot["alerts"]:
            raise RuntimeError("Operational alerts are firing; inspect the named runbook codes")
