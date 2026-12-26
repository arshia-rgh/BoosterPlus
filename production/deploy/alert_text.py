"""What the owner reads in Telegram for each alert code: what is wrong, and what to do. English, Tehran time."""
from datetime import datetime
import html
from zoneinfo import ZoneInfo

TEHRAN = ZoneInfo("Asia/Tehran")
LIMIT = 6  # problems spelled out in one message

NOW = "Ask the release manager to check the server now."
TODAY = "Ask the release manager to look at it today."
BACKUP = "Wait for the next backup, at 03:00 or 15:00. If it is still a problem 2 hours later, ask the release manager."
JOBS = "Open Jobs in the admin and look at the failed ones."
REFUNDS = "Open Refunds in the admin and look at Outgoing exceptions."

# In order of importance; what needs somebody now always comes first. {count} is the number the monitor read.
TEXT = {
    "delivery_test": ("test alert", "Sent by the server itself.", ""),
    "container_status_unavailable": ("server status unknown", "The monitor cannot see any of the services on the server.", NOW),
    "release_unfinished": ("release not finished", "A release was started and never finished. The sites may be offline, and backups cannot run.", NOW),
    "service_gateway_unready": ("all sites down", "The gateway is not working. No site can be opened.", NOW),
    "service_api_unready": ("sign-in and orders down", "The API is not working. Customers cannot sign in, order or pay.", NOW),
    "service_storefront_unready": ("customer site and Pro down", "The website server is not working. The customer site and Pro cannot be opened.", NOW),
    "service_tidb_unready": ("database down", "The database is not working (TiDB). Customers cannot sign in, order or pay.", NOW),
    "service_tikv_unready": ("database down", "The database is not working (TiKV). Customers cannot sign in, order or pay.", NOW),
    "service_pd_unready": ("database down", "The database is not working (PD). Customers cannot sign in, order or pay.", NOW),
    "service_worker_unready": ("emails and deliveries stopped", "The background worker is not working. Emails, payment checks and deliveries are waiting.", NOW),
    "service_admin_unready": ("admin down", "The admin site is not working.", NOW),
    "service_mailserver_unready": ("mail server down", "The mail server is not working. Sign-in codes and other emails are waiting.", NOW),
    "service_storage_unready": ("file storage down", "The server's own file storage is not working.", NOW),
    "service_object-gateway_unready": ("file storage down", "The server cannot reach its own file storage.", NOW),
    "service_scanner_unready": ("virus scanner down", "The virus scanner is not working. New uploads are waiting.", TODAY),
    "public_tls_unavailable": ("website does not answer", "The website does not answer over a secure connection.", NOW),
    "http_errors": ("website errors", "More than 2 in 100 requests to the website are failing.", NOW),
    "http_latency": ("website slow", "The website answers slowly: over 1 second for the slowest 5% of requests.", TODAY),
    "disk_pressure": ("disk filling up", "The server's disk is getting full.", TODAY),
    "inode_pressure": ("disk filling up", "The server's disk is running out of room for new files.", TODAY),
    "auth_mail_oldest_seconds": ("sign-in codes late", "Sign-in codes are not being sent. Someone has waited over 1 minute.", NOW),
    "payment_reconciliation_oldest_seconds": ("payment checks late", "Payment checks are late. A top-up may not have been credited yet.", NOW),
    "outgoing_uncertain": (("payout with unknown result", "payouts with unknown result"), "Payouts with an unknown result: {count}. Do not send them again.", REFUNDS),
    "outgoing_reconciliation_oldest_seconds": ("payout checks late", "Payout checks are late.", TODAY),
    "jobs_failed": (("failed background job", "failed background jobs"), "Background jobs that failed and will not run again by themselves: {count}.", JOBS),
    "jobs_oldest_runnable_seconds": ("background jobs late", "Background jobs are waiting longer than 2 minutes.", NOW),
    "jobs_expired_leases": ("background jobs stopped halfway", "Some background jobs stopped halfway and were not picked up again.", TODAY),
    "notification_mail_oldest_seconds": ("emails late", "Emails to customers and staff are over 5 minutes late.", TODAY),
    "smtp_queue_delayed": (("email stuck", "emails stuck"), "Emails stuck on the mail server for over 5 minutes: {count}.", TODAY),
    "smtp_probe_unavailable": ("mail server does not answer", "The mail server does not answer the monitor.", TODAY),
    "media_scan_oldest_seconds": ("upload checks late", "Uploads are waiting longer than 2 minutes for the virus scan.", TODAY),
    "media_purge_oldest_seconds": ("deleted files not removed", "Deleted files are not being removed from storage.", TODAY),
    "scanner_definitions_stale": ("virus scanner out of date", "The virus scanner's definitions are out of date.", TODAY),
    "scanner_freshness_unavailable": ("virus scanner updates unknown", "The monitor cannot read when the virus scanner was last updated.", TODAY),
    "backup_credentials_invalid": ("backup failed", "The backup failed: the backup storage refused our key.", "Ask the release manager to replace the key."),
    "backup_access_denied": ("backup failed", "The backup failed: the backup storage denied access.", "Ask the release manager to check the access rules."),
    "backup_clock_invalid": ("backup failed", "The backup failed: the server's clock is wrong.", TODAY),
    "backup_storage_unavailable": ("backup failed", "The backup failed: the backup storage did not answer.", BACKUP),
    "backup_configuration_invalid": ("backup failed", "The backup failed: its settings are wrong.", TODAY),
    "backup_lock_busy": ("backup missing", "The backup did not run: other work on the server took too long.", BACKUP),
    "backup_job_failed": ("backup failed", "The backup failed. The earlier backups are still there.", BACKUP),
    "backup_overdue": ("backup missing", "The last scheduled backup is missing. Backups run at 03:00 and 15:00.", TODAY),
    "backup_unavailable": ("no backup record", "The monitor cannot find any record of a backup.", TODAY),
    "recovery_point_stale": ("last backup too old", "The last verified backup is too old.", TODAY),
    "backup_alert_delivery_failed": ("backup message not sent", "The backup job could not send its own message.", TODAY),
    "sql_log_checkpoint_unavailable": ("copy of database changes stopped", "The continuous copy of database changes has stopped, or the monitor cannot check it.", TODAY),
    "mail_certificate_stale": ("old mail certificate in use", "The mail server still uses its old certificate.", TODAY),
    "mail_certificate_store_unavailable": ("mail certificate unknown", "The monitor cannot read the mail certificate.", TODAY),
    "metrics_unavailable": ("monitor numbers missing", "The monitor cannot read its numbers from the database.", NOW),
    "metrics_invalid": ("monitor numbers unusable", "The monitor got numbers it cannot use.", TODAY),
    "metrics_stale": ("monitor numbers old", "The monitor's numbers are old, or the server's clock is wrong.", TODAY),
    "http_samples_unavailable": ("request log unreadable", "The monitor cannot read the website's request log.", TODAY),
    "http_samples_invalid": ("request log unreadable", "The website's request log has lines the monitor cannot read.", TODAY),
    "outside_check_silent": ("outside check silent", "The check from outside has stopped, or it does not accept the server's signal. If the whole server goes down, you may get no message.", TODAY),
    "independent_public_unavailable": ("website down from outside", "The website cannot be opened from outside.", NOW),
    "independent_heartbeat_unavailable": ("server monitor silent", "The server's monitor has gone silent.", NOW),
    "independent_public_probe_slow": ("website slow from outside", "The website opens slowly from outside.", TODAY),
}
CERTIFICATES = {"public_certificate": ("website", "The website's certificate"), "mail_certificate": ("mail", "The mail server's certificate")}


