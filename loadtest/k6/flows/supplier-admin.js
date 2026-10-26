import { authenticated, recent, request, poll, requireValue } from "./engine.js";
import { poolMember } from "../lib/data.js";
import { nexus } from "../lib/stubs.js";
import { uuid } from "../lib/ids.js";

// Runs alone: it changes the isolated supplier catalog timing temporarily.
export function supplierAdminLifecycle() {
  const flow = "lifecycle_supplier_admin";
  const fixture = poolMember(flow, flow);
  if (__ENV.LT_ISOLATED_EXCLUSIVE_WORKERS !== "1") throw new Error("Exclusive isolated supplier window required");
  authenticated("owner");
  recent();
  const base = `/api/v1/admin/shop/suppliers/${fixture.connection}`;
  const options = { portal: "admin", name: "/api/v1/admin/shop/suppliers/{connection}" };
  const original = request(flow, "GET", "/api/v1/admin/shop/suppliers", null, {
    portal: "admin",
    name: "/api/v1/admin/shop/suppliers",
  }).items.find((item) => item.id === fixture.connection);
  requireValue(original, "configured isolated supplier exists");
  const changed = request(
    flow,
    "POST",
    base + "/markup",
    { version: original.version, markup_bps: original.markup_bps + 1 },
    { ...options, name: options.name + "/markup" },
  );
  requireValue(changed.markup_bps === original.markup_bps + 1, "supplier markup changed with exact version");
  const restored = request(
    flow,
    "POST",
    base + "/markup",
    { version: changed.version, markup_bps: original.markup_bps },
    { ...options, name: options.name + "/markup" },
  );
  requireValue(restored.markup_bps === original.markup_bps, "supplier markup restored");
  requireValue(nexus.config({ delay_ms: 30000 }).status === 200, "bounded catalog delay enabled");
  try {
    const started = request(
      flow,
      "POST",
      base + "/imports",
      { request_id: uuid() },
      { ...options, name: options.name + "/imports", expect: [202] },
    );
    const path = `/api/v1/admin/shop/supplier-imports/${started.id}`;
    const cancelled = request(
      flow,
      "POST",
      path + "/cancel",
      {},
      { portal: "admin", name: "/api/v1/admin/shop/supplier-imports/{id}/cancel" },
    );
    requireValue(cancelled.state === "cancelled", "active supplier import cancelled");
    const durable = request(flow, "GET", path, null, {
      portal: "admin",
      name: "/api/v1/admin/shop/supplier-imports/{id}",
    });
    requireValue(durable.state === "cancelled", "cancelled import remains fenced");
  } finally {
    requireValue(nexus.config({ delay_ms: 0 }).status === 200, "supplier timing restored");
  }
  const successful = request(
    flow,
    "POST",
    base + "/imports",
    { request_id: uuid() },
    { ...options, name: options.name + "/imports", expect: [202] },
  );
  const complete = poll(
    flow,
    `/api/v1/admin/shop/supplier-imports/${successful.id}`,
    (row) => row.state === "complete",
    { portal: "admin", name: "/api/v1/admin/shop/supplier-imports/{id}" },
    180,
  );
  requireValue(complete.product_count > 0 && complete.offer_count > 0, "new supplier catalog fully imported");
  return true;
}

export function contentAdminLifecycle() {
  const flow = "lifecycle_content_admin",
    fixture = poolMember(flow, flow);
  if (__ENV.LT_ISOLATED_EXCLUSIVE_WORKERS !== "1") throw new Error("Exclusive isolated content window required");
  authenticated("owner");
  recent();
  const base = `/api/v1/admin/site/${fixture.kind}`;
  const options = { portal: "admin", name: "/api/v1/admin/site/{kind}" };
  const original = request(flow, "GET", base, null, options);
  const priorHistory = request(flow, "GET", base + "/history", null, { ...options, name: options.name + "/history" });
  const saved = request(
    flow,
    "POST",
    base,
    { version: original.version, label: fixture.label, publish: false, data: fixture.data },
    options,
  );
  requireValue(
    saved.version === original.version + 1 && saved.data.activity_subject === fixture.data.activity_subject,
    "content draft saved once against current version",
  );
  const actual = request(flow, "GET", base, null, options);
  requireValue(
    actual.version === saved.version && actual.data.activity_subject === fixture.data.activity_subject,
    "content draft readback matches",
  );
  const history = request(flow, "GET", base + "/history", null, { ...options, name: options.name + "/history" });
  requireValue(
    JSON.stringify(history.releases) === JSON.stringify(priorHistory.releases),
    "draft save preserves immutable published history",
  );
  return true;
}
