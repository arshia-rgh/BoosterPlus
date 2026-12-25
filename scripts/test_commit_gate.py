"""Keep staged-change scope conservative, including deleted/renamed old paths."""
import unittest
import hashlib
import re
import tempfile
from pathlib import Path
from unittest.mock import patch
from commit_gate import AREA_INPUTS, ROOT, areas, commands, disk_tests, frontend_sources, go_packages, launch_preparation_only, main, preparation_commands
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
        # Every matrix entry has its inputs, and every area has a check step that names it (card #1033).
        self.assertEqual(len(found), len(re.findall(r"^\s*- area: ", workflow, re.M)))
        self.assertEqual(set(re.findall(r"matrix\.area == '([\w-]+)'", workflow)), {name for name, _ in found})
        # A split area such as frontend-tests still belongs to its first word.
        self.assertEqual({name.split("-")[0] for name, _ in found}, {"backend", "frontend"})
        for name, inputs in found:
            with self.subTest(area=name):
                self.assertEqual(tuple(inputs.split()), AREA_INPUTS[name.split("-")[0]])

    def test_commit_runs_the_fast_subset_of_each_selected_area(self):
        repository, frontend = ["make", "check-repository"], ["make", "-C", "frontend", "commit-check"]
        related = ["npm", "--prefix", "frontend", "run", "test:related", "--"]
        with patch("commit_gate.disk_tests", return_value=["./app/guard.test.ts"]):
            self.assertEqual(commands(set(AREA_INPUTS), True, ["scripts/commit_gate.py"]),
                             [repository, ["make", "-C", "backend", "commit-check", "PACKAGES=./..."], frontend, [*related, "./app/guard.test.ts"]])
            self.assertEqual(commands({"frontend"}, True, ["frontend/app/admin/shell.css", "frontend/app/removed.tsx"]),
                             [repository, frontend, [*related, "./app/admin/shell.css", "./app/guard.test.ts"]])
            for command in commands(set(AREA_INPUTS), True, ["Makefile"]):
                self.assertNotIn(command[-1], {"stage-check", "deploy-check", "pre-commit", "full-gate"})
        # A staged test that reads from disk is passed once.
        with patch("commit_gate.disk_tests", return_value=["./app/admin/disabled-look.test.ts"]):
            self.assertEqual(commands({"frontend"}, True, ["frontend/app/admin/disabled-look.test.ts"])[2],
                             [*related, "./app/admin/disabled-look.test.ts"])
        with patch("commit_gate.disk_tests", return_value=[]):
            self.assertEqual(commands({"frontend"}, True, ["frontend/app/removed.tsx"]), [repository, frontend])
        self.assertEqual(commands({"backend"}, True, ["backend/internal/config/config.go"]),
                         [repository, ["make", "-C", "backend", "commit-check", "PACKAGES=./internal/config"]])
        # Production has no local subset: its preparation check runs on CI.
        self.assertEqual(commands({"production"}, True, ["production/gateway/Dockerfile"]), [repository])
        self.assertEqual(commands(set(), True), [repository])

    def test_go_packages_are_the_staged_ones_or_all(self):
        self.assertEqual(go_packages(["backend/internal/config/config.go", "backend/internal/config/privacy_test.go", "frontend/app/page.tsx", "docs/progress.md"]), ["./internal/config"])
        self.assertEqual(go_packages(["backend/internal/config/testdata/removed.json"]), ["./internal/config"])
        self.assertEqual(go_packages(["frontend/app/page.tsx", "DESIGN.md"]), [])
        # A package with no tests of its own is tested from elsewhere, so every package runs.
        for path in ["backend/api/openapi.json", "backend/migration/000070_new.sql", "backend/cmd/server/main.go"]:
            with self.subTest(path=path):
                self.assertEqual(go_packages([path]), ["./..."])
        for path in ["backend/go.mod", "backend/internal/removed-package/store.go", "docs/catalog/mlbb.json", "frontend/contracts/openapi.json", "Makefile"]:
            with self.subTest(path=path):
                self.assertEqual(go_packages(["backend/internal/config/config.go", path]), ["./..."])
        # A directory name with shell characters never becomes a make argument.
        with tempfile.TemporaryDirectory() as root, patch("commit_gate.ROOT", Path(root)):
            for name in ["plain", "x;y z", "untested"]:
                Path(root, "backend/internal", name).mkdir(parents=True)
                Path(root, "backend/internal", name, "code.go").write_text("package odd\n")
                if name != "untested":
                    Path(root, "backend/internal", name, "code_test.go").write_text("package odd\n")
            self.assertEqual(go_packages(["backend/internal/plain/code.go"]), ["./internal/plain"])
            self.assertEqual(go_packages(["backend/internal/plain/code.go", "backend/internal/untested/code.go"]), ["./..."])
            self.assertEqual(go_packages(["backend/internal/plain/code.go", "backend/internal/x;y z/code.go"]), ["./..."])

    def test_related_run_gets_existing_frontend_sources_only(self):
        dropped = [
            "frontend/Dockerfile",  # not a source
            "frontend/app/removed.tsx",  # staged as deleted
            "backend/api/openapi.json", "scripts/commit_gate.py",  # outside frontend/
            # Vitest reruns everything for these or not, depending on the checkout path: CI only.
            "frontend/package.json", "frontend/vitest.config.ts", "frontend/eslint.config.js",
        ]
        self.assertTrue(all((ROOT / path).is_file() for path in dropped if path != "frontend/app/removed.tsx"))
        self.assertEqual(frontend_sources(["frontend/tests/setup.ts", *dropped, "frontend/app/admin/shell.css"]),
                         ["./app/admin/shell.css", "./tests/setup.ts"])

    def test_tests_that_read_files_from_disk_are_found(self):
        found = disk_tests()
        self.assertIn("./app/admin/disabled-look.test.ts", found)
        self.assertTrue(all(name.startswith("./app/") and (ROOT / "frontend" / name).is_file() for name in found))
        with tempfile.TemporaryDirectory() as root, patch("commit_gate.ROOT", Path(root)):
            Path(root, "frontend/app/ui").mkdir(parents=True)
            for name, text in [("css.test.ts", 'import { readFileSync } from "node:fs";'), ("unit.test.tsx", "import x from './x';"),
                               ("bare.test.ts", "import fs from 'fs';"), ("promises.test.tsx", 'import { readFile } from "node:fs/promises";'),
                               ("raw.test.ts", 'const pages = import.meta.glob("../orders/*.tsx", { query: "?raw" });'),
                               ("named.test.ts", 'import { offset } from "./fs-like"; // not fs'),
                               ("reader.ts", 'import "node:fs";'), ("old.test.ts.snap", '"node:fs"')]:
                Path(root, "frontend/app/ui", name).write_text(text)
            self.assertEqual(disk_tests(), ["./app/ui/bare.test.ts", "./app/ui/css.test.ts", "./app/ui/promises.test.tsx", "./app/ui/raw.test.ts"])

    def test_default_hook_does_not_start_full_or_legacy_continuation(self):
        repository, related = ["make", "check-repository"], ["npm", "--prefix", "frontend", "run", "test:related", "--"]
        backend, frontend = ["make", "-C", "backend", "commit-check"], ["make", "-C", "frontend", "commit-check"]
        for staged, name, expected in [
            (b"backend/internal/config/config.go\0", "repository, backend", [repository, [*backend, "PACKAGES=./internal/config"]]),
            (b"DESIGN.md\0", "repository", [repository]),
            (b"production/README.md\0", "repository, production (CI only)", [repository]),
            # The disk-reading tests run for any frontend path, with the staged sources.
            (b"frontend/app/admin/shell.css\0", "repository, frontend", [repository, frontend, [*related, "./app/admin/shell.css", "./app/guard.test.ts"]]),
            (b"frontend/Dockerfile\0", "repository, frontend", [repository, frontend, [*related, "./app/guard.test.ts"]]),
            (b"scripts/commit_gate.py\0", "repository, backend, frontend, production (CI only)",
             [repository, [*backend, "PACKAGES=./..."], frontend, [*related, "./app/guard.test.ts"]]),
        ]:
            events = []
            with self.subTest(staged=staged), patch("commit_gate.subprocess.check_output", return_value=staged), \
                    patch("commit_gate.disk_tests", return_value=["./app/guard.test.ts"]), \
                    patch("commit_gate.subprocess.run", side_effect=lambda command, **_: events.append("run")) as run, \
                    patch("builtins.print", side_effect=lambda text, **_: events.append("print")) as printed:
                main()
                lines = [call.args[0] for call in printed.call_args_list]
                self.assertEqual(lines[0], f"Required staged-change gate: {name} (fast subset; the full suite runs on CI and did NOT run here)")
                # One printed line for each check, before that check runs.
                self.assertEqual([line.split()[:4] for line in lines[1:]], [["Gate", "check:", *command[:2]] for command in expected])
                self.assertEqual(events, ["print"] + ["print", "run"] * len(expected))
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
        # Without staged paths the backend subset tests every package, never none.
        self.assertEqual(commands({"backend"}, True)[1], ["make", "-C", "backend", "commit-check", "PACKAGES=./..."])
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
