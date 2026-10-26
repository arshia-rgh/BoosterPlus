import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export async function inventory() {
  const specText = await readFile(resolve(root, "../backend/api/openapi.json"), "utf8");
  const spec = JSON.parse(specText);
  const operations = [];
  for (const [path, methods] of Object.entries(spec.paths))
    for (const [method, op] of Object.entries(methods))
      if (["get", "post", "put", "delete", "patch", "head", "options"].includes(method))
        operations.push({ method: method.toUpperCase(), path, operationId: op.operationId });
  const routes = [];
  const sources = { "backend/api/openapi.json": { sha256: createHash("sha256").update(specText).digest("hex") } };
  for (const [portal, file] of Object.entries({
    customer: "frontend/app/routes.ts",
    admin: "frontend/admin-app/routes.ts",
    booster: "frontend/booster-app/routes.ts",
  })) {
    const source = await readFile(resolve(root, "..", file), "utf8");
    sources[file] = { sha256: createHash("sha256").update(source).digest("hex") };
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    function walk(node, parent = "") {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const name = node.expression.text;
        if (name === "route" || name === "index") {
          const arg = node.arguments[0];
          const segment = name === "index" ? "" : ts.isStringLiteral(arg) ? arg.text : null;
          if (segment !== null) {
            const pattern = ("/" + [parent, segment].filter(Boolean).join("/")).replaceAll("//", "/");
            const component = node.arguments[name === "index" ? 0 : 1];
            routes.push({
              portal,
              pattern,
              component: component && ts.isStringLiteral(component) ? component.text : null,
              source: file,
              line: tree.getLineAndCharacterOfPosition(node.getStart()).line + 1,
            });
            for (const child of node.arguments)
              if (ts.isArrayLiteralExpression(child))
                for (const item of child.elements) walk(item, pattern.replace(/^\//, ""));
            return;
          }
        }
      }
      ts.forEachChild(node, (child) => walk(child, parent));
    }
    walk(tree);
  }
  return { version: 1, sources, operations, routes };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const value = await inventory();
  const target = resolve(root, "config/source-inventory.json");
  if (process.argv.includes("--write")) await writeFile(target, JSON.stringify(value, null, 2) + "\n");
  else {
    const saved = JSON.parse(await readFile(target, "utf8"));
    if (JSON.stringify(saved) !== JSON.stringify(value))
      throw new Error("API/routes drift: regenerate inventory and review coverage");
    console.log(`${value.operations.length} API operations and ${value.routes.length} source routes match`);
  }
}
