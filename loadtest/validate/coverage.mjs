// Offline source accounting. References describe written paths, not runtime
// success. No module containing a test, provider or request is imported here.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const json = async (name) => JSON.parse(await readFile(resolve(root, name), "utf8"));
async function scripts(directory) {
  const out = [];
  for (const row of await readdir(directory, { withFileTypes: true })) {
    const p = resolve(directory, row.name);
    if (row.isDirectory()) out.push(...(await scripts(p)));
    else if (/\.(m?js)$/.test(row.name)) out.push(p);
  }
  return out;
}
function routePattern(path) {
  return path.split("?")[0].replace(/\$\{[^}]+\}/g, "{*}");
}
function pathMatches(candidate, endpoint) {
  let value = routePattern(candidate);
  const api = value.indexOf("/api/");
  const health = value.indexOf("/health/");
  if (api >= 0) value = value.slice(api);
  else if (health >= 0) value = value.slice(health);
  if (!value.startsWith("/")) return false;
  const a = value.split("/"),
    b = endpoint.split("/");
  return a.length === b.length && a.every((item, i) => item === b[i] || /^\{[^}]+\}$/.test(b[i]));
}
function possibleEndpoint(candidate, endpoint) {
  const pattern = routePattern(candidate);
  const start = pattern.search(/\/api\/|\/health\//);
  if (start < 0) return false;
  const left = pattern.slice(start).split("/"),
    right = endpoint.split("/");
  return (
    left.length === right.length &&
    left.every((part, i) => part === right[i] || /^\{[^}]+\}$/.test(part) || /^\{[^}]+\}$/.test(right[i]))
  );
}
function ownMethod(options) {
  if (!options || !ts.isObjectLiteralExpression(options)) return ["GET"];
  const field = options.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText() === "method");
  return field && ts.isStringLiteral(field.initializer) ? [field.initializer.text] : ["GET"];
}

