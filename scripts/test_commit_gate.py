"""Keep staged-change scope conservative, including deleted/renamed old paths."""
import unittest
import hashlib
import re
from pathlib import Path
from unittest.mock import patch
from commit_gate import AREA_INPUTS, areas, commands, launch_preparation_only, main, preparation_commands
from launch_resume import checked_evidence, remaining_commands, validate_changes


class GateScopeTest(unittest.TestCase):
    def test_launch_window_is_narrow_and_preserves_security(self):
        self.assertTrue(launch_preparation_only(["production/deploy/manage.py", "docs/progress.md", ".github/workflows/release.yml"]))
        for paths in ([], ["backend/internal/orders/store.go"], ["frontend/app/page.tsx"], ["new-tool.sh"], [".githooks/pre-commit"], [".github/workflows/other.yml"]):
            self.assertFalse(launch_preparation_only(paths))
        self.assertIn(["make", "-C", "backend", "lint", "gosec", "vuln"], preparation_commands())
        self.assertIn(["make", "-C", "production", "preparation-check"], preparation_commands())
        self.assertIn(["make", "-C", "backend", "stage-check"], preparation_commands(["backend/internal/opsmetrics/metrics.go"]))

    def test_docs(self):
        self.assertEqual(areas(["docs/ux/review.md", "README.md", "CLAUDE.md", "AGENTS.md", "DESIGN.md"]), set())
        self.assertEqual(areas(["DESIGN.md"]), set())
        self.assertEqual(areas(["backend/README.md"]), set())
        # Prettier checks this one in the frontend checks.
        self.assertEqual(areas(["frontend/README.md"]), {"frontend"})

    def test_ui(self):
        self.assertEqual(areas(["frontend/app/orders/detail.tsx", "frontend/public/art.webp", "frontend/tests/e2e/orders.spec.ts", "docs/progress.md"]), {"frontend"})

    def test_booster_ui_uses_frontend_gate(self):
        self.assertEqual(areas(["frontend/booster-app/root.tsx"]), {"frontend"})

    def test_each_path_selects_only_the_areas_that_read_it(self):
        for path, expected in {
            "backend/internal/orders/store.go": {"backend"},
            "backend/migration/026.sql": {"backend"},
            "backend/removed.go": {"backend"},
            "backend/api/openapi.json": {"backend", "frontend"},
            "backend/Makefile": {"backend", "production"},
            "docs/catalog/mlbb.json": {"backend"},
            "docs/legal/terms.md": {"backend"},
            "frontend/contracts/openapi.json": {"backend", "frontend"},
            "frontend/tests/fixtures/mlbb-catalog/heroes.json": {"backend", "frontend"},
            "frontend/scripts/audit.mjs": {"frontend"},
            "frontend/server/index.mjs": {"frontend"},
            "frontend/package.json": {"frontend"},
            "frontend/package-lock.json": {"frontend", "production"},
            "production/gateway/Dockerfile": {"production"},
        }.items():
            with self.subTest(path=path):
                self.assertEqual(areas([path, "docs/progress.md"]), expected)
        self.assertEqual(areas(["backend/internal/orders/store.go", "frontend/app/page.tsx"]), {"backend", "frontend"})

    def test_similar_names_are_not_area_paths(self):
        for path in ["backend-notes.txt", "frontendish/page.tsx", "production.md", "backend/Makefile.bak/x", "docs", "docs-notes/x.go", "Docs/x.go"]:
            with self.subTest(path=path):
                self.assertEqual(areas([path]), set(AREA_INPUTS) if path != "backend/Makefile.bak/x" else {"backend"})
        self.assertEqual(areas(["backend/api/openapi.json.bak"]), {"backend"})
        self.assertEqual(areas(["docs/catalog.md"]), set())

    def test_unmapped_path_requires_every_area(self):
        for path in [".githooks/pre-commit", ".github/workflows/ci.yml", "scripts/commit_gate.py", "Makefile", "new-tool.sh"]:
            with self.subTest(path=path):
                self.assertEqual(areas(["frontend/app/page.tsx", path]), set(AREA_INPUTS))
                self.assertEqual(areas([path]), set(AREA_INPUTS))

    def test_area_inputs_match_ci(self):
        workflow = (Path(__file__).resolve().parents[1] / ".github/workflows/ci.yml").read_text()
        found = re.findall(r"- area: (\S+)\n(?:[ \t]*#.*\n)*[ \t]*inputs: (.+)", workflow)
        # A split area such as frontend-tests still belongs to its first word.
        self.assertEqual({name.split("-")[0] for name, _ in found}, {"backend", "frontend"})
        for name, inputs in found:
            with self.subTest(area=name):
                self.assertEqual(tuple(inputs.split()), AREA_INPUTS[name.split("-")[0]])

    def test_owner_authorized_lightweight_policy_preserves_scoped_checks(self):
        self.assertEqual(commands(set(AREA_INPUTS), True), [["make", "deploy-check"]])
        self.assertEqual(commands({"frontend"}, True), [["make", "check-repository"], ["make", "-C", "frontend", "stage-check"]])
        self.assertEqual(commands({"backend"}, True), [["make", "check-repository"], ["make", "-C", "backend", "stage-check"]])
        self.assertEqual(commands({"production", "frontend"}, True), [["make", "check-repository"], ["make", "-C", "frontend", "stage-check"], ["make", "-C", "production", "preparation-check"]])
        self.assertEqual(commands(set(), True), [["make", "check-repository"]])

    def test_default_hook_does_not_start_full_or_legacy_continuation(self):
        for staged, expected in [
            (b"backend/internal/resale/offers.go\0", [["make", "check-repository"], ["make", "-C", "backend", "stage-check"]]),
            (b"DESIGN.md\0", [["make", "check-repository"]]),
            (b"scripts/commit_gate.py\0", [["make", "deploy-check"]]),
        ]:
            with self.subTest(staged=staged), patch("commit_gate.subprocess.check_output", return_value=staged), \
                    patch("commit_gate.subprocess.run") as run:
                main()
                self.assertEqual([call.args[0] for call in run.call_args_list], expected)
                self.assertTrue(all(call.kwargs == {"check": True} for call in run.call_args_list))

    def test_complete_gate_runs_every_area_for_any_code_change(self):
        for staged, expected in [
            (b"backend/internal/orders/store.go\0", [["make", "pre-commit"]]),
            (b"frontend/server/index.mjs\0", [["make", "pre-commit"]]),
            (b"frontend/app/page.tsx\0", [["make", "pre-commit"]]),
            (b"DESIGN.md\0docs/progress.md\0", [["make", "check-repository"]]),
        ]:
            with self.subTest(staged=staged), patch("commit_gate.FOCUSED_DEPLOYMENT_CHECKS", False), \
                    patch("commit_gate.subprocess.check_output", return_value=staged), patch("commit_gate.subprocess.run") as run, \
                    patch("service144_resume.run_if_available", return_value=False), \
                    patch("mobile_resume.run_if_available", return_value=False), \
                    patch("launch_resume.run_if_available", return_value=False):
                main()
                self.assertEqual([call.args[0] for call in run.call_args_list], expected)

    def test_full_qualification_remains_available(self):
        self.assertEqual(commands(set(AREA_INPUTS), False), [["make", "pre-commit"]])
        self.assertEqual(commands(set(), False), [["make", "check-repository"]])
        with self.assertRaises(ValueError):
            commands({"unrecognized"}, True)