def describe(code, count=0):
    """Name for the title, sentence, action."""
    if code in TEXT:
        name, sentence, action = TEXT[code]
        if not isinstance(name, str):  # one, several; the number is unknown once it is over
            name = (str(count) + " " if count else "") + name[count != 1]
        return name, sentence.format(count=count or "at least 1"), action
    for ending, days in (("_expires_soon", "14"), ("_expires", "30")):
        if code.endswith(ending):
            which = code[:-len(ending)]
            name, label = CERTIFICATES.get(which, ("internal", "An internal certificate (" + which.replace("certificate_", "", 1) + ")"))
            # Public certificates renew by themselves at 30 days left, so their first warning is at 21.
            return name + " certificate ends soon", label + " ends in less than " + ("21" if days == "30" and which in CERTIFICATES else days) + " days.", TODAY
    if code.startswith("certificate_"):
        return "internal certificate unknown", "The monitor cannot read an internal certificate (" + code[12:].replace("_unavailable", "") + ").", TODAY
    if code.endswith("_unavailable"):
        return "monitor numbers missing", "The monitor cannot read one of its numbers.", TODAY
    return "unknown problem", "The monitor reports something it has no text for.", TODAY


def clock(at, now):
    moment = datetime.fromtimestamp(at, TEHRAN)
    return moment.strftime("%H:%M" if moment.date() == datetime.fromtimestamp(now, TEHRAN).date() else "%-d %b, %H:%M")


