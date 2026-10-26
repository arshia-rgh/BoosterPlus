// One bounded recovery workflow. Outages occur only during explicit isolated
// fixture preparation; this measured phase uses normal application retry APIs.
import { sleep } from "k6";
import http from "k6/http";
import { authenticated, recent, request, requireValue } from "./engine.js";
import { poolMember } from "../lib/data.js";
import { CFG } from "../lib/config.js";
import { assertIsolated } from "../lib/guard.js";

const flow = "lifecycle_faults";
const note = "Synthetic isolated real-worker recovery; no customer or production resource involved.";
let operationalReads = 0;
function op(method, path, body = null, options = {}) {
  if (path.startsWith("/api/v1/admin/jobs") && ++operationalReads > 100)
    throw new Error("Bounded measured operational budget exceeded; rate limits are not bypassed");
  return request(flow, method, path, body, {
    portal: "admin",
    name: path.split("?")[0].replace(/\/[a-zA-Z0-9_-]{26,}(?=\/|$)/gu, "/{id}"),
    ...options,
  });
}
function owner() {
  authenticated("owner");
  recent();
}
function waitFor(fn, predicate, label, seconds = 60) {
  const deadline = Date.now() + seconds * 1000;
  do {
    const result = fn();
    if (predicate(result)) return result;
    sleep(5);
  } while (Date.now() < deadline);
  throw new Error(label);
}
function job(kind, state, id) {
  let after = "";
  for (let page = 0; page < 5; page++) {
    const result = op(
      "GET",
      `/api/v1/admin/jobs?state=${state}&kind=${encodeURIComponent(kind)}&after=${encodeURIComponent(after)}`,
    );
    const found = result.items.find((v) => v.id === id);
    if (found) return found;
    if (!result.next) return null;
    requireValue(result.next !== after, "job pagination advances");
    after = result.next;
  }
  throw new Error("Bounded fault namespace job inventory exceeded");
}
function history(id) {
  const result = op("GET", `/api/v1/admin/jobs/${id}/attempts`);
  requireValue(!result.next, "bounded retry history has no omitted attempts");
  return result.items;
}
function sameAttempt(a, b) {
  return (
    a.generation === b.generation &&
    a.number === b.number &&
    a.outcome === b.outcome &&
    a.started_at === b.started_at &&
    a.finished_at === b.finished_at
  );
}
function preserved(failure, attempts) {
  requireValue(
    failure.attempts.length === failure.max_attempts && failure.generation === 0,
    "fixture records real exhausted attempt history",
  );
  const previous = attempts.filter((v) => v.generation === failure.generation);
  requireValue(
    previous.length === failure.attempts.length &&
      failure.attempts.every((v) => previous.some((a) => sameAttempt(a, v))),
    "all original failed attempt evidence is unchanged",
  );
}
function failed(failure) {
  const row = requireValue(
    job(failure.kind, "failed", failure.id),
    "owned real failed job is still awaiting deliberate retry",
  );
  requireValue(
    row.retry_generation === failure.generation &&
      row.attempts === failure.max_attempts &&
      row.max_attempts === failure.max_attempts &&
      row.error_code === "handler_failed" &&
      row.retryable,
    "retry acts on the exact exhausted generation",
  );
  preserved(failure, history(failure.id));
}
function completed(failure) {
  const row = waitFor(() => job(failure.kind, "complete", failure.id), Boolean, "retried worker did not complete");
  requireValue(
    row.retry_generation === failure.generation + 1 && row.attempts === 1 && row.error_code === "" && !row.retryable,
    "restored dependency succeeds on the first new generation attempt",
  );
  const attempts = history(failure.id);
  preserved(failure, attempts);
  const current = attempts.filter((v) => v.generation !== failure.generation);
  requireValue(
    current.length === 1 &&
      current[0].generation === failure.generation + 1 &&
      current[0].number === 1 &&
      current[0].outcome === "complete" &&
      current[0].finished_at,
    "one new completed attempt is appended without duplicate work",
  );
  return attempts;
}
function mailDelivered(f, since) {
  const params = {
    responseType: /** @type {"text"} */ ("text"),
    timeout: "10s",
    tags: { flow: "stub", kind: "stub", name: "mailpit:retry-delivery" },
  };
  return waitFor(
    () => {
      const response = http.get(
        `${CFG.mailpit}/api/v1/search?query=${encodeURIComponent(`to:"${f.customer}"`)}&limit=30`,
        params,
      );
      requireValue(response.status === 200, "restored isolated Mailpit is reachable");
      const messages = JSON.parse(String(response.body)).messages ?? [];
      for (const item of messages.filter((v) => Date.parse(v.Created) >= since - 2000)) {
        const full = http.get(`${CFG.mailpit}/api/v1/message/${encodeURIComponent(item.ID)}`, params);
        requireValue(full.status === 200, "real sink delivery can be read");
        const body = String(JSON.parse(String(full.body)).Text ?? "");
        if (body.includes(`${CFG.origins.customer}/support/${f.conversation_id}`)) return true;
      }
      return false;
    },
    Boolean,
    "retried notification did not reach the real isolated mail sink",
  );
}