class LaunchContinuationTest(unittest.TestCase):
    def test_changed_source_or_unknown_path_invalidates_reuse(self):
        files = {"backend/internal/example.go": b"verified", "frontend/Dockerfile": b"reviewed patch"}
        baseline = {"backend/internal/example.go": hashlib.sha256(b"verified").hexdigest()}
        patched = hashlib.sha256(b"reviewed patch").hexdigest()
        with patch("launch_resume.DOCKERFILE_SHA", patched):
            validate_changes(baseline, set(files), files.__getitem__)
            with self.assertRaises(ValueError):
                validate_changes(baseline, set(files) | {"backend/go.mod"}, files.__getitem__)
            with self.assertRaises(ValueError):
                validate_changes(baseline, {"frontend/Dockerfile"}, files.__getitem__)
            files["backend/internal/example.go"] = b"changed"
            with self.assertRaises(ValueError):
                validate_changes(baseline, set(files), files.__getitem__)

    def test_unreviewed_configuration_change_invalidates_reuse(self):
        baseline = {"production/deploy/config_test.py": "previous"}
        files = {"production/deploy/config_test.py": b"unreviewed", "frontend/Dockerfile": b"patched"}
        with patch("launch_resume.DOCKERFILE_SHA", hashlib.sha256(b"patched").hexdigest()):
            with self.assertRaises(ValueError):
                validate_changes(baseline, set(files), files.__getitem__)

    def test_another_container_change_invalidates_reuse(self):
        with self.assertRaises(ValueError):
            validate_changes({}, {"frontend/Dockerfile"}, lambda _: b"unreviewed base or package change")

    def test_failed_or_replaced_evidence_cannot_authorize_reuse(self):
        for manifest, log in [(b"{}", b"success"), (b"", b""), (b'{"passed":true}', b"exit 0")]:
            with self.subTest(manifest=manifest), self.assertRaises(ValueError):
                checked_evidence(manifest, log)

    def test_remaining_security_images_and_full_production_are_required(self):
        commands = remaining_commands()
        self.assertEqual(commands[0], ["make", "check-repository"])
        self.assertEqual(commands[-1], ["make", "-C", "production", "pre-commit"])
        self.assertIn(["make", "-C", "backend", "fmt-check", "vet", "lint", "security"], commands)
        self.assertIn(["npm", "--prefix", "frontend", "run", "security"], commands)
        for project in ("backend", "frontend"):
            self.assertIn(["make", "-C", project, "docker-build", "image-security"], commands)
        self.assertIn(["python3", "frontend/scripts/container-smoke.py"], commands)


if __name__ == "__main__":
    unittest.main()
