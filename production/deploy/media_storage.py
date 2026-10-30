"""Explicit external media selection; no migration, activation or backup setup."""
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import re
from urllib.parse import urlsplit

FIELDS = ("MEDIA_S3_ENDPOINT", "MEDIA_S3_REGION", "MEDIA_S3_BUCKET",
          "MEDIA_S3_ACCESS_KEY", "MEDIA_S3_SECRET_KEY")
PINS = {"MEDIA_EXTERNAL_ENDPOINT": "MEDIA_S3_ENDPOINT",
        "MEDIA_EXTERNAL_REGION": "MEDIA_S3_REGION",
        "MEDIA_EXTERNAL_BUCKET": "MEDIA_S3_BUCKET"}
MODE = "MEDIA_STORAGE_MODE"


def external(manifest):
    return manifest.get(MODE, "self-hosted") == "external-s3"


def connection(settings):
    """Validate operator input without DNS requests or exposing supplied values."""
    endpoint = settings.get("MEDIA_S3_ENDPOINT", "")
    try:
        url = urlsplit(endpoint)
        host = url.hostname or ""
        port = url.port
    except ValueError:
        raise ValueError("External media requires a canonical HTTPS S3 endpoint") from None
    pattern = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+"
    if (url.scheme != "https" or not re.fullmatch(pattern, host) or len(host) > 253
            or endpoint != "https://" + host or port is not None
            or url.username is not None or url.password is not None
            or url.path or url.query or url.fragment
            or host.endswith((".localhost", ".local", ".internal", ".test", ".invalid", ".example", ".example.com"))):
        raise ValueError("External media requires a canonical HTTPS S3 endpoint")
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        raise ValueError("External media requires a provider DNS hostname")
    bucket = settings.get("MEDIA_S3_BUCKET", "")
    if (not re.fullmatch(r"[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]", bucket)
            or ".." in bucket):
        raise ValueError("External media bucket is invalid")
    if not re.fullmatch(r"[a-z][a-z0-9-]{0,62}", settings.get("MEDIA_S3_REGION", "")):
        raise ValueError("External media requires an explicit S3 signing region")
    if (len(settings.get("MEDIA_S3_ACCESS_KEY", "")) < 3
            or len(settings.get("MEDIA_S3_SECRET_KEY", "")) < 20
            or any(any(c in settings.get(k, "") for c in "\r\n\x00") for k in FIELDS)):
        raise ValueError("External media connection settings are incomplete")


def validate(manifest, backend, frontend, migration, staging=False):
    # Legacy externally managed/staging deployments retain their existing path.
    # This explicit selector concerns the owner-selected self-hosted SQL topology.
    if manifest.get("DATA_TOPOLOGY", "external") != "self-hosted-single":
        if MODE in manifest or any(k in manifest for k in PINS):
            raise ValueError("Media storage selection requires the self-hosted SQL topology")
        return
    mode = manifest.get(MODE, "self-hosted")
    if mode not in ("self-hosted", "external-s3") or staging:
        raise ValueError("Unknown or incompatible media storage mode")
    if any(k in config for config in (frontend, migration) for k in FIELDS):
        raise ValueError("Media connection settings belong only in the backend runtime file")
    if mode == "self-hosted":
        if (backend.get("MEDIA_S3_ENDPOINT") != "https://object-gateway:8443"
                or backend.get("MEDIA_S3_BUCKET") != "playora"
                or any(manifest.get(k) for k in PINS)):
            raise ValueError("Self-hosted media must use the provisioned private S3 endpoint")
        return
    connection(backend)
    if any(not manifest.get(pin) or manifest[pin] != backend.get(field) for pin, field in PINS.items()):
        raise ValueError("External media identity must match the reviewed deployment manifest")


def check_model(model, manifest, backend):
    """Catch Compose overrides that split writers or expose storage settings."""
    if not external(manifest):
        return
    connection(backend)
    if any(manifest.get(pin) != backend.get(field) for pin, field in PINS.items()):
        raise ValueError("External media identity changed during configuration validation")
    for name, service in model.get("services", {}).items():
        environment = service.get("environment", {})
        if name in ("api", "worker"):
            if any(environment.get(k) != backend[k] for k in FIELDS):
                raise ValueError("API and worker must use the same reviewed media connection")
            if "outbound" not in service.get("networks", {}):
                raise ValueError("External media clients require their existing outbound network")
        elif any(k in environment for k in FIELDS):
            raise ValueError("Media connection settings leaked outside API and worker")
    if not {"api", "worker"}.issubset(model.get("services", {})):
        raise ValueError("Both media writers must be present")


def require_local_archive(manifest):
    if external(manifest):
        raise ValueError("Local-disk backup does not cover external media; remote-media recovery is deferred")


def prepare(manifest, overlay_path, target, source_path=None):
    """Write new private candidate files. Never modify inputs or start services."""
    from manage import FILE_KEYS, load, read_env
    from provision import private_write
    if manifest.get("DATA_TOPOLOGY") != "self-hosted-single":
        raise ValueError("External media preparation requires the existing self-hosted SQL deployment")
    if source_path is not None and read_env(source_path) != manifest:
        raise ValueError("Source manifest changed before preparation")
    target = Path(target)
    parent = target.parent
    if (not target.is_absolute() or parent.resolve() != parent or not parent.is_dir()
            or parent.stat().st_uid != os.getuid() or parent.stat().st_mode & 0o077
            or target.exists() or target.is_symlink()
            or target.resolve().is_relative_to(Path(manifest["DATA_DIRECTORY"]).resolve())):
        raise ValueError("Use a new candidate directory under a private operator-owned parent outside live data")
    overlay = read_env(overlay_path)
    if set(overlay) != set(FIELDS):
        raise ValueError("Media overlay must contain only the five documented connection fields")
    connection(overlay)
    source = {k: read_env(manifest[k]) for k in FILE_KEYS}
    backend = dict(source["BACKEND_ENV_FILE"], **overlay)
    candidate = dict(manifest, **{MODE: "external-s3", "BACKEND_ENV_FILE": str(target / "backend.env")},
                     **{pin: overlay[field] for pin, field in PINS.items()})
    validate(candidate, backend, source["FRONTEND_ENV_FILE"], source["MIGRATION_ENV_FILE"])
    target.mkdir(mode=0o700)
    # Exclusive files and READY-last publication preserve incomplete attempts.
    private_write(target / "backend.env", "".join(k + "=" + v + "\n" for k, v in backend.items()))
    private_write(target / "deployment.env", "".join(k + "=" + v + "\n" for k, v in candidate.items()))
    load(target / "deployment.env")
    if (any(read_env(manifest[k]) != source[k] for k in FILE_KEYS) or read_env(overlay_path) != overlay
            or (source_path is not None and read_env(source_path) != manifest)):
        raise ValueError("Source configuration changed during preparation; keep candidate inactive")
    digest = lambda value: hashlib.sha256(json.dumps(value, sort_keys=True).encode()).hexdigest()
    private_write(target / "preparation.json", json.dumps({
        "state": "prepared_not_activated", "source_manifest_sha256": digest(manifest),
        "source_runtime_sha256": {k: digest(v) for k, v in source.items()},
        "candidate_manifest_sha256": digest(candidate), "candidate_backend_sha256": digest(backend),
        "data_copied": False, "backup_qualified": False,
    }, indent=2))
    private_write(target / "READY", "Configuration only; migration, signed preflight and activation remain separate.\n")
    print("Private external-media candidate prepared; no data copied or service configuration activated")