export function operationalFaultRecovery() {
  assertIsolated("Explicit real-worker fault recovery");
  requireValue(
    CFG.profile === "lifecycle-faults" && __ENV.LT_ALLOW_ISOLATED_FAULTS === __ENV.LT_ENV_MARKER,
    "fault recovery has exact isolated marker opt-in",
  );
  const f = requireValue(poolMember(flow, flow), "dedicated fault fixture exists");
  requireValue(
    f.media?.length === 3 && f.failures?.length === 4 && new Set(f.failures.map((v) => v.id)).size === 4,
    "four independently owned failed jobs are prepared",
  );
  requireValue(
    Date.parse(f.failed_at) > Date.now() - 20 * 3600000,
    "failed fixtures fit real upload and email lifetimes",
  );
  operationalReads = 0;
  for (const upload of f.media) {
    requireValue(
      ["customer", "admin", "job"].includes(upload.action) && Date.parse(upload.expires_at) > Date.now() + 600000,
      "unbound upload is eligible for retry",
    );
    const failure = requireValue(
      f.failures.find((v) => v.id === upload.job_id && v.kind === "media.scan"),
      "scan has captured genuine failure evidence",
    );
    owner();
    failed(failure);
    const admin = upload.action !== "customer";
    if (!admin) authenticated("customer", f.customer);
    const mediaBase = admin ? "/api/v1/admin/media" : "/api/v1/media";
    const options = { portal: admin ? "admin" : "customer" };
    requireValue(
      op("GET", `${mediaBase}/${upload.id}`, null, options).state === "scan_failed",
      "scanner failure is visible in the correct portal",
    );
    let retryPath, retryBody;
    if (upload.action === "job") {
      retryPath = `/api/v1/admin/jobs/${upload.job_id}/retry`;
      retryBody = { generation: failure.generation, reason: note };
      const queued = op("POST", retryPath, retryBody);
      requireValue(
        queued.id === upload.job_id &&
          queued.state === "pending" &&
          queued.retry_generation === failure.generation + 1 &&
          queued.attempts === 0,
        "administrative retry atomically advances the observed generation",
      );
    } else {
      retryPath = `${mediaBase}/${upload.id}/retry`;
      retryBody = null;
      op("POST", retryPath, null, { ...options, expect: [204], parse: false });
    }
    waitFor(
      () => op("GET", `${mediaBase}/${upload.id}`, null, options),
      (v) => v.state === "ready" && v.content_type === "image/png",
      "real scanner did not produce a ready image",
    );
    owner();
    const after = completed(failure);
    if (!admin) authenticated("customer", f.customer);
    const conflict = op("POST", retryPath, retryBody, { ...options, expect: [409] });
    requireValue(
      conflict.code === (upload.action === "job" ? "operations_conflict" : "media_conflict"),
      "completed work cannot be retried again",
    );
    owner();
    const unchanged = history(failure.id);
    requireValue(
      unchanged.length === after.length && after.every((v) => unchanged.some((a) => sameAttempt(a, v))),
      "rejected retry appends no worker attempt",
    );
  }
  owner();
  const delivery = requireValue(
    f.failures.find((v) => v.id === f.notification_job_id && v.kind === "activity.email"),
    "notification has independent failure evidence",
  );
  failed(delivery);
  const failedDeliveries = op("GET", "/api/v1/admin/notifications/deliveries").deliveries;
  requireValue(
    failedDeliveries.some(
      (v) =>
        v.id === delivery.id &&
        v.state === "failed" &&
        v.attempts === delivery.max_attempts &&
        v.last_error === "handler_failed",
    ),
    "normal delivery workspace identifies the exhausted activity email",
  );
  const since = Date.now();
  op("POST", `/api/v1/admin/notifications/deliveries/${delivery.id}/retry`, null, { expect: [204], parse: false });
  const after = completed(delivery);
  requireValue(
    !op("GET", "/api/v1/admin/notifications/deliveries").deliveries.some((v) => v.id === delivery.id),
    "completed email leaves the failed-delivery queue",
  );
  mailDelivered(f, since);
  requireValue(
    op("POST", `/api/v1/admin/notifications/deliveries/${delivery.id}/retry`, null, { expect: [409] }).code ===
      "identity_conflict",
    "completed notification cannot be resent through retry",
  );
  const unchanged = history(delivery.id);
  requireValue(
    unchanged.length === after.length && after.every((v) => unchanged.some((a) => sameAttempt(a, v))),
    "duplicate retry preserves exactly one recovery attempt",
  );
  authenticated("customer", f.customer);
  const notices = op("GET", "/api/v1/me/notifications", null, { portal: "customer" }).notifications;
  requireValue(
    notices.filter((v) => v.id === f.notification_id && v.href === `/support/${f.conversation_id}`).length === 1,
    "retry preserves the original durable notice identity",
  );
  return true;
}

export const faultFlows = { lifecycle_faults: operationalFaultRecovery };
