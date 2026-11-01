import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, dirname, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes, createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { makePlan, overrideProfile } from "../config/plan.mjs";
import { sourceHash } from "../validate/source-hash.mjs";
import { seed } from "./seed.mjs";
import { assert, pinConfig, pinnedRequest, productionHost } from "./safety.mjs";
import { privateDirectory, readPrivate, readPrivateJSON } from "../seed/private-files.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [command = "help", ...args] = process.argv.slice(2);
function flag(name, fallback = "") {
  const i = args.indexOf("--" + name);
  return i < 0 ? fallback : args[i + 1];
}
const profileName = flag("profile", "smoke");
assert(/^[a-z][a-z0-9-]{1,40}$/.test(profileName), "Invalid profile");
const json = async (path) => JSON.parse(await readFile(path, "utf8"));
const hash = (text) => createHash("sha256").update(text).digest("hex");
function privateObject(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Invalid private fixture JSON");
  }
}
function canonicalFixturePaths(config) {
  assert(
    isAbsolute(config.data_dir ?? "") && resolve(config.data_dir) === config.data_dir,
    "Canonical absolute data directory required",
  );
  privateDirectory(config.data_dir);
  for (const key of ["state_file", "catalog_file"])
    assert(
      isAbsolute(config[key] ?? "") && resolve(config[key]) === config[key] && dirname(config[key]) === config.data_dir,
      "State and catalog must be canonical files directly inside the private data directory",
    );
}
function splitCatalog(config, catalogText, catalog, plan) {
  const file = resolve(config.data_dir, "k6-catalog.json");
  const index = privateObject(readPrivate(file, 1024 * 1024));
  assert(
    index.version === 1 && index.marker === config.env_marker && index.source_catalog_sha256 === hash(catalogText),
    "Split catalog does not bind the exact source catalog bytes",
  );
  assert(index.qualification?.workload_hash === plan.workload_hash, "Split catalog workload differs from current plan");
  const names = Object.keys(plan.pools).sort();
  assert(
    JSON.stringify(Object.keys(index.pools ?? {}).sort()) === JSON.stringify(names) &&
      JSON.stringify(Object.keys(catalog.pools ?? {}).sort()) === JSON.stringify(names),
    "Split catalog pool names differ from plan",
  );
  privateDirectory(resolve(config.data_dir, "pools"));
  for (const name of names) {
    assert(/^[a-z][a-z0-9_]{0,79}$/.test(name), "Unsafe pool name");
    const entry = index.pools[name],
      expectedPath = resolve(config.data_dir, "pools", `${name}.json`);
    assert(
      entry.path === expectedPath && entry.count === plan.pools[name] && /^[a-f0-9]{64}$/.test(entry.sha256),
      "Pool manifest path/count/hash mismatch",
    );
    const text = readPrivate(expectedPath),
      pool = privateObject(text);
    assert(
      hash(text) === entry.sha256 &&
        pool.version === 1 &&
        pool.marker === config.env_marker &&
        Array.isArray(pool.items) &&
        pool.items.length === entry.count,
      "Split pool bytes or fixture binding differ from manifest",
    );
    assert(
      JSON.stringify(pool.items) === JSON.stringify(catalog.pools[name]),
      "Split pool items differ from complete catalog",
    );
  }
  return file;
}
function agedReadiness(profileName, catalog, state, plan) {
  if (!["lifecycle-aged", "lifecycle-erasure"].includes(profileName)) return;
  const pending = [];
  for (const [pool, count] of Object.entries(plan.pools)) {
    for (const fixture of catalog.pools[pool].slice(0, count)) {
      const at = Date.parse(fixture.eligible_at);
      assert(Number.isFinite(at), "Aged fixture has no recorded eligibility time");
      if (Date.now() < at) pending.push({ pool, at });
      if (pool === "lifecycle_privacy_aged") {
        assert(
          fixture.dormant === true &&
            state.identities.some(
              (identity) =>
                identity.user_id === fixture.user_id &&
                identity.email === fixture.customer &&
                identity.role === "customer" &&
                identity.fixture_only === true &&
                identity.freeze_for_privacy === true,
            ),
          "Privacy erasure requires its exact frozen synthetic subject",
        );
      }
    }
  }
  if (pending.length) {
    const next = new Date(Math.max(...pending.map((item) => item.at))).toISOString();
    throw new Error(
      `NOT_READY: aged fixtures retain their real eligibility gates until ${next}. No fixtures were consumed; preserve the namespace, refresh only permitted sessions, and retry after eligibility.`,
    );
  }
}
async function browserPrerequisites(catalog, state) {
  assert(
    catalog.browser_data && catalog.observation_data && catalog.games?.[0]?.published,
    "Dedicated browser and API observation fixtures are required",
  );
  const data = catalog.browser_data;
  for (const field of [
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
    "news_id",
    "news_slug",
    "listing_id",
    "shop_product_id",
  ])
    assert(typeof data[field] === "string" && data[field].length > 0, `Dedicated browser fixture ${field} is missing`);
  const browserEmails = new Set([
    data.review_customer,
    data.submission_customer,
    data.order_customer,
    data.conversation_customer,
    data.booster_email,
  ]);
  for (const email of browserEmails) {
    const identity = state.identities.find((item) => item.email === email);
    assert(
      identity?.fixture_only === true && !identity.freeze_for_privacy,
      "Browser requires dedicated renewable fixture identities",
    );
  }
  function distinct(value) {
    if (typeof value === "string")
      assert(!browserEmails.has(value), "Browser identity is shared with consumable load fixtures");
    else if (Array.isArray(value)) for (const item of value) distinct(item);
    else if (value && typeof value === "object") for (const item of Object.values(value)) distinct(item);
  }
  distinct(catalog.pools);
  const contract = await json(resolve(root, "config/api-observations.json"));
  for (const entry of contract.cases) {
    const references = [
      ...Object.values(entry.parameters ?? {}),
      ...Object.values(entry.query ?? {}),
      entry.email,
      ...(entry.assertions ?? []).map((item) => item.equals),
    ].filter((value) => typeof value === "string" && !value.startsWith("$"));
    for (const reference of references) {
      const value = reference
        .split(".")
        .reduce((current, key) => current?.[key], { catalog, browser: data, obs: catalog.observation_data });
      assert(value !== undefined && value !== null && value !== "", `API observation fixture is missing: ${reference}`);
    }
  }
}
if (command === "help") {
  console.log(
    "Usage: node bin/lt check | plan --profile NAME | run --config FILE --profile NAME | smoke --config FILE\nRun commands are for a future isolated environment. Read README.md first.",
  );
} else if (command === "check") {
  const result = spawnSync(process.execPath, [resolve(root, "validate/check.mjs")], { stdio: "inherit", cwd: root });
  process.exitCode = result.status ?? 1;
} else if (command === "seed") {
  await seed(resolve(flag("config")), flag("phase", "data"), flag("plan"));
} else if (command === "plan") {
  const config = flag("config") ? await json(resolve(flag("config"))) : { env_marker: "loadtest-0000000000000000-v1" };
  const plan = await makePlan(
    config.env_marker,
    [profileName],
    Object.fromEntries(
      [
        "LT_RATE_MULTIPLIER",
        "LT_DURATION_MULTIPLIER",
        "LT_MAX_VUS",
        "LT_STAFF_VUS",
        "LT_FOCUS_FLOW",
        "LT_MEDIA_SIZE",
        "LT_THINK",
      ]
        .filter((k) => process.env[k] !== undefined)
        .map((k) => [k, process.env[k]]),
    ),
  );
  if (flag("out")) await writeFile(resolve(flag("out")), JSON.stringify(plan, null, 2) + "\n", { mode: 0o600 });
  else console.log(JSON.stringify(plan, null, 2));
} else if (["run", "smoke"].includes(command)) {
  const path = flag("config");
  assert(path, "--config is required");
  let config = await pinConfig(await json(resolve(path)));
  const readonly = config.mode === "smoke-readonly";
  const selectedProfile = readonly ? "smoke-readonly" : command === "smoke" ? "smoke" : profileName;
  const overrides =
    command === "smoke"
      ? {}
      : Object.fromEntries(
          [
            "LT_RATE_MULTIPLIER",
            "LT_DURATION_MULTIPLIER",
            "LT_MAX_VUS",
            "LT_STAFF_VUS",
            "LT_FOCUS_FLOW",
            "LT_MEDIA_SIZE",
            "LT_THINK",
          ]
            .filter((k) => process.env[k] !== undefined)
            .map((k) => [k, process.env[k]]),
        );
  const profile = overrideProfile(await json(resolve(root, "config/profiles", selectedProfile + ".json")), overrides);
  const plan = readonly || command === "smoke" ? null : await makePlan(config.env_marker, [selectedProfile], overrides);
  assert(config.allowed_profiles.includes(selectedProfile), "Profile not allowed by environment");
  if (Object.keys(config.pins).some(productionHost) || Object.values(config.pins).some(productionHost)) {
    assert(
      readonly &&
        command === "smoke" &&
        process.env.LT_PRODUCTION_SMOKE === `get-head-only:${new Date().toISOString().slice(0, 10)}`,
      "Production allows only dated opt-in GET/HEAD smoke",
    );
  }
  assert(!readonly || command === "smoke", "Readonly mode uses smoke command only");
  const stubPayouts = command === "run" && ["lifecycle-finance", "lifecycle-manual"].includes(selectedProfile);
  const manualRecords = command === "run" && selectedProfile === "lifecycle-manual";
  const erasure = command === "run" && selectedProfile === "lifecycle-erasure";
  if (stubPayouts)
    assert(process.env.LT_ALLOW_STUB_PAYOUTS === "1", "Lifecycle financial writes require LT_ALLOW_STUB_PAYOUTS=1");
  if (manualRecords)
    assert(
      process.env.LT_ALLOW_ISOLATED_MANUAL_RECORDS === "1",
      "Manual synthetic records require LT_ALLOW_ISOLATED_MANUAL_RECORDS=1",
    );
  if (erasure)
    assert(process.env.LT_ALLOW_ISOLATED_ERASURE === "1", "Synthetic erasure requires LT_ALLOW_ISOLATED_ERASURE=1");
  if (command === "run" && ["lifecycle-extended", "lifecycle-suppliers"].includes(selectedProfile))
    assert(
      process.env.LT_ISOLATED_EXCLUSIVE_WORKERS === "1",
      "An exclusive isolated fixture/worker window requires LT_ISOLATED_EXCLUSIVE_WORKERS=1",
    );
  if (command === "run" && selectedProfile === "lifecycle-faults")
    assert(
      process.env.LT_ALLOW_ISOLATED_FAULTS === config.env_marker,
      "Fault recovery requires the exact isolated marker opt-in",
    );
  let poolManifestFile = "";
  if (!readonly) {
    assert(process.env.LT_ALLOW_ISOLATED_WRITES === "1", "Full isolated suites require LT_ALLOW_ISOLATED_WRITES=1");
    assert(
      process.env.LT_ALLOW_ISOLATED_PUBLICATION === "1",
      "Full coverage needs synthetic publication opt-in LT_ALLOW_ISOLATED_PUBLICATION=1",
    );
    assert(
      /^[a-zA-Z0-9_-]{32,}$/.test(process.env.LT_STUB_CONTROL_TOKEN ?? ""),
      "Run-scoped private stub control token required",
    );
    for (const portal of ["customer", "admin", "booster"]) {
      const r = await pinnedRequest(config, `${config.origins[portal]}/api/v1/auth/portals/${portal}/session`);
      assert(r.status === 200 && JSON.parse(r.body).terms_version === config.env_marker, "SUT marker mismatch");
    }
    for (const key of [
      "stub_nowpayments_control",
      "stub_nexus_control",
      "stub_fazercards_control",
      "stub_google_control",
    ]) {
      assert(config[key], `Missing ${key}`);
      const proof = await pinnedRequest(config, config[key] + "/__control/health", {
        headers: {
          Authorization: `Bearer ${process.env.LT_STUB_CONTROL_TOKEN}`,
          "X-Loadtest-Marker": config.env_marker,
        },
      });
      const identity = JSON.parse(proof.body);
      assert(
        proof.status === 200 &&
          identity.marker === config.env_marker &&
          identity.service === key.slice(5, -8) &&
          identity.isolated === true,
        "Private stub proof failed",
      );
    }
    canonicalFixturePaths(config);
    const state = readPrivateJSON(config.state_file);
    const catalogText = readPrivate(config.catalog_file),
      catalog = privateObject(catalogText);
    assert(state.marker === config.env_marker && catalog.marker === config.env_marker, "Fixture marker mismatch");
    assert(
      state.version === 1 && catalog.version === 1 && Array.isArray(state.identities),
      "Unsupported fixture schema",
    );
    assert(catalog.qualification?.complete === true, "Fixture generation did not complete all required families");
    if (command === "run" && !["lifecycle-aged", "lifecycle-erasure"].includes(selectedProfile))
      assert(
        Number.isFinite(Date.parse(catalog.created_at)) &&
          Date.now() - Date.parse(catalog.created_at) >= 0 &&
          Date.now() - Date.parse(catalog.created_at) < 24 * 3600000,
        "Fixture epoch is too old for normal quote/access lifetimes; prepare a fresh, appropriately sized epoch",
      );
    if (command === "run") {
      assert(
        catalog.qualification?.profiles?.includes(selectedProfile),
        "Fixture budget not certified for selected profile",
      );
      assert(
        catalog.qualification?.workload_hash === plan.workload_hash,
        "Fixture budget/profile/overrides do not match current workload",
      );
      for (const [pool, count] of Object.entries(plan.pools))
        assert((catalog.pools[pool]?.length ?? 0) === count, `Required pool ${pool} differs from exact plan`);
      poolManifestFile = splitCatalog(config, catalogText, catalog, plan);
      // Check the actual fixture age before asking for refreshed staff sessions.
      // Too-early attempts never consume or rewrite an isolated fixture epoch.
      agedReadiness(selectedProfile, catalog, state, plan);
    }
    assert(
      Date.parse(state.created_at) > Date.now() - 24 * 3600000 &&
        Date.parse(state.created_at) <= Date.now() + 60000 &&
        Array.isArray(state.identities) &&
        state.identities.every((i) => i.google_linked === true),
      "Fresh synthetic state with normal OIDC renewal required",
    );
    const slots = profile.maxVUs + 2 * profile.staffVUs;
    for (const role of ["admin", "booster", "owner"])
      assert(
        state.identities.filter((i) => i.role === role && !i.fixture_only).length >= slots,
        `Insufficient disjoint ${role} identities`,
      );
    assert(
      state.identities.filter((i) => i.role === "customer" && !i.fixture_only).length >= slots * 4,
      "Insufficient disjoint customer identities",
    );
    if (command === "smoke") await browserPrerequisites(catalog, state);
  }
  const runId = `lt${new Date().toISOString().slice(0, 10).replaceAll("-", "")}${randomBytes(3).toString("hex")}`;
  const results = resolve(config.results_dir ?? resolve(root, "results"), runId);
  await mkdir(results, { recursive: true, mode: 0o700 });
  config = { ...config, run_id: runId, results_dir: results };
  const privateConfig = resolve(results, "private-config.json");
  await writeFile(privateConfig, JSON.stringify(config), { mode: 0o600 });
  const digest = createHash("sha256").update(JSON.stringify(config)).digest("hex");
  const git = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" });
  await writeFile(
    resolve(results, "metadata.json"),
    JSON.stringify(
      {
        run_id: runId,
        source_revision: git.stdout?.trim(),
        source_hash: await sourceHash(),
        profile: profile.name,
        capacity_label: flag("capacity-label", config.capacity_label ?? ""),
        mode: config.mode,
        config_hash: digest,
        started_at: new Date().toISOString(),
        qualification: "runtime pending",
        workload_hash: plan?.workload_hash,
        analysis_format_version: 1,
        slo: await json(resolve(root, "config/slo.json")),
        lifecycle_flows: (await json(resolve(root, "config/lifecycle.json"))).profiles[profile.name] ?? null,
        profile_config: profile,
        measurement: plan?.measurement,
        effective_mix: plan?.effective_mix,
        focus_flow: plan?.focus_flow ?? null,
        plan: plan?.plans[0],
      },
      null,
      2,
    ),
  );
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    TMPDIR: process.env.TMPDIR,
    LANG: "C.UTF-8",
    LT_CONFIG_FILE: privateConfig,
    LT_ROOT: root,
    LT_ISOLATED_EXCLUSIVE_WORKERS: process.env.LT_ISOLATED_EXCLUSIVE_WORKERS === "1" ? "1" : "0",
    LT_ALLOW_ISOLATED_FAULTS: process.env.LT_ALLOW_ISOLATED_FAULTS === config.env_marker ? config.env_marker : "",
    LT_CA_SHA256: config.ca_sha256 ?? "",
    LT_POOL_MANIFEST_FILE: poolManifestFile,
    LT_MODE: config.mode,
    LT_PROFILE: profile.name,
    LT_PROFILE_JSON: JSON.stringify(profile),
    LT_MIX_JSON: plan ? JSON.stringify(plan.effective_mix) : "",
    LT_ALLOW_API_LANE: config.allow_api_lane ? "1" : "0",
    LT_API_PROXY_KEY: config.allow_api_lane ? (process.env.LT_API_PROXY_KEY ?? "") : "",
    LT_THINK: String(plan?.measurement.think ?? 1),
    LT_MEDIA_SIZE: plan?.measurement.media_size ?? "small",
    LT_RUN_ID: runId,
    LT_PREFLIGHT: runId + ":" + digest,
    LT_ENV_MARKER: config.env_marker ?? "",
    LT_RESULTS_DIR: results,
    LT_MEDIA_ORIGIN: readonly ? "" : config.media_origin,
    LT_PINNED_HOSTS: JSON.stringify(config.pins),
    LT_MAX_VUS: String(profile.maxVUs + profile.staffVUs * 2),
    LT_CUSTOMERS_PER_VU: "4",
    LT_PAYMENTS: "stub",
    LT_SUPPLIER: "stub",
    LT_PRODUCTION_SMOKE: process.env.LT_PRODUCTION_SMOKE ?? "",
    LT_ALLOW_ISOLATED_WRITES: readonly ? "0" : "1",
    LT_ALLOW_ISOLATED_PUBLICATION: readonly ? "0" : "1",
    LT_STUB_CONTROL_TOKEN: readonly ? "" : process.env.LT_STUB_CONTROL_TOKEN,
    LT_ALLOW_STUB_PAYOUTS: stubPayouts ? "1" : "0",
    LT_ALLOW_ISOLATED_MANUAL_RECORDS: manualRecords ? "1" : "0",
    LT_ALLOW_ISOLATED_ERASURE: erasure ? "1" : "0",
  };
  for (const [portal, value] of Object.entries(config.origins)) env["LT_ORIGIN_" + portal.toUpperCase()] = value;
  for (const key of [
    "state_file",
    "catalog_file",
    "data_dir",
    "api_origin",
    "mailpit_origin",
    "stub_nowpayments_control",
    "stub_nexus_control",
    "stub_fazercards_control",
    "stub_google_control",
    "ca_file",
  ])
    if (config[key]) env["LT_" + key.toUpperCase()] = config[key];
  env.LT_ISOLATED_HOSTS = (config.isolated_hosts ?? []).join(",");
  env.LT_EXTRA_DENY_HOSTS = (config.extra_deny_hosts ?? []).join(",");
  env.LT_EXTRA_DENY_CIDRS = (config.extra_deny_cidrs ?? []).join(",");
  if (config.ca_file) {
    env.SSL_CERT_FILE = config.ca_file;
    env.NODE_EXTRA_CA_CERTS = config.ca_file;
  }
  let executable, childArgs;
  if (command === "smoke") {
    executable = process.execPath;
    childArgs = [
      resolve(root, "node_modules/@playwright/test/cli.js"),
      "test",
      "--config",
      resolve(root, "playwright.config.mjs"),
      "--project",
      readonly ? "readonly" : "isolated",
    ];
  } else {
    const version = spawnSync("k6", ["version"], { encoding: "utf8", env });
    assert(
      version.status === 0 && /\bv2\.3\.0\b/.test(version.stdout),
      "Install pinned k6 v2.3.0; launcher never downloads tools",
    );
    executable = "k6";
    const k6Config = resolve(results, "k6-config.json");
    await writeFile(k6Config, "{}\n", { mode: 0o600, flag: "wx" });
    childArgs = [
      "run",
      "--config",
      k6Config,
      "--no-usage-report",
      // Transport errors may contain signed media URLs. Keep measured status and error codes in JSON only.
      "--log-output=none",
      "--local-ips",
      config.local_ips,
      "--out",
      `json=${resolve(results, "samples.json")}`,
      resolve(
        root,
        profile.kind === "lifecycle"
          ? "k6/lifecycle.js"
          : profileName === "races"
            ? "k6/races.js"
            : ["worker-drain", "rate-limits", "resilience"].includes(profileName)
              ? "k6/supplemental.js"
              : "k6/main.js",
      ),
    ];
  }
  // Consume only after every prerequisite, real age gate and tool-version check.
  // Browser smoke owns separate fixtures and never consumes the load epoch.
  if (command === "run")
    await writeFile(config.catalog_file + ".consumed", new Date().toISOString(), { flag: "wx", mode: 0o600 });
  const result = spawnSync(executable, childArgs, { cwd: root, env, stdio: "inherit" });
  process.exitCode = result.status ?? 1;
  await writeFile(
    resolve(results, "exit.json"),
    JSON.stringify({ exit_code: process.exitCode, ended_at: new Date().toISOString() }),
  );
  if (command === "run") {
    const report = spawnSync(process.execPath, [resolve(root, "analysis/report.mjs"), results], {
      cwd: root,
      stdio: "inherit",
    });
    if (report.status !== 0) process.exitCode = 1;
  }
} else throw new Error("Unknown command; use help");
