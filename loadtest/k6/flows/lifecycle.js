// Destructive, one-use supplemental journeys. Each fixture has its own subject;
// these never run in the ordinary mixed traffic profile. HTTP goes through the
// same guarded client as the other journeys. Secrets remain in VU memory only.
import { sleep } from "k6";
import http from "k6/http";
import { authenticated, recent, request, poll, requireValue } from "./engine.js";
import { catalog, poolMember } from "../lib/data.js";
import { CFG } from "../lib/config.js";
import { assertIsolated } from "../lib/guard.js";
import { bootstrap, anonymous, refreshCsrf, refreshAnonymousCsrf, markFactor } from "../lib/session.js";
import { currentStep, totpAtStep } from "../lib/totp.js";
import { waitForCode } from "../lib/mailpit.js";
import { nowpayments } from "../lib/stubs.js";
import { uuid } from "../lib/ids.js";

const note = "Synthetic isolated lifecycle exercise; no real account, delivery or payment exists.";
const customerAuth = "/api/v1/auth/portals/customer";
function template(path) {
  return path
    .split("?")[0]
    .replace(/\/[a-f0-9-]{36}(?=\/|$)/gu, "/{id}")
    .replace(/\/[A-Za-z0-9_-]{26,}(?=\/|$)/gu, "/{id}");
}
function op(flow, method, path, body = null, portal = "customer", options = {}) {
  return request(flow, method, path, body, { portal, name: template(path), ...options });
}
function empty(flow, path, body = null, portal = "customer") {
  return op(flow, "POST", path, body, portal, { expect: [204], parse: false });
}
function take(name) {
  assertIsolated("Synthetic lifecycle");
  return requireValue(poolMember(name, name), "dedicated lifecycle fixture exists");
}
function owner() {
  authenticated("owner");
  recent();
}
function customer(email) {
  authenticated("customer", email);
}
function checkState(row, state) {
  requireValue(row?.state === state, "durable lifecycle state matches");
}
function emailChallenge(flow, purpose, email, accountEmail = "") {
  const since = Date.now();
  const started = op(
    flow,
    "POST",
    customerAuth + "/email/request",
    {
      purpose,
      email,
      account_email: accountEmail,
      accept_terms: true,
      terms_version: __ENV.LT_ENV_MARKER,
    },
    "customer",
    { expect: [202] },
  );
  requireValue(started.challenge_id, "email challenge is browser bound");
  const code = requireValue(waitForCode(email, since), "synthetic email code arrived in Mailpit");
  const verified = op(flow, "POST", customerAuth + "/email/verify", { challenge_id: started.challenge_id, code });
  requireValue(verified.purpose === purpose, "verified challenge purpose matches");
}

