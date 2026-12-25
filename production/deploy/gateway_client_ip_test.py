"""MEDIA211 runtime check of the production gateway Caddyfile (Docker required).

Runs the signed gateway image with the repository Caddyfile on an isolated
internal network against an echo upstream, then checks client-IP trust, the
media host and that only POST, PUT and PATCH pass a body on. The only change to the Caddyfile is the trusted range: the real
Cloudflare list (untrusted case) or the client's own address (trusted case),
because a test cannot originate from Cloudflare's network.
Usage: python3 -I gateway_client_ip_test.py GATEWAY_IMAGE
"""
from pathlib import Path
import json
import re
import secrets
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
ECHO = """{
	admin off
	auto_https off
}
:3000 {
	header Set-Cookie "probe=upstream"
	respond `{"xff":"{http.request.header.X-Forwarded-For}","cf":"{http.request.header.CF-Connecting-IP}","tci":"{http.request.header.True-Client-IP}","cookie":"{http.request.header.Cookie}","path":"{http.request.uri}","body":"{http.request.body}"}` 200
}
"""
CLOUDFLARE = {"173.245.48.0/20", "103.21.244.0/22", "103.22.200.0/22", "103.31.4.0/22", "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20", "197.234.240.0/22", "198.41.128.0/17", "162.158.0.0/15", "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "131.0.72.0/22", "2400:cb00::/32", "2606:4700::/32", "2803:f800::/32", "2405:b500::/32", "2405:8100::/32", "2a06:98c0::/29", "2c0f:f248::/32"}
VIDEO = "/api/v1/videos/11111111-1111-4111-8111-111111111111"
STREAM = "/api/v1/media/videos/11111111-1111-4111-8111-111111111111/stream?sid=x"


def run(*args, check=True):
    return subprocess.run(["docker", *args], capture_output=True, text=True, check=check, timeout=120)


def main(image):
    source = (ROOT / "gateway/Caddyfile").read_text()
    match = re.search(r"trusted_proxies static ([^\n]+)", source)
    if not match or set(match.group(1).split()) != CLOUDFLARE:
        raise SystemExit("Caddyfile must trust exactly the published Cloudflare ranges")
    label = "media211-gateway-" + secrets.token_hex(4)
    network, subnet = label, "10.211.%d.0/24" % secrets.randbelow(200)
    client_ip = subnet.replace(".0/24", ".50")
    results = []
    run("network", "create", "--internal", "--subnet", subnet, "--label", "playora.qualification=media211", network)
    try:
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            (directory / "echo").write_text(ECHO)
            run("run", "-d", "--name", label + "-echo", "--network", network, "--network-alias", "storefront", "--network-alias", "admin", "--label", "playora.qualification=media211", "--read-only", "--tmpfs", "/data:uid=1000,gid=1000", "--tmpfs", "/config:uid=1000,gid=1000", "-v", str(directory / "echo") + ":/etc/caddy/Caddyfile:ro", image, "caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile")
            for case, trusted in (("untrusted", match.group(1)), ("trusted", client_ip + "/32")):
                (directory / case).write_text(source.replace(match.group(1), trusted))
                name = label + "-" + case
                run("run", "-d", "--name", name, "--network", network, "--network-alias", "gateway-" + case, "--label", "playora.qualification=media211", "--read-only", "--tmpfs", "/data:uid=1000,gid=1000", "--tmpfs", "/config:uid=1000,gid=1000",
                    "-e", "SITE_ADDRESS=http://customer.test:8080", "-e", "ADMIN_SITE_ADDRESS=http://admin.test:8080", "-e", "BOOSTER_SITE_ADDRESS=http://booster.test:8080", "-e", "MEDIA_SITE_ADDRESS=http://media.test:8080", "-e", "ACME_EMAIL=fixture@operator.test",
                    "-v", str(directory / case) + ":/etc/caddy/Caddyfile:ro", image, "caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile")

            def fetch(case, host, path, method="GET", headers=()):
                command = "wget -S -q -O - " + " ".join("--header=" + json.dumps(h) for h in (("Host: " + host,) + tuple(headers))) + (" --post-data=x" if method == "POST" else "") + " " + json.dumps("http://gateway-" + case + ":8080" + path) + " 2>&1"
                return run("run", "--rm", "--network", network, "--ip", client_ip, "--entrypoint", "sh", image, "-c", command, check=False)

            for case in ("untrusted", "trusted"):
                for _ in range(30):
                    if '"path"' in fetch(case, "customer.test", "/ready").stdout:
                        break
                    subprocess.run(["sleep", "1"], check=True)
                else:
                    raise SystemExit("gateway " + case + " did not start")

            spoof = ("CF-Connecting-IP: 198.51.100.7", "True-Client-IP: 198.51.100.8", "X-Forwarded-For: 198.51.100.9", "Cookie: bp-customer-session=secret")
            for case, want in (("untrusted", client_ip), ("trusted", "198.51.100.7")):
                out = fetch(case, "customer.test", "/probe", headers=spoof)
                body = json.loads(out.stdout[out.stdout.index("{"):])
                ok = body["xff"] == want and body["cf"] == "" and body["tci"] == "" and body["cookie"] == "bp-customer-session=secret"
                results.append(dict(case="customer-" + case, ok=ok, xff=body["xff"]))
            # DNS-only sites ignore CF-Connecting-IP even from a trusted peer (M211-E-07).
            for host in ("admin.test", "booster.test", "media.test"):
                out = fetch("trusted", host, VIDEO if host == "media.test" else "/probe", headers=spoof)
                body = json.loads(out.stdout[out.stdout.index("{"):])
                results.append(dict(case="direct-site-trusted-peer " + host, ok=body["xff"] == client_ip and body["cf"] == "" and body["tci"] == "", xff=body["xff"]))
            for path in (VIDEO, STREAM):
                out = fetch("untrusted", "media.test", path, headers=spoof)
                body = json.loads(out.stdout[out.stdout.index("{"):])
                ok = body["cookie"] == "" and body["xff"] == client_ip and "Set-Cookie" not in out.stdout and "noindex" in out.stdout
                results.append(dict(case="media-allowed " + path.split("?")[0], ok=ok))
            for host in ("customer.test", "admin.test", "booster.test", "media.test"):
                for method, want in (("GET", ""), ("HEAD", None), ("OPTIONS", ""), ("DELETE", ""), ("TRACE", ""), ("POST", "extra"), ("PUT", "extra"), ("PATCH", "extra")):
                    if host == "media.test" and method != "GET":
                        continue
                    for framing in ("Content-Length: 5\\r\\n\\r\\nextra", "Transfer-Encoding: chunked\\r\\n\\r\\n5\\r\\nextra\\r\\n0\\r\\n\\r\\n"):
                        # The gateway drops a request whose client hangs up, so the pipe stays open.
                        raw = "%s %s HTTP/1.1\\r\\nHost: %s\\r\\nConnection: close\\r\\n%s" % (method, VIDEO, host, framing)
                        out = run("run", "--rm", "--network", network, "--entrypoint", "sh", image, "-c", "(printf '" + raw + "'; sleep 1) | nc -w 5 gateway-untrusted 8080", check=False).stdout
                        ok = " 200 " in out.split("\n")[0] and (want is None or '"body":"%s"' % want in out)
                        results.append(dict(case="body %s %s %s" % (host, method, framing.split(":")[0]), ok=ok))
            for method, path in (("POST", VIDEO), ("GET", "/api/v1/me"), ("GET", "/"), ("GET", VIDEO + "/x"), ("GET", "/api/v1/media/videos/11111111-1111-4111-8111-111111111111/content")):
                out = fetch("untrusted", "media.test", path, method=method)
                results.append(dict(case="media-refused %s %s" % (method, path), ok=" 404 " in out.stdout and '"path"' not in out.stdout))
    finally:
        for name in run("ps", "-aq", "--filter", "label=playora.qualification=media211", "--filter", "name=" + label, check=False).stdout.split():
            run("rm", "-f", name, check=False)
        run("network", "rm", network, check=False)
    print(json.dumps(dict(passed=all(r["ok"] for r in results), results=results), indent=1))
    return 0 if all(r["ok"] for r in results) else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
