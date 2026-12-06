from pathlib import Path
from types import SimpleNamespace
import tempfile
import unittest
from unittest.mock import patch

import state
import tls_renewal

PROJECT = "boosterplus-fixture"


class Base(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.manifest = {"DATA_TOPOLOGY": "self-hosted-single", "DATA_DIRECTORY": directory.name,
                         "MAIL_MODE": "self-hosted", "DEPLOY_PROJECT": PROJECT}
        self.calls = []
        for target, value in (("tls_renewal.os", SimpleNamespace(getuid=lambda: 1000)), ("tls_renewal.time.sleep", lambda _: None),
                              ("tls_renewal.describe", lambda path: ([], [], 4e9)),
                              ("tls_renewal.renew", lambda directory, name: self.calls.append(("renew", name)) or 1.8e9)):
            patcher = patch(target, value)
            patcher.start()
            self.addCleanup(patcher.stop)


class RenewAll(Base):
    def test_one_component_at_a_time_with_restart_only_where_measured(self):
        with patch("tls_renewal.run", lambda manifest, args: self.calls.append(tuple(args[:1] + args[-1:]))):
            tls_renewal.renew_all(self.manifest, ["pd", "storage"])
        self.assertEqual(self.calls, [("run", "check"), ("renew", "pd"), ("run", "check"),
                                      ("renew", "storage"), ("restart", "storage"), ("run", "check")])

    def test_failed_probe_stops_before_the_next_component(self):
        def run(manifest, args):
            self.calls.append(args[0])
            if args[0] == "run" and ("renew", "pd") in self.calls:
                raise RuntimeError("probe failed")
        with patch("tls_renewal.run", run), patch("tls_renewal.time.monotonic", side_effect=[0, 0, 999]):
            with self.assertRaisesRegex(RuntimeError, "pd.*server.crt.previous"):
                tls_renewal.renew_all(self.manifest, ["pd", "tidb"])
        self.assertNotIn(("renew", "tidb"), self.calls)

    def test_failed_restart_says_the_leaf_was_already_renewed(self):
        def run(manifest, args):
            if args[0] == "restart":
                raise RuntimeError("Deployment command failed")
        with patch("tls_renewal.run", run), self.assertRaisesRegex(RuntimeError, "tidb was renewed.*restart failed"):
            tls_renewal.renew_all(self.manifest, ["tidb", "storage"])
        self.assertEqual(self.calls, [("renew", "tidb")])

    def test_expired_leaf_skips_the_opening_probe_and_still_renews(self):
        def run(manifest, args):
            self.calls.append(args[0])
        with patch("tls_renewal.describe", lambda path: ([], [], 1.0)), patch("tls_renewal.run", run):
            tls_renewal.renew_all(self.manifest, ["tidb"])
        self.assertEqual(self.calls, [("renew", "tidb"), "restart", "run"])

    def test_refuses_while_another_operation_holds_the_project_lock(self):
        with patch("tls_renewal.run") as run:
            with state.locked(Path(self.manifest["DATA_DIRECTORY"]) / "operations", PROJECT):
                with self.assertRaisesRegex(ValueError, "lock"):
                    tls_renewal.renew_all(self.manifest, [])
                with self.assertRaisesRegex(ValueError, "lock"):
                    tls_renewal.reload_mail(self.manifest)
            run.assert_not_called()
        self.assertEqual(self.calls, [])

    def test_refuses_other_topologies_accounts_and_unknown_names(self):
        with patch("tls_renewal.run") as run:
            with self.assertRaises(ValueError):
                tls_renewal.renew_all(dict(self.manifest, DATA_TOPOLOGY="external"), [])
            for names in (["pd", "pd"], ["ca"]):
                with self.assertRaises(ValueError):
                    tls_renewal.renew_all(self.manifest, names)
            with patch("tls_renewal.os", SimpleNamespace(getuid=lambda: 0)), self.assertRaises(ValueError):
                tls_renewal.renew_all(self.manifest, [])
            run.assert_not_called()


class ReloadMail(Base):
    def test_restarts_only_a_stale_mail_server_and_waits_for_the_new_leaf(self):
        served = [b"old"]
        restarts = []

        def run(manifest, args):
            restarts.append(args)
            served[0] = b"new"
        with patch("monitor.served_mail_certificate", lambda manifest: (served[0], 0)), \
                patch("monitor.stored_mail_certificate", lambda manifest: b"new"), patch("tls_renewal.run", run):
            tls_renewal.reload_mail(self.manifest)
            tls_renewal.reload_mail(self.manifest)
        self.assertEqual(restarts, [["restart", "mailserver"]])


if __name__ == "__main__":
    unittest.main()
