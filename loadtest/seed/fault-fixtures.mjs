// Real exhausted worker fixtures, prepared only in a dedicated isolated epoch.
// All state changes are ordinary authenticated APIs. No SQL or shortened retry
// policy: media.scan and activity.email each run their real five attempts.
import { randomUUID, createHash } from "node:crypto";
import { pause, request } from "./client.mjs";
import { makePNG } from "./gen-images.mjs";
import { faultController } from "./fault-control.mjs";
import { fixtureText } from "./definitions.mjs";

export const faultPoolNames = ["lifecycle_faults"];
export function faultIdentityBudget(name) {
  if (!faultPoolNames.includes(name)) throw new Error("Unknown fault fixture pool");
  return 0;
}
export async function createFaultFixture(factory, name, customer) {
  faultIdentityBudget(name);
  if (
    factory.plan.profiles.length !== 1 ||
    factory.plan.profiles[0] !== "lifecycle-faults" ||
    factory.plan.pools[name] !== 1
  )
    throw new Error("Fault preparation requires its dedicated one-use profile");
  const owner = factory.owner;
  // Stop/create operations are inside try/finally, even if the first stop fails.
  const control = faultController(factory.cfg.marker);
  let operationalReads = 0;
  const read = async (route) => {
    // The real operations bucket is 300/hour. Leave room for ordinary setup and
    // measured recovery; fail with restoration rather than bypassing the limit.
    if (++operationalReads > 150) throw new Error("Fault preparation exceeded its bounded operational-read budget");
    return owner.call("GET", route);
  };
  async function jobs(kind, states = ["pending", "running", "failed", "complete"]) {
    const rows = new Map();
    for (const state of states) {
      let after = "";
      for (let page = 0; page < 5; page++) {
        const result = await read(
          `/api/v1/admin/jobs?state=${state}&kind=${encodeURIComponent(kind)}&after=${encodeURIComponent(after)}`,
        );
        if (!Array.isArray(result.items)) throw new Error("Invalid job list");
        for (const row of result.items) {
          if (row.kind !== kind) throw new Error("Unexpected job kind");
          rows.set(row.id, row);
        }
        if (!result.next) break;
        if (page === 4 || result.next === after)
          throw new Error("Fault namespace job inventory exceeds the bounded fresh-epoch allowance");
        after = result.next;
      }
    }
    return [...rows.values()];
  }
  async function waitFor(fn, predicate, label, timeout = 180000, interval = 15000) {
    const deadline = Date.now() + timeout;
    do {
      const value = await fn();
      if (predicate(value)) return value;
      await pause(interval);
    } while (Date.now() < deadline);
    throw new Error("Real fault fixture was not reached: " + label);
  }
  async function discover(kind, known) {
    const fresh = (await jobs(kind)).filter((v) => !known.has(v.id));
    if (fresh.length !== 1 || fresh[0].retry_generation !== 0)
      throw new Error("Cannot uniquely bind the newly caused real worker job; no unrelated job will be retried");
    known.add(fresh[0].id);
    return fresh[0].id;
  }
  try {
    await owner.recent();
    await customer.call(
      "POST",
      "/api/v1/me/profile",
      {
        display_name: "Synthetic retry fixture",
        staff_alias: "",
        notify_updates: true,
      },
      [204],
    );
    const conversation = await factory.conversation(customer);
    // Finish normal work first. Never strand another user's active job in an
    // injected outage, and never identify jobs by undocumented private payloads.
    for (const kind of ["media.scan", "activity.email"])
      await waitFor(
        () => jobs(kind, ["pending", "running"]),
        (v) => v.length === 0,
        "pre-existing worker drain",
      );
    const before = {
      "media.scan": new Set((await jobs("media.scan")).map((v) => v.id)),
      "activity.email": new Set((await jobs("activity.email")).map((v) => v.id)),
    };
    const known = Object.fromEntries(Object.entries(before).map(([kind, values]) => [kind, new Set(values)]));
    const bytes = makePNG(128, 128);
    const media = [];
    // Store valid bytes before injection, so only scanner availability is at
    // fault. Leave each intent unbound, as required by the actual retry APIs.
    for (const action of ["customer", "admin", "job"]) {
      const upload = await customer.call("POST", "/api/v1/media", {
        request_key: randomUUID(),
        conversation_id: conversation.id,
        visibility: "public",
        checksum: createHash("sha256").update(bytes).digest("hex"),
        size: bytes.length,
        content_type: "image/png",
      });
      await request(factory.cfg, customer.origin + `/api/v1/media/${upload.id}/bytes`, {
        method: "PUT",
        body: bytes,
        localAddress: customer.identity.client_ip,
        expect: [204],
        headers: {
          "content-type": "application/octet-stream",
          cookie: [...customer.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
          origin: customer.origin,
          "x-csrf-token": customer.csrf,
        },
      });
      media.push({ id: upload.id, action, expires_at: upload.expires_at });
    }
    await control.stop("scanner");
    await control.stop("mailpit");
    for (const upload of media) {
      const queued = await customer.call("POST", `/api/v1/media/${upload.id}/finalize`);
      if (queued.id !== upload.id || queued.state !== "queued")
        throw new Error("Valid upload did not queue a real scan");
      upload.job_id = await discover("media.scan", known["media.scan"]);
    }
    const notificationSince = Date.now();
    await owner.call("POST", `/api/v1/admin/conversations/${conversation.id}/messages`, {
      request_key: randomUUID(),
      body: fixtureText,
      visibility: "public",
      attachments: [],
    });
    const notificationJob = await discover("activity.email", known["activity.email"]);
    const notices = await customer.call("GET", "/api/v1/me/notifications");
    const notice = notices.notifications?.filter(
      (v) => v.kind === "conversation_customer" && v.href === `/support/${conversation.id}` && !v.read,
    );
    if (notice?.length !== 1) throw new Error("Real unread customer notice binding missing");
    const expected = [
      ...media.map((v) => ({ id: v.job_id, kind: "media.scan" })),
      { id: notificationJob, kind: "activity.email" },
    ];
    const failed = await waitFor(
      async () => [...(await jobs("media.scan", ["failed"])), ...(await jobs("activity.email", ["failed"]))],
      (rows) => expected.every((v) => rows.some((r) => r.id === v.id && r.state === "failed")),
      "actual worker retry exhaustion",
      600000,
      15000,
    );
    const evidence = [];
    for (const expectedJob of expected) {
      const job = failed.find((v) => v.id === expectedJob.id);
      if (
        job.kind !== expectedJob.kind ||
        job.max_attempts !== 5 ||
        job.attempts !== job.max_attempts ||
        job.retry_generation !== 0 ||
        job.error_code !== "handler_failed" ||
        !job.retryable
      )
        throw new Error("Fixture must exhaust the source-defined real worker policy");
      const history = await read(`/api/v1/admin/jobs/${job.id}/attempts`);
      if (
        history.next ||
        history.items.length !== 5 ||
        history.items.some((v) => v.generation !== 0 || v.outcome !== "handler_failed" || !v.finished_at) ||
        new Set(history.items.map((v) => v.number)).size !== 5
      )
        throw new Error("Genuine complete failed-attempt history required");
      evidence.push({ id: job.id, kind: job.kind, generation: 0, max_attempts: 5, attempts: history.items });
    }
    for (const upload of media) {
      const view = await customer.call("GET", `/api/v1/media/${upload.id}`);
      if (view.state !== "scan_failed" || Date.parse(view.expires_at) < Date.now() + 3600000)
        throw new Error("Failed scan is not an eligible unexpired retry fixture");
    }
    // An additional producer during injection invalidates ownership attribution.
    for (const kind of ["media.scan", "activity.email"]) {
      const actual = (await jobs(kind)).filter((v) => !before[kind].has(v.id));
      const ids = expected.filter((v) => v.kind === kind).map((v) => v.id);
      if (actual.length !== ids.length || actual.some((v) => !ids.includes(v.id)))
        throw new Error("Another producer changed the fault namespace during preparation");
    }
    return {
      customer: customer.identity.email,
      user_id: customer.identity.user_id,
      conversation_id: conversation.id,
      notification_id: notice[0].id,
      notification_job_id: notificationJob,
      notification_since: notificationSince,
      media,
      failures: evidence,
      failed_at: new Date().toISOString(),
    };
  } finally {
    try {
      await control.restore();
    } finally {
      control.close();
    }
  }
}