export function identityLifecycle() {
  const flow = "lifecycle_identity",
    f = take(flow);
  customer(f.customer);
  recent();
  const setup = op(flow, "POST", customerAuth + "/mfa/enroll");
  requireValue(
    setup.secret && setup.url?.startsWith("otpauth://") && setup.qr_code?.startsWith("data:image/png;base64,"),
    "enrollment supplies private authenticator setup",
  );
  const enrolled = op(flow, "POST", customerAuth + "/mfa/verify", { code: totpAtStep(setup.secret, currentStep()) });
  requireValue(
    enrolled.recovery_codes?.length === 10 && new Set(enrolled.recovery_codes).size === 10,
    "enrollment discloses ten distinct recovery codes",
  );
  requireValue(refreshCsrf(), "MFA enrollment rotates session successfully");
  markFactor();
  requireValue(op(flow, "GET", "/api/v1/me").mfa_enabled, "MFA enabled in durable account");
  op(flow, "POST", customerAuth + "/mfa/verify", { code: enrolled.recovery_codes[0] });
  requireValue(refreshCsrf(), "recovery-code verification rotates session");
  markFactor();
  const replay = op(flow, "POST", customerAuth + "/mfa/verify", { code: enrolled.recovery_codes[0] }, "customer", {
    expect: [400],
  });
  requireValue(replay.code === "invalid_verification", "used recovery code is rejected");
  const replacement = op(flow, "POST", customerAuth + "/mfa/recovery-codes");
  requireValue(
    replacement.recovery_codes?.length === 10 &&
      replacement.recovery_codes.every((v) => !enrolled.recovery_codes.includes(v)),
    "recovery replacement changes every code",
  );
  requireValue(refreshCsrf(), "recovery replacement rotates session");
  markFactor();
  const obsolete = op(flow, "POST", customerAuth + "/mfa/verify", { code: enrolled.recovery_codes[1] }, "customer", {
    expect: [400],
  });
  requireValue(obsolete.code === "invalid_verification", "replaced recovery codes are invalidated");
  empty(flow, customerAuth + "/mfa/disable");
  requireValue(bootstrap("customer")?.user === null, "MFA removal revokes current session");

  customer(f.revoked_email);
  const sessions = op(flow, "GET", "/api/v1/me/sessions").sessions;
  const current = requireValue(
    sessions.find((v) => v.current),
    "current session is listed",
  );
  empty(flow, customerAuth + "/sessions/revoke", { id: current.id, all: true });
  requireValue(bootstrap("customer")?.user === null, "self session revocation is durable");

  customer(f.unlinked_email);
  recent();
  empty(flow, "/api/v1/me/google/unlink");
  requireValue(bootstrap("customer")?.user === null, "unlink revokes sessions");
  owner();
  requireValue(
    op(flow, "GET", `/api/v1/admin/users/${f.unlinked_user}/sessions`, null, "admin").sessions.length === 0,
    "unlinked identity has no live sessions",
  );

  customer(f.changed_email);
  recent();
  const changedTo = `loadtest-change-${uuid()}@fixtures.invalid`;
  emailChallenge(flow, "email_change", changedTo);
  requireValue(bootstrap("customer")?.user === null, "email change revokes current session");
  owner();
  requireValue(
    op(flow, "GET", `/api/v1/admin/users/${f.changed_user}`, null, "admin").email === changedTo,
    "verified changed email persisted",
  );

  // Mailbox proof only queues recovery. Owner review independently approves it.
  for (const approve of [false, true]) {
    anonymous("customer");
    refreshAnonymousCsrf("customer");
    const destination = `loadtest-recovery-${uuid()}@fixtures.invalid`;
    emailChallenge(flow, "recovery", destination, f.recovery_email);
    requireValue(bootstrap("customer")?.user === null, "mailbox recovery alone grants no session");
    owner();
    const queued = requireValue(
      op(flow, "GET", "/api/v1/admin/recoveries", null, "admin").recoveries.find(
        (v) => v.user_id === f.recovery_user && v.new_email === destination,
      ),
      "recovery awaits independent review",
    );
    empty(flow, `/api/v1/admin/recoveries/${queued.id}/resolve`, { approve, case_reference: `LT_${uuid()}` }, "admin");
    const account = op(flow, "GET", `/api/v1/admin/users/${f.recovery_user}`, null, "admin");
    requireValue(
      account.email === (approve ? destination : f.recovery_email),
      "recovery decision has the correct email outcome",
    );
    requireValue(
      !op(flow, "GET", "/api/v1/admin/recoveries", null, "admin").recoveries.some((v) => v.id === queued.id),
      "resolved recovery is absent from pending queue",
    );
  }
  return true;
}

export function staffControls() {
  const flow = "lifecycle_controls",
    f = take(flow);
  owner();
  const before = op(flow, "GET", `/api/v1/admin/users/${f.staff_id}`, null, "admin");
  requireValue(before.role === "administrator" && before.mfa_enabled, "dedicated staff target completed real MFA");
  empty(flow, `/api/v1/admin/users/${f.staff_id}/sessions/revoke`, null, "admin");
  requireValue(
    op(flow, "GET", `/api/v1/admin/users/${f.staff_id}/sessions`, null, "admin").sessions.length === 0,
    "staff revocation clears all sessions",
  );
  for (const role of ["owner", "administrator"]) {
    empty(flow, `/api/v1/admin/users/${f.staff_id}/role`, { role }, "admin");
    requireValue(
      op(flow, "GET", `/api/v1/admin/users/${f.staff_id}`, null, "admin").role === role,
      "role update persisted within staff portal",
    );
  }
  for (const suspended of [true, false]) {
    empty(flow, `/api/v1/admin/users/${f.staff_id}/suspension`, { suspended }, "admin");
    requireValue(
      op(flow, "GET", `/api/v1/admin/users/${f.staff_id}`, null, "admin").suspended === suspended,
      "suspension state persisted",
    );
  }
  const audit = op(flow, "GET", `/api/v1/admin/audit?target=${f.staff_id}`, null, "admin");
  requireValue(
    audit.audits.some((v) => v.action === "role.changed") &&
      audit.audits.some((v) => v.action === "sessions.revoked_by_staff"),
    "security controls have durable audit evidence",
  );
  return true;
}

