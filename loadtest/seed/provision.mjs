/** Run only later, against the dedicated isolated deployment. See seed/README.
 * Every API mutation is ordinary authenticated application behavior. The initial
 * owner is prepared/promoted with the existing trusted application CLI.
 */
import fs from "node:fs";
import path from "node:path";
import { isIP } from "node:net";
import { createHash } from "node:crypto";
import { settings, Portal, verifyStubs, writePrivate } from "./client.mjs";
import { Fixtures } from "./fixtures.mjs";
import { lifecycleIdentityBudget } from "./lifecycle-fixtures.mjs";
import { extendedIdentityBudget } from "./extended-fixtures.mjs";
import { generateImages } from "./gen-images.mjs";
import { exportK6Catalog } from "./export-k6-catalog.mjs";
import { verifyPlan } from "../config/plan.mjs";
import { privateDirectory, readPrivateJSON } from "./private-files.mjs";

const phase = process.argv[2];
if (!["owner", "data", "refresh"].includes(phase))
  throw new Error("usage: guarded seed/provision.mjs owner|data|refresh");
const cfg = settings();
await verifyStubs(cfg);
const directory = process.env.LT_DATA_DIR;
if (!path.isAbsolute(directory ?? "")) throw new Error("absolute private LT_DATA_DIR required");
privateDirectory(directory);
const ownership = readPrivateJSON(path.join(directory, "owner.json"));
if (
  ownership.kind !== "playora-loadtest" ||
  ownership.marker !== cfg.marker ||
  fs.lstatSync(directory).isSymbolicLink()
)
  throw new Error("fixture directory ownership mismatch");
const ownerFile = path.join(directory, "owner-identity.json");
const stateFile = process.env.LT_STATE_FILE,
  catalogFile = process.env.LT_CATALOG_FILE;
for (const file of [ownerFile, stateFile, catalogFile])
  if (!path.isAbsolute(file ?? "") || !path.resolve(file).startsWith(path.resolve(directory) + path.sep))
    throw new Error("secret state/catalog must be within marked data directory");
