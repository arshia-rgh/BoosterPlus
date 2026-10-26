import { check, sleep } from "k6";
import { api } from "../lib/http.js";
import { catalog, poolMember } from "../lib/data.js";
import { useIdentity, ensureRecentVerification } from "../lib/session.js";
import { byEmail, nextCustomer, staffForVU } from "../lib/identities.js";
import { uuid } from "../lib/ids.js";
import { CFG } from "../lib/config.js";

export function requireValue(value, label) {
  if (!check(value, { [label]: (v) => Boolean(v) })) throw new Error(label);
  return value;
}
export function getPath(object, path) {
  return path.split(".").reduce((value, key) => value?.[key], object);
}
/** @param {'customer'|'admin'|'booster'|'owner'} role @param {string} email */
export function authenticated(role = "customer", email = "") {
  const identity = email ? byEmail(email) : role === "customer" ? nextCustomer() : staffForVU(role);
  requireValue(identity, "synthetic identity exists");
  requireValue(useIdentity(identity), "synthetic session authenticated");
  return identity;
}
export function recent() {
  requireValue(ensureRecentVerification(), "recent factor verified");
}
export function request(flow, method, path, body, options = {}) {
  const result = api.send(method, path, body == null ? null : JSON.stringify(body), {
    flow,
    step: options.step ?? "request",
    name: options.name ?? path,
    parse: true,
    expect: [200],
    ...options,
  });
  requireValue(result.ok, "operation returned exact expected status");
  if (options.parse !== false) requireValue(result.json !== null, "response is JSON");
  return result.json;
}
export function poll(flow, path, predicate, options = {}, seconds = 120) {
  const deadline = Date.now() + seconds * 1000;
  do {
    const result = request(flow, "GET", path, null, options);
    if (predicate(result)) return result;
    sleep(1);
  } while (Date.now() < deadline);
  throw new Error("Durable outcome not visible before deadline");
}
function interpolate(value, context) {
  if (typeof value === "string") {
    if (value === "$uuid") return uuid();
    if (value === "$marker") return __ENV.LT_ENV_MARKER;
    if (value.startsWith("$increment:"))
      return Number(requireValue(getPath(context, value.slice(11)), "version binding exists")) + 1;
    if (value.startsWith("$string:"))
      return String(requireValue(getPath(context, value.slice(8)), "string binding exists"));
    if (value === "$past") return context.times.past;
    if (value === "$future") return context.times.future;
    const exact = /^\$\{([^}]+)\}$/.exec(value);
    if (exact) {
      const v = getPath(context, exact[1]);
      if (v === undefined) throw new Error("Missing recipe binding " + exact[1]);
      return v;
    }
    return value.replace(/\$\{([^}]+)\}/g, (_match, key) =>
      encodeURIComponent(String(requireValue(getPath(context, key), "recipe path binding exists"))),
    );
  }
  if (Array.isArray(value)) return value.map((v) => interpolate(v, context));
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, interpolate(v, context)]));
  return value;
}
const workflows = JSON.parse(open(`${__ENV.LT_ROOT}/config/workflows.json`));
// Every recipe is an ordered real API workflow with captured server IDs and
// readback assertions. Prepared fixture state is never counted as measured work.
export function runRecipe(flow) {
  const definition = workflows[flow];
  requireValue(definition, "workflow definition exists");
  const fixture = definition.pool ? poolMember(definition.pool, flow) : {};
  const now = Date.now();
  const context = {
    times: { past: new Date(now - 60000).toISOString(), future: new Date(now + 3600000).toISOString() },
    fixture,
    catalog: catalog(),
    values: { disposable_slug: uuid(), coupon_code: `LT${uuid().replace(/-/g, "").slice(0, 20).toUpperCase()}` },
  };
  const identityByRole = {};
  for (const step of definition.steps) {
    if (step.publication && !CFG.publication) throw new Error("Synthetic publication opt-in required");
    const email = step.email ? interpolate(step.email, context) : "";
    const role = step.role ?? "customer";
    const chosenEmail = email || identityByRole[role]?.email || "";
    identityByRole[role] = authenticated(role, chosenEmail);
    if (step.recent) recent();
    const method = step.method ?? "GET";
    const path = interpolate(step.path, context);
    const data = request(flow, method, path, interpolate(step.body, context), {
      portal: step.portal ?? "customer",
      name: step.path.replace(/\$\{[^}]+\}/g, "{id}"),
      expect: step.expect ?? [200],
      parse: step.parse !== false,
      step: step.id,
    });
    if (step.capture)
      for (const [key, source] of Object.entries(step.capture)) {
        const v = getPath(data, source);
        requireValue(v !== undefined && v !== null, "captured durable value exists");
        context.values[key] = v;
      }
    for (const assertion of step.assert ?? []) {
      const observed = getPath(data, assertion.path);
      if (assertion.exists) requireValue(observed !== undefined && observed !== null, "business field exists");
      if (Object.hasOwn(assertion, "equals"))
        requireValue(
          JSON.stringify(observed) === JSON.stringify(interpolate(assertion.equals, context)),
          "business outcome matches",
        );
      if (assertion.includes) requireValue(assertion.includes.includes(observed), "business state is expected");
    }
  }
  return true;
}