def lasted(seconds):
    minutes = max(1, round(seconds / 60))
    if minutes < 60:
        return str(minutes) + " min"
    hours, minutes = divmod(minutes, 60)
    if hours < 48:
        return str(hours) + " h" + (" " + str(minutes) + " min" if minutes else "")
    return str(hours // 24) + " days"


def message(state, items, now, still_open=0):
    """Telegram HTML. items: {code: {"since", "last", "count"}}; nothing in it comes from a customer."""
    if state == "firing" and list(items) == ["delivery_test"]:
        return "<b>Test alert: it works</b>\n" + TEXT["delivery_test"][1]
    order, rows = list(TEXT), []
    for code, item in items.items():
        name, sentence, action = describe(code, item.get("count", 0))
        if action == BACKUP and now - item["since"] >= 12 * 3600:
            action = TODAY  # the next backup has started by now
        # Right after the urgent ones: a payout that must not be sent twice, and the one certificate a visitor would notice.
        place = -2 if code == "outgoing_uncertain" else -1 if code.startswith("public_certificate") else order.index(code) if code in TEXT else len(order)
        since, last = clock(item["since"], now), clock(item["last"], now)
        if len(since) > 5 >= len(last):
            last = clock(item["last"], item["since"])  # not the same day: both with their date
        time = "From " + since + " to " + last + "." if state == "resolved" else "Since " + since
        rows.append((action != NOW, place, code, name, html.escape(sentence, quote=False), "What to do: " + action, time, lasted(item["last"] - item["since"])))
    rows.sort()
    one, many = len(rows) == 1, str(len(rows)) + " problems"
    title = {"firing": "Problem" if one else many,
             "reminder": "Still a problem" if one else "Still " + many,
             "resolved": "Solved after " + rows[0][7] if one else "Solved, " + many}[state]
    parts = []
    # What is the same for every problem, the ones not spelled out included, is said once at the end.
    same_action, same_time = (not one and len({row[at] for row in rows}) == 1 for at in (5, 6))
    for _, _, code, name, sentence, action, time, duration in rows[:LIMIT]:
        if state == "resolved":
            lines = [] if one else [name[0].upper() + name[1:] + ": solved after " + duration]
        else:
            lines = [sentence] + ([] if same_action else [action])
        parts.append("\n".join(lines + ([] if same_time else [time]) + ["Code: " + html.escape(code)]))
    if len(rows) > LIMIT:
        parts.append("And " + str(len(rows) - LIMIT) + (" more solved: " if state == "resolved" else " more: ") + ", ".join(row[3] for row in rows[LIMIT:]) + ".")
    shared = ([action] if same_action and state != "resolved" else []) + ([time] if same_time else [])
    if shared:
        parts.append("\n".join(shared))
    if state == "resolved" and still_open:
        parts.append("1 other problem is still open." if still_open == 1 else str(still_open) + " other problems are still open.")
    return "<b>" + title + ": " + rows[0][3] + "</b>\n" + "\n\n".join(parts)