export async function makeCoverage() {
  const inventory = await json("config/source-inventory.json");
  const workflow = await json("config/workflows.json");
  const observations = await json("config/api-observations.json");
  const lifecycle = await json("config/lifecycle.json");
  const references = observations.cases.map((item) => ({
    method: "GET",
    path: item.path,
    class: "functional-get-observation",
    source: "browser/api-read.spec.mjs",
    fixture_binding: "config/api-observations.json",
    operationId: item.operationId,
  }));
  for (const [flow, recipe] of Object.entries(lifecycle.flows))
    for (const operation of recipe.operations) {
      const at = operation.indexOf(" "),
        method = operation.slice(0, at),
        path = operation.slice(at + 1);
      if (!inventory.operations.some((item) => item.method === method && item.path === path))
        throw new Error(`Lifecycle operation is not in the current contract: ${operation}`);
      references.push({
        method,
        path,
        class: "measured-lifecycle",
        flow,
        source: recipe.implementation ?? lifecycle.implementation,
        registry: "config/lifecycle.json",
        fixture_pool: recipe.pool,
        outcomes: recipe.outcomes,
      });
    }
  for (const item of observations.cases.filter((item) => item.prepare === "media-grant"))
    references.push({
      method: "POST",
      path: item.path.replace(/\/content$/, "/grant"),
      class: "fixture-setup",
      source: "browser/api-read.spec.mjs",
      explanation:
        "Fresh session-bound grant is created immediately before observing the isolated synthetic media download.",
    });
  for (const path of ["/api/v1/conversations/{id}/read", "/api/v1/admin/conversations/{id}/read"])
    references.push({
      method: "POST",
      path,
      class: "browser-read-state",
      source: "browser/context.mjs",
      explanation:
        "Only exact same-origin CSRF-protected read markers caused by authenticated synthetic navigation are permitted; actual counts are recorded per route.",
    });
  references.push({
    method: "GET",
    path: "/api/v1/auth/portals/{portal}/google/callback",
    class: "supporting-protocol",
    source: "k6/flows/journeys.js",
    flow: "google",
    explanation:
      "The returned callback is exact-prefix validated and visited as part of the real isolated OIDC protocol, not as a bare endpoint probe.",
  });
  for (const [connection, flow, explanation] of [
    [
      "nexus-production",
      "supplier_purchase",
      "Signed Nexus status hints for a synthetic paid order, using the isolated production-shaped adapter.",
    ],
    [
      "nexus-sandbox",
      "supplier_purchase",
      "The isolated production-shaped adapter must return 404 on the unconfigured Nexus Sandbox callback.",
    ],
    [
      "fazercards-production",
      "supplier_reconciliation",
      "A signed FazerCards signal prompts a read of the private provider stub for the existing order.",
    ],
  ])
    references.push({
      method: "POST",
      path: `/api/v1/webhooks/suppliers/${connection}`,
      class: "supporting-protocol",
      source: "k6/flows/extended.js",
      flow,
      explanation,
    });
  for (const [flow, recipe] of Object.entries(workflow))
    for (const step of recipe.steps)
      references.push({
        method: step.method,
        path: step.path,
        class: "measured-recipe",
        flow,
        source: "config/workflows.json",
        step: step.id,
        assertions: (step.assert ?? []).length,
        fixture_pool: recipe.pool,
      });
  const files = [...(await scripts(resolve(root, "k6"))), ...(await scripts(resolve(root, "seed")))];
  const program = ts.createProgram(files, {
    allowJs: true,
    checkJs: false,
    noEmit: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
  });
  const checker = program.getTypeChecker();
  const combine = (left, right) => left.flatMap((a) => right.map((b) => a + b)).slice(0, 100);
  function values(node, seen = new Set()) {
    if (!node) return ["{*}"];
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
    if (ts.isNumericLiteral(node)) return [node.text];
    if (ts.isTemplateExpression(node)) {
      let result = [node.head.text];
      for (const span of node.templateSpans)
        result = combine(combine(result, values(span.expression, seen)), [span.literal.text]);
      return result;
    }
    if (ts.isConditionalExpression(node)) return [...values(node.whenTrue, seen), ...values(node.whenFalse, seen)];
    if (ts.isParenthesizedExpression(node)) return values(node.expression, seen);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken)
      return combine(values(node.left, seen), values(node.right, seen));
    if (ts.isArrayLiteralExpression(node)) return node.elements.flatMap((item) => values(item, seen));
    if (ts.isIdentifier(node)) {
      const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration;
      if (declaration && !seen.has(declaration)) {
        const next = new Set([...seen, declaration]);
        if (ts.isVariableDeclaration(declaration)) {
          if (declaration.initializer) return values(declaration.initializer, next);
          if (ts.isVariableDeclarationList(declaration.parent) && ts.isForOfStatement(declaration.parent.parent))
            return values(declaration.parent.parent.expression, next);
        }
      }
    }
    return ["{*}"];
  }
  for (const file of files) {
    const source = program.getSourceFile(file);
    if (!source) continue;
    const name = relative(root, file).replaceAll("\\", "/");
    const category = name.startsWith("seed/")
      ? "fixture-setup"
      : name.startsWith("k6/lib/")
        ? "supporting-protocol"
        : name.includes("races")
          ? "race-reference"
          : "measured-http-reference";
    function walk(node) {
      if (ts.isCallExpression(node)) {
        const called = node.expression.getText(source),
          args = node.arguments;
        let method = [],
          paths = [],
          flow = [];
        if (
          ts.isIdentifier(node.expression) &&
          ["request", "get", "poll", "op"].includes(called) &&
          (name.startsWith("k6/flows/") || ["k6/races.js", "k6/supplemental.js"].includes(name))
        ) {
          if (called === "request" || called === "op") {
            method = values(args[1]);
            paths = values(args[2]);
          } else {
            method = ["GET"];
            paths = values(args[1]);
          }
          flow = values(args[0]);
        } else if (/\.call$/.test(called) && name.startsWith("seed/")) {
          method = values(args[0]);
          paths = values(args[1]);
        } else if (/^(?:api|http)\.(?:get|head|post|postRaw|put|batch)$/.test(called)) {
          method = [
            called.endsWith("batch") || called.endsWith("postRaw") ? "POST" : called.split(".")[1].toUpperCase(),
          ];
          paths = values(args[0]);
        } else if (called === "http.request") {
          method = values(args[0]);
          paths = values(args[1]);
        } else if (called === "request" && name.startsWith("seed/")) {
          method = ownMethod(args[2]);
          paths = values(args[1]);
        }
        for (const m of method)
          for (const path of paths)
            if (["GET", "HEAD", "POST", "PUT", "DELETE", "PATCH"].includes(m) && /\/api\/|\/health\//.test(path))
              references.push({
                method: m,
                path,
                class: category,
                source: name,
                line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
                // Mailpit shares /api/v1 names but is an isolated protocol
                // dependency, not an application endpoint. Bind this exception
                // to the actual source origin expression, never just its path.
                ...(/^(?:http\.get|request)$/.test(called) &&
                /^`\$\{(?:CFG|this\.cfg)\.mailpit\}\/api\/v1\//.test(
                  args[called === "http.get" ? 0 : 1]?.getText(source) ?? "",
                )
                  ? { target: "mailpit" }
                  : {}),
                ...(flow.length === 1 && flow[0] !== "{*}" ? { flow: flow[0] } : {}),
              });
      }
      ts.forEachChild(node, walk);
    }
    walk(source);
  }
  const operations = inventory.operations.map((operation) => {
    const matches = references.filter(
      (ref) => !ref.target && ref.method === operation.method && pathMatches(ref.path, operation.path),
    );
    let classification = matches.some((ref) => ref.class === "functional-get-observation")
      ? "functional-get-observation"
      : matches.length
        ? "written-reference"
        : "unreferenced-contract";
    let exclusion;
    if (/^\/api\/v1\/auth\/(?!portals\/)/.test(operation.path)) {
      classification = "compatibility-alias";
      exclusion =
        "Canonical portal-bound auth endpoints are measured; legacy customer aliases are not independent business flows.";
    }
    if (/\/webhooks\/suppliers\/vendoria-/.test(operation.path)) {
      classification = "inactive-provider";
      exclusion =
        "Vendoria is intentionally absent under repository instructions; no live or simulated activation is represented.";
    }
    if (
      operation.method === "POST" &&
      ["/api/v1/admin/transfers/{id}/wallet-conversion", "/api/v1/transfers/{id}/wallet-conversion"].includes(
        operation.path,
      )
    ) {
      classification = "historical-fixture-required";
      exclusion =
        "Requires an eligible pre-wallet provider transfer. A fresh isolated namespace cannot create that historical obligation through the current ordinary API; direct financial row insertion is prohibited. No conversion execution or coverage is claimed. Qualify separately with an approved synthetic historical snapshot.";
    }
    if (operation.method === "POST" && operation.path === "/api/v1/admin/finance/outgoing/reconcile") {
      classification = "historical-fixture-required";
      exclusion =
        "Requires a real isolated provider outgoing payment ID for a historical transfer. Native wallet refunds and seller payouts no longer create those provider obligations. A guessed ID or empty request would not qualify reconciliation; test with an approved synthetic historical snapshot.";
    }
    return {
      ...operation,
      classification,
      runtime: "pending-not-run",
      ...(exclusion ? { explanation: exclusion } : {}),
      evidence: matches,
    };
  });
  // Handwritten calls used to be silently dropped if a route was removed.
  // Keep unresolved calls visible and fail the offline gate, including setup
  // code; a matching current operation still does not imply a runtime pass.
  const unknownReferences = references.filter(
    (ref) =>
      !ref.target &&
      !inventory.operations.some((op) => op.method === ref.method && possibleEndpoint(ref.path, op.path)),
  );
  const publicPaths =
    /^\/(?:$|games(?:\/|$)|accounts(?:\/|$)|terms$|policies\/|how-it-works$|contact$|availability\/unsubscribe$|sitemap(?:-pages)?\.xml$|robots\.txt$)/;
  const routes = [];
  for (const row of inventory.routes) {
    const filename =
      row.portal === "customer"
        ? resolve(root, "../frontend/app", row.component)
        : resolve(root, `../frontend/${row.portal}-app`, row.component);
    const code = await readFile(filename, "utf8");
    let heading = /<Identity[\s\S]*?\btitle="([^"]+)"/.exec(code)?.[1] ?? null;
    if (row.component.endsWith("/portal.tsx")) {
      const path = row.pattern;
      heading = path.endsWith("/settings")
        ? "Your profile"
        : path.endsWith("/security")
          ? "Account security"
          : path.endsWith("/sessions")
            ? "Your sessions"
            : path.endsWith("/recovery")
              ? "Recovery codes"
              : path.endsWith("/preferences")
                ? "Your preferences"
                : "Your account";
    }
    if (row.pattern.endsWith("/login"))
      heading = row.portal === "admin" ? "Admin sign-in" : row.portal === "booster" ? "Booster sign-in" : "Sign in";
    routes.push({
      ...row,
      kind: row.portal === "customer" && publicPaths.test(row.pattern) ? "public" : "authenticated",
      heading,
      variants: row.pattern.includes("?") ? ["canonical", "alias"] : ["canonical"],
      coverage:
        row.portal === "customer" && /(?:sitemap(?:-pages)?\.xml|robots\.txt)$/.test(row.pattern)
          ? "anonymous-resource-response"
          : "rendered-navigation-and-exact-alias-response",
      runtime: "pending-not-run",
      evidence: "browser/isolated.spec.mjs",
    });
  }
  return {
    version: 1,
    source_hashes: inventory.sources,
    interpretation:
      "Static references are not runtime coverage. Measured recipes have explicit business assertions; script references may be setup, protocol support or observed reads. Browser routes exercise navigation, rendering, API reads and guarded read markers; they do not activate business controls. Unreferenced operations remain visible and must not be reported as covered.",
    counts: {
      operations: operations.length,
      routes: routes.length,
      route_cases: routes.reduce((n, r) => n + r.variants.length, 0),
      operation_classes: operations.reduce(
        (out, item) => ({ ...out, [item.classification]: (out[item.classification] ?? 0) + 1 }),
        {},
      ),
    },
    unknown_references: unknownReferences,
    external_protocol_references: references.filter((ref) => ref.target),
    operations,
    routes,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const current = await makeCoverage();
  if (process.argv.includes("--write"))
    await writeFile(resolve(root, "config/coverage.json"), JSON.stringify(current, null, 2) + "\n");
  else {
    const saved = await json("config/coverage.json");
    if (JSON.stringify(saved) !== JSON.stringify(current))
      throw new Error("Coverage references drifted; regenerate and review actual scope");
  }
  console.log(JSON.stringify(current.counts));
}
