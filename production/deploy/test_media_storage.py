import copy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import media_storage
from manage import IMAGE_KEYS, load, read_env, validate as validate_deployment
from provision import private_write


def write(path, values):
    path.write_text("".join(k + "=" + v + "\n" for k, v in values.items()))
    path.chmod(0o600)


class ExternalMedia(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.install = self.root / "installation"
        self.install.mkdir(mode=0o700)
        (self.install / "secrets").mkdir(mode=0o700)
        private_write(self.install / "PREPARED", "playora-single-host-v1\n")
        for name in ("initialize.sql", "storage.json", "provisioned.env"):
            private_write(self.install / "secrets" / name, "fixture\n")
        self.connection = {"MEDIA_S3_ENDPOINT": "https://storage.operator.org", "MEDIA_S3_REGION": "us-east-1",
                           "MEDIA_S3_BUCKET": "playora-media", "MEDIA_S3_ACCESS_KEY": "fixture-media",
                           "MEDIA_S3_SECRET_KEY": "s" * 32}
        origins = {"PUBLIC_ORIGIN": "https://boost.operator.org", "ADMIN_PUBLIC_ORIGIN": "https://admin.operator.org", "BOOSTER_PUBLIC_ORIGIN": "https://booster.operator.org"}
        self.backend = dict(self.connection, APP_ENV="production", PROXY_SHARED_KEY="a" * 64, **origins,
                            TERMS_VERSION="approved-v1", SMTP_TLS="required", MEDIA_SCANNER_NETWORK="unix",
                            DATABASE_DSN="runtime:placeholder@tcp(tidb:4000)/playora?tls=true",
                            PAYMENTS_ENABLED="true", SUPPLIER_CUSTOM_SETTING="preserve-exactly")
        self.frontend = dict(origins, APP_ENV="production", PROXY_SHARED_KEY="a" * 64,
                             TERMS_VERSION="approved-v1", ACCOUNT_TERMS_TEXT="Fixture terms")
        self.migration = {"APP_ENV": "production", "MIGRATION_DATABASE_DSN": "ddl:placeholder@tcp(tidb:4000)/playora?tls=true"}
        self.manifest = {"DEPLOY_PROJECT": "boosterplus-media-fixture", "DATA_TOPOLOGY": "self-hosted-single",
                         "DATA_DIRECTORY": str(self.install), "HOST_PROFILE": "single-16gb",
                         "SITE_ADDRESS": "boost.operator.org", "ADMIN_SITE_ADDRESS": "admin.operator.org",
                         "BOOSTER_SITE_ADDRESS": "booster.operator.org", "ACME_EMAIL": "ops@operator.org",
                         "EDGE_SUBNET": "172.29.194.0/24", "EDGE_DYNAMIC_RANGE": "172.29.194.128/25",
                         "GATEWAY_IP": "172.29.194.2",
                         **{k: "registry.invalid/app@sha256:" + "b" * 64 for k in IMAGE_KEYS},
                         **{k: str(self.root / name) for k, name in (("BACKEND_ENV_FILE", "backend"), ("FRONTEND_ENV_FILE", "frontend"), ("MIGRATION_ENV_FILE", "migration"))}}
        self.external = dict(self.manifest, MEDIA_STORAGE_MODE="external-s3",
                             **{pin: self.connection[field] for pin, field in media_storage.PINS.items()})
        self.path = self.root / "manifest"

    def save(self, manifest=None, backend=None, frontend=None, migration=None):
        for name, values in (("backend", self.backend if backend is None else backend),
                             ("frontend", self.frontend if frontend is None else frontend),
                             ("migration", self.migration if migration is None else migration),
                             ("manifest", self.external if manifest is None else manifest)):
            write(self.root / name, values)

    def test_external_storage_is_explicit_and_keeps_local_database(self):
        self.save()
        self.assertEqual(load(self.path), self.external)
        self.save(self.manifest)
        with self.assertRaisesRegex(ValueError, "Self-hosted media"):
            load(self.path)
        for target in ("backend", "migration"):
            config = dict(self.backend if target == "backend" else self.migration)
            key = "DATABASE_DSN" if target == "backend" else "MIGRATION_DATABASE_DSN"
            config[key] = config[key].replace("tidb:4000", "foreign:4000")
            self.save(**{target: config})
            with self.assertRaisesRegex(ValueError, "SQL endpoint"):
                load(self.path)

    def test_legacy_local_storage_remains_default_and_rejects_stale_external_pins(self):
        local = dict(self.backend, MEDIA_S3_ENDPOINT="https://object-gateway:8443", MEDIA_S3_BUCKET="playora")
        for manifest in (self.manifest, dict(self.manifest, MEDIA_STORAGE_MODE="self-hosted")):
            self.save(manifest, local)
            self.assertEqual(load(self.path), manifest)
        self.save(dict(self.external, MEDIA_STORAGE_MODE="self-hosted"), local)
        with self.assertRaisesRegex(ValueError, "Self-hosted media"):
            load(self.path)

    def test_mode_and_all_destination_pins_fail_closed(self):
        for mode in ("", "external", "managed", "SELF-HOSTED"):
            self.save(dict(self.external, MEDIA_STORAGE_MODE=mode))
            with self.subTest(mode=mode), self.assertRaises(ValueError):
                load(self.path)
        for pin, field in media_storage.PINS.items():
            for change in ({pin: ""}, {pin: "other"}):
                self.save(dict(self.external, **change))
                with self.subTest(pin=pin), self.assertRaisesRegex(ValueError, "identity"):
                    load(self.path)
            backend = dict(self.backend, **{field: {"MEDIA_S3_ENDPOINT": "https://other.operator.org", "MEDIA_S3_REGION": "eu-west-1", "MEDIA_S3_BUCKET": "other-bucket"}[field]})
            self.save(backend=backend)
            with self.assertRaisesRegex(ValueError, "identity"):
                load(self.path)

    def test_plaintext_redirect_style_local_and_ambiguous_endpoints_are_rejected(self):
        for endpoint in ("http://storage.operator.org", "storage.operator.org", "https://storage.operator.org/",
                         "https://storage.operator.org/path", "https://storage.operator.org?token=private",
                         "https://user:password@storage.operator.org", "https://storage.operator.org#fragment",
                         "https://storage.operator.org:443", "https://storage.operator.org:invalid",
                         "https://localhost", "https://object-gateway", "https://storage.local",
                         "https://127.0.0.1", "https://169.254.169.254", "https://[::1]",
                         "https://STORAGE.operator.org", "https://storage.operator.org\n", "https://storage.invalid"):
            with self.subTest(endpoint=endpoint), self.assertRaises(ValueError) as caught:
                media_storage.connection(dict(self.connection, MEDIA_S3_ENDPOINT=endpoint))
            self.assertNotIn(endpoint, str(caught.exception))

    def test_missing_region_bucket_or_keys_are_rejected(self):
        for key, values in (("MEDIA_S3_REGION", ("", "../region", "region?x")),
                            ("MEDIA_S3_BUCKET", ("", "ab", "bucket/other", "bucket..other", "UPPER")),
                            ("MEDIA_S3_ACCESS_KEY", ("", "ab", "bad\nkey")),
                            ("MEDIA_S3_SECRET_KEY", ("", "short", "s" * 32 + "\n"))):
            for value in values:
                with self.subTest(key=key), self.assertRaises(ValueError):
                    media_storage.connection(dict(self.connection, **{key: value}))

    def test_no_media_fields_enter_frontend_or_migration_environment(self):
        for target in ("frontend", "migration"):
            for key, value in self.connection.items():
                cfg = dict(self.frontend if target == "frontend" else self.migration, **{key: value})
                self.save(**{target: cfg})
                with self.subTest(target=target, key=key), self.assertRaises(ValueError):
                    load(self.path)

    def model(self):
        return {"services": {"api": {"environment": dict(self.connection), "networks": {"outbound": {}, "data-client": {}}},
                             "worker": {"environment": dict(self.connection), "networks": {"outbound": {}, "data-client": {}}},
                             "storefront": {"environment": {}}, "admin": {"environment": {}}, "migrate": {"environment": {}}}}

    def test_resolved_compose_rejects_split_writers_missing_egress_and_secret_leaks(self):
        model = self.model()
        media_storage.check_model(model, self.external, self.backend)
        mutations = [lambda m: m["services"].pop("worker"),
                     lambda m: m["services"]["api"].update(networks={"data-client": {}})]
        for key in media_storage.FIELDS:
            mutations.append(lambda m, k=key: m["services"]["worker"]["environment"].update({k: "different"}))
            for service in ("storefront", "admin", "migrate"):
                mutations.append(lambda m, k=key, s=service: m["services"][s]["environment"].update({k: "leaked"}))
        for mutate in mutations:
            changed = copy.deepcopy(model)
            mutate(changed)
            with self.assertRaises(ValueError):
                media_storage.check_model(changed, self.external, self.backend)

    def test_deployment_validation_calls_resolved_media_guard_before_gateway(self):
        self.save()
        changed = self.model()
        changed["services"]["worker"]["environment"]["MEDIA_S3_BUCKET"] = "wrong-bucket"
        with patch("manage.run", return_value=json.dumps(changed)) as run, patch("manage.check_model"), \
                patch("manage.capacity.check_model"), patch("webmail.check_prepared"):
            with self.assertRaisesRegex(ValueError, "same reviewed"):
                validate_deployment(self.external)
            self.assertEqual(run.call_count, 1)

    def test_candidate_is_private_exclusive_and_preserves_all_other_configuration(self):
        local = dict(self.backend, MEDIA_S3_ENDPOINT="https://object-gateway:8443", MEDIA_S3_BUCKET="playora")
        self.save(self.manifest, local)
        overlay = self.root / "overlay"
        write(overlay, self.connection)
        before = {p: p.read_bytes() for p in (self.path, self.root / "backend", self.root / "frontend", self.root / "migration", overlay)}
        target = self.root / "candidate"
        media_storage.prepare(self.manifest, overlay, target)
        prepared = load(target / "deployment.env")
        self.assertTrue(media_storage.external(prepared))
        self.assertEqual(read_env(target / "backend.env"), dict(local, **self.connection))
        self.assertEqual(target.stat().st_mode & 0o777, 0o700)
        for file in target.iterdir():
            self.assertEqual(file.stat().st_mode & 0o777, 0o600)
        self.assertTrue((target / "READY").is_file())
        for p, data in before.items():
            self.assertEqual(p.read_bytes(), data)
        with self.assertRaises(ValueError):
            media_storage.prepare(self.manifest, overlay, target)

    def test_candidate_refuses_extra_fields_insecure_input_and_live_or_symlink_targets(self):
        self.save()
        overlay = self.root / "overlay"
        write(overlay, dict(self.connection, PAYMENTS_ENABLED="false"))
        with self.assertRaisesRegex(ValueError, "only the five"):
            media_storage.prepare(self.external, overlay, self.root / "extra")
        self.assertFalse((self.root / "extra").exists())
        write(overlay, self.connection)
        overlay.chmod(0o644)
        with self.assertRaisesRegex(ValueError, "0600"):
            media_storage.prepare(self.external, overlay, self.root / "insecure")
        overlay.chmod(0o600)
        (self.root / "alias").symlink_to(self.root, target_is_directory=True)
        for target in (self.install / "candidate", self.root / "alias" / "candidate", Path("relative")):
            with self.subTest(target=target), self.assertRaises(ValueError):
                media_storage.prepare(self.external, overlay, target)

    def test_source_drift_leaves_candidate_without_ready_marker(self):
        self.save()
        overlay = self.root / "overlay"
        write(overlay, self.connection)
        real_load = load
        def change_after_validation(path):
            result = real_load(path)
            write(self.root / "backend", dict(self.backend, SUPPLIER_CUSTOM_SETTING="concurrent-edit"))
            return result
        target = self.root / "candidate"
        with patch("manage.load", side_effect=change_after_validation):
            with self.assertRaisesRegex(ValueError, "changed"):
                media_storage.prepare(self.external, overlay, target)
        self.assertFalse((target / "READY").exists())

    def test_local_archive_cannot_claim_remote_media_coverage_or_stop_services(self):
        from backup import cold_backup, verify_backup
        with patch("backup.run") as run, patch("backup.restic") as restic, patch("backup.policy") as policy:
            for operation in (lambda: cold_backup(self.external, self.external["DEPLOY_PROJECT"]),
                              lambda: verify_backup(self.external)):
                with self.assertRaisesRegex(ValueError, "does not cover external media"):
                    operation()
            run.assert_not_called()
            restic.assert_not_called()
            policy.assert_not_called()
        media_storage.require_local_archive(self.manifest)

    def test_source_manifest_drift_prevents_ready_marker(self):
        self.save()
        overlay = self.root / "overlay"
        write(overlay, self.connection)
        with self.assertRaisesRegex(ValueError, "manifest changed"):
            media_storage.prepare(self.manifest, overlay, self.root / "before", self.path)
        self.assertFalse((self.root / "before").exists())
        real_load = load
        def change_after_validation(path):
            result = real_load(path)
            write(self.path, dict(self.external, DEPLOY_PROJECT="boosterplus-concurrent"))
            return result
        target = self.root / "after"
        with patch("manage.load", side_effect=change_after_validation):
            with self.assertRaisesRegex(ValueError, "changed"):
                media_storage.prepare(self.external, overlay, target, self.path)
        self.assertFalse((target / "READY").exists())

    def test_explicit_selector_cannot_enter_legacy_external_topology_or_staging(self):
        for manifest, staging in ((dict(self.external, DATA_TOPOLOGY="external"), False), (self.external, True)):
            with self.assertRaises(ValueError):
                media_storage.validate(manifest, self.backend, self.frontend, self.migration, staging)


if __name__ == "__main__":
    unittest.main()