export function preferencesLifecycle() {
  const flow = "lifecycle_preferences",
    f = take(flow),
    game = catalog().games[0];
  customer(f.customer);
  empty(flow, "/api/v1/me/profile", { display_name: "Synthetic preferences", staff_alias: "", notify_updates: false });
  const profile = op(flow, "GET", "/api/v1/me");
  requireValue(
    profile.display_name === "Synthetic preferences" && profile.notify_updates === false,
    "profile preference persisted",
  );
  const inputs = [
    { kind: "game", slug: game.slug, service: "", package: "" },
    { kind: "service", slug: game.slug, service: "boost", package: "" },
    { kind: "package", slug: game.slug, service: "", package: "pack" },
    { kind: "account", slug: game.slug, service: "", package: catalog().listings[0].id },
  ];
  for (const input of inputs) {
    const saved = op(flow, "POST", "/api/v1/me/favorites", input);
    requireValue(
      op(flow, "GET", "/api/v1/me/favorites").favorites.some((v) => v.id === saved.id && v.kind === input.kind),
      "favorite kind persisted",
    );
    empty(flow, `/api/v1/me/favorites/${saved.id}/remove`);
    requireValue(
      !op(flow, "GET", "/api/v1/me/favorites").favorites.some((v) => v.id === saved.id),
      "favorite removed durably",
    );
  }
  empty(flow, `/api/v1/me/notifications/${f.notification_id}/read`);
  requireValue(
    op(flow, "GET", "/api/v1/me/notifications").notifications.some((v) => v.id === f.notification_id && v.read),
    "notification read state persisted",
  );
  return true;
}

export function reviewLifecycle() {
  const flow = "lifecycle_reviews",
    f = take(flow);
  requireValue(CFG.publication, "synthetic review publication explicitly enabled");
  customer(f.customer);
  let value = op(flow, "POST", `/api/v1/orders/${f.id}/review`, {
    request_key: uuid(),
    version: 0,
    policy_release_id: f.policy_release_id,
    rating: 5,
    body: "Synthetic isolated purchase feedback.",
    answers: {},
    accept_policy: true,
  });
  checkState(value.review, "pending");
  const reviewID = value.review.id;
  owner();
  for (const action of ["publish", "respond", "hide", "reject", "publish"]) {
    value = op(
      flow,
      "POST",
      `/api/v1/admin/reviews/${reviewID}/${action}`,
      {
        version: value.review.version,
        policy_checked: true,
        reason_code: ["hide", "reject"].includes(action) ? "off_topic" : "",
        note,
        response: action === "respond" ? "Synthetic staff response." : "",
      },
      "admin",
    );
    checkState(
      value.review,
      { publish: "published", respond: "published", hide: "hidden", reject: "rejected" }[action],
    );
    const durable = op(flow, "GET", `/api/v1/admin/reviews/${reviewID}`, null, "admin");
    requireValue(
      durable.review.version === value.review.version && durable.review.state === value.review.state,
      "review moderation persisted",
    );
    if (action === "respond")
      requireValue(durable.response === "Synthetic staff response.", "staff response persisted");
  }
  customer(f.customer);
  value = op(flow, "POST", `/api/v1/orders/${f.id}/review/withdraw`, { version: value.review.version });
  checkState(value.review, "withdrawn");
  const durable = op(flow, "GET", `/api/v1/orders/${f.id}/review`);
  checkState(durable.review.review, "withdrawn");
  const history = op(flow, "GET", `/api/v1/reviews/${reviewID}/history`);
  requireValue(history.revisions.length >= 7, "review history preserves moderation and withdrawal");
  return true;
}

