// Future-only local failure injection. Fixed scanner/mailpit stop/start actions,
// exact captured IDs and daemon binding; no exec, shell, network fault API or DB.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { privateDirectory, readPrivateJSON, writePrivateJSON } from "./private-files.mjs";

const markerLabel = "org.playora.loadtest.marker";
const targetLabel = "org.playora.loadtest.fault-target";
const services = ["scanner", "mailpit"];
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function faultController(marker, restoring = false) {
  if (!/^loadtest-[0-9a-f]{16}-v1$/.test(marker ?? "") || process.env.LT_ALLOW_ISOLATED_FAULTS !== marker)
    throw new Error("Fault actions need the exact isolated marker opt-in");
  const file = process.env.LT_NAMESPACE_INVENTORY;
  const journalFile = process.env.LT_FAULT_JOURNAL;
  if (!file || !journalFile || path.resolve(file) === path.resolve(journalFile))
    throw new Error("Separate private namespace inventory and fault journal paths are required");
  privateDirectory(path.dirname(file));
  privateDirectory(path.dirname(journalFile));
  const saved = readPrivateJSON(file);
  const project = "lt-" + marker.slice(9, 25);
  if (
    saved.version !== 2 ||
    saved.kind !== "playora-loadtest-docker" ||
    saved.marker !== marker ||
    saved.project !== project ||
    !Array.isArray(saved.resources)
  )
    throw new Error("Exact captured isolated namespace required");
  const suppliedEndpoint = process.env.LT_DOCKER_ENDPOINT;
  if (!suppliedEndpoint?.startsWith("unix:///")) throw new Error("Explicit local Unix Docker endpoint required");
  const url = new URL(suppliedEndpoint);
  if (url.protocol !== "unix:" || url.host || url.username || url.password || url.search || url.hash)
    throw new Error("Remote Docker endpoints are forbidden");
  const socketPath = fs.realpathSync(decodeURIComponent(url.pathname));
  const endpoint = "unix://" + socketPath;
  function socketIdentity() {
    const v = fs.lstatSync(socketPath);
    if (!v.isSocket() || v.isSymbolicLink() || (v.uid !== 0 && process.getuid && v.uid !== process.getuid()))
      throw new Error("Local owner/root Unix socket required");
    return { path: socketPath, device: String(v.dev), inode: String(v.ino), owner: v.uid };
  }
  const socket = socketIdentity();
  const emptyConfig = fs.mkdtempSync(path.join(path.dirname(journalFile), ".fault-docker-"));
  fs.chmodSync(emptyConfig, 0o700);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function docker(args) {
    if (!same(socketIdentity(), socket)) throw new Error("Docker socket changed");
    const result = spawnSync("docker", ["--config", emptyConfig, "--host", endpoint, ...args], {
      env: { PATH: process.env.PATH ?? "/usr/local/bin:/usr/bin:/bin", LANG: "C", LC_ALL: "C" },
      encoding: "utf8",
      maxBuffer: 16 * 1024 * 1024,
      timeout: 45000,
    });
    if (result.status !== 0) throw new Error("Bounded isolated Docker action failed");
    return result.stdout.trim();
  }
  function assertDaemon() {
    const id = JSON.parse(docker(["info", "--format", "{{json .ID}}"]));
    if (
      typeof id !== "string" ||
      !/^[a-zA-Z0-9:-]{8,128}$/.test(id) ||
      !same(saved.daemon, { id, endpoint, context: "explicit-local-unix", socket })
    )
      throw new Error("Captured Docker daemon identity changed");
  }
  function inspect(resource) {
    if (resource.kind !== "container" || !/^[a-f0-9]{64}$/.test(resource.id))
      throw new Error("Full captured container ID required");
    const rows = JSON.parse(docker(["container", "inspect", resource.id]));
    if (!Array.isArray(rows) || rows.length !== 1) throw new Error("Ambiguous fault container");
    const live = rows[0],
      labels = live.Config?.Labels;
    if (
      live.Id !== resource.id ||
      live.Name !== resource.name ||
      live.Created !== resource.created_at ||
      labels?.[markerLabel] !== marker ||
      labels?.["com.docker.compose.project"] !== project
    )
      throw new Error("Fault target identity or isolation labels changed");
    return live;
  }
  let journal;
  const targets = {};
  const lockFile = journalFile + ".lock";
  const lock = { version: 1, marker, journal: journalFile, pid: process.pid, nonce: randomUUID() };
  let ownsLock = false;
  function unlock() {
    if (!ownsLock) return;
    if (!same(readPrivateJSON(lockFile), lock)) throw new Error("Fault control lock identity changed");
    fs.unlinkSync(lockFile);
    ownsLock = false;
  }
  try {
    if (fs.existsSync(lockFile) && restoring) {
      const old = readPrivateJSON(lockFile);
      if (
        old.version !== 1 ||
        old.marker !== marker ||
        old.journal !== journalFile ||
        !Number.isInteger(old.pid) ||
        old.pid < 1 ||
        old.pid > 2147483647
      )
        throw new Error("Invalid interrupted fault lock");
      let exited = false;
      try {
        process.kill(old.pid, 0);
      } catch (error) {
        exited = error.code === "ESRCH";
      }
      if (!exited)
        throw new Error("Fault preparation process is still alive; wait for its finally restoration before recovering");
      fs.unlinkSync(lockFile); // Explicit recovery of a dead local process only.
    }
    const fd = fs.openSync(
      lockFile,
      fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW,
      0o600,
    );
    try {
      fs.writeFileSync(fd, JSON.stringify(lock));
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
    ownsLock = true;
    assertDaemon();
    for (const resource of saved.resources.filter((v) => v.kind === "container")) {
      const live = inspect(resource),
        service = live.Config?.Labels?.[targetLabel];
      if (!services.includes(service)) continue;
      if (
        targets[service] ||
        live.Config.Labels["com.docker.compose.service"] !== service ||
        !live.Config.Healthcheck?.Test?.length ||
        live.Config.Healthcheck.Test[0] === "NONE"
      )
        throw new Error("Exactly one labelled scanner and Mailpit with real health checks required");
      if (service === "mailpit") {
        const env = Object.fromEntries(
          (live.Config.Env ?? []).map((v) => {
            const at = v.indexOf("=");
            return [v.slice(0, at), v.slice(at + 1)];
          }),
        );
        const database = env.MP_DATABASE;
        if (
          Object.entries(env).some(([key, value]) => key.startsWith("MP_SMTP_RELAY") && value) ||
          (live.Config.Cmd ?? []).some((v) => /^--smtp-relay/u.test(v))
        )
          throw new Error("Mailpit must not configure SMTP forwarding");
        const persistent =
          typeof database === "string" &&
          path.posix.isAbsolute(database) &&
          (live.Mounts ?? []).some(
            (mount) =>
              mount.Type === "volume" &&
              mount.RW &&
              database.startsWith(mount.Destination.replace(/\/$/u, "") + "/") &&
              saved.resources.some(
                (v) =>
                  v.kind === "volume" &&
                  v.id === mount.Name &&
                  v.name === mount.Name &&
                  v.driver === "local" &&
                  v.labels?.marker === marker &&
                  v.labels?.project === project,
              ),
          );
        if (!persistent)
          throw new Error("Mailpit MP_DATABASE must use a captured labelled persistent namespace volume");
      }
      targets[service] = { ...resource, image: live.Image, service };
      if (!restoring && (!live.State?.Running || live.State.Health?.Status !== "healthy"))
        throw new Error("Fault targets must initially be running and healthy");
    }
    if (services.some((v) => !targets[v])) throw new Error("Both exact opt-in fault service labels are required");
    if (restoring) {
      journal = readPrivateJSON(journalFile);
      if (
        journal.version !== 1 ||
        journal.kind !== "playora-loadtest-faults" ||
        journal.marker !== marker ||
        !same(journal.daemon, saved.daemon) ||
        !same(journal.targets, targets) ||
        !Array.isArray(journal.pending) ||
        journal.pending.some((v) => !services.includes(v))
      )
        throw new Error("Fault recovery journal binding mismatch");
    } else {
      if (fs.existsSync(journalFile)) {
        const prior = readPrivateJSON(journalFile);
        if (prior.status !== "restored" || prior.pending?.length !== 0)
          throw new Error("Restore the previous interrupted outage before new preparation");
      }
      journal = {
        version: 1,
        kind: "playora-loadtest-faults",
        marker,
        daemon: saved.daemon,
        targets,
        pending: [],
        status: "prepared",
        created_at: new Date().toISOString(),
      };
      writePrivateJSON(journalFile, journal);
    }
  } catch (error) {
    unlock();
    fs.rmSync(emptyConfig, { recursive: true });
    throw error;
  }
  const save = () => writePrivateJSON(journalFile, { ...journal, updated_at: new Date().toISOString() });
  function target(service) {
    if (!services.includes(service)) throw new Error("Only scanner and Mailpit are fault targets");
    assertDaemon();
    const live = inspect(targets[service]);
    if (
      live.Image !== targets[service].image ||
      live.Config?.Labels?.[targetLabel] !== service ||
      live.Config.Labels["com.docker.compose.service"] !== service
    )
      throw new Error("Captured service binding changed immediately before action");
    return live;
  }
  return {
    async stop(service) {
      if (restoring) throw new Error("Recovery mode cannot stop services");
      const live = target(service);
      if (journal.pending.includes(service) || !live.State.Running || live.State.Health?.Status !== "healthy")
        throw new Error("Fault target changed before stop");
      journal.pending.push(service); // Persist intent BEFORE stop, including ambiguous outcomes.
      journal.status = "outage";
      save();
      docker(["container", "stop", "--time", "10", targets[service].id]);
      if (target(service).State.Running) throw new Error("Fault service did not stop");
    },
    async restore() {
      const failed = [];
      // Recover every recorded target even when another recovery fails.
      for (const service of [...journal.pending]) {
        try {
          if (!target(service).State.Running) docker(["container", "start", targets[service].id]);
          const deadline = Date.now() + 180000;
          let healthy = false;
          do {
            const live = target(service);
            if (live.State.Running && live.State.Health?.Status === "healthy") {
              healthy = true;
              break;
            }
            await pause(2000);
          } while (Date.now() < deadline);
          if (!healthy) throw new Error("Restored service did not become healthy");
          journal.pending = journal.pending.filter((v) => v !== service);
          save();
        } catch {
          failed.push(service);
        }
      }
      journal.status = failed.length ? "restore_failed" : "restored";
      save();
      if (failed.length)
        throw new Error("Isolated fault restoration incomplete; use fault-restore.mjs with the saved journal");
    },
    close() {
      unlock();
      privateDirectory(emptyConfig);
      fs.rmSync(emptyConfig, { recursive: true });
    },
  };
}
