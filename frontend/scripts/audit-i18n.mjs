import ts from "typescript";
import postcss from "postcss";
import parseValue from "postcss-value-parser";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const attributes = new Set([
  "aria-label",
  "aria-description",
  "alt",
  "title",
  "placeholder",
  "label",
  "help",
  "description",
  "emptyLabel",
  "emptyText",
  "nextLabel",
  "closeLabel",
  "data-label",
  "summary",
  "caption",
  "busyLabel",
  "idleLabel",
]);
// Product/provider/game marks and literal technical units retain their spelling.
// This is a narrow whole-value list, never a file or directory exemption.
const names = new Set([
  "PLAYORA",
  "NOWPayments",
  "USDT",
  "USD",
  "BNB Smart Chain",
  "Discord",
  "WhatsApp",
  "Instagram",
  "Google",
  "Nexus",
  "FazerCards",
  "TOTP",
  "OTP",
  "ID",
  "JSON",
  "CSV",
  "API",
  "UTC",
  "URL",
  "IP",
  "SHA-256",
  "BSC",
  "TRON",
  "Solana",
  "TRC-20",
  "BEP-20",
  "Mobile Legends",
  "MLBB",
  "⌘ K",
]);
const translated = (node) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (
      ts.isJsxElement(parent) &&
      ["Trans", "IcuTrans"].includes(parent.openingElement.tagName.getText())
    )
      return true;
    if (
      ts.isCallExpression(parent) &&
      /(?:^|\.)(?:t|translate)$/.test(parent.expression.getText())
    )
      return true;
  }
  return false;
};

async function files(directory) {
  const paths = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      if (!["i18n", "generated"].includes(entry.name))
        paths.push(...(await files(path)));
    } else if (
      /\.(?:tsx?|css)$/.test(entry.name) &&
      !/\.(?:test|spec)\./.test(entry.name)
    )
      paths.push(path);
  }
  return paths;
}

export function auditSource(path, text) {
  if (path.endsWith(".css")) {
    const findings = [];
    postcss.parse(text, { from: path }).walkDecls(/^content$/i, (decl) => {
      // Top-level strings supply the text or its accessible alternative.
      // Strings inside url(), attr() or a counter's arguments have other roles.
      for (const token of parseValue(decl.value).nodes) {
        if (
          token.type === "string" &&
          /\p{L}/u.test(token.value) &&
          !names.has(token.value.trim())
        )
          findings.push({
            line: decl.source.start.line,
            kind: "css-content",
            value: token.value,
          });
      }
    });
    return findings;
  }
  const source = ts.createSourceFile(
    path,
    text,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith("tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const literals = [];
  const add = (node, kind, value) => {
    value = value.replace(/\s+/g, " ").trim();
    const words = value
      .replace(/\{\{value\}\}/g, "")
      .replace(/^[\s·:|.,–—-]+|[\s·:|.,–—-]+$/g, "");
    if (!/[A-Za-z]/.test(words) || names.has(words) || translated(node)) return;
    const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    literals.push({ line, kind, value });
  };
  const visibleExpression = (node) => {
    if (translated(node)) return;
    if (ts.isStringLiteralLike(node)) add(node, "jsx-literal", node.text);
    else if (ts.isConditionalExpression(node)) {
      visibleExpression(node.whenTrue);
      visibleExpression(node.whenFalse);
    } else if (ts.isTemplateExpression(node)) {
      add(
        node,
        "jsx-template",
        [
          node.head.text,
          ...node.templateSpans.map((span) => span.literal.text),
        ].join("{{value}}"),
      );
    } else if (
      ts.isBinaryExpression(node) &&
      ["||", "??", "&&"].includes(node.operatorToken.getText(source))
    ) {
      if (node.operatorToken.getText(source) !== "&&")
        visibleExpression(node.left);
      visibleExpression(node.right);
    } else if (ts.isParenthesizedExpression(node))
      visibleExpression(node.expression);
  };
  const walk = (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const properties = node.properties.filter(ts.isPropertyAssignment);
      const description = properties.some(
        ({ name, initializer }) =>
          ts.isStringLiteral(initializer) &&
          ((name.getText(source) === "name" &&
            initializer.text === "description") ||
            (name.getText(source) === "property" &&
              initializer.text === "og:description")),
      );
      if (description) {
        const content = properties.find(
          ({ name }) => name.getText(source) === "content",
        );
        if (content) visibleExpression(content.initializer);
      }
      const array = node.parent;
      if (
        ts.isArrayLiteralExpression(array) &&
        ts.isJsxExpression(array.parent) &&
        ts.isJsxAttribute(array.parent.parent) &&
        array.parent.parent.name.getText(source) === "fields"
      ) {
        for (const { name, initializer } of properties)
          if (attributes.has(name.getText(source)))
            visibleExpression(initializer);
      }
    }
    if (ts.isJsxText(node)) add(node, "jsx-text", node.text);
    if (
      ts.isJsxAttribute(node) &&
      attributes.has(node.name.getText(source)) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    )
      add(node, "attribute", node.initializer.text);
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (!ts.isJsxAttribute(node.parent) ||
        attributes.has(node.parent.name.getText(source)))
    )
      visibleExpression(node.expression);
    ts.forEachChild(node, walk);
  };
  walk(source);
  return literals;
}

export async function auditApplication() {
  const surfaces = [];
  for (const area of ["app", "admin-app", "booster-app"]) {
    for (const path of await files(resolve(root, area))) {
      const text = await readFile(path, "utf8");
      const literals = auditSource(path, text);
      surfaces.push({
        file: relative(root, path),
        directLiteralCount: literals.length,
        literals,
      });
    }
  }
  return surfaces;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const surfaces = await auditApplication();
  const output = process.argv.indexOf("--output");
  if (output >= 0) {
    if (!process.argv[output + 1]) throw new Error("--output requires a path");
    await writeFile(
      resolve(process.argv[output + 1]),
      JSON.stringify(surfaces, null, 2) + "\n",
    );
  }
  const pending = surfaces.filter((surface) => surface.directLiteralCount > 0);
  for (const surface of pending)
    console.log(
      `${surface.file}: ${surface.directLiteralCount} direct text candidates`,
    );
  console.log(
    `Audited ${surfaces.length} source files; ${pending.length} still contain direct text candidates. Review authored data, pure message functions and dynamic templates separately.`,
  );
  if (pending.length && process.argv.includes("--check")) process.exitCode = 1;
}
