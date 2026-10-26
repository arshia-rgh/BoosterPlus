import { readFile, readdir } from "node:fs/promises";
import { resolve, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
export async function sourceHash() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const hash = createHash("sha256");
  async function visit(dir) {
    for (const file of (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (["node_modules", "results", "private", ".git", "test-results", "playwright-report"].includes(file.name))
        continue;
      const path = resolve(dir, file.name);
      if (file.isSymbolicLink()) throw new Error("Source symlink refused");
      if (file.isDirectory()) await visit(path);
      else {
        hash.update(relative(root, path));
        hash.update(await readFile(path));
      }
    }
  }
  await visit(root);
  return hash.digest("hex");
}
