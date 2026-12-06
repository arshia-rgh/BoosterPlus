"""Operator renewal of private data TLS leaves and the mail daemon's public certificate."""
from contextlib import contextmanager
from datetime import datetime, timezone
import os
from pathlib import Path
import time

from manage import run
from provision import COMPONENTS, describe, renew
import state

# Measured by deploy/tls_rehearsal.py on the pinned images: PD reloads on its next
# connection; TiKV's status port, TiDB's MySQL port, SeaweedFS S3 and Caddy keep
# the certificate they loaded at start. TiKV and TiDB restarts pause SQL briefly.
RESTART = ("tikv", "tidb", "storage", "object-gateway")
PROBE = ["run", "--rm", "--no-deps", "--entrypoint", "/app/boosterplus", "api", "dependencies", "check"]


def until(check, seconds, message):
    deadline = time.monotonic() + seconds
    while True:
        try:
            if check():
                return
        except (RuntimeError, OSError, ValueError):
            pass
        if time.monotonic() > deadline:
            raise RuntimeError(message)
        time.sleep(5)


@contextmanager
def locked(manifest):
    """The project lock that releases, backups and the monitor also hold."""
    project = manifest["DEPLOY_PROJECT"]
    with state.locked(Path(manifest["DATA_DIRECTORY"]) / "operations", project) as root:
        if state.pending(root, project):
            raise ValueError("Resolve the interrupted release before restarting data services")
        yield


def renew_all(manifest, names):
    """Renew one component at a time; stop at the first failed client probe."""
    if manifest.get("DATA_TOPOLOGY") != "self-hosted-single":
        raise ValueError("Private data TLS renewal applies only to the self-hosted installation")
    if os.getuid() != 1000:
        raise ValueError("Renew as the dedicated UID 1000 deployment account that owns the private material")
    names = names or list(COMPONENTS)
    if any(name not in COMPONENTS for name in names) or len(set(names)) != len(names):
        raise ValueError("DATA_TLS_COMPONENTS lists unknown or repeated components")
    with locked(manifest):
        expired = [name for name in names
                   if describe(Path(manifest["DATA_DIRECTORY"]) / "pki" / name / "server.crt")[2] <= time.time()]
        if expired:
            # Clients already fail against an expired leaf; renewing it is the recovery.
            print("Expired leaves " + ", ".join(expired) + ": skipping the opening probe", flush=True)
        else:
            run(manifest, PROBE)  # never start on an installation that is already failing
        for name in names:
            expires = renew(manifest["DATA_DIRECTORY"], name)
            prior = "pki/" + name + "/server.crt.previous holds the earlier leaf"
            if name in RESTART:
                try:
                    run(manifest, ["restart", name])
                except RuntimeError:
                    raise RuntimeError(name + " was renewed but its restart failed; " + prior) from None
            until(lambda: run(manifest, PROBE) is None, 180, name + " was renewed but client probes fail; " + prior)
            print(name + ": renewed, valid until " + datetime.fromtimestamp(expires, timezone.utc).isoformat(), flush=True)


def reload_mail(manifest):
    """Restart the mail daemon only when it serves an older certificate than Caddy's file."""
    from monitor import served_mail_certificate, stored_mail_certificate
    if manifest.get("MAIL_MODE") != "self-hosted":
        raise ValueError("Mail certificate reload applies only to self-hosted mail")
    with locked(manifest):
        stored = stored_mail_certificate(manifest)
        if served_mail_certificate(manifest)[0] == stored:
            print("Mail server already serves the current certificate")
            return
        run(manifest, ["restart", "mailserver"])
        until(lambda: served_mail_certificate(manifest)[0] == stored, 180,
              "Mail server did not serve the renewed certificate after restart")
        print("Mail server now serves the renewed certificate")
