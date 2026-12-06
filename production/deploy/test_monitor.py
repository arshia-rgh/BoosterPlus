from datetime import datetime, timezone
from pathlib import Path
import tempfile
import unittest

from unittest.mock import patch
import ssl

from monitor import THRESHOLDS, evaluate, expiry, notify, served_mail_certificate, stored_mail_certificate
from provision import prepare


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
            notify(root, "boosterplus-fixture", ["jobs_failed"], sent.append, 1002)
            self.assertEqual(len(sent), 1)
            def failed(_):
                raise RuntimeError("destination unavailable")
            with self.assertRaises(RuntimeError):
                notify(root, "boosterplus-fixture", [], failed, 1003)
            notify(root, "boosterplus-fixture", [], sent.append, 1004)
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


if __name__ == "__main__":
    unittest.main()
