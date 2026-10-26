// Local private fixture-directory lifecycle. This never drops databases or
// removes Docker volumes; the entire isolated SUT namespace is disposed by its
// infrastructure owner after preserving measurements.
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { privateDirectory, readPrivateJSON, writePrivateText, writePrivateJSON } from "./private-files.mjs";
const [action, input, confirmation] = process.argv.slice(2);
const root = path.resolve(input ?? ".");
if (
  !input ||
  !path.isAbsolute(input) ||
  root === "/" ||
  root === process.cwd() ||
  root.includes("/.git") ||
  root.split("/").length < 4
)
  throw new Error("give a dedicated absolute fixture directory");
if (fs.realpathSync(path.dirname(root)) !== path.dirname(root))
  throw new Error("Use a canonical parent path without symlink ancestors");
const markerFile = path.join(root, "owner.json");
if (action === "init") {
  if (fs.existsSync(root)) throw new Error("fixture directory must not exist");
  const marker = `loadtest-${randomBytes(8).toString("hex")}-v1`;
  fs.mkdirSync(root, { mode: 0o700 });
  writePrivateJSON(markerFile, { kind: "playora-loadtest", version: 1, marker, created: new Date().toISOString() });
  writePrivateText(path.join(root, "control-token"), randomBytes(32).toString("hex"));
  process.stdout.write(`Created private fixture directory. Environment marker: ${marker}\n`);
} else if (action === "remove") {
  if (fs.lstatSync(root).isSymbolicLink()) throw new Error("symlink root refused");
  privateDirectory(root);
  const owner = readPrivateJSON(markerFile);
  if (
    owner.kind !== "playora-loadtest" ||
    owner.marker !== confirmation ||
    !/^loadtest-[a-f0-9]{16}-v1$/.test(confirmation ?? "")
  )
    throw new Error("exact fixture ownership marker required");
  if (!fs.existsSync(path.join(root, "run-stopped")))
    throw new Error("write run-stopped only after all runners/stubs have stopped");
  fs.rmSync(root, { recursive: true });
  process.stdout.write("Removed only the marked local fixture directory. SUT database/volumes were not touched.\n");
} else
  throw new Error(
    "usage: node seed/lifecycle.mjs init /absolute/private/path | remove /absolute/private/path exact-marker",
  );
