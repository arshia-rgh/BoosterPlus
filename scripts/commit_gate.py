"""Select lightweight staged checks under the current owner release policy."""
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]

# Owner instruction, 14 October 2026: do not automatically run the complete gate
# for commits/deployments until the owner restores that requirement. Maintain
# regression tests and run focused integration/browser checks for changed flows.
# Explicit root/project pre-commit and full-gate targets remain available only
# for owner-requested complete qualification; never report focused as full.
FOCUSED_DEPLOYMENT_CHECKS = True
# Owner instruction, 30 September: disk-intensive launch qualification moves to
# the deployment server. This narrow preparation window is not a full-gate pass.
# Restore False only after the server's final complete gate is recorded.
LAUNCH_SERVER_QUALIFICATION_PENDING = True


def launch_preparation_only(paths):
    """Only deployment and explicitly listed operational Go paths use this window.

    Operational Go changes retain the complete local static/security/race/build
    gate. Real database/container qualification remains explicitly server-only.
    """
    return bool(paths) and all(path.startswith(("production/", "docs/", "backend/internal/opsmetrics/", "backend/internal/recovery/", "backend/internal/privacyjournal/")) or path in {
        "AGENTS.md", "final-launch.md", ".github/workflows/release.yml", ".github/workflows/ci.yml",
        "scripts/commit_gate.py", "scripts/test_commit_gate.py",
        "backend/internal/privacy/journal.go", "backend/internal/privacy/model.go", "backend/internal/privacy/change.go", "backend/internal/privacy/recovery.go",
        "backend/internal/config/privacy.go", "backend/internal/config/privacy_test.go", "backend/internal/config/config.go", "backend/internal/app/server.go",
        "backend/internal/cli/recovery_test.go", "backend/internal/cli/privacy_recovery.go", "backend/internal/integration/privacy_recovery_test.go",
        "backend/internal/cli/metrics.go", "backend/internal/cli/recovery.go", "backend/internal/cli/operations.go",
        "backend/internal/integration/opsmetrics_test.go", "backend/internal/integration/recovery_test.go",
    } for path in paths)


def preparation_commands(paths=()):
    backend = ["make", "-C", "backend", "stage-check"] if any(path.startswith("backend/") for path in paths) else ["make", "-C", "backend", "lint", "gosec", "vuln"]
    return [["make", "check-repository"], backend,
            ["make", "-C", "production", "preparation-check"]]


# The paths each area's checks read (card #1032). The backend and frontend lists
# must equal that area's `inputs` in .github/workflows/ci.yml; test_commit_gate
# fails when they differ.
AREA_INPUTS = {
    "backend": ("backend", "docs/catalog", "docs/legal", "frontend/contracts", "frontend/tests/fixtures/mlbb-catalog"),
    "frontend": ("frontend", "backend/api/openapi.json"),
    # preparation-check loads jsdom from frontend/node_modules, and runs the gosec
    # and govulncheck in .tools, whose versions backend/Makefile pins.
    "production": ("production", "frontend/package-lock.json", "backend/Makefile"),
}
# Owner decision, 24 December 2026 (card #1036): a commit runs a fast subset of an
# area's checks, and CI runs every area's full checks before merge. Production has
# no local subset. `make stage-check`, `deploy-check` and `full-gate` stay for
# explicit runs; a passed commit gate is never a passed suite.
RELATED_SOURCES = (".ts", ".tsx", ".js", ".mjs", ".css", ".json")
# A test that reads files itself: an fs import, or a ?raw import of a source.
READS_DISK = re.compile(r"""["'](?:node:)?fs(?:/promises)?["']|\?raw["']""")
DOCUMENTS = {
    "README.md", "AGENTS.md", "CLAUDE.md", "DESIGN.md", "UI_UX_ROADMAP.md", "IMPLEMENTATION_PHASES.md",
    # Not frontend/README.md: the frontend format check reads it.
    "BOOSTER_PLUS_SPEC.md", "final-launch.md", "backend/README.md",
}


def areas(paths):
    """The areas whose checks the staged paths need; a path no rule covers needs them all."""
    selected = set()
    for path in paths:
        if path in DOCUMENTS:
            continue
        matched = {area for area, inputs in AREA_INPUTS.items() if any(path == item or path.startswith(item + "/") for item in inputs)}
        if matched:
            selected |= matched
        elif not path.startswith("docs/"):
            # Root build files, workflows, hooks, scripts and unknown paths.
            return set(AREA_INPUTS)
    return selected


