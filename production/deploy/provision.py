"""Offline first-install material. No application migration or external request."""
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import ssl
import subprocess
import time

COMPONENTS = ("pd", "tikv", "tidb", "storage", "object-gateway", "operations")
LEAF_DAYS = 90
MINIMUM_DAYS = 60  # a renewed leaf must last at least this long


def private_write(path, value):
    descriptor = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(descriptor, "w") as stream:
        stream.write(value)


def openssl(*arguments):
    try:
        return subprocess.run(["openssl", *map(str, arguments)], check=True,
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60).stdout.decode()
    except (OSError, subprocess.SubprocessError):
        raise ValueError("Certificate operation failed; incomplete material was retained privately") from None


def sign_leaf(pki, path, names, output):
    """Sign path/request.csr with the private CA for exactly these subjectAltName entries."""
    try:
        private_write(path / "extensions.cnf", "basicConstraints=critical,CA:FALSE\n"
                      "keyUsage=critical,digitalSignature,keyEncipherment\n"
                      "extendedKeyUsage=serverAuth,clientAuth\nsubjectAltName=" + names + "\n")
        openssl("x509", "-req", "-in", path / "request.csr", "-CA", pki / "ca.crt",
                "-CAkey", pki / "ca.key", "-set_serial", "0x" + secrets.token_hex(16),
                "-days", LEAF_DAYS, "-sha256", "-extfile", path / "extensions.cnf", "-out", output)
    finally:
        for name in ("request.csr", "extensions.cnf"):
            (path / name).unlink(missing_ok=True)


def describe(path):
    """Subject CNs, sorted subjectAltName entries and expiry of a PEM certificate."""
    # -text, -subject and -enddate print the same way in OpenSSL 3 and LibreSSL.
    text = openssl("x509", "-in", path, "-noout", "-subject", "-nameopt", "RFC2253", "-enddate", "-text")
    subject = re.search(r"^subject=\s*(.*)$", text, re.M)
    expires = re.search(r"^notAfter=(.*)$", text, re.M)
    if not subject or not expires:
        raise ValueError("Certificate subject or expiry is unreadable")
    alternative = re.search(r"X509v3 Subject Alternative Name:.*\n\s*(.*)", text)
    names = sorted(tuple(item.strip().split(":", 1)) for item in alternative.group(1).split(",")) if alternative else []
    return ([part[3:] for part in subject.group(1).split(",") if part.startswith("CN=")],
            names, ssl.cert_time_to_seconds(expires.group(1).strip()))


def renew(directory, name, now=None):
    """Replace one leaf certificate in place; its key, CN, SANs and the CA stay the same.

    Only server.crt changes, through one atomic rename inside the mounted
    directory, so a running service never sees a certificate that does not
    match its key. server.crt.previous keeps the earlier leaf; a repeated run
    leaves it alone while it is still valid.
    """
    if name not in COMPONENTS:
        raise ValueError("Unknown private data component")
    pki = Path(directory) / "pki"
    path = pki / name
    for item in (pki, path):
        if not item.is_absolute() or item.is_symlink() or not item.is_dir():
            raise ValueError("Private certificate directories must be real absolute directories")
    if path.stat().st_uid != os.getuid():
        raise ValueError("Renew as the account that owns the private certificate directory")
    if (path / "ca.crt").read_bytes() != (pki / "ca.crt").read_bytes():
        raise ValueError("Component trust differs from the private CA; a CA change is a separate procedure")
    current, staged, previous = path / "server.crt", path / "server.crt.new", path / "server.crt.previous"
    subject, names, expires = describe(current)
    if subject != [name] or not names or any(kind not in ("DNS", "IP Address") for kind, _ in names):
        raise ValueError("Existing leaf identity is not the expected component identity")
    extension = ",".join(("DNS:" if kind == "DNS" else "IP:") + value for kind, value in names)
    old_umask = os.umask(0o077)
    try:
        for leftover in (staged, path / "request.csr", path / "extensions.cnf"):
            leftover.unlink(missing_ok=True)  # only this tool's names; never the live files
        openssl("req", "-new", "-key", path / "server.key", "-subj", "/CN=" + name, "-out", path / "request.csr")
        sign_leaf(pki, path, extension, staged)
        new_subject, new_names, new_expires = describe(staged)
        if new_subject != subject or new_names != names:
            raise ValueError("Renewed leaf identity differs from the existing leaf")
        if new_expires < expires or new_expires - (time.time() if now is None else now) < MINIMUM_DAYS * 86400:
            raise ValueError("Renewed leaf would not extend validity by the required margin")
        openssl("verify", "-CAfile", path / "ca.crt", staged)
        # Raises unless the new certificate belongs to the unchanged private key.
        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(staged, path / "server.key")
        with open(staged, "rb") as stream:
            os.fsync(stream.fileno())
        # A repeated run keeps the original leaf while it is still valid.
        try:
            keep = previous.is_file() and not previous.is_symlink() and describe(previous)[2] > time.time()
        except ValueError:
            keep = False
        if not keep:
            previous.unlink(missing_ok=True)  # never write through a planted link
            shutil.copyfile(current, previous)
        os.replace(staged, current)
        descriptor = os.open(path, os.O_RDONLY)
        try:
            os.fsync(descriptor)
        finally:
            os.close(descriptor)
    finally:
        staged.unlink(missing_ok=True)
        os.umask(old_umask)
    return new_expires


