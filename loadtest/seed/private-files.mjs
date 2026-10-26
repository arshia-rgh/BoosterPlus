// Refuse symlink redirects and shared secret files. Paths must be canonical;
// resolve /tmp or other OS aliases before creating the dedicated directory.
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";

export function privateDirectory(directory) {
  const info = fs.lstatSync(directory);
  if (
    !path.isAbsolute(directory) ||
    fs.realpathSync(directory) !== path.resolve(directory) ||
    !info.isDirectory() ||
    info.isSymbolicLink() ||
    (info.mode & 0o077) !== 0 ||
    (process.getuid && info.uid !== process.getuid())
  )
    throw new Error("Canonical owner-only private directory required");
}
export function readPrivate(file, limit = 64 * 1024 * 1024) {
  privateDirectory(path.dirname(file));
  const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
  try {
    const info = fs.fstatSync(fd);
    if (
      !info.isFile() ||
      (info.mode & 0o077) !== 0 ||
      (process.getuid && info.uid !== process.getuid()) ||
      info.size > limit
    )
      throw new Error("Private regular owner-only file required");
    return fs.readFileSync(fd, "utf8");
  } finally {
    fs.closeSync(fd);
  }
}
export function readPrivateJSON(file) {
  const text = readPrivate(file);
  try {
    return JSON.parse(text);
  } catch {
    // Native JSON.parse diagnostics can include cookie or authenticator bytes.
    throw new Error("Invalid private JSON file");
  }
}
export function writePrivateText(file, text) {
  privateDirectory(path.dirname(file));
  if (fs.existsSync(file)) {
    const info = fs.lstatSync(file);
    if (
      info.isSymbolicLink() ||
      !info.isFile() ||
      (info.mode & 0o077) !== 0 ||
      (process.getuid && info.uid !== process.getuid())
    )
      throw new Error("Existing private file ownership/type mismatch");
  }
  const temporary = path.join(path.dirname(file), `.loadtest-${randomBytes(16).toString("hex")}.tmp`);
  const fd = fs.openSync(
    temporary,
    fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW,
    0o600,
  );
  try {
    fs.writeFileSync(fd, text);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.renameSync(temporary, file);
  } catch (error) {
    fs.unlinkSync(temporary);
    throw error;
  }
}
export function writePrivateJSON(file, value) {
  writePrivateText(file, JSON.stringify(value, null, 2) + "\n");
}