const stem = cfg.runId;
let sequence = phase === "owner" ? 0 : 1;
function sourceIP(index) {
  const match = /^(198\.(?:18|19)\.\d{1,3}\.\d{1,3})-(198\.(?:18|19)\.\d{1,3}\.\d{1,3})$/.exec(cfg.localIPs ?? "");
  if (!match || !isIP(match[1]) || !isIP(match[2]))
    throw new Error("local_ips must declare provisioned 198.18/15 source-IP aliases for normal auth limits");
  const number = (ip) => ip.split(".").reduce((v, n) => v * 256 + Number(n), 0);
  const first = number(match[1]),
    last = number(match[2]);
  const value = first + index;
  if (value > last) throw new Error("source-IP alias budget exhausted; extend isolated alias range before seeding");
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 255).join(".");
}
function identity(role, slot, fixture = false) {
  const seq = sequence++;
  return {
    email: `loadtest-${stem}-${role}-${seq}@fixtures.invalid`,
    role,
    portal: role === "customer" ? "customer" : role === "booster" ? "booster" : "admin",
    kind: "buyer",
    global_vu: slot,
    fixture_only: fixture,
    client_ip: sourceIP(seq),
    last_step: -1,
  };
}
if (phase === "owner") {
  if (fs.existsSync(ownerFile)) throw new Error("owner identity already exists; use data/refresh, never enroll again");
  const owner = new Portal(cfg, {
    ...identity("owner", 0, true),
    email: process.env.LT_SEED_OWNER_EMAIL || `loadtest-owner-${cfg.marker.slice(9, 25)}@fixtures.invalid`,
  });
  await owner.email();
  await owner.mfa(true);
  await owner.google("link");
  writePrivate(ownerFile, owner.snapshot());
  process.stdout.write(
    `Owner factors enrolled. Run the existing isolated SUT identity bootstrap-owner command with user ${owner.identity.user_id}, then invoke seed data.\n`,
  );
} else {
  const savedOwner = readPrivateJSON(ownerFile);
  const owner = new Portal(cfg, savedOwner);
  await owner.google("login");
  await owner.mfa();
  if (owner.session.user.role !== "owner")
    throw new Error("existing application CLI bootstrap-owner has not completed");
  const portals = [];
  if (phase === "refresh") {
    const state = readPrivateJSON(stateFile);
    if (state.marker !== cfg.marker || state.version !== 1) throw new Error("fixture state marker mismatch");
    for (const item of state.identities) {
      const portal = new Portal(cfg, item);
      if (item.freeze_for_privacy) {
        portals.push(portal);
        continue;
      }
      await portal.google("login");
      if (item.role !== "customer") await portal.mfa();
      portals.push(portal);
    }
    state.identities = portals.map((p) => p.snapshot());
    state.created_at = new Date().toISOString();
    state.expires_at = new Date(
      portals.reduce((earliest, p) => Math.min(earliest, p.identity.session_expires_at), Infinity) - 60000,
    ).toISOString();
    writePrivate(stateFile, state);
    writePrivate(ownerFile, owner.snapshot());
    process.stdout.write(
      "Synthetic sessions refreshed through normal Google sign-in and MFA. Fixture records were preserved.\n",
    );
  } else {
    if (fs.existsSync(stateFile) || fs.existsSync(catalogFile))
      throw new Error("data already exists; use a new marked namespace for each destructive test epoch");
    const planFile = process.env.LT_SEED_PLAN;
    if (!path.isAbsolute(planFile ?? ""))
      throw new Error("LT_SEED_PLAN must identify the reviewed exact profile fixture budget JSON");
    const plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
    await verifyPlan(plan);
    if (
      plan.marker !== cfg.marker ||
      !Number.isInteger(plan.global_vu_slots) ||
      plan.global_vu_slots < 1 ||
      plan.global_vu_slots > 20000 ||
      !Array.isArray(plan.profiles) ||
      !plan.profiles.length ||
      !plan.pools ||
      typeof plan.pools !== "object"
    )
      throw new Error("invalid profile fixture plan");
    const counts = Object.values(plan.pools);
    if (counts.some((v) => !Number.isInteger(v) || v < 0 || v > 1000000))
      throw new Error("invalid per-pool fixture budget");
    if (!Number.isInteger(plan.signin_addresses) || plan.signin_addresses < 1 || plan.signin_addresses > 10000000)
      throw new Error("explicit sign-in address budget required");
    const catalog = {
      version: 1,
      marker: cfg.marker,
      run_id: cfg.runId,
      created_at: new Date().toISOString(),
      games: [],
      products: [],
      listings: [],
      news: [],
      artwork: [],
      conversations: [],
      pools: {},
      qualification: { complete: false, profiles: [] },
    };
    const workPools = new Set([
      "paid_unassigned",
      "assigned",
      "in_progress",
      "bookable",
      "completed",
      "case_eligible",
      "open_case",
      "refund_recipient_pending",
    ]);
    const fixtureIdentities = Object.entries(plan.pools).reduce(
      (sum, [name, count]) =>
        sum +
        count *
          (["lifecycle_supplier_admin", "lifecycle_content_admin", "lifecycle_faults"].includes(name)
            ? 1
            : name.startsWith("lifecycle_")
              ? 1 + lifecycleIdentityBudget(name)
              : name.startsWith("extended_")
                ? 1 + extendedIdentityBudget(name)
                : name === "race_booking"
                  ? 9
                  : ["race_listings", "race_products"].includes(name)
                    ? 8
                    : workPools.has(name)
                      ? 2
                      : 1),
      0,
    );
    sourceIP(7 * plan.global_vu_slots + fixtureIdentities + 4); // Refuse an insufficient alias inventory before foundation writes.
    const fixtures = new Fixtures(cfg, owner, catalog, plan);
    await fixtures.foundations();
    cfg.allowBootstrap = false;
    await owner.refresh();
    const create = async (role, slot, fixtureOnly = false) => {
      const item = identity(role, slot, fixtureOnly),
        portal = new Portal(cfg, item);
      if (role !== "customer") {
        await owner.recent();
        await owner.call("POST", "/api/v1/admin/staff/invitations", {
          email: item.email,
          portal: item.portal,
          role: role === "booster" ? "booster" : "administrator",
          display_name: "Synthetic load-test staff",
        });
      }
      await portal.email();
      if (role !== "customer") await portal.mfa(true);
      await portal.google("link");
      if (role === "owner") {
        await owner.call("POST", `/api/v1/admin/users/${portal.identity.user_id}/role`, { role: "owner" });
        portal.identity.needs_owner_login = true;
      }
      if (role === "booster")
        await portal.call("POST", "/api/v1/me/profile", {
          display_name: "Synthetic booster",
          staff_alias: "Synthetic booster",
          notify_updates: false,
        });
      portals.push(portal);
      return portal;
    };
    for (let slot = 1; slot <= plan.global_vu_slots; slot++) {
      for (let n = 0; n < 4; n++) {
        const p = await create("customer", slot);
        p.identity.kind = n % 2 ? "seller" : "buyer";
      }
      for (const role of ["admin", "booster", "owner"]) await create(role, slot);
    }
    // Complete promoted owners together, avoiding reuse of the enrollment TOTP
    // step immediately after role changes revoke their first session.
    for (const portal of portals.filter((p) => p.identity.needs_owner_login)) {
      await portal.google("login");
      await portal.mfa();
      delete portal.identity.needs_owner_login;
    }
    const operators = portals.filter((p) => p.identity.role === "owner");
    let operatorIndex = 0;
    // Every consumed fixture owns a distinct customer/session. Critical work
    // fixtures own a distinct booster too; shared-MFA/session contention is not
    // accidentally introduced by an allocation modulo.
    for (const [name, count] of Object.entries(plan.pools)) {
      catalog.pools[name] = [];
      for (let n = 0; n < count; n++) {
        fixtures.owner = operators[operatorIndex++ % operators.length];
        await fixtures.owner.recent();
        const customer = await create("customer", 0, true);
        const booster = [
          "paid_unassigned",
          "assigned",
          "in_progress",
          "bookable",
          "completed",
          "case_eligible",
          "open_case",
          "refund_recipient_pending",
          "race_booking",
        ].includes(name)
          ? await create("booster", 0, true)
          : null;
        let fixture;
        if (name === "race_booking") {
          const candidates = [];
          let shared;
          for (let x = 0; x < 8; x++) {
            const buyer = x === 0 ? customer : await create("customer", 0, true);
            const item = await fixtures.order(buyer, booster, "bookable", shared);
            shared ??= item;
            candidates.push({
              customer: buyer.identity.email,
              fulfillment_id: item.fulfillment_id,
              body: item.booking_input,
            });
          }
          fixture = { booster: booster.identity.email, candidates };
        } else
          fixture = await fixtures.pool(name, customer, booster, (role, slot = 0, fixtureOnly = true) =>
            create(role, slot, fixtureOnly),
          );
        if (["race_listings", "race_products"].includes(name)) {
          fixture.buyers = [customer.identity.email];
          for (let x = 1; x < 8; x++) fixture.buyers.push((await create("customer", 0, true)).identity.email);
        }
        catalog.pools[name].push({ ...fixture, lease_index: n, consumable: true });
      }
    }
    fixtures.owner = owner;
    await fixtures.browserFixtures(
      await create("customer", 0, true),
      await create("customer", 0, true),
      await create("booster", 0, true),
    );
    // Provisioning can be long. Renew real staff sessions after data creation;
    // fixture-only staff must still sign in normally when idle during a soak.
    for (const portal of portals.filter((p) => p.identity.role !== "customer")) {
      await portal.google("login");
      await portal.mfa();
    }
    const now = Date.now();
    const earliest = portals.reduce((earliest, p) => Math.min(earliest, p.identity.session_expires_at), Infinity);
    if (!Number.isFinite(earliest) || earliest <= now)
      throw new Error("Fixture sessions expired during preparation; refresh sessions before qualification");
    const state = {
      version: 1,
      marker: cfg.marker,
      run_id: cfg.runId,
      created_at: new Date(now).toISOString(),
      expires_at: new Date(earliest - 60000).toISOString(),
      staff_absolute_lifetime_hours: 12,
      identities: portals.map((p) => p.snapshot()),
      signin_pool: Array.from(
        { length: plan.signin_addresses },
        (_, i) => `loadtest-${stem}-signin-${i}@fixtures.invalid`,
      ),
    };
    catalog.qualification = {
      complete: true,
      profiles: plan.profiles,
      workload_hash: plan.workload_hash,
      plan_sha256: createHash("sha256").update(fs.readFileSync(planFile)).digest("hex"),
      pools: Object.fromEntries(Object.entries(catalog.pools).map(([name, items]) => [name, items.length])),
      runtime_qualification: "pending",
      source: "normal authenticated APIs with isolated providers; no measured load executed",
    };
    generateImages(directory);
    writePrivate(stateFile, state);
    exportK6Catalog(directory, catalogFile, catalog, plan);
    writePrivate(ownerFile, owner.snapshot());
    process.stdout.write(
      "Synthetic data preparation completed. Run only after reviewing the private capacity manifest and future environment qualification.\n",
    );
  }
}
