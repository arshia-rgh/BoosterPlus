"""Disposable rehearsal of private data TLS renewal. Never touches production.

Starts PD, TiKV, TiDB, SeaweedFS and the object gateway from the pinned images,
production configuration files and the same per-component /certs directory
mounts, then renews one leaf at a time with provision.renew. For each listener
it records whether a NEW connection is served the renewed certificate without a
restart. Services that keep the old certificate are restarted, which is the
step list production needs. Probes run from a container on the rehearsal
network (the PD image ships Python with OpenSSL), so nothing is published.
"""
import hashlib
import json
import os
from pathlib import Path
import secrets
import socket
import ssl
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
# (service, port, protocol) for every TLS listener backed by a private leaf.
ENDPOINTS = {"pd": [("pd", 2379, "tls")], "tikv": [("tikv", 20160, "grpc"), ("tikv", 20180, "tls")],
             "tidb": [("tidb", 4000, "mysql"), ("tidb", 10080, "tls")],
             "storage": [("storage", 8333, "tls")], "object-gateway": [("object-gateway", 8443, "tls")]}


# --- Probe side: runs inside the prober container on the rehearsal network. ---

def client(pki, alpn=None):
    """Fresh mutual-TLS client context with the operations identity as it is on disk now."""
    context = ssl.create_default_context(cafile=str(pki / "ca.crt"))
    context.load_cert_chain(pki / "operations/server.crt", pki / "operations/server.key")
    if alpn:
        context.set_alpn_protocols(alpn)
    return context


def served(endpoint, pki):
    """SHA-256 of the leaf a NEW connection receives, after full chain and name checks."""
    name, port, kind = endpoint
    context = client(pki, ["h2"] if kind == "grpc" else None)
    connection = socket.create_connection((name, port), timeout=10)
    if kind == "mysql":
        # TiDB speaks TLS only after the MySQL greeting and an SSLRequest packet.
        header = connection.recv(4, socket.MSG_WAITALL)
        connection.recv(int.from_bytes(header[:3], "little"), socket.MSG_WAITALL)
        flags = 0x1 | 0x200 | 0x800 | 0x8000 | 0x80000  # LONG_PASSWORD, PROTOCOL_41, SSL, SECURE_CONNECTION, PLUGIN_AUTH
        payload = flags.to_bytes(4, "little") + (1 << 24).to_bytes(4, "little") + bytes([33]) + bytes(23)
        connection.sendall(len(payload).to_bytes(3, "little") + b"\x01" + payload)
    with context.wrap_socket(connection, server_hostname=name) as tls:
        return hashlib.sha256(tls.getpeercert(binary_form=True)).hexdigest()


def status(url, pki):
    try:
        with urllib.request.urlopen(url, context=client(pki), timeout=10) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, b""


def probe(pki):
    """One JSON observation: health over mutual TLS plus each listener's served leaf."""
    result = {"health": {}, "served": {}}
    try:
        code, body = status("https://pd:2379/pd/api/v1/stores", pki)
        stores = json.loads(body).get("stores", []) if code == 200 else []
        result["health"]["pd_stores"] = [item["store"].get("state_name") for item in stores]
        result["health"]["tidb_status"] = status("https://tidb:10080/status", pki)[0]
        # 403/404 come from SeaweedFS behind the gateway; 502 means gateway-to-storage TLS failed.
        result["health"]["gateway"] = status("https://object-gateway:8443/playora", pki)[0]
    except (OSError, ValueError, KeyError, ssl.SSLError) as error:
        result["health"]["error"] = type(error).__name__ + ": " + str(error)[:200]
    for items in ENDPOINTS.values():
        for endpoint in items:
            try:
                result["served"]["%s:%d" % endpoint[:2]] = served(endpoint, pki)
            except (OSError, ValueError, ssl.SSLError) as error:
                result["served"]["%s:%d" % endpoint[:2]] = "error: " + type(error).__name__
    health = result["health"]
    result["healthy"] = (health.get("pd_stores") == ["Up"] and health.get("tidb_status") == 200
                         and health.get("gateway") not in (None, 502, 503, 504))
    return result


# --- Host side: starts the disposable cluster and drives the renewal. ---

def images():
    """Pinned data images from the tracked Compose file; the gateway image is supplied."""
    text = (ROOT / "compose.self-hosted.yaml").read_text()
    pinned = {line.split("image: ")[1].split(":")[0].split("/")[-1]: line.split("image: ")[1].strip()
              for line in text.splitlines() if "image: " in line and "@sha256:" in line}
    gateway = os.environ.get("GATEWAY_IMAGE", "")
    if not gateway:
        raise ValueError("Set GATEWAY_IMAGE to a locally built production gateway image")
    return {"pd": pinned["pd"], "tikv": pinned["tikv"], "tidb": pinned["tidb"],
            "storage": pinned["seaweedfs"], "object-gateway": gateway}