def main():
    raw = subprocess.check_output([
        "git", "diff", "--cached", "--no-renames", "--name-only", "-z",
    ])
    paths = [item.decode() for item in raw.split(b"\0") if item]
    selected = areas(paths)
    # Production has no local subset: its preparation check runs on CI.
    name = ", ".join(["repository", *(f"{area} (CI only)" if area == "production" else area for area in sorted(selected))])
    if FOCUSED_DEPLOYMENT_CHECKS:
        print(f"Required staged-change gate: {name} (fast subset; the full suite runs on CI and did NOT run here)", flush=True)
        for command in commands(selected, True, paths):
            print("Gate check: " + " ".join(command[:6]) + (" ..." if len(command) > 6 else ""), flush=True)
            subprocess.run(command, check=True)
        return
    # The complete targets read across areas (the browser tests start the backend),
    # so outside the focused policy any code change runs them all, as before #1032.
    full = bool(selected)
    if full:
        from service144_resume import run_if_available as service144_continuation
        if service144_continuation():
            return
        from mobile_resume import run_if_available as mobile_continuation
        if mobile_continuation():
            return
        from launch_resume import run_if_available
        if run_if_available():
            return
    if LAUNCH_SERVER_QUALIFICATION_PENDING and full and launch_preparation_only(paths):
        print("Required gate: launch preparation; heavy/full qualification DEFERRED TO SERVER, not passed", flush=True)
        for command in preparation_commands(paths):
            subprocess.run(command, check=True)
        return
    print(f"Required staged-change gate: {'full' if full else 'docs'} (complete)", flush=True)
    for command in commands(set(AREA_INPUTS) if full else set(), False):
        subprocess.run(command, check=True)


def go_packages(paths):
    """Package directories of the staged backend inputs; every package when one cannot be told."""
    backend, found = ROOT / "backend", set()
    for path in paths:
        if "backend" not in areas([path]):
            continue
        directory = (ROOT / path).parent
        while backend in directory.parents and not any(directory.glob("*.go")):
            directory = directory.parent
        package = "./" + directory.relative_to(backend).as_posix() if backend in directory.parents else ""
        # Every package for: go.mod, a catalog or legal file, a removed package or an unknown
        # path; a name that must not reach the make recipe's shell; and a package with no
        # tests of its own, because a migration or the API contract is tested from elsewhere.
        if not re.fullmatch(r"\./[\w./-]+", package) or not any(directory.glob("*_test.go")):
            return ["./..."]
        found.add(package)
    return sorted(found)


def frontend_sources(paths):
    """Staged frontend source files that still exist, as ./ paths inside frontend/, for Vitest's related run."""
    # Not package.json or a tool's config: whether Vitest reruns every test for those depends on
    # where the checkout lives, so that full run is left to CI. "./" keeps a name from being an option.
    return sorted("./" + path[len("frontend/"):] for path in paths
                  if path.startswith("frontend/") and path.endswith(RELATED_SOURCES) and (ROOT / path).is_file()
                  and Path(path).name != "package.json" and ".config." not in Path(path).name)


def disk_tests():
    """Frontend tests that read files from disk. Vitest's related run follows imports only, so
    a staged stylesheet would not select the tests that guard it."""
    frontend = ROOT / "frontend"
    return sorted("./" + path.relative_to(frontend).as_posix() for path in (frontend / "app").rglob("*.test.ts*")
                  if path.suffix in (".ts", ".tsx") and READS_DISK.search(path.read_text(encoding="utf-8")))


def commands(selected, focused, paths=()):
    """Keep the full gate available without an environment-variable bypass."""
    if not selected <= set(AREA_INPUTS):
        raise ValueError("Unknown gate area")
    if not focused:
        if selected == set(AREA_INPUTS):
            return [["make", "pre-commit"]]
        return [["make", "check-repository"]] + [["make", "-C", area, "pre-commit"] for area in sorted(selected)]
    result = [["make", "check-repository"]]
    if "backend" in selected:
        result.append(["make", "-C", "backend", "commit-check", "PACKAGES=" + " ".join(go_packages(paths) or ["./..."])])
    if "frontend" in selected:
        result.append(["make", "-C", "frontend", "commit-check"])
        files = sorted({*disk_tests(), *frontend_sources(paths)})
        if files:
            # npm runs the script inside frontend/, where the tests expect to be.
            result.append(["npm", "--prefix", "frontend", "run", "test:related", "--", *files])
    return result


if __name__ == "__main__":
    main()