def prepare(directory, *, qualification=False):
    root = Path(directory)
    if not root.is_absolute() or root.parent.is_symlink() or not root.parent.is_dir():
        raise ValueError("Choose an absolute installation path below an existing real directory")
    # Exclusive creation is intentional: retrying must never rotate keys under live data.
    root.mkdir(mode=0o700)
    old_umask = os.umask(0o077)
    try:
        for name in ("pki", "secrets", "data", "operations", "mail"):
            (root / name).mkdir(mode=0o700)
        for name in ("pd", "tikv", "tidb", "storage", "gateway"):
            (root / "data" / name).mkdir(mode=0o700)
        for name in ("master", "volumes", "filer"):
            (root / "data/storage" / name).mkdir(mode=0o700)
        for name in ("config", "data", "state", "logs"):
            (root / "mail" / name).mkdir(mode=0o700)
        pki = root / "pki"
        openssl("req", "-x509", "-newkey", "rsa:3072", "-nodes", "-sha256", "-days", "3650",
                "-subj", "/CN=PLAYORA private data CA", "-keyout", pki / "ca.key", "-out", pki / "ca.crt",
                "-addext", "basicConstraints=critical,CA:TRUE,pathlen:0",
                "-addext", "keyUsage=critical,keyCertSign,cRLSign")
        # Public CA only is mounted into UID 65532 app containers; signing key stays private.
        (pki / "ca.crt").chmod(0o644)
        for name in COMPONENTS:
            path = pki / name
            path.mkdir(mode=0o700)
            # PD also verifies its own client endpoint through loopback.
            names = "DNS:" + name + (",IP:127.0.0.1" if name == "pd" or (qualification and name == "tidb") else "")
            openssl("req", "-newkey", "rsa:3072", "-nodes", "-subj", "/CN=" + name,
                    "-keyout", path / "server.key", "-out", path / "request.csr")
            sign_leaf(pki, path, names, path / "server.crt")
            shutil.copyfile(pki / "ca.crt", path / "ca.crt")
        credentials = {name: secrets.token_hex(32) for name in
                       ("root", "runtime", "migration", "s3_admin", "s3_runtime", "s3_backup")}
        # Only generated hexadecimal values enter SQL. No user input or shell expansion.
        sql = "SET GLOBAL tidb_redact_log = ON;\n"
        sql += "ALTER USER 'root'@'%' IDENTIFIED BY '" + credentials["root"] + "' REQUIRE SSL;\n"
        sql += "CREATE DATABASE playora CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;\n"
        for name in ("runtime", "migration"):
            sql += "CREATE USER 'playora_" + name + "'@'%' IDENTIFIED BY '" + credentials[name] + "' REQUIRE SSL;\n"
        sql += "GRANT SELECT, INSERT, UPDATE, DELETE ON playora.* TO 'playora_runtime'@'%';\n"
        sql += "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON playora.* TO 'playora_migration'@'%';\n"
        private_write(root / "secrets/initialize.sql", sql)
        identities = []
        for name, actions in (("admin", ["Admin"]),
                              ("runtime", ["Read:playora/media/*", "Write:playora/media/*"]),
                              ("backup", ["Read:playora", "List:playora"])):
            identities.append({"name": "playora-" + name,
                               "credentials": [{"accessKey": "playora-" + name,
                                                "secretKey": credentials["s3_" + name]}],
                               "actions": actions})
        private_write(root / "secrets/storage.json", json.dumps({"identities": identities}))
        values = {
            "DATABASE_DSN": "playora_runtime:" + credentials["runtime"] + "@tcp(tidb:4000)/playora?tls=true",
            "MIGRATION_DATABASE_DSN": "playora_migration:" + credentials["migration"] + "@tcp(tidb:4000)/playora?tls=true",
            "ADMIN_DATABASE_DSN": "root:" + credentials["root"] + "@tcp(tidb:4000)/mysql?tls=true",
            "MEDIA_S3_ENDPOINT": "https://object-gateway:8443", "MEDIA_S3_BUCKET": "playora",
            "MEDIA_S3_ACCESS_KEY": "playora-runtime", "MEDIA_S3_SECRET_KEY": credentials["s3_runtime"],
            "STORAGE_ADMIN_ACCESS_KEY": "playora-admin", "STORAGE_ADMIN_SECRET_KEY": credentials["s3_admin"],
            "STORAGE_BACKUP_ACCESS_KEY": "playora-backup", "STORAGE_BACKUP_SECRET_KEY": credentials["s3_backup"],
        }
        private_write(root / "secrets/provisioned.env", "".join(key + "=" + value + "\n" for key, value in values.items()))
        private_write(root / "PREPARED", "playora-single-host-v1\n")
    finally:
        os.umask(old_umask)
    return root


def main(directory):
    if os.getuid() != 1000:
        raise ValueError("Prepare as the dedicated UID 1000 deployment account used by data containers")
    prepare(directory)
    print("Private data-service material prepared; no services started and no schema migrated")
    print("Store the CA signing key and recovery secrets independently; do not paste generated files into chat")