def docker(*arguments, check=True):
    result = subprocess.run(["docker", *arguments], text=True, stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE, timeout=300, check=False)
    if check and result.returncode:
        raise RuntimeError("docker " + arguments[0] + " failed: " + result.stderr.strip()[-400:])
    return result.stdout


def on_disk(pki, name):
    return hashlib.sha256(ssl.PEM_cert_to_DER_cert((pki / name / "server.crt").read_text())).hexdigest()


def main():
    from provision import COMPONENTS, prepare, renew
    uid, gid = os.getuid(), os.getgid()
    if uid == 0:
        raise ValueError("Run the rehearsal as a non-root operator")
    selected = images()
    project = "playora-tls-rehearsal-" + secrets.token_hex(4)
    last = {}

    def observe():
        last.update(json.loads(docker("exec", project + "-prober", "python3", "/rehearsal/tls_rehearsal.py", "probe", "/pki")))
        return last

    def until(check, seconds, message):
        deadline = time.monotonic() + seconds
        while not check(observe()):
            if time.monotonic() > deadline:
                raise RuntimeError(message + "; last observation " + json.dumps(last))
            time.sleep(3)

    def serving(component, digest):
        return lambda seen: all(seen["served"]["%s:%d" % e[:2]] == digest for e in ENDPOINTS[component])

    with tempfile.TemporaryDirectory(prefix="playora-tls-rehearsal-") as name:
        directory = Path(name).resolve()
        root = prepare(directory / "installation")
        pki = root / "pki"
        configs = directory / "config"
        configs.mkdir()
        # TLS settings are unchanged; only memory and disk targets shrink for a workstation.
        (configs / "pd.toml").write_text((ROOT / "config/pd.toml").read_text())
        (configs / "tikv.toml").write_text((ROOT / "config/tikv.small.toml").read_text()
                                           .replace('"10GB"', '"64MB"').replace('"3072MB"', '"768MB"')
                                           .replace('"512MB"', '"64MB"').replace('"256MB"', '"64MB"')
                                           .replace('"128MB"', '"32MB"'))
        (configs / "tidb.toml").write_text((ROOT / "config/tidb.small.toml").read_text())
        (configs / "objects.Caddyfile").write_text((ROOT / "config/objects.Caddyfile").read_text())
        (configs / "filer.toml").write_text((ROOT / "config/filer.toml").read_text())
        for item in configs.iterdir():
            item.chmod(0o644)
        # Same small-disk storage settings as deploy/self_hosted_test.py; TLS flags are unchanged.
        compose = ((ROOT / "compose.self-hosted.yaml").read_text().replace("-volume.max=0", "-volume.max=16")
                   .replace("-master.volumeSizeLimitMB=1024", "-master.volumeSizeLimitMB=64")
                   .replace("-volume.minFreeSpace=20", "-volume.minFreeSpace=1"))

        def command(service):
            line = next(l for l in compose.split("\n  " + service + ":\n", 1)[1].splitlines() if "command:" in l)
            # YAML flow list; no argument in these commands contains a comma.
            return [item.strip().strip('"') for item in line.split("command:", 1)[1].strip()[1:-1].split(",")]

        mounts = {
            "pd": [project + "-pd:/data", f"{pki}/pd:/certs:ro", f"{configs}/pd.toml:/config/pd.toml:ro"],
            "tikv": [project + "-tikv:/data", f"{pki}/tikv:/certs:ro", f"{configs}/tikv.toml:/config/tikv.toml:ro"],
            "tidb": [project + "-tidb:/data", f"{pki}/tidb:/certs:ro",
                     f"{root}/secrets/initialize.sql:/secrets/initialize.sql:ro", f"{configs}/tidb.toml:/config/tidb.toml:ro"],
            "storage": [project + "-storage:/data", f"{pki}/storage:/certs:ro",
                        f"{root}/secrets/storage.json:/secrets/storage.json:ro", f"{configs}/filer.toml:/etc/seaweedfs/filer.toml:ro"],
            "object-gateway": [f"{configs}/objects.Caddyfile:/config/objects.Caddyfile:ro", f"{pki}/object-gateway:/certs:ro"],
        }
        # Small limits: the rehearsal proves TLS behaviour, not capacity.
        limits = {"pd": ("384m", "1"), "tikv": ("4g", "2"), "tidb": ("1g", "2"), "storage": ("384m", "1"),
                  "object-gateway": ("128m", "1")}
        # Production restarts these services on failure too; a slow first bootstrap can exit once.
        common = ["--network", project, "--restart", "on-failure:5", "--user", f"{uid}:{gid}", "--read-only", "--cap-drop", "ALL",
                  "--security-opt", "no-new-privileges:true", "--tmpfs", f"/tmp:size=128m,uid={uid},gid={gid}"]
        report = {}
        docker("network", "create", project)
        try:
            # Data lives on VM-local volumes: fsync on a macOS bind mount is too slow for TiKV.
            # Certificates and configuration stay bind-mounted exactly as in production.
            for service in ("pd", "tikv", "tidb", "storage"):
                docker("volume", "create", project + "-" + service)
                docker("run", "--rm", "--user", "0", "--entrypoint", "sh", "-v", project + "-" + service + ":/data",
                       selected["pd"], "-c", f"mkdir -p /data/master /data/volumes /data/filer && chown -R {uid}:{gid} /data")
            for service in ("pd", "tikv", "tidb", "storage", "object-gateway"):
                volumes = [item for mount in mounts[service] for item in ("-v", mount)]
                workdir = ["-w", "/data"] if service == "storage" else []
                docker("run", "-d", "--name", project + "-" + service, "--network-alias", service, *common,
                       "--memory", limits[service][0], "--cpus", limits[service][1], *workdir, *volumes,
                       selected[service], *command(service))
            docker("run", "-d", "--name", project + "-prober", *common, "--entrypoint", "sleep",
                   "-v", f"{Path(__file__).resolve().parent}:/rehearsal:ro", "-v", f"{pki}:/pki:ro",
                   selected["pd"], "infinity")
            until(lambda seen: seen["healthy"], 600, "Rehearsal cluster did not become healthy")
            for service in ENDPOINTS:
                if not serving(service, on_disk(pki, service))(last):
                    raise RuntimeError("A listener does not serve its on-disk leaf before renewal: " + json.dumps(last))
            print("Cluster healthy over mutual TLS; every listener serves its on-disk leaf", flush=True)
            for component in COMPONENTS:
                renew(root, component)
                if component == "operations":
                    # Client-only identity: every new probe context presents the renewed leaf.
                    until(lambda seen: seen["healthy"], 60, "Renewed client identity was refused")
                    report[component] = "client identity accepted by PD, TiDB and the gateway"
                else:
                    digest = on_disk(pki, component)
                    try:
                        until(serving(component, digest), 30, "stale")
                        report[component] = "reloaded without restart"
                    except RuntimeError:
                        stale = [key for key, value in last["served"].items()
                                 if key.split(":")[0] == component and value != digest]
                        started = time.monotonic()
                        docker("restart", project + "-" + component)
                        until(lambda seen: serving(component, digest)(seen) and seen["healthy"], 180,
                              component + " did not serve the renewed leaf after restart")
                        report[component] = "restart needed (healthy again after %ds); stale listeners %s" % (
                            time.monotonic() - started, ", ".join(stale))
                    until(lambda seen: seen["healthy"], 180, "Cluster unhealthy after renewing " + component)
                print(component + ": " + report[component], flush=True)
            # A full stop/start proves every pair negotiates with only renewed leaves.
            for service in ("tidb", "tikv", "pd"):
                docker("stop", project + "-" + service)
            for service in ("pd", "tikv", "tidb"):
                docker("start", project + "-" + service)
            until(lambda seen: seen["healthy"], 600, "Cluster did not recover on renewed leaves alone")
            print("Cluster restarted on renewed leaves only and is healthy", flush=True)
            print(json.dumps(report, indent=2, sort_keys=True))
        except BaseException:
            # Synthetic fixture only: vendor logs carry no production data.
            for service in ("pd", "tikv", "tidb", "storage", "object-gateway"):
                state = docker("inspect", "-f", "{{.State.Status}} oom={{.State.OOMKilled}} exit={{.State.ExitCode}}",
                               project + "-" + service, check=False).strip()
                logs = subprocess.run(["docker", "logs", "--tail", "15", project + "-" + service], text=True,
                                      stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60, check=False).stdout
                print("--- " + service + " (" + state + ")\n" + logs, flush=True)
            raise
        finally:
            for service in ("prober", "object-gateway", "storage", "tidb", "tikv", "pd"):
                docker("rm", "-f", project + "-" + service, check=False)
            docker("network", "rm", project, check=False)
            for service in ("pd", "tikv", "tidb", "storage"):
                docker("volume", "rm", project + "-" + service, check=False)


if __name__ == "__main__":
    if sys.argv[1:2] == ["probe"]:
        print(json.dumps(probe(Path(sys.argv[2]))))
    else:
        main()