function local(hours) {
  return { local: new Date(Date.now() + hours * 3600000).toISOString().slice(0, 16), zone: "UTC", occurrence: "" };
}
export function calendarLifecycle() {
  const flow = "lifecycle_calendar",
    f = take(flow);
  for (const actor of ["booster", "owner"]) {
    if (actor === "booster") authenticated("booster", f.booster);
    else owner();
    const portal = actor === "booster" ? "booster" : "admin";
    const base = actor === "booster" ? "/api/v1/booster/calendar" : `/api/v1/admin/staff/${f.booster_id}/calendar`;
    let calendar = op(flow, "GET", base, null, portal);
    const profile = op(
      flow,
      "POST",
      base,
      {
        version: calendar.profile.version,
        timezone: "UTC",
        enabled: true,
        game_tags: [catalog().games[0].slug],
        region_tags: [],
      },
      portal,
    );
    requireValue(profile.enabled && profile.timezone === "UTC", "calendar preferences persisted");
    const window = op(
      flow,
      "POST",
      base + "/windows",
      { request_key: uuid(), start: local(60), end: local(61) },
      portal,
    );
    const series = op(
      flow,
      "POST",
      base + "/window-series",
      {
        request_key: uuid(),
        windows: [
          { request_key: "", start: local(62), end: local(63) },
          { request_key: "", start: local(64), end: local(65) },
        ],
      },
      portal,
    );
    requireValue(series.windows.length === 2, "bounded calendar series created both windows");
    for (const row of [window, ...series.windows]) {
      requireValue(
        op(flow, "GET", base, null, portal).windows.some((v) => v.id === row.id && v.active),
        "calendar window is active",
      );
      empty(flow, base + `/windows/${row.id}/remove`, { version: row.version }, portal);
      requireValue(
        !op(flow, "GET", base, null, portal).windows.some((v) => v.id === row.id && v.active),
        "calendar window removed",
      );
    }
  }
  return true;
}

export function bookingLifecycle() {
  const flow = "lifecycle_booking",
    f = take(flow);
  for (const actor of ["customer", "booster", "owner"]) {
    customer(f.customer);
    const work = op(flow, "GET", `/api/v1/fulfillment/${f.id}`);
    let booking = op(flow, "POST", `/api/v1/fulfillment/${f.id}/bookings`, {
      ...f.booking_input,
      request_key: uuid(),
      work_version: work.version,
    });
    checkState(booking, "proposed");
    const confirmer = actor === "owner" ? "admin" : "booster";
    if (confirmer === "admin") owner();
    else authenticated("booster", f.booster);
    booking = op(
      flow,
      "POST",
      `/api/v1/${confirmer}/fulfillment/${f.id}/bookings/${booking.id}/confirm`,
      { version: booking.version, note },
      confirmer,
    );
    checkState(booking, "confirmed");
    let prefix = "/api/v1",
      portal = "customer";
    if (actor === "customer") customer(f.customer);
    else if (actor === "booster") {
      authenticated("booster", f.booster);
      prefix += "/booster";
      portal = "booster";
    } else {
      owner();
      prefix += "/admin";
      portal = "admin";
    }
    booking = op(
      flow,
      "POST",
      `${prefix}/fulfillment/${f.id}/bookings/${booking.id}/cancel`,
      { version: booking.version, note },
      portal,
    );
    checkState(booking, "cancelled");
    requireValue(
      op(flow, "GET", `${prefix}/fulfillment/${f.id}/bookings`, null, portal).items.some(
        (v) => v.id === booking.id && v.state === "cancelled",
      ),
      "booking cancellation persisted",
    );
  }
  return true;
}

function caseAction(flow, id, action, value, staff, outcome = "") {
  return op(
    flow,
    "POST",
    `/api/v1${staff ? "/admin" : ""}/cases/${id}/${action}`,
    { version: value.version, note, message_id: "", outcome },
    staff ? "admin" : "customer",
  );
}
export function caseLifecycle() {
  const flow = "lifecycle_cases",
    f = take(flow);
  customer(f.customer);
  let value = op(flow, "GET", `/api/v1/cases/${f.case_id}`).case;
  value = caseAction(flow, f.case_id, "reply", value, false);
  owner();
  value = caseAction(flow, f.case_id, "reply", value, true);
  value = caseAction(flow, f.case_id, "decide", value, true, "continue");
  checkState(value, "decided");
  customer(f.customer);
  value = caseAction(flow, f.case_id, "appeal", value, false);
  checkState(value, "appealed");
  owner();
  value = caseAction(flow, f.case_id, "decide", value, true, "continue");
  customer(f.customer);
  value = caseAction(flow, f.case_id, "accept", value, false);
  checkState(value, "closed");
  const history = op(flow, "GET", `/api/v1/cases/${f.case_id}`);
  requireValue(
    history.case.state === "closed" && history.case.outcome === "continue" && history.events.length >= 6,
    "case decision, appeal and closure persisted",
  );
  return true;
}

