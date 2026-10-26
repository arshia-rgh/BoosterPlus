// Explicit one-use supplemental business flows; never part of mixed traffic.
// Protected responses are compared in memory and never exported.
import encoding from "k6/encoding";
import { authenticated, recent, request, requireValue } from "./engine.js";
import { poolMember } from "../lib/data.js";
import { CFG } from "../lib/config.js";
import { assertIsolated } from "../lib/guard.js";
import { uuid } from "../lib/ids.js";

const note = "Synthetic isolated lifecycle evidence; no real delivery or account exists.";
const formSecret = "Synthetic protected form value; no real credentials.";
function op(flow, method, path, body = null, portal = "customer", options = {}) {
  return request(flow, method, path, body, {
    portal,
    name: path.split("?")[0].replace(/\/[a-f0-9-]{36}(?=\/|$)/gu, "/{id}"),
    ...options,
  });
}
function take(flow) {
  assertIsolated("Extended synthetic lifecycle");
  if (__ENV.LT_ALLOW_ISOLATED_WRITES !== "1") throw new Error("Explicit isolated writes required");
  return requireValue(poolMember(flow, flow), "dedicated extended fixture exists");
}
function actor(role, email) {
  authenticated(role, email);
  recent();
}
function admin(f) {
  actor("owner", f.operator);
}
function secretEquals(value, expected) {
  requireValue(
    typeof value === "string" && encoding.b64decode(value, "std", "s") === expected,
    "protected synthetic value matches without disclosure",
  );
}
function workInput(work, extra = {}) {
  return {
    version: work.version,
    order_version: work.order_version,
    note,
    progress: 0,
    estimated_start: null,
    estimated_finish: null,
    ...extra,
  };
}

export function extendedFulfillment() {
  const flow = "extended_fulfillment",
    f = take(flow),
    base = "/api/v1/admin/fulfillment/" + f.id;
  admin(f);
  let work = op(flow, "GET", base, null, "admin");
  const shared = op(flow, "POST", base + "/conversation", { version: work.version }, "admin");
  requireValue(shared.kind === "fulfillment" && shared.booster_shared, "coordination scope is explicitly shared");
  for (const enabled of [false, true]) {
    admin(f);
    const view = op(flow, "GET", "/api/v1/admin/conversations/" + shared.id, null, "admin");
    const saved = op(
      flow,
      "POST",
      "/api/v1/admin/conversations/" + shared.id + "/sharing",
      {
        version: view.version,
        state: "",
        assigned_to: "",
        order_id: "",
        booster_shared: enabled,
      },
      "admin",
    );
    requireValue(saved.booster_shared === enabled, "sharing choice persists");
    actor("booster", f.booster);
    const visible = op(flow, "GET", "/api/v1/conversations/" + shared.id, null, "booster", {
      expect: enabled ? [200] : [403],
    });
    requireValue(
      enabled ? visible.id === shared.id : visible.code === "forbidden",
      "booster access follows current sharing",
    );
  }
  admin(f);
  work = op(flow, "GET", base, null, "admin");
  const forecast = op(flow, "POST", base + "/forecast/preview", {}, "admin");
  requireValue(
    forecast.status === "ready" && forecast.forecast && forecast.basis,
    "unstarted dedicated work has a current forecast",
  );
  work = op(
    flow,
    "POST",
    base + "/forecast/apply",
    {
      version: work.version,
      order_version: work.order_version,
      calculated_at: forecast.forecast.calculated_at,
      basis: forecast.basis,
      note,
    },
    "admin",
  );
  requireValue(work.forecast && work.estimated_finish, "reviewed forecast persists");
  secretEquals(
    op(flow, "POST", base + "/secret/reveal", {}, "admin").value,
    "Synthetic credentials not associated with any game",
  );
  actor("booster", f.booster);
  secretEquals(
    op(flow, "POST", "/api/v1/booster/fulfillment/" + f.id + "/secret/reveal", {}, "booster").value,
    "Synthetic credentials not associated with any game",
  );
  admin(f);
  for (const action of ["start", "hold", "resume", "progress", "submit_completion", "return_completion"]) {
    work = op(
      flow,
      "POST",
      base + "/" + action,
      workInput(work, action === "progress" ? { progress: 40 } : {}),
      "admin",
    );
    requireValue(work.state === (action === "hold" ? "on_hold" : "in_progress"), "execution state transition persists");
    if (action === "progress") requireValue(work.progress === 40, "actual progress persists");
    if (action === "submit_completion" || action === "return_completion")
      requireValue(work.completion_pending === (action === "submit_completion"), "completion review state persists");
  }
  const start = new Date(Date.now() + 3600000).toISOString(),
    finish = new Date(Date.now() + 7200000).toISOString();
  work = op(
    flow,
    "POST",
    base + "/estimate",
    workInput(work, { estimated_start: start, estimated_finish: finish }),
    "admin",
  );
  requireValue(
    Date.parse(work.estimated_start) === Date.parse(start) && Date.parse(work.estimated_finish) === Date.parse(finish),
    "manual operational estimate persists",
  );
  actor("customer", f.customer);
  const secretPath = "/api/v1/fulfillment/" + f.id + "/secret";
  const metadata = op(flow, "GET", secretPath);
  op(flow, "POST", secretPath + "/revoke", { version: metadata.version }, "customer", { expect: [204], parse: false });
  requireValue(op(flow, "GET", secretPath).state === "deleted", "customer revoked protected game access");
  return true;
}

