import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
const root = dirname(fileURLToPath(import.meta.url));
const load = async (name) => JSON.parse(await readFile(resolve(root, name), "utf8"));
const duration = (s) => {
  const m = /^(\d+)(ms|s|m|h)$/.exec(s);
  if (!m) throw new Error("Invalid duration");
  return +m[1] * { ms: 0.001, s: 1, m: 60, h: 3600 }[m[2]];
};
export function overrideProfile(profile, env = {}) {
  const number = (key, fallback, min, max) => {
    const n = Number(env[key] ?? fallback);
    if (!Number.isFinite(n) || n < min || n > max) throw new Error("Invalid " + key);
    return n;
  };
  const rate = number("LT_RATE_MULTIPLIER", 1, 0.01, 100);
  const time = number("LT_DURATION_MULTIPLIER", 1, 0.1, 4);
  const result = structuredClone(profile);
  const bounded =
    profile.kind === "lifecycle" ||
    ["smoke", "smoke-readonly", "races", "worker-drain", "rate-limits", "resilience"].includes(profile.name);
  if (bounded) {
    if (env.LT_FOCUS_FLOW)
      throw new Error("Focused qualification uses an arrival-rate profile, never a bounded correctness suite");
    if (rate !== 1 || time !== 1 || number("LT_MAX_VUS", 1, 1, 2000) !== 1 || number("LT_STAFF_VUS", 0, 0, 50) !== 0)
      throw new Error("Bounded profiles use one VU and fixed one-use fixtures; rate/duration/VU overrides are refused");
    return result;
  }
  result.timeline = result.timeline.map((s) => ({
    ...s,
    target: Math.max(1, Math.round(s.target * rate)),
    duration: Math.ceil(duration(s.duration) * time) + "s",
  }));
  result.maxVUs = Math.floor(number("LT_MAX_VUS", result.maxVUs, 1, 2000));
  result.preAllocatedVUs = Math.min(result.preAllocatedVUs, result.maxVUs);
  if (env.LT_FOCUS_FLOW) {
    if (env.LT_STAFF_VUS !== undefined && Number(env.LT_STAFF_VUS) !== 0)
      throw new Error("Focused qualification has no separate staff populations");
    result.staffVUs = 0;
  } else result.staffVUs = Math.floor(number("LT_STAFF_VUS", result.staffVUs, 1, 50));
  if (result.timeline.reduce((n, s) => n + duration(s.duration), 0) > 86400)
    throw new Error("Profile exceeds24hourhardbound");
  return result;
}
export function scheduledCount(weights, total, flow) {
  const order = [];
  for (let r = 0; r < Math.max(...Object.values(weights)); r++)
    for (const [name, w] of Object.entries(weights)) if (r < w) order.push(name);
  return (
    Math.floor(total / order.length) * weights[flow] +
    order.slice(0, total % order.length).filter((x) => x === flow).length
  );
}
export async function makePlan(marker, profiles, overrides = {}) {
  if (profiles.length !== 1) throw new Error("One profile per fresh fixture epoch is required");
  let mix = await load("mix.json");
  if (overrides.LT_FOCUS_FLOW) {
    if (!Object.values(mix).some((group) => Object.hasOwn(group, overrides.LT_FOCUS_FLOW)))
      throw new Error("Unknown focused workload flow");
    mix = { customer: { [overrides.LT_FOCUS_FLOW]: 1 }, admin: {}, booster: {} };
  }
  const recipes = await load("workflows.json"),
    lifecycle = await load("lifecycle.json");
  const measurement = { media_size: overrides.LT_MEDIA_SIZE ?? "small", think: Number(overrides.LT_THINK ?? 1) };
  if (
    !["small", "medium", "max"].includes(measurement.media_size) ||
    !Number.isFinite(measurement.think) ||
    measurement.think < 0.1 ||
    measurement.think > 10
  )
    throw new Error("Invalid media size or think-time multiplier");
  const flowPools = {
    checkout: ["unpaid_package"],
    payment: ["checkout_ready"],
    supplier_purchase: ["supplier_reservable"],
    fazercards_purchase: ["fazercards_reservable"],
    supplier_reconciliation: ["supplier_reconciliation"],
    payment_signals: ["payment_edges"],
    worker: ["reconcile_ready"],
    finance: ["finance_ready"],
    ...Object.fromEntries(Object.entries(recipes).map(([name, r]) => [name, r.pool ? [r.pool] : []])),
  };
  const pools = {};
  let slots = 1,
    signin = 2;
  const plans = [];
  for (const name of profiles) {
    const p = overrideProfile(await load(`profiles/${name}.json`), overrides);
    let previous = p.timeline[0].target,
      arrivals = 0;
    const seconds = p.timeline.reduce((sum, s) => sum + duration(s.duration), 0);
    for (const s of p.timeline) {
      arrivals += ((previous + s.target) / 2) * duration(s.duration);
      previous = s.target;
    }
    arrivals = Math.ceil(arrivals) + p.maxVUs;
    slots = Math.max(slots, p.maxVUs + 2 * p.staffVUs);
    const counts = {};
    if (Object.hasOwn(lifecycle.profiles, name)) {
      if (p.kind !== "lifecycle" || p.maxVUs !== 1 || p.staffVUs !== 0)
        throw new Error("Lifecycle profile must use its fixed sequential executor");
      for (const flow of lifecycle.profiles[name]) {
        const pool = lifecycle.flows[flow]?.pool;
        if (!pool || pool !== flow) throw new Error("Lifecycle flow requires a matching dedicated pool");
        pools[pool] = (pools[pool] ?? 0) + 1;
        counts[flow] = 1;
      }
      arrivals = p.maxVUs + 1;
    } else if (["races", "worker-drain", "rate-limits", "resilience"].includes(name)) {
      const required = {
        races: [
          "race_order_input",
          "race_checkout",
          "race_listings",
          "race_products",
          "race_drafts",
          "race_booking",
          "race_supplier",
        ],
        "worker-drain": ["reconcile_ready", "price_sync_measured"],
        "rate-limits": ["rate_limit"],
        resilience: ["uncertain_checkout", "reconcile_ready"],
      }[name];
      for (const pool of required) pools[pool] = (pools[pool] ?? 0) + 1;
    } else {
      for (const [population, weights] of Object.entries(mix))
        for (const flow of Object.keys(weights)) {
          // Closed staff loops have a hard >=15s pacing floor in main.js.
          const total = population === "customer" ? arrivals : Math.ceil((seconds * p.staffVUs) / 15) + p.staffVUs;
          const count = name === "smoke" ? 1 : scheduledCount(weights, total, flow);
          counts[flow] = count;
          for (const pool of flowPools[flow] ?? []) pools[pool] = (pools[pool] ?? 0) + count;
        }
      signin = Math.max(signin, 2 * Math.max(counts.signin ?? 0, counts.google ?? 0));
    }
    plans.push({
      name,
      profile: p,
      seconds,
      planned_arrival_starts: Math.floor(arrivals - p.maxVUs),
      flow_budgets: counts,
    });
  }
  const workload_hash = createHash("sha256")
    .update(JSON.stringify({ mix, recipes, lifecycle, plans, measurement }))
    .digest("hex");
  return {
    version: 1,
    marker,
    profiles,
    overrides,
    measurement,
    effective_mix: mix,
    focus_flow: overrides.LT_FOCUS_FLOW ?? null,
    global_vu_slots: slots,
    signin_addresses: signin,
    pools,
    plans,
    workload_hash,
    consumption:
      "Exactly one profile per fresh fixture epoch. Never reuse consumed fixtures. Browser smoke uses separate browser fixtures and does not consume the load plan.",
  };
}
export async function verifyPlan(plan) {
  const expected = await makePlan(plan.marker, plan.profiles, plan.overrides ?? {});
  if (JSON.stringify(expected) !== JSON.stringify(plan))
    throw new Error("Fixture plan differs from current source/profile/mix");
  return expected;
}
