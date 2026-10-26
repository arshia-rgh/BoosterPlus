// Future local Docker namespace inventory/teardown. Every invocation is bound
// to one explicit local socket and daemon identity, never ambient Docker state.
// No SQL deletion, host bind-path traversal, force removal or prune operation.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { privateDirectory, readPrivateJSON, writePrivateJSON } from "./private-files.mjs";

const [command, file, marker] = process.argv.slice(2);
if (!["capture", "remove"].includes(command) || !file)
  throw new Error("Usage: namespace.mjs capture|remove /private/inventory.json EXACT_MARKER");
if (!/^loadtest-[0-9a-f]{16}-v1$/.test(marker ?? "")) throw new Error("Exact isolated marker required");
privateDirectory(path.dirname(file));
const project = "lt-" + marker.slice(9, 25),
  label = "org.playora.loadtest.marker";
const suppliedEndpoint = process.env.LT_DOCKER_ENDPOINT;
if (!suppliedEndpoint?.startsWith("unix:///"))
  throw new Error("Explicit LT_DOCKER_ENDPOINT=unix:///local/socket required");
const url = new URL(suppliedEndpoint);
if (url.protocol !== "unix:" || url.host || url.username || url.password || url.search || url.hash)
  throw new Error("Only an explicit local Unix Docker socket is permitted");