export function extendedSubmissions() {
  const flow = "extended_submissions",
    f = take(flow);
  actor("customer", f.customer);
  let record = op(flow, "GET", "/api/v1/submissions/" + f.withdraw_id);
  record = op(flow, "POST", "/api/v1/submissions/" + f.withdraw_id + "/withdraw", {
    version: record.submission.version,
    note,
  });
  requireValue(record.submission.state === "withdrawn", "unaccepted submission withdrawn");
  admin(f);
  record = op(flow, "GET", "/api/v1/admin/submissions/" + f.review_id, null, "admin");
  record = op(
    flow,
    "POST",
    "/api/v1/admin/submissions/" + f.review_id + "/clarify",
    { version: record.submission.version, note },
    "admin",
  );
  requireValue(record.submission.state === "needs_information", "clarification request persists");
  actor("customer", f.customer);
  record = op(flow, "GET", "/api/v1/submissions/" + f.review_id);
  record = op(flow, "POST", "/api/v1/submissions/" + f.review_id + "/submit", {
    version: record.submission.version,
    note,
  });
  requireValue(record.submission.state === "submitted", "clarified submission can be resubmitted");
  admin(f);
  record = op(
    flow,
    "POST",
    "/api/v1/admin/submissions/" + f.review_id + "/reject",
    { version: record.submission.version, note },
    "admin",
  );
  requireValue(record.submission.state === "rejected", "staff rejection persists");
  secretEquals(
    op(flow, "POST", "/api/v1/admin/seller-offers/" + f.offer_id + "/secret/reveal", {}, "admin").value,
    "Synthetic extended seller access; not a real account",
  );
  return true;
}

export function extendedManualShop() {
  const flow = "extended_manual_shop",
    f = take(flow),
    base = "/api/v1/admin/orders/" + f.id + "/shop";
  actor("customer", f.customer);
  requireValue(
    op(flow, "POST", "/api/v1/orders/" + f.id + "/shop/recipient", {}).values.player_id === "synthetic-player",
    "customer can access own protected recipient",
  );
  actor("admin", f.claimant);
  let delivery = op(flow, "GET", base, null, "admin");
  const input = (proof = "") => ({
    version: delivery.version,
    order_version: delivery.order_version,
    note,
    proof_message_id: proof,
  });
  delivery = op(flow, "POST", base + "/claim", input(), "admin");
  requireValue(delivery.assigned_id === f.claimant_id && delivery.state === "processing", "paid manual work claimed");
  admin(f);
  const operator = authenticated("owner", f.operator);
  delivery = op(flow, "POST", base + "/take_over", input(), "admin");
  requireValue(delivery.assigned_id === operator.user_id, "owner takeover changes assignee");
  requireValue(
    op(flow, "POST", base + "/recipient", {}, "admin").values.player_id === "synthetic-player",
    "current owner reads recipient after takeover",
  );
  for (const action of ["hold", "resume"]) {
    delivery = op(flow, "POST", base + "/" + action, input(), "admin");
    requireValue(delivery.state === (action === "hold" ? "held" : "processing"), "manual work state persists");
  }
  const proof = op(
    flow,
    "POST",
    "/api/v1/admin/conversations/" + f.conversation_id + "/messages",
    { request_key: uuid(), body: note, visibility: "public", purpose: "proof", attachments: [f.proof_media_id] },
    "admin",
  );
  requireValue(proof.id && proof.purpose === "proof", "scanned assigned-staff proof is published");
  // Publishing proof may advance the order version. Use current versions.
  delivery = op(flow, "GET", base, null, "admin");
  for (const action of ["submit", "return", "submit", "approve"]) {
    delivery = op(flow, "POST", base + "/" + action, input(action === "submit" ? proof.id : ""), "admin");
    requireValue(
      delivery.state === { submit: "submitted", return: "processing", approve: "completed" }[action],
      "reviewed delivery transition persists",
    );
  }
  actor("customer", f.customer);
  const result = op(flow, "GET", "/api/v1/orders/" + f.id + "/shop");
  requireValue(
    result.order_state === "completed" && result.proof_message_id === proof.id,
    "customer sees completed proof-backed delivery",
  );
  return true;
}

