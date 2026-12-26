from datetime import datetime, timezone
import io
import json
from pathlib import Path
import re
import socket
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request

from unittest.mock import patch
import ssl

import alert_text
import backup_job
import monitor
import state
from monitor import CONFIRM, REMIND, THRESHOLDS, deliver, evaluate, expiry, notify, served_mail_certificate, stored_mail_certificate
from provision import COMPONENTS, prepare
from request_metrics import aggregate

TOKEN = "12345678:" + "Fake-token_" * 4
PROJECT = "boosterplus-fixture"


class MonitoringState(unittest.TestCase):
    def test_missing_partial_stale_negative_and_boolean_values_fail_closed(self):
        stamp = datetime.fromtimestamp(1000, timezone.utc).isoformat()
        good = {"observed_at": stamp, "values": dict.fromkeys(THRESHOLDS, 0)}
        self.assertEqual(evaluate(good, 1001), [])
        self.assertIn("metrics_stale", evaluate(good, 1121))
        for value in (-1, True, "0", None):
            bad = {"observed_at": stamp, "values": dict(good["values"], jobs_failed=value)}
            self.assertIn("jobs_failed_unavailable", evaluate(bad, 1001))
        self.assertIn("jobs_failed", evaluate({"observed_at": stamp, "values": dict(good["values"], jobs_failed=1)}, 1001))
        self.assertEqual(evaluate({}, 1001), ["metrics_unavailable"])

    def test_firing_dedup_retry_and_recovery(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            sent = []
            notify(root, "boosterplus-fixture", [], sent.append, 1000)
            self.assertEqual(sent, [])
            notify(root, "boosterplus-fixture", ["jobs_failed"], sent.append, 1001)
            notify(root, "boosterplus-fixture", ["jobs_failed"], sent.append, 1100)
            self.assertEqual(sent, [])
            notify(root, "boosterplus-fixture", ["jobs_failed"], sent.append, 1121)
            notify(root, "boosterplus-fixture", ["jobs_failed"], sent.append, 1181)
            self.assertEqual([event["state"] for event in sent], ["firing"])
            def failed(_):
                raise RuntimeError("destination unavailable")
            with self.assertRaises(RuntimeError):
                notify(root, "boosterplus-fixture", [], failed, 1301)
            notify(root, "boosterplus-fixture", [], sent.append, 1361)
            notify(root, "boosterplus-fixture", [], sent.append, 1421)
            self.assertEqual(len(sent), 2)
            self.assertEqual(sent[-1]["state"], "resolved")
            self.assertNotIn("values", sent[-1])


class CertificateAlerts(unittest.TestCase):
    def test_thirty_and_fourteen_day_alerts_are_distinct(self):
        day = 86400
        self.assertEqual(expiry("certificate_pd", 31 * day), [])
        self.assertEqual(expiry("certificate_pd", 29 * day), ["certificate_pd_expires"])
        self.assertEqual(expiry("certificate_pd", 13 * day), ["certificate_pd_expires", "certificate_pd_expires_soon"])
        self.assertEqual(expiry("public_certificate", 25 * day, 21), [])
        self.assertEqual(expiry("public_certificate", 20 * day, 21), ["public_certificate_expires"])
        self.assertEqual(expiry("certificate_pd", -1), ["certificate_pd_expires", "certificate_pd_expires_soon"])

    def test_mail_certificate_compares_served_leaf_with_caddy_leaf(self):
        with tempfile.TemporaryDirectory() as name:
            root = prepare(Path(name) / "install")
            host = "mail.example.org"
            stored = root / "data/gateway/caddy/certificates/acme-v02.api.letsencrypt.org-directory" / host
            stored.mkdir(parents=True)
            leaf = (root / "pki/storage/server.crt").read_text()
            other = (root / "pki/tidb/server.crt").read_text()
            # Caddy's file holds the leaf and then its chain.
            (stored / (host + ".crt")).write_text(leaf + (root / "pki/ca.crt").read_text())

            class Fake:
                def __init__(self, *_, **__):
                    self.sock = self
                def __enter__(self):
                    return self
                def __exit__(self, *_):
                    return False
                def ehlo(self):
                    pass
                def starttls(self, context):
                    pass
                def getpeercert(self, binary_form=False):
                    return ssl.PEM_cert_to_DER_cert(served) if binary_form else {"notAfter": "Jan  2 08:30:02 2027 GMT"}

            manifest = {"MAIL_HOST": host, "DATA_DIRECTORY": str(root)}
            for served, same in ((leaf, True), (other, False)):
                with patch("monitor.smtplib.SMTP", Fake):
                    der, expires = served_mail_certificate(manifest)
                self.assertEqual(der == stored_mail_certificate(manifest), same)
                self.assertEqual(expires, ssl.cert_time_to_seconds("Jan  2 08:30:02 2027 GMT"))
            (stored / (host + ".crt")).unlink()
            with self.assertRaises(OSError):  # reported as mail_certificate_store_unavailable
                stored_mail_certificate(manifest)


class Telegram:
    """Stands in for the network: keeps every request, answers with a status or an error."""
    def __init__(self, *answers):
        self.answers, self.requests, self.checked_at = list(answers), [], int(time.time() * 1000)
        self.refusal = {}

    def open(self, request, timeout):
        self.requests.append(request)
        answer = self.answers.pop(0) if self.answers else 200
        if isinstance(answer, Exception):
            raise answer
        if answer >= 300:
            raise urllib.error.HTTPError(request.full_url, answer, "refused", {}, io.BytesIO(json.dumps(self.refusal).encode()))
        response = io.BytesIO(json.dumps({"checked_at": self.checked_at}).encode())
        response.status = answer
        return response


class Messages(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.sent = []

    def tell(self, at, *codes, **more):
        notify(self.root, PROJECT, list(codes), self.sent.append, at, **more)
        told, self.sent[:] = [(event["state"], event["codes"]) for event in self.sent], []
        return told

    def test_blip_reminder_and_end(self):
        self.assertEqual(self.tell(0, "disk_pressure"), [])
        self.assertEqual(self.tell(60), [])
        self.assertEqual(self.tell(200), [])
        self.assertEqual(self.tell(300, "disk_pressure"), [])  # a new start, not a continuation
        self.assertEqual(self.tell(300 + CONFIRM, "disk_pressure"), [("firing", ["disk_pressure"])])
        self.assertEqual(self.tell(300 + CONFIRM + REMIND - 1, "disk_pressure"), [])
        self.assertEqual(self.tell(300 + CONFIRM + REMIND, "disk_pressure"), [("reminder", ["disk_pressure"])])
        end = 300 + CONFIRM + REMIND
        self.assertEqual(self.tell(end + 60), [])
        self.assertEqual(self.tell(end + 110, "disk_pressure"), [])  # it came back: not solved
        self.assertEqual(self.tell(end + 170), [])
        self.assertEqual(self.tell(end + 110 + CONFIRM), [("resolved", ["disk_pressure"])])
        self.assertEqual(self.tell(end + 9999), [])

    def test_service_that_restarts_again_and_again_is_reported(self):
        told = []
        for step in range(6):
            told += self.tell(step * 60, *(["service_worker_unready"] if step % 2 == 0 else []))
        self.assertEqual(told, [("firing", ["service_worker_unready"])])

    def test_failed_jobs_are_reported_once_and_again_only_when_there_are_more(self):
        def jobs(at, count):
            return self.tell(at, *(["jobs_failed"] if count else []), counts={"jobs_failed": count, "jobs_oldest_runnable_seconds": at})
        self.assertEqual(jobs(0, 2), [])
        self.assertEqual(jobs(CONFIRM, 2), [("firing", ["jobs_failed"])])
        for day in range(1, 5):
            self.assertEqual(jobs(day * 86400, 2), [])
        self.assertEqual(jobs(5 * 86400, 1), [])
        self.assertEqual(jobs(5 * 86400 + 60, 2), [("firing", ["jobs_failed"])])
        self.assertEqual(jobs(5 * 86400 + 120, 2), [])

    def test_growing_age_is_not_news(self):
        code = "jobs_oldest_runnable_seconds"
        self.tell(0, code, counts={code: 200})
        self.assertEqual(len(self.tell(CONFIRM, code, counts={code: 300})), 1)
        self.assertEqual(self.tell(CONFIRM + 60, code, counts={code: 900}), [])

    def test_one_outage_is_one_problem_and_unreadable_is_not_solved(self):
        self.tell(0, "jobs_failed", counts={"jobs_failed": 1})
        self.assertEqual(self.tell(CONFIRM, "jobs_failed", counts={"jobs_failed": 1}), [("firing", ["jobs_failed"])])
        down = ["service_api_unready", "metrics_unavailable", "http_samples_unavailable"]
        self.assertEqual(self.tell(200, *down), [])
        self.assertEqual(self.tell(200 + CONFIRM, *down), [("firing", ["service_api_unready"])])
        self.assertEqual(self.tell(9000, *down), [])
        self.assertEqual(self.tell(9060, "jobs_failed", counts={"jobs_failed": 1}), [])
        self.assertEqual(self.tell(9000 + CONFIRM, "jobs_failed", counts={"jobs_failed": 1}), [("resolved", ["service_api_unready"])])
        self.assertEqual(self.tell(9120 + CONFIRM), [("resolved", ["jobs_failed"])])
        self.assertTrue(monitor.hidden("certificate_pd_expires", ["certificate_pd_expires", "certificate_pd_expires_soon"]))
        self.assertFalse(monitor.hidden("certificate_pd_expires_soon", ["certificate_pd_expires", "certificate_pd_expires_soon"]))
        self.assertTrue(monitor.hidden("service_api_unready", ["container_status_unavailable"]))
        self.assertFalse(monitor.hidden("container_status_unavailable", ["container_status_unavailable", "metrics_unavailable"]))

    def test_every_code_has_its_own_text(self):
        source = "".join(Path(monitor.__file__).with_name(name).read_text() for name in ("monitor.py", "watchdog.py", "backup_job.py"))
        codes = set(re.findall(r"""alerts\.append\(['"]([a-z_]+)['"]\)|\['((?:backup)_[a-z_]+)'\]""", source))
        codes = {a or b for a, b in codes} | set(THRESHOLDS) | backup_job.CODES
        codes |= {"service_" + name + "_unready" for name in re.search(r"expected = \{(.*?)\}", source).group(1).replace('"', "").split(", ")}
        codes |= {"service_mailserver_unready", "outside_check_silent", "metrics_unavailable", "metrics_invalid"}
        self.assertGreater(len(codes), 50)
        self.assertEqual(sorted(codes - set(alert_text.TEXT)), sorted(monitor.SILENT))
        for name in ["public_certificate", "mail_certificate"] + ["certificate_" + name for name in COMPONENTS]:
            for ending in ("_expires", "_expires_soon", "_unavailable")[:2 if name in alert_text.CERTIFICATES else 3]:
                self.assertIn("certificate", alert_text.describe(name + ending)[1])
        for name in THRESHOLDS:
            self.assertIn("cannot read", alert_text.describe(name + "_unavailable")[1])

    def test_message_text(self):
        at = datetime(2026, 12, 26, 10, 35, tzinfo=timezone.utc).timestamp()  # 14:05 in Tehran
        self.tell(at, "service_api_unready", "disk_pressure")
        notify(self.root, PROJECT, ["service_api_unready", "disk_pressure"], self.sent.append, at + CONFIRM)
        self.assertEqual(self.sent.pop()["text"], "<b>2 problems: sign-in and orders down</b>\n"
                         "The API is not working. Customers cannot sign in, order or pay.\nWhat to do: Ask the release manager to check the server now.\nCode: service_api_unready\n\n"
                         "The server's disk is getting full.\nWhat to do: Ask the release manager to look at it today.\nCode: disk_pressure\n\n"
                         "Since 14:05")
        notify(self.root, PROJECT, ["disk_pressure"], self.sent.append, at + 4320)
        self.assertEqual(self.sent.pop()["text"], "<b>Solved after 2 min: sign-in and orders down</b>\n"
                         "From 14:05 to 14:07.\nCode: service_api_unready\n\n1 other problem is still open.")
        one = {"disk_pressure": {"since": at, "last": at + 1500, "count": 0}}
        two = dict(one, inode_pressure={"since": at + 600, "last": at + 1500, "count": 0})
        self.assertEqual(alert_text.message("reminder", one, at + 86400), "<b>Still a problem: disk filling up</b>\nThe server's disk is getting full.\n"
                         "What to do: Ask the release manager to look at it today.\nSince 26 Dec, 14:05\nCode: disk_pressure")
        self.assertEqual(alert_text.message("reminder", two, at), "<b>Still 2 problems: disk filling up</b>\nThe server's disk is getting full.\nSince 14:05\nCode: disk_pressure\n\n"
                         "The server's disk is running out of room for new files.\nSince 14:15\nCode: inode_pressure\n\nWhat to do: Ask the release manager to look at it today.")
        self.assertEqual(alert_text.message("resolved", two, at, 2), "<b>Solved, 2 problems: disk filling up</b>\nDisk filling up: solved after 25 min\nFrom 14:05 to 14:30.\nCode: disk_pressure\n\n"
                         "Disk filling up: solved after 15 min\nFrom 14:15 to 14:30.\nCode: inode_pressure\n\n2 other problems are still open.")
        over_midnight = {"disk_pressure": {"since": at, "last": at + 43800, "count": 0}}
        for now in (at + 43900, at + 200000):
            self.assertIn("From 26 Dec, 14:05 to 27 Dec, 02:15.", alert_text.message("resolved", over_midnight, now))
        self.assertIn("From 26 Dec, 14:05 to 26 Dec, 14:30.", alert_text.message("resolved", one, at + 86400))

    def test_urgent_problems_come_first_and_none_is_left_out(self):
        def text(state, *codes, now=0, **more):
            return alert_text.message(state, {code: {"since": 0, "last": 60, "count": 2} for code in codes}, now, **more)
        self.assertTrue(text("firing", "disk_pressure", "auth_mail_oldest_seconds", "public_certificate_expires_soon").startswith("<b>3 problems: sign-in codes late</b>"))
        self.assertTrue(text("firing", "disk_pressure", "public_certificate_expires_soon").startswith("<b>2 problems: website certificate ends soon</b>"))
        urgent = ["service_" + name + "_unready" for name in ("gateway", "api", "storefront", "tidb", "tikv", "pd", "worker", "admin")]
        self.assertTrue(text("firing", *urgent).endswith("\n\nAnd 2 more: emails and deliveries stopped, admin down.\n\nWhat to do: " + alert_text.NOW + "\nSince 03:30"))
        mixed = text("firing", *urgent, "outgoing_uncertain")
        self.assertEqual(mixed.count("What to do"), alert_text.LIMIT)  # the last one needs something else
        self.assertTrue(mixed.endswith("admin down, 2 payouts with unknown result.\n\nSince 03:30"))
        self.assertIn("Do not send them again.", text("firing", *urgent[:5], "disk_pressure", "inode_pressure", "outgoing_uncertain"))
        self.assertTrue(text("resolved", *urgent).endswith("And 2 more solved: emails and deliveries stopped, admin down.\n\nFrom 03:30 to 03:31."))
        self.assertIn(alert_text.BACKUP, text("reminder", "backup_job_failed", now=12 * 3600 - 1))
        self.assertIn(alert_text.TODAY, text("reminder", "backup_job_failed", now=12 * 3600))
        self.assertEqual(text("firing", "delivery_test"), "<b>Test alert: it works</b>\nSent by the server itself.")
        for count, name in ((0, "emails stuck"), (1, "1 email stuck"), (3, "3 emails stuck")):
            self.assertEqual(alert_text.describe("smtp_queue_delayed", count)[0], name)
        everything = {code: {"since": 0, "last": 60, "count": 1} for code in alert_text.TEXT}
        for kind in ("firing", "reminder", "resolved"):
            self.assertLess(len(alert_text.message(kind, everything, 0, 9)), 4096)
            self.assertIn("And " + str(len(everything) - alert_text.LIMIT) + (" more solved: " if kind == "resolved" else " more: "), alert_text.message(kind, everything, 0))

    def play(self, *steps):
        """Each step: seconds since the last one, then the codes. Returns what was told, as (state, codes)."""
        at, self.sent = 1000, []
        for wait, *codes in steps:
            at += wait
            counts = {code.split("=")[0]: int(code.split("=")[1]) for code in codes if "=" in code}
            notify(self.root, PROJECT, [code.split("=")[0] for code in codes], self.sent.append, at, counts)
        (self.root / (PROJECT + "-alert.json")).unlink()
        return [(event["state"], event["codes"]) for event in self.sent]

    def test_a_failed_backup_is_solved_only_by_a_good_one(self):
        first, second = "backup_storage_unavailable", "backup_job_failed"
        self.assertEqual(self.play((0, first), (120, first), (60, second), (120, second), (600, second)), [("firing", [first]), ("firing", [second])])
        self.assertEqual(self.play((0, first), (120, first), (60, second), (120, second), (60,), (120,))[-1], ("resolved", [second, first]))

    def test_growing_counts_are_told_once_an_hour_and_a_new_item_after_zero_is_told(self):
        growing = self.play(*((60, "jobs_failed=" + str(n)) for n in range(1, 126)))
        self.assertEqual(len(growing), 3)
        self.assertIn("themselves: 123.", self.sent[-1]["text"])  # the newest total, not the one after the first
        again = self.play((0, "outgoing_uncertain=1"), (120, "outgoing_uncertain=1"), (60,), (60, "outgoing_uncertain=1"), (3600, "outgoing_uncertain=1"), (30000, "outgoing_uncertain=1"))
        self.assertEqual(again, [("firing", ["outgoing_uncertain"])] * 2)

    def test_payments_to_review_are_left_to_the_bot(self):
        self.assertEqual(self.play((0, "payment_exceptions=1"), (120, "payment_exceptions=2"), (90000, "payment_exceptions=9"), (600,)), [])
        self.assertEqual(self.play((0, "payment_exceptions=1", "disk_pressure"), (120, "payment_exceptions=1", "disk_pressure")), [("firing", ["disk_pressure"])])
        self.assertIn("payment_exceptions", evaluate({"observed_at": datetime.now(timezone.utc).isoformat(), "values": dict(dict.fromkeys(THRESHOLDS, 0), payment_exceptions=1)}, datetime.now().timestamp()))

    def test_what_a_bigger_problem_hides_is_not_called_solved(self):
        for smaller, bigger in (("mail_certificate_stale", "mail_certificate_store_unavailable"), ("http_errors", "public_tls_unavailable"),
                                ("http_latency", "service_gateway_unready"), ("service_api_unready", "independent_heartbeat_unavailable"),
                                ("public_certificate_expires", "independent_heartbeat_unavailable"), ("payment_exceptions_unavailable", "independent_heartbeat_unavailable"), ("backup_overdue", "independent_heartbeat_unavailable")):
            self.assertEqual(self.play((0, smaller), (120, smaller), (60, bigger), (120, bigger), (120, bigger)), [("firing", [smaller]), ("firing", [bigger])])
        self.assertIn("independent_public_unavailable", self.play((0, "independent_public_unavailable", "independent_heartbeat_unavailable"),
                                                                 (120, "independent_public_unavailable", "independent_heartbeat_unavailable"))[0][1])
        self.assertIn("themselves: at least 1.", alert_text.describe("jobs_failed")[1])


class Delivery(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.ops = state.directory(self.root / "operations")
        self.config = self.root / "alerts.env"
        self.configure(TELEGRAM_BOT_TOKEN=TOKEN, TELEGRAM_CHAT_ID="42")
        self.manifest = {"DATA_DIRECTORY": str(self.root), "DEPLOY_PROJECT": PROJECT, "ALERT_ENV_FILE": str(self.config)}

    def configure(self, **values):
        self.config.write_text("".join(name + "=" + value + "\n" for name, value in values.items()))
        self.config.chmod(0o600)

    def outside(self, key="0" * 64):
        self.configure(TELEGRAM_BOT_TOKEN=TOKEN, TELEGRAM_CHAT_ID="42", OUTSIDE_CHECK_URL="https://outside.example.net/sign", OUTSIDE_CHECK_KEY=key)

    def snapshot(self):
        return json.loads((self.ops / (PROJECT + "-monitor.json")).read_text())

    def run_monitor(self, network, collected):
        """One run of the timer's command. Returns everything it printed or raised."""
        out, err, failure = io.StringIO(), io.StringIO(), ""
        with patch("monitor.collect", collected), patch("monitor.urllib.request.build_opener", return_value=network), \
                patch("sys.stdout", out), patch("sys.stderr", err):
            try:
                monitor.main(self.manifest, "monitor-notify")
            except RuntimeError as error:
                failure = str(error)
        return out.getvalue() + err.getvalue() + failure

    @staticmethod
    def found(*alerts):
        return lambda manifest: {"observed_at": datetime.now(timezone.utc).isoformat(), "alerts": list(alerts)}

    def test_telegram_request_and_the_token_never_leaks(self):
        network = Telegram()
        deliver(self.config, {"text": "<b>Hello</b>"}, network)
        self.assertEqual(network.requests[0].full_url, "https://api.telegram.org/bot" + TOKEN + "/sendMessage")
        self.assertEqual(json.loads(network.requests[0].data), {"chat_id": 42, "text": "<b>Hello</b>", "parse_mode": "HTML", "link_preview_options": {"is_disabled": True}})
        self.assertIsNone(monitor.NoRedirect().redirect_request(network.requests[0], None, 302, "", {}, "https://other.example.net"))
        for answer, expected in ((401, "HTTP 401"), (429, "HTTP 429"), (302, "HTTP 302"), (TimeoutError(TOKEN), "did not answer"),
                                 (urllib.error.URLError(TOKEN), "did not answer"), (monitor.http.client.InvalidURL(TOKEN), "did not answer")):
            with self.assertRaisesRegex(RuntimeError, expected) as caught:
                deliver(self.config, {"text": "x"}, Telegram(answer))
            self.assertNotIn(TOKEN, str(caught.exception))
            self.assertIsNone(caught.exception.__context__)

    def test_only_a_complete_configuration(self):
        private = {"TELEGRAM_BOT_TOKEN": TOKEN, "TELEGRAM_CHAT_ID": "42"}
        for relay in ("https://relay.example.net", "https://relay.example.net:8443/telegram/"):
            self.configure(TELEGRAM_API_URL=relay, **private)
            network = Telegram()
            deliver(self.config, {"text": "x"}, network)
            self.assertEqual(network.requests[0].full_url, relay.rstrip("/") + "/bot" + TOKEN + "/sendMessage")
        for values in (*(dict(private, TELEGRAM_API_URL=url) for url in ("http://relay.example.net", "https://a:b@relay.example.net", "https://relay.example.net/?x=", "https://relay.example.net/#")),
                       {"TELEGRAM_BOT_TOKEN": TOKEN}, {"TELEGRAM_CHAT_ID": "42"}, {"TELEGRAM_BOT_TOKEN": TOKEN, "TELEGRAM_CHAT_ID": "-0"}, {"TELEGRAM_BOT_TOKEN": TOKEN, "TELEGRAM_CHAT_ID": "@group"},
                       {"TELEGRAM_BOT_TOKEN": TOKEN + "/x", "TELEGRAM_CHAT_ID": "42"}, {}):
            self.configure(**values)
            network = Telegram()
            with self.assertRaises(ValueError) as caught:
                deliver(self.config, {"text": "x"}, network)
            self.assertNotIn(TOKEN, str(caught.exception))
            self.assertEqual(network.requests, [])

    def test_a_group_and_its_new_number(self):
        self.configure(TELEGRAM_BOT_TOKEN=TOKEN, TELEGRAM_CHAT_ID="-42", TELEGRAM_OWNER_ID="7")
        network = Telegram()
        deliver(self.config, {"text": "x"}, network)
        self.assertEqual([json.loads(request.data)["chat_id"] for request in network.requests], [-42])
        network = Telegram(400)
        network.refusal = {"parameters": {"migrate_to_chat_id": -10042}}
        with patch("sys.stderr", new_callable=io.StringIO) as told:
            deliver(self.config, {"text": "x"}, network)
        self.assertEqual([json.loads(request.data)["chat_id"] for request in network.requests], [-42, -10042])
        self.assertIn("change TELEGRAM_CHAT_ID", told.getvalue())
        self.assertNotIn("42", told.getvalue())
        # Anything else stays a refusal, and a private chat never becomes another one.
        for chat, refusal in (("-42", {}), ("-42", []), ("-42", {"parameters": {"migrate_to_chat_id": 5}}), ("-42", {"parameters": {"migrate_to_chat_id": "-5"}}), ("42", {"parameters": {"migrate_to_chat_id": -5}})):
            self.configure(TELEGRAM_BOT_TOKEN=TOKEN, TELEGRAM_CHAT_ID=chat)
            network = Telegram(400)
            network.refusal = refusal
            with self.assertRaisesRegex(RuntimeError, "HTTP 400"):
                deliver(self.config, {"text": "x"}, network)
            self.assertEqual(len(network.requests), 1)

    def test_webhook_still_works(self):
        self.configure(ALERT_WEBHOOK_URL="https://alerts.example.net/x", ALERT_WEBHOOK_TOKEN="fixture")
        network = Telegram()
        deliver(self.config, {"codes": []}, network)
        self.assertEqual(network.requests[0].get_header("Authorization"), "Bearer fixture")

    def test_sign_of_life_matches_the_agreed_example(self):
        self.outside("00112233445566778899aabbccddeeff" * 2)
        network = Telegram()
        network.checked_at = 1798250700000
        self.assertTrue(monitor.sign_of_life(self.config, 0, False, 1798250700, network))
        request = network.requests[0]
        self.assertEqual(request.data, b'{"at":1798250700000,"quiet_until":0,"undelivered":false}')
        self.assertEqual(request.get_header("X-playora-signature"), "2254e30224033a02a09bdf1ff88f6d5b6d39388d23b07656d64f3cfe05455a41")
        self.assertEqual(request.get_header("User-agent"), "PLAYORA-monitor/1")
        for wrong in (1798250700000 - monitor.OUTSIDE * 1000 - 1, 1798250700000 + 120001, 10 ** 400, float("inf"), True, None, "1798250700000"):
            network.checked_at = wrong
            self.assertFalse(monitor.sign_of_life(self.config, 0, False, 1798250700, network))
        self.outside("short")
        with self.assertRaises(ValueError):
            monitor.sign_of_life(self.config, 0, False, 1, network)

    def test_outside_check_that_stops_or_refuses_is_reported(self):
        self.outside()
        for network in (Telegram(403), Telegram(TimeoutError())):
            printed = self.run_monitor(network, self.found())
            self.assertIn("Sign of life not accepted", printed)
            self.assertEqual(self.snapshot()["alerts"], ["outside_check_silent"])
        # The next run reports it, once it has lasted long enough, whatever the outside check answers now.
        state.write(self.ops, PROJECT + "-alert.json", {"open": {"outside_check_silent": {"since": 1, "last": time.time(), "told": 0, "count": 0}}})
        network = Telegram()
        network.checked_at = 10 ** 400
        self.run_monitor(network, self.found())
        self.assertIn("The check from outside has stopped", json.loads(network.requests[0].data)["text"])
        self.run_monitor(Telegram(), self.found())
        self.assertEqual(self.snapshot()["alerts"], [])

    def test_one_slow_byte_after_another_ends_in_time(self):
        with socket.create_server(("127.0.0.1", 0)) as server:
            def drip():
                with server.accept()[0] as client:
                    try:
                        for byte in b"HTTP/1.1 200 OK\r\nX-Slow: " + b"x" * 100:
                            client.sendall(bytes([byte]))
                            time.sleep(.05)
                    except OSError:
                        pass
            thread = threading.Thread(target=drip)
            thread.start()
            started = time.monotonic()
            with patch("monitor.ANSWER", .5), self.assertRaisesRegex(RuntimeError, "did not answer"):
                monitor.post("http://127.0.0.1:" + str(server.getsockname()[1]), b"{}", {}, urllib.request.build_opener(urllib.request.ProxyHandler({})))
            self.assertLess(time.monotonic() - started, 2)
            thread.join()

    def test_time_limit_also_holds_when_connecting_swallows_the_first_one(self):
        class Addresses:
            def open(self, request, timeout):
                for _ in range(2):
                    try:
                        time.sleep(5)
                    except OSError:
                        pass
                time.sleep(5)
        started = time.monotonic()
        with patch("monitor.ANSWER", .1), self.assertRaisesRegex(RuntimeError, "did not answer"):
            monitor.post("https://dead.example.net", b"{}", {}, Addresses())
        self.assertLess(time.monotonic() - started, 4)

    def test_release_kit_can_quiet_the_outside_check_while_the_monitor_runs(self):
        with self.assertRaisesRegex(ValueError, "No outside check"):
            monitor.main(self.manifest, "monitor-quiet")
        self.outside()
        network = Telegram()
        with state.locked(self.ops, monitor.monitor_lock(PROJECT)), patch("monitor.urllib.request.build_opener", return_value=network), patch("sys.stdout", io.StringIO()):
            monitor.main(self.manifest, "monitor-quiet")
        self.assertAlmostEqual(json.loads(network.requests[0].data)["quiet_until"] / 1000, time.time() + monitor.RELEASE, delta=5)

    def test_delivery_test_sends_a_problem_and_its_end_and_keeps_real_ones(self):
        kept = {"open": {"disk_pressure": {"since": 1, "last": 1, "told": 1, "count": 0}}}
        state.write(self.ops, PROJECT + "-alert.json", kept)
        network = Telegram()
        with patch("monitor.urllib.request.build_opener", return_value=network), patch("sys.stdout", io.StringIO()):
            monitor.main(self.manifest, "monitor-test")
        texts = [json.loads(request.data)["text"] for request in network.requests]
        self.assertEqual([text.split("\n")[0] for text in texts], ["<b>Test alert: it works</b>", "<b>Solved after 1 min: test alert</b>"])
        self.assertEqual(json.loads((self.ops / (PROJECT + "-alert.json")).read_text()), kept)

    def test_reports_while_a_backup_holds_the_project_lock_and_never_takes_it(self):
        def collected(manifest):
            with state.locked(self.ops, PROJECT):  # free: a backup starting now gets it
                pass
            with self.assertRaises(state.Busy), state.locked(self.ops, monitor.monitor_lock(PROJECT)):
                self.fail("Two monitor runs overlapped")
            return self.found("disk_pressure")(manifest)
        self.run_monitor(Telegram(), collected)
        state.write(self.ops, PROJECT + "-alert.json", {"open": {"disk_pressure": {"since": time.time() - 500, "last": time.time(), "told": 0, "count": 0}}})
        network = Telegram()
        with state.locked(self.ops, PROJECT):
            self.run_monitor(network, self.found("disk_pressure"))
        self.assertIn("disk is getting full", json.loads(network.requests[0].data)["text"])

    def test_planned_release_is_silent_but_alive_and_a_stuck_one_is_not(self):
        self.outside()
        def release(age, stage="quiescing"):
            stamp = datetime.fromtimestamp(time.time() - age, timezone.utc).isoformat()
            state.write(self.ops, PROJECT + "-release.json", {"project": PROJECT, "state": stage, "updated_at": stamp})
        def untouched(manifest):
            self.fail("The monitor ran commands during a release")
        kept = {"since": 1, "last": 1, "told": 5, "count": 0}
        state.write(self.ops, PROJECT + "-alert.json", {"open": {"disk_pressure": kept, "service_api_unready": dict(kept, told=0)}})
        release(30)
        network = Telegram()
        self.run_monitor(network, untouched)
        self.assertEqual(len(network.requests), 1)
        self.assertAlmostEqual(json.loads(network.requests[0].data)["quiet_until"] / 1000, time.time() + monitor.RELEASE, delta=40)
        self.assertEqual(list(monitor.opened(self.ops / (PROJECT + "-alert.json"))), ["disk_pressure"])
        # It starts while the monitor is already looking.
        release(30, "complete")
        def starts(manifest):
            release(0)
            return self.found("service_api_unready", "service_worker_unready")(manifest)
        network = Telegram()
        self.run_monitor(network, starts)
        self.assertEqual(len(network.requests), 1)
        self.assertAlmostEqual(json.loads(network.requests[0].data)["quiet_until"] / 1000, time.time() + monitor.RELEASE, delta=40)
        for age, stage, expected in ((599, "migrating", True), (601, "migrating", False), (5, "complete", False)):
            release(age, stage)
            self.assertEqual(monitor.releasing(self.ops, PROJECT, time.time()) > 0, expected)

    def test_failed_delivery_is_told_to_the_outside_check_and_tried_again(self):
        self.outside()
        old = {"since": time.time() - 500, "last": time.time() - 5, "told": 0, "count": 0}
        state.write(self.ops, PROJECT + "-alert.json", {"open": {"disk_pressure": old}})
        network = Telegram(urllib.error.URLError(TOKEN))
        printed = self.run_monitor(network, self.found("disk_pressure"))
        self.assertIn("did not answer", printed)
        self.assertNotIn(TOKEN, printed)
        self.assertTrue(json.loads(network.requests[1].data)["undelivered"])
        network = Telegram()
        self.run_monitor(network, self.found("disk_pressure"))
        self.assertIn("sendMessage", network.requests[0].full_url)
        self.assertFalse(json.loads(network.requests[1].data)["undelivered"])
        network = Telegram()
        self.run_monitor(network, self.found("disk_pressure"))
        self.assertEqual([json.loads(r.data)["undelivered"] for r in network.requests], [False])

    def test_full_disk_is_told_to_the_outside_check(self):
        self.outside()
        network = Telegram()
        with patch("monitor.state.write", side_effect=OSError(28, "No space left")), self.assertRaises(OSError):
            self.run_monitor(network, self.found("disk_pressure"))
        self.assertEqual([json.loads(request.data)["undelivered"] for request in network.requests], [True])


class Collection(unittest.TestCase):
    def test_backup_receipts_containers_and_a_stuck_release(self):
        with tempfile.TemporaryDirectory() as name:
            ops = state.directory(Path(name) / "operations")
            manifest = {"DATA_DIRECTORY": name, "DEPLOY_PROJECT": PROJECT, "SITE_ADDRESS": "site.test", "PITR_ENABLED": "true"}
            services = ["api", "worker", "storefront", "admin", "gateway", "scanner", "pd", "tikv", "tidb", "storage", "object-gateway"]
            commands = []
            def run(_, args, capture, timeout):
                self.assertLessEqual(timeout, 40)
                commands.append(args)
                if args[0] == "ps":
                    return "\n".join(json.dumps({"Service": s, "State": "running", "Health": "healthy"}) for s in services)
                raise RuntimeError("not in this test")
            def collect():
                commands.clear()
                with patch("monitor.run", run), patch("request_metrics.collect", side_effect=RuntimeError), patch("monitor.socket.create_connection", side_effect=OSError):
                    return monitor.collect(manifest)["alerts"]
            job = {"project": PROJECT, "state": "uploaded", "codes": [], "last_success": {"uploaded_at": time.time()}}
            state.write(ops, PROJECT + "-backup-job.json", job)
            alerts = collect()
            self.assertEqual([code for code in alerts if code.startswith(("backup", "recovery", "service", "release"))], [])
            self.assertEqual(commands[1], ["ps", "--format", "json"])  # one-off containers of a backup are not services
            self.assertIn("sql_log_checkpoint_unavailable", alerts)
            self.assertEqual(commands[-1][:3], ["run", "--name", PROJECT + "-monitor-br"])  # can't pile up
            state.write(ops, PROJECT + "-backup-job.json", dict(job, last_success={"uploaded_at": time.time() - 50 * 3600}))
            state.write(ops, PROJECT + "-release.json", {"project": PROJECT, "state": "migrating"})
            services.remove("pd")
            alerts = collect()
            self.assertEqual([code for code in alerts if code.startswith(("backup", "recovery", "service", "release", "sql"))],
                             ["backup_overdue", "release_unfinished", "service_pd_unready"])
            manifest["PITR_ENABLED"] = "false"
            state.write(ops, PROJECT + "-backup-job.json", job)
            self.assertIn("backup_unavailable", collect())
            state.write(ops, PROJECT + "-backup.json", {"state": "verified", "consistent_at": time.time() - 901})
            self.assertIn("recovery_point_stale", collect())

    def test_known_payout_line_of_the_worker_is_not_an_alarm(self):
        line = json.dumps({"time": "2026-12-26T00:00:00Z", "level": "WARN", "msg": "outgoing discovery requires attention"})
        self.assertEqual(aggregate(line.encode(), 1798243210)["malformed_lines"], 0)
        self.assertEqual(aggregate(line.encode(), 1798243210)["server_errors"], 0)

    def test_owner_bot_judges_every_limit_as_this_monitor(self):
        # /health must not answer "Everything is running" while an alert is open.
        source = (Path(__file__).parents[2] / "backend/internal/ownernumbers/messages.go").read_text()
        block = source.split("var limits = map[string]int64{", 1)[1].split("}", 1)[0]
        bot = {name: int(limit) for name, limit in re.findall(r'"(\w+)":\s*(\d+)', block)}
        # The monitor is silent about these; the bot reports each payment itself.
        self.assertEqual(bot, {name: limit for name, limit in THRESHOLDS.items() if name not in monitor.SILENT})


if __name__ == "__main__":
    unittest.main()