const exportSections = [
  "profile",
  "orders",
  "quotes",
  "contracts",
  "order_events",
  "submissions",
  "offers",
  "conversations",
  "forms",
  "messages",
  "receipts",
  "transfers",
  "reviews",
  "favorites",
  "alerts",
  "notifications",
  "cases",
  "bookings",
  "media",
  "case_events",
  "submission_events",
  "fulfillment",
];
export function privacyLifecycle() {
  const flow = "lifecycle_privacy",
    f = take(flow),
    policyID = catalog().privacy_policy.id;
  customer(f.customer);
  recent();
  for (const section of exportSections) {
    const exported = op(flow, "POST", "/api/v1/privacy/export", { section, after: "" });
    requireValue(
      exported.section === section &&
        exported.audit_id &&
        Array.isArray(exported.records) &&
        exported.records.length <= 100,
      "privacy export returns bounded audited section",
    );
  }
  let value = op(flow, "POST", "/api/v1/privacy/requests", { policy_id: policyID, accept: true });
  const id = value.id;
  owner();
  for (const action of ["hold", "release_hold", "review"]) {
    value = op(
      flow,
      "POST",
      `/api/v1/admin/privacy/requests/${id}`,
      { version: value.version, action, reason: note, policy_id: policyID },
      "admin",
    );
    checkState(value, { hold: "held", release_hold: "requested", review: "reviewed" }[action]);
    requireValue(value.manual_hold === (action === "hold"), "privacy manual hold state matches action");
  }
  requireValue(Date.parse(value.eligible_at) > Date.now(), "retention prevents immediate erasure");
  customer(f.customer);
  recent();
  value = op(flow, "POST", `/api/v1/privacy/requests/${id}`, {
    version: value.version,
    action: "cancel",
    reason: note,
    policy_id: policyID,
  });
  checkState(value, "cancelled");
  requireValue(
    op(flow, "GET", "/api/v1/privacy/requests").requests.some((v) => v.id === id && v.state === "cancelled"),
    "privacy cancellation persisted",
  );
  return true;
}

export function mediaLifecycle() {
  const flow = "lifecycle_media",
    f = take(flow);
  customer(f.customer);
  const protectedEvidence = op(flow, "POST", `/api/v1/media/${f.media_id}/remove`, null, "customer", { expect: [409] });
  requireValue(protectedEvidence.code === "media_conflict", "attached evidence cannot be discarded");
  requireValue(op(flow, "GET", `/api/v1/media/${f.media_id}`).state === "ready", "bound evidence remains ready");
  empty(flow, `/api/v1/media/${f.customer_discard_id}/remove`);
  op(flow, "GET", `/api/v1/media/${f.customer_discard_id}`, null, "customer", { expect: [404] });
  owner();
  empty(flow, `/api/v1/admin/media/${f.admin_discard_id}/remove`, null, "admin");
  op(flow, "GET", `/api/v1/admin/media/${f.admin_discard_id}`, null, "admin", { expect: [404] });
  return true;
}

