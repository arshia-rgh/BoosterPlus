// Static analysis only. Does not import k6 entrypoints, instantiate a browser,
// invoke setup/teardown, resolve DNS, send requests or run application tests.
import { readFile, readdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { clip } from "../k6/lib/core/video-fixture.js";
import { inventory } from "./inventory.mjs";
import { makeCoverage } from "./coverage.mjs";
import { makeObservations, scenarioReads } from "./api-observations.mjs";
import { routeCase } from "../browser/routes.mjs";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const videoFixture = await readFile(resolve(root, clip.path));
if (videoFixture.length !== clip.size || createHash("sha256").update(videoFixture).digest("hex") !== clip.sha256)
  errors.push("Published video fixture bytes differ from the reviewed H.264/AAC clip");
const read = async (path) => JSON.parse(await readFile(resolve(root, path), "utf8"));
async function files(dir) {
  const result = [];
  for (const item of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", "results", "private", ".git"].includes(item.name)) continue;
    const path = resolve(dir, item.name);
    if (item.isDirectory()) result.push(...(await files(path)));
    else result.push(path);
  }
  return result;
}
for (const file of await files(root)) {
  if (/\.(?:m?js)$/.test(file)) {
    const r = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (r.status !== 0) errors.push(`${file}: ${r.stderr}`);
  }
  if (file.endsWith(".json")) {
    try {
      JSON.parse(await readFile(file, "utf8"));
    } catch (e) {
      errors.push(`${file}: invalid JSON`);
    }
  }
}
const live = await inventory();
const saved = await read("config/source-inventory.json");
if (JSON.stringify(live) !== JSON.stringify(saved))
  errors.push("Source inventory drift; regenerate and review every change");
const spec = JSON.parse(await readFile(resolve(root, "../backend/api/openapi.json"), "utf8"));
const deref = (s) =>
  s?.$ref
    ? deref(spec.components.schemas[s.$ref.split("/").at(-1)])
    : s?.anyOf
      ? deref(s.anyOf.find((x) => x.type !== "null"))
      : s;
function schemaPath(schema, path) {
  let current = deref(schema);
  for (const key of path.split(".")) {
    if (current?.type === "array" && /^\d+$/.test(key)) current = deref(current.items);
    else current = deref(current?.properties?.[key]);
    if (!current) return false;
  }
  return true;
}
function bodyCheck(value, schema, path) {
  schema = deref(schema);
  if (!schema) return;
  if (typeof value === "string" && (value.startsWith("${") || value.startsWith("$"))) return;
  if (schema.type === "object" && value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of schema.required ?? []) if (!Object.hasOwn(value, key)) errors.push(`${path}: missing ${key}`);
    for (const [key, v] of Object.entries(value)) {
      if (!schema.properties?.[key] && schema.additionalProperties === false) errors.push(`${path}: unknown ${key}`);
      bodyCheck(v, schema.properties?.[key], path + "." + key);
    }
  }
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${path}: outside enum`);
  if (schema.type === "array" && Array.isArray(value))
    value.forEach((v, i) => bodyCheck(v, schema.items, path + "." + i));
}
const workflows = await read("config/workflows.json");
for (const [name, workflow] of Object.entries(workflows))
  for (const step of workflow.steps) {
    const pattern = step.path.split("?")[0].replace(/\$\{[^}]+\}/g, "{}");
    let candidates = live.operations.filter(
      (o) => o.method === step.method && new RegExp("^" + o.path.replace(/\{[^}]+\}/g, "[^/]+") + "$").test(pattern),
    );
    const exact = candidates.filter((o) => o.path.replace(/\{[^}]+\}/g, "{}") === pattern);
    if (exact.length) candidates = exact;
    if (candidates.length !== 1) {
      errors.push(`${name}.${step.id}: endpoint not uniquely in OpenAPI (${step.method} ${step.path})`);
      continue;
    }
    const op = spec.paths[candidates[0].path][step.method.toLowerCase()];
    for (const parameter of op.parameters ?? []) {
      if (
        parameter.in === "query" &&
        parameter.required &&
        !new URL(step.path, "https://static.invalid").searchParams.has(parameter.name)
      )
        errors.push(`${name}.${step.id}: required query ${parameter.name} missing`);
    }
    if (step.body !== undefined)
      bodyCheck(step.body, op.requestBody?.content?.["application/json"]?.schema, `${name}.${step.id}.body`);
    const response = op.responses?.[String(step.expect?.[0] ?? 200)]?.content?.["application/json"]?.schema;
    for (const field of [...Object.values(step.capture ?? {}), ...(step.assert ?? []).map((a) => a.path)])
      if (!schemaPath(response, field)) errors.push(`${name}.${step.id}: response field ${field} absent from contract`);
  }
const mix = await read("config/mix.json");
for (const group of Object.values(mix))
  for (const [name, weight] of Object.entries(group))
    if (!(weight > 0 && Number.isInteger(weight))) errors.push("Mix weights must be positive integers: " + name);
for (const name of await readdir(resolve(root, "config/profiles"))) {
  const p = await read("config/profiles/" + name);
  if (!p.timeline?.length || p.timeline.some((s) => !/^\d+(s|m|h)$/.test(s.duration) || s.target < 1))
    errors.push(name + ": invalid timeline");
  if (p.preAllocatedVUs > p.maxVUs) errors.push(name + ": VU bounds");
}
// Inventories are reproducible source evidence, never executed coverage.
for (const [file, generate] of [
  ["config/coverage.json", makeCoverage],
  ["config/api-observations.json", makeObservations],
]) {
  if (JSON.stringify(await read(file)) !== JSON.stringify(await generate()))
    errors.push(file + ": source references drifted; regenerate and review");
}
const coverage = await read("config/coverage.json");
for (const reference of coverage.unknown_references ?? [])
  errors.push(
    `Unknown handwritten API operation: ${reference.method} ${reference.path} (${reference.source}:${reference.line ?? "registry"})`,
  );
const observations = await makeObservations();
for (const entry of observations.cases)
  for (const assertion of entry.assertions)
    if (!schemaPath(entry.response_schema, assertion.field))
      errors.push(`${entry.operationId}: observation field ${assertion.field} absent from contract`);
// Resolve every current route with explicit synthetic field names. This is
// pure route planning: no browser, identity renewal or network is invoked.
const routeFields = [
  "policy_kind",
  "review_id",
  "review_customer",
  "discount_id",
  "seller_discount_id",
  "submission_id",
  "submission_customer",
  "order_id",
  "order_customer",
  "conversation_id",
  "conversation_customer",
  "booster_order_id",
  "booster_email",
  "booster_conversation_id",
  "booster_earning_id",
  "customer_user_id",
  "news_id",
  "news_slug",
  "listing_id",
  "shop_product_id",
];
const routeData = Object.fromEntries(routeFields.map((key) => [key, `synthetic-${key}`]));
const routeState = {
  identities: [
    { role: "owner", portal: "admin" },
    { role: "customer", portal: "customer" },
    ...routeFields
      .filter((key) => /customer$|email$/.test(key))
      .map((key) => ({
        email: routeData[key],
        portal: key === "booster_email" ? "booster" : "customer",
      })),
  ],
};
const routeConfig = {
  origins: Object.fromEntries(["customer", "admin", "booster"].map((portal) => [portal, `https://${portal}.invalid`])),
};
for (const route of coverage.routes)
  for (const variant of route.variants)
    try {
      routeCase(
        route,
        variant,
        {
          browser_data: routeData,
          games: [{ slug: "synthetic-game", services: [{ key: "boost" }], packages: [{ key: "package" }] }],
        },
        routeState,
        routeConfig,
      );
    } catch (error) {
      errors.push(`Unresolved browser route ${route.portal} ${route.pattern}: ${error.message}`);
    }