export function extendedSupplierAccess() {
  const flow = "extended_supplier_access",
    f = take(flow);
  if (CFG.supplier !== "stub" || CFG.payments !== "stub") throw new Error("Isolated supplier/payment stubs required");
  actor("customer", f.customer);
  const before = op(flow, "GET", "/api/v1/orders/" + f.completed_id + "/shop");
  requireValue(
    before.supplier?.codes_available && before.supplier?.state === "completed",
    "verified supplier delivery exposes code action",
  );
  const revealed = op(flow, "POST", "/api/v1/orders/" + f.completed_id + "/shop/codes", {});
  requireValue(
    revealed.keys?.length === 1 && revealed.keys[0].code.startsWith("SYNTHETIC-NOT-REDEEMABLE-"),
    "only synthetic delivered code is revealed",
  );
  const action = op(flow, "POST", "/api/v1/orders/" + f.pending_id + "/shop/action", {});
  requireValue(
    action.kind === "none" && action.url === "" && action.profile_url === "",
    "pending ID delivery returns authoritative no-customer-action result",
  );
  requireValue(
    op(flow, "GET", "/api/v1/orders/" + f.pending_id + "/shop").supplier?.state === "pending",
    "viewing pending action does not resend or complete the purchase",
  );
  return true;
}

export function extendedChatForms() {
  const flow = "extended_chat_forms",
    f = take(flow),
    path = "/api/v1/conversations/" + f.conversation_id + "/forms/" + f.form_id;
  actor("customer", f.customer);
  let form = op(flow, "GET", path);
  form = op(flow, "POST", path + "/reply", {
    version: form.version,
    request_key: uuid(),
    answers: { fixture_secret: formSecret },
  });
  requireValue(
    form.state === "answered" && form.has_secure && !Object.hasOwn(form.answers, "fixture_secret"),
    "secure answer is absent from ordinary form projection",
  );
  const reveal = (portal, route) => {
    const value = op(flow, "POST", route + "/reveal", {}, portal).value;
    requireValue(
      JSON.parse(encoding.b64decode(value, "std", "s")).fixture_secret === formSecret,
      "protected form reveals only the synthetic answer",
    );
  };
  reveal("customer", path);
  admin(f);
  const staffPath = "/api/v1/admin/conversations/" + f.conversation_id + "/forms/" + f.form_id;
  reveal("admin", staffPath);
  form = op(flow, "GET", staffPath, null, "admin");
  form = op(flow, "POST", staffPath + "/cancel", { version: form.version }, "admin");
  requireValue(form.state === "cancelled" && !form.can_reveal, "cancel clears protected form access");
  actor("customer", f.customer);
  requireValue(op(flow, "GET", path).state === "cancelled", "customer sees durable cancellation");
  op(flow, "POST", path + "/reveal", {}, "customer", { expect: [409] });
  return true;
}

export function extendedAdminCase() {
  const flow = "extended_admin_case",
    f = take(flow);
  admin(f);
  const opened = op(
    flow,
    "POST",
    "/api/v1/admin/orders/" + f.id + "/cases",
    { request_key: uuid(), kind: "cancellation", note, message_id: "" },
    "admin",
  );
  requireValue(opened.id && opened.order_id === f.id && opened.state === "open", "staff opened actual service case");
  const history = op(flow, "GET", "/api/v1/admin/orders/" + f.id + "/cases", null, "admin");
  requireValue(
    history.cases.some((row) => row.id === opened.id),
    "staff case is durable in order history",
  );
  actor("customer", f.customer);
  requireValue(op(flow, "GET", "/api/v1/orders/" + f.id).order.state === "on_hold", "case holds active customer work");
  const visible = op(flow, "GET", "/api/v1/cases/" + opened.id);
  requireValue(visible.case.id === opened.id && visible.events.length > 0, "customer sees actual staff-opened case");
  return true;
}