// The real availability worker creates this link. Never derive its HMAC or
// put a signed unsubscribe token in the saved fixture catalog/results.
function availabilityMail(f) {
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    const params = {
      responseType: /** @type {"text"} */ ("text"),
      timeout: "10s",
      tags: { flow: "stub", kind: "stub", name: "mailpit:availability" },
    };
    const search = http.get(
      `${CFG.mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${f.customer}"`)}&limit=30`,
      params,
    );
    if (search.status === 200) {
      const messages = JSON.parse(String(search.body)).messages ?? [];
      for (const item of messages.filter((v) => Date.parse(v.Created) >= f.alert_since - 2000)) {
        const message = http.get(`${CFG.mailpit}/api/v1/message/${encodeURIComponent(item.ID)}`, params);
        if (message.status !== 200) continue;
        const body = String(JSON.parse(String(message.body)).Text ?? "");
        const match = /\/availability\/unsubscribe#([a-f0-9-]{36})\/(\d+)\/([a-f0-9]{64})/u.exec(body);
        if (match?.[1] === f.subscription_id) return { id: match[1], version: Number(match[2]), token: match[3] };
      }
    }
    sleep(1);
  }
  throw new Error("Real availability delivery did not reach the isolated Mailpit sink");
}
export function availabilityLifecycle() {
  const flow = "lifecycle_alerts",
    f = take(flow);
  const link = availabilityMail(f);
  anonymous("customer");
  refreshAnonymousCsrf("customer");
  requireValue(
    op(flow, "POST", "/api/v1/availability-link/inspect", link).current,
    "delivered unsubscribe link is current",
  );
  requireValue(op(flow, "POST", "/api/v1/availability-link/confirm", link).current, "delivered link revokes consent");
  requireValue(
    !op(flow, "POST", "/api/v1/availability-link/inspect", link).current,
    "consumed link is no longer current",
  );
  customer(f.customer);
  let row = requireValue(
    op(flow, "GET", "/api/v1/availability").subscriptions.find((v) => v.id === link.id),
    "subscription still has history",
  );
  checkState(row, "unsubscribed");
  row = op(flow, "POST", `/api/v1/availability/${row.id}`, {
    version: row.version,
    active: true,
    consent_version: "availability-v1",
    accept: true,
  });
  checkState(row, "active");
  owner();
  empty(flow, `/api/v1/admin/availability/${row.id}/suppress`, { version: row.version }, "admin");
  customer(f.customer);
  checkState(
    op(flow, "GET", "/api/v1/availability").subscriptions.find((v) => v.id === row.id),
    "suppressed",
  );
  return true;
}

function outgoingGuard(manual = false) {
  assertIsolated("Synthetic outgoing lifecycle");
  requireValue(
    CFG.payments === "stub" && __ENV.LT_ALLOW_STUB_PAYOUTS === "1",
    "outgoing requires explicit stub opt-in",
  );
  if (manual)
    requireValue(__ENV.LT_ALLOW_ISOLATED_MANUAL_RECORDS === "1", "synthetic manual records require separate opt-in");
}
function transferRow(flow, path, id, portal = "customer") {
  return requireValue(
    op(flow, "GET", path, null, portal).transfers.find((v) => v.id === id),
    "expected transfer is present",
  );
}
function sendSyntheticTransfer(flow, f, transfer, kind) {
  const listing =
    kind === "refunds" ? `/api/v1/orders/${f.id}/refunds` : `/api/v1/submissions/${f.submission_id}/payouts`;
  customer(f.customer);
  recent();
  transfer = op(flow, "POST", `/api/v1/${kind}/${transfer.id}/recipient`, {
    version: transfer.version,
    address: `synthetic-${uuid()}`,
    memo: "",
    accept: true,
  });
  checkState(transfer, "verified");
  owner();
  transfer = op(
    flow,
    "POST",
    `/api/v1/admin/${kind}/${transfer.id}/approve`,
    { version: transfer.version, reason: note, code: "" },
    "admin",
  );
  checkState(transfer, "approved");
  const staffListing = listing.replace("/api/v1/", "/api/v1/admin/");
  const pending = poll(
    flow,
    staffListing,
    (v) => v.transfers.some((x) => x.id === transfer.id && x.state === "awaiting_verification"),
    { portal: "admin", name: template(staffListing) },
    180,
  ).transfers.find((v) => v.id === transfer.id);
  const history = op(flow, "GET", `/api/v1/admin/${kind}/${transfer.id}/history`, null, "admin");
  const attempt = requireValue(
    history.attempts.find((v) => v.provider_id),
    "outgoing attempt is correlated with stub provider",
  );
  requireValue(
    op(
      flow,
      "POST",
      `/api/v1/admin/${kind}/${transfer.id}/verify`,
      { version: pending.version, reason: note, code: "123456" },
      "admin",
    ).queued,
    "synthetic provider verification queued",
  );
  requireValue(
    op(
      flow,
      "POST",
      "/api/v1/admin/finance/outgoing/reconcile",
      { payment_id: attempt.provider_id, reason: note },
      "admin",
    ).queued,
    "authenticated outgoing reconciliation queued",
  );
  const final = poll(
    flow,
    staffListing,
    (v) => v.transfers.some((x) => x.id === transfer.id && x.state === "confirmed"),
    { portal: "admin", name: template(staffListing) },
    180,
  ).transfers.find((v) => v.id === transfer.id);
  requireValue(
    final.amount === transfer.amount &&
      final.currency === transfer.currency &&
      final.recipient.address === transfer.recipient.address,
    "confirmed transfer preserves approved amount and recipient",
  );
  customer(f.customer);
  checkState(transferRow(flow, listing, transfer.id), "confirmed");
  const durable = op(flow, "GET", `/api/v1/${kind}/${transfer.id}/history`);
  requireValue(
    durable.events.some((v) => v.snapshot?.state === "confirmed") && durable.attempts.length === 1,
    "single provider attempt and confirmation have durable evidence",
  );
  const evidence = nowpayments.stats({ attempt_id: attempt.id });
  requireValue(
    evidence.status === 200 && evidence.json?.counters?.[`payout:${attempt.id}`] === 1,
    "stub received exactly one create for the correlated outgoing attempt",
  );
}
export function refundLifecycle() {
  outgoingGuard();
  const flow = "lifecycle_refund",
    f = take(flow);
  owner();
  const input = () => ({ request_key: uuid(), receipt_id: f.receipt_id, amount: "1", terms: note });
  let cancelled = op(flow, "POST", `/api/v1/admin/cases/${f.case_id}/refunds`, input(), "admin");
  cancelled = op(
    flow,
    "POST",
    `/api/v1/admin/refunds/${cancelled.id}/cancel`,
    { version: cancelled.version, reason: note, code: "" },
    "admin",
  );
  checkState(cancelled, "cancelled");
  const refund = op(flow, "POST", `/api/v1/admin/cases/${f.case_id}/refunds`, input(), "admin");
  const before = op(flow, "GET", `/api/v1/admin/cases/${f.case_id}`, null, "admin").case;
  caseAction(flow, f.case_id, "decide", before, true, "continue");
  sendSyntheticTransfer(flow, f, refund, "refunds");
  return true;
}
export function payoutLifecycle() {
  outgoingGuard();
  const flow = "lifecycle_payout",
    f = take(flow);
  customer(f.customer);
  sendSyntheticTransfer(
    flow,
    f,
    transferRow(flow, `/api/v1/submissions/${f.submission_id}/payouts`, f.payout_id),
    "payouts",
  );
  return true;
}
export function manualPayoutLifecycle() {
  outgoingGuard(true);
  const flow = "lifecycle_manual_payout",
    f = take(flow),
    listing = `/api/v1/submissions/${f.submission_id}/payouts`;
  customer(f.customer);
  recent();
  let transfer = transferRow(flow, listing, f.payout_id);
  transfer = op(flow, "POST", `/api/v1/payouts/${f.payout_id}/recipient`, {
    version: transfer.version,
    address: `synthetic-${uuid()}`,
    memo: "",
    accept: true,
  });
  owner();
  const ready = transferRow(flow, listing.replace("/api/v1/", "/api/v1/admin/"), f.payout_id, "admin");
  requireValue(ready.manual_recording?.available, "manual recording is eligible and automatic outgoing is disabled");
  requireValue(ready.network === "trx", "manual fixture uses its actual agreed Tron route");
  sleep(0.05);
  const body = {
    request_key: uuid(),
    version: transfer.version,
    amount: transfer.amount,
    currency: transfer.currency,
    network: transfer.network,
    recipient: transfer.recipient,
    transaction_hash: (uuid() + uuid()).replace(/-/gu, ""),
    completed_at: new Date().toISOString(),
    reason: note,
    confirm: true,
  };
  const before = nowpayments.stats();
  requireValue(before.status === 200, "stub counters readable before manual record");
  transfer = op(flow, "POST", `/api/v1/admin/payouts/${f.payout_id}/manual`, body, "admin");
  checkState(transfer, "confirmed");
  requireValue(
    transfer.manual_receipt?.transaction_hash === body.transaction_hash,
    "manual evidence persisted exactly",
  );
  const replay = op(flow, "POST", `/api/v1/admin/payouts/${f.payout_id}/manual`, body, "admin");
  requireValue(
    replay.manual_receipt.id === transfer.manual_receipt.id,
    "manual request replay creates no duplicate receipt",
  );
  const history = op(flow, "GET", `/api/v1/admin/payouts/${f.payout_id}/history`, null, "admin");
  requireValue(history.attempts.length === 0, "manual evidence creates no provider attempt");
  const after = nowpayments.stats();
  requireValue(
    after.status === 200 &&
      (after.json?.counters?.["POST /v1/payout"] ?? 0) === (before.json?.counters?.["POST /v1/payout"] ?? 0),
    "manual record sends no provider payout request",
  );
  customer(f.customer);
  checkState(transferRow(flow, listing, f.payout_id), "confirmed");
  return true;
}

function matured(f, label) {
  requireValue(f.eligible_at && Number.isFinite(Date.parse(f.eligible_at)), "recorded real eligibility time exists");
  if (Date.now() < Date.parse(f.eligible_at))
    throw new Error(
      `${label} fixture is not yet eligible; preserve the isolated namespace and return after its actual eligibility time`,
    );
}
export function bookingHistoryLifecycle() {
  const flow = "lifecycle_booking_aged",
    f = take(flow);
  matured(f, "Booking history");
  for (const item of f.bookings) {
    const portal = item.actor === "owner" ? "admin" : "booster";
    if (item.actor === "owner") owner();
    else authenticated("booster", item.booster);
    const base = `/api/v1/${portal}/fulfillment/${item.id}/bookings`;
    const existing = requireValue(
      op(flow, "GET", base, null, portal).items.find((v) => v.id === item.booking_id),
      "aged booking still exists",
    );
    checkState(existing, "confirmed");
    const result = op(
      flow,
      "POST",
      `${base}/${item.booking_id}/${item.action}`,
      { version: existing.version, note },
      portal,
    );
    const expected = item.action === "attended" ? "completed" : "no_show";
    checkState(result, expected);
    checkState(
      op(flow, "GET", base, null, portal).items.find((v) => v.id === item.booking_id),
      expected,
    );
  }
  return true;
}
export function caseFinalizationLifecycle() {
  const flow = "lifecycle_case_aged",
    f = take(flow);
  matured(f, "Case finalization");
  owner();
  const before = op(flow, "GET", `/api/v1/admin/cases/${f.case_id}`, null, "admin").case;
  checkState(before, "decided");
  checkState(caseAction(flow, f.case_id, "finalize", before, true), "closed");
  checkState(op(flow, "GET", `/api/v1/admin/cases/${f.case_id}`, null, "admin").case, "closed");
  return true;
}
export function privacyErasureLifecycle() {
  assertIsolated("Synthetic privacy erasure");
  requireValue(__ENV.LT_ALLOW_ISOLATED_ERASURE === "1", "erasure requires separate explicit opt-in");
  const flow = "lifecycle_privacy_aged",
    f = take(flow);
  matured(f, "Privacy erasure");
  requireValue(f.dormant === true, "privacy subject remained dormant");
  // Only the owner signs in here. Subject sign-in would reset audit retention.
  owner();
  let value = requireValue(
    op(flow, "GET", "/api/v1/admin/privacy/requests", null, "admin").requests.find(
      (v) => v.id === f.request_id && v.user_id === f.user_id,
    ),
    "exact dormant synthetic subject exists",
  );
  const body = (action) => ({ version: value.version, action, reason: note, policy_id: catalog().privacy_policy.id });
  value = op(flow, "POST", `/api/v1/admin/privacy/requests/${f.request_id}`, body("review"), "admin");
  checkState(value, "reviewed");
  matured(value, "Fresh privacy retention review");
  value = op(flow, "POST", `/api/v1/admin/privacy/requests/${f.request_id}`, body("erase"), "admin");
  checkState(value, "erased_pending_files");
  // This fixture deliberately has no media or business obligations to purge.
  value = op(flow, "POST", `/api/v1/admin/privacy/requests/${f.request_id}`, body("finalize"), "admin");
  checkState(value, "completed");
  requireValue(
    op(flow, "GET", `/api/v1/admin/users/${f.user_id}`, null, "admin").deleted,
    "subject is durably anonymized",
  );
  requireValue(
    op(flow, "GET", `/api/v1/admin/users/${f.user_id}/sessions`, null, "admin").sessions.length === 0,
    "erased subject has no live sessions",
  );
  return true;
}

export const lifecycleFlows = {
  lifecycle_identity: identityLifecycle,
  lifecycle_controls: staffControls,
  lifecycle_preferences: preferencesLifecycle,
  lifecycle_reviews: reviewLifecycle,
  lifecycle_calendar: calendarLifecycle,
  lifecycle_booking: bookingLifecycle,
  lifecycle_cases: caseLifecycle,
  lifecycle_privacy: privacyLifecycle,
  lifecycle_media: mediaLifecycle,
  lifecycle_alerts: availabilityLifecycle,
  lifecycle_refund: refundLifecycle,
  lifecycle_payout: payoutLifecycle,
  lifecycle_manual_payout: manualPayoutLifecycle,
  lifecycle_booking_aged: bookingHistoryLifecycle,
  lifecycle_case_aged: caseFinalizationLifecycle,
  lifecycle_privacy_aged: privacyErasureLifecycle,
};