const socketPath = fs.realpathSync(decodeURIComponent(url.pathname));
const endpoint = "unix://" + socketPath;
function socketIdentity() {
  const info = fs.lstatSync(socketPath);
  if (!info.isSocket() || info.isSymbolicLink() || (info.uid !== 0 && process.getuid && info.uid !== process.getuid()))
    throw new Error("Docker endpoint must remain a local owner/root Unix socket");
  return { path: socketPath, device: String(info.dev), inode: String(info.ino), owner: info.uid };
}
const socket = socketIdentity();
const emptyConfig = fs.mkdtempSync(path.join(path.dirname(file), ".namespace-docker-"));
fs.chmodSync(emptyConfig, 0o700);
privateDirectory(emptyConfig);
// No DOCKER_HOST/CONTEXT/TLS/config credentials or proxy variables are inherited.
// --config points to a new empty owner-only directory, --host is immutable.
const dockerEnv = { PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin", LANG: "C", LC_ALL: "C" };
function docker(args) {
  if (JSON.stringify(socketIdentity()) !== JSON.stringify(socket)) throw new Error("Docker socket identity changed");
  const result = spawnSync("docker", ["--config", emptyConfig, "--host", endpoint, ...args], {
    env: dockerEnv,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    timeout: 45000,
  });
  if (result.status !== 0) throw new Error("Bounded Docker action failed; no broad cleanup attempted");
  return result.stdout.trim();
}
function daemonIdentity() {
  let id;
  try {
    id = JSON.parse(docker(["info", "--format", "{{json .ID}}"]));
  } catch {
    throw new Error("Cannot establish local Docker daemon identity");
  }
  if (typeof id !== "string" || !/^[a-zA-Z0-9:-]{8,128}$/.test(id)) throw new Error("Invalid Docker daemon identity");
  return { id, endpoint, context: "explicit-local-unix", socket };
}
function names(kind) {
  const args =
    kind === "container"
      ? ["ps", "-aq", "--no-trunc"]
      : kind === "volume"
        ? ["volume", "ls", "-q"]
        : ["network", "ls", "-q", "--no-trunc"];
  return docker([...args, "--filter", "label=com.docker.compose.project=" + project])
    .split("\n")
    .filter(Boolean)
    .sort();
}
function inspect(kind, id) {
  if (!["container", "network", "volume"].includes(kind)) throw new Error("Unknown resource kind");
  const rows = JSON.parse(docker([kind, "inspect", id]));
  if (!Array.isArray(rows) || rows.length !== 1) throw new Error("Ambiguous resource identity");
  const r = rows[0],
    labels = kind === "container" ? r.Config?.Labels : r.Labels;
  if (labels?.["com.docker.compose.project"] !== project || labels?.[label] !== marker)
    throw new Error("Resource does not carry both exact isolation labels");
  if (kind === "volume") {
    const options = r.Options ?? {};
    if (
      typeof r.Name !== "string" ||
      !r.Name.startsWith(project + "_") ||
      !/^[a-zA-Z0-9_.-]+$/.test(r.Name) ||
      r.Name !== id ||
      r.Driver !== "local" ||
      r.Scope !== "local" ||
      typeof options !== "object" ||
      Array.isArray(options) ||
      Object.keys(options).length !== 0 ||
      typeof r.CreatedAt !== "string" ||
      !Number.isFinite(Date.parse(r.CreatedAt))
    )
      throw new Error("Only exact named local volumes with empty options are permitted");
    return {
      kind,
      id: r.Name,
      name: r.Name,
      driver: r.Driver,
      created_at: r.CreatedAt,
      options,
      labels: { project, marker },
    };
  }
  if (!/^[0-9a-f]{64}$/.test(r.Id ?? "") || r.Id !== id) throw new Error("Exact full resource ID required");
  return { kind, id: r.Id, name: r.Name, created_at: r.Created, labels: { project, marker } };
}
function current() {
  return ["container", "network", "volume"].flatMap((kind) => names(kind).map((id) => inspect(kind, id)));
}
const sorted = (resources) => [...resources].sort((a, b) => (a.kind + ":" + a.id).localeCompare(b.kind + ":" + b.id));
try {
  const daemon = daemonIdentity();
  const assertDaemon = () => {
    if (JSON.stringify(daemonIdentity()) !== JSON.stringify(daemon))
      throw new Error("Docker daemon identity changed before action");
  };
  if (command === "capture") {
    const resources = current();
    if (!resources.some((r) => r.kind === "container") || !resources.some((r) => r.kind === "volume"))
      throw new Error("Dedicated containers and data volumes must exist before capture");
    assertDaemon();
    writePrivateJSON(file, {
      version: 2,
      kind: "playora-loadtest-docker",
      marker,
      project,
      daemon,
      created_at: new Date().toISOString(),
      resources: sorted(resources),
    });
    process.stdout.write("Captured " + resources.length + " labeled isolated resources. No services changed.\n");
  } else {
    if (process.env.LT_ALLOW_NAMESPACE_TEARDOWN !== marker)
      throw new Error(
        "Set LT_ALLOW_NAMESPACE_TEARDOWN to the exact marker after preserving results and stopping runners",
      );
    const saved = readPrivateJSON(file);
    if (
      saved.version !== 2 ||
      saved.kind !== "playora-loadtest-docker" ||
      saved.marker !== marker ||
      saved.project !== project ||
      JSON.stringify(saved.daemon) !== JSON.stringify(daemon) ||
      !Array.isArray(saved.resources)
    )
      throw new Error("Inventory or local Docker daemon identity mismatch; no services changed");
    const live = current();
    if (JSON.stringify(sorted(live)) !== JSON.stringify(saved.resources))
      throw new Error("Namespace resource identity changed; inspect and capture a new concrete inventory first");
    function remove(resource, args) {
      assertDaemon();
      if (JSON.stringify(inspect(resource.kind, resource.id)) !== JSON.stringify(resource))
        throw new Error("Resource identity changed immediately before action");
      docker(args);
    }
    for (const r of live.filter((r) => r.kind === "container")) {
      remove(r, ["container", "stop", "--time", "30", r.id]);
      remove(r, ["container", "rm", r.id]);
    }
    for (const r of live.filter((r) => r.kind === "network")) remove(r, ["network", "rm", r.id]);
    for (const r of live.filter((r) => r.kind === "volume")) remove(r, ["volume", "rm", r.id]);
    process.stdout.write(
      "Removed only the captured local Docker namespace. Host paths, other projects and reports were preserved.\n",
    );
  }
} finally {
  // This is only the newly created empty CLI configuration, never a SUT mount.
  privateDirectory(emptyConfig);
  fs.rmSync(emptyConfig, { recursive: true });
}