for (const operation of coverage.operations) {
  if (operation.classification === "unreferenced-contract")
    errors.push(`Missing written coverage: ${operation.method} ${operation.path}`);
}
for (const path of scenarioReads) {
  const operation = coverage.operations.find((item) => item.method === "GET" && item.path === path);
  if (!operation?.evidence.some((entry) => ["measured-lifecycle", "measured-http-reference"].includes(entry.class)))
    errors.push(`GET requires specialized business assertions: ${path}`);
}
const lifecycle = await read("config/lifecycle.json");

for (const [name, definition] of Object.entries(lifecycle.flows)) {
  const lifecycleCode = await readFile(resolve(root, definition.implementation ?? lifecycle.implementation), "utf8");
  const symbol = definition.function ?? name;
  if (!new RegExp("\\b" + symbol + "\\s*(?:[:(])").test(lifecycleCode))
    errors.push(name + ": no lifecycle implementation mapping");
  for (const operation of definition.operations) {
    const [method, path] = operation.split(" ");
    if (!live.operations.some((o) => o.method === method && o.path === path))
      errors.push(name + ": unknown lifecycle operation " + operation);
  }
}
for (const [name, flowNames] of Object.entries(lifecycle.profiles)) {
  const profile = await read("config/profiles/" + name + ".json");
  if (profile.maxVUs !== 1 || profile.staffVUs !== 0 || new Set(flowNames).size !== flowNames.length)
    errors.push(name + ": lifecycle profile must be bounded and distinct");
  for (const flow of flowNames) if (!lifecycle.flows[flow]) errors.push(name + ": missing lifecycle declaration");
}
const tsc = spawnSync(
  process.execPath,
  [resolve(root, "node_modules/typescript/bin/tsc"), "-p", resolve(root, "tsconfig.k6.json")],
  { encoding: "utf8" },
);
if (tsc.status !== 0) errors.push(tsc.stdout + tsc.stderr);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    `Static PASS: JS parsing, JSON, ${live.operations.length} API operations, ${live.routes.length} route records, recipe schemas, lifecycle declarations, coverage drift, profiles and k6 types. No runtime tests executed.`,
  );
