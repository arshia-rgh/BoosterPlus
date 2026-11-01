// Public playback belongs in the mixed workload. The larger upload and privacy
// checks use a fresh, one-use lifecycle fixture and a single VU.
import { sleep } from "k6";
import http from "k6/http";
import crypto from "k6/crypto";
import { clip, chunkBytes } from "../lib/core/video-fixture.js";
import { CFG } from "../lib/config.js";
import { api } from "../lib/http.js";
import { assertIsolated } from "../lib/guard.js";
import { currentPhase } from "../lib/phases.js";
import { catalog, poolMember } from "../lib/data.js";
import { relogin } from "../lib/session.js";
import { scanReady } from "../lib/metrics.js";
import { uuid } from "../lib/ids.js";
import { authenticated, recent, requireValue } from "./engine.js";

const flow = "lifecycle_video";
const uuidRE = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const bytes = CFG.profile === "lifecycle-video" ? open(`${__ENV.LT_ROOT}/${clip.path}`, "b") : null;
if (bytes && (bytes.byteLength !== clip.size || crypto.sha256(bytes, "hex") !== clip.sha256))
  throw new Error("Synthetic playback fixture changed");

function readVideo({
  origin,
  path,
  name,
  step,
  actor,
  expected,
  headers = {},
  method = "GET",
  emptyJar = false,
  group = flow,
}) {
  assertIsolated("Video playback");
  const result = http.request(method, origin + path, null, {
    headers,
    responseType: expected === 206 ? "binary" : "none",
    redirects: 0,
    timeout: CFG.requestTimeout,
    ...(emptyJar ? { jar: new http.CookieJar() } : {}),
    tags: { name, step, flow: group, kind: "stream", rw: "read", lane: "edge", portal: actor, phase: currentPhase() },
    responseCallback: http.expectedStatuses(expected),
  });
  requireValue(result.status === expected, "video response has the expected status");
  if (origin === CFG.mediaOrigin)
    requireValue(
      !result.headers["Set-Cookie"] && !Object.keys(result.cookies).length,
      "media response sets no cookies",
    );
  return result;
}

function range(target, start, end, total, disposition, match = "") {
  const result = readVideo({
    ...target,
    expected: 206,
    headers: {
      Range: `bytes=${start}-${end}`,
      ...(match ? { "If-Range": match } : {}),
    },
  });
  const h = result.headers;
  requireValue(
    result.body instanceof ArrayBuffer &&
      result.body.byteLength === end - start + 1 &&
      Number(h["Content-Length"]) === end - start + 1 &&
      h["Content-Range"] === `bytes ${start}-${end}/${total}`,
    "range returns exactly the requested video bytes",
  );
  requireValue(
    h["Accept-Ranges"] === "bytes" &&
      h["Content-Type"] === "video/mp4" &&
      h["Content-Disposition"]?.startsWith(disposition + ";") &&
      h["X-Content-Type-Options"] === "nosniff" &&
      Boolean(h["Content-Security-Policy"]) &&
      /^"[0-9a-f]{64}"$/u.test(h.Etag ?? h.ETag ?? ""),
    "video has the expected playback, safety and validation headers",
  );
  const isPublic = target.name === "/api/v1/videos/{id}";
  requireValue(
    h["Cache-Control"] === (isPublic ? "public, no-cache" : "no-store"),
    "video cache policy matches its visibility",
  );
  if (start === 0)
    requireValue(
      String.fromCharCode(...new Uint8Array(result.body).subarray(4, 8)) === "ftyp",
      "partial response begins with the MP4 signature",
    );
  return h.Etag ?? h.ETag;
}

function playPublished(group) {
  const v = catalog().public_video;
  requireValue(
    v && uuidRE.test(v.id) && v.path === "/api/v1/videos/" + v.id && v.size === clip.size,
    "published fixture is the bounded synthetic clip",
  );
  const target = {
    origin: CFG.mediaOrigin,
    path: v.path,
    name: "/api/v1/videos/{id}",
    actor: "media",
    emptyJar: true,
    group,
    step: "video.start",
  };
  const etag = range(target, 0, 65535, v.size, "inline");
  sleep(0.25 + Math.random() * 0.5);
  // Independent end seek, revalidated against the same representation.
  range({ ...target, step: "video.seek" }, v.size - 16384, v.size - 1, v.size, "inline", etag);
  return { target, etag, size: v.size };
}

export function publicVideoPlayback() {
  playPublished("video_playback");
  return true;
}

function action(portal, method, base, id, tail, body, status = 200) {
  const route = id ? base + "/" + id + tail : base;
  const name = base + (id ? "/{id}" + tail : "");
  const result = api.send(method, route, body === null ? null : JSON.stringify(body), {
    flow,
    step: "video.action",
    name,
    portal,
    parse: status === 200,
    expect: [status],
  });
  requireValue(result.ok && (status !== 200 || result.json !== null), "video action returned its expected outcome");
  return result.json;
}

function makeUpload(seller) {
  if (!bytes) throw new Error("Video lifecycle fixture unavailable");
  if (!seller) return [bytes];
  // Append a valid ISO BMFF free-space box. Offsets in the original playable
  // movie stay fixed. The seek test crosses the actual 4 MiB chunk boundary.
  const padded = new Uint8Array(chunkBytes + 4096);
  padded.set(new Uint8Array(bytes));
  new DataView(padded.buffer).setUint32(clip.size, padded.byteLength - clip.size);
  padded.set([102, 114, 101, 101], clip.size + 4);
  return [padded.buffer.slice(0, chunkBytes), padded.buffer.slice(chunkBytes)];
}

function upload(portal, submission = "") {
  const seller = portal === "customer",
    base = seller ? "/api/v1/media/videos" : "/api/v1/admin/media/videos";
  const chunks = makeUpload(seller);
  const size = chunks.reduce((n, part) => n + part.byteLength, 0);
  const purpose = seller ? "seller" : "listing";
  const start = Date.now();
  let v = action(portal, "POST", base, "", "", {
    request_key: uuid(),
    purpose,
    size,
    content_type: "video/mp4",
    chunks: chunks.map((part) => crypto.sha256(part, "hex")),
    ...(seller ? { submission_id: submission } : {}),
  });
  requireValue(v.state === "pending" && v.purpose === purpose && uuidRE.test(v.id), "new video intent reserved");
  const id = v.id;
  for (let index = 0; index < chunks.length; index++) {
    const res = api.put(base + "/" + id + "/chunks/" + index + "/bytes", chunks[index], {
      flow,
      step: "video.chunk",
      portal,
      name: base + "/{id}/chunks/{n}/bytes",
      expect: [204],
      headers: { "Content-Type": "application/octet-stream" },
    });
    requireValue(res.ok, "video chunk accepted");
    if (index === 0) {
      v = action(portal, "GET", base, id, "/status", null);
      requireValue(
        v.id === id &&
          v.state === "pending" &&
          (seller ? v.missing?.length === 1 && v.missing[0] === 1 : !v.missing?.length),
        "resumable status reports only unreceived chunks",
      );
    }
  }
  v = action(portal, "POST", base, id, "/finalize", null);
  while (v.state === "processing" && Date.now() - start < 120000) {
    sleep(2);
    v = action(portal, "GET", base, id, "/status", null);
  }
  requireValue(
    v.id === id && v.size === size && v.state === "ready" && v.video_codec === "avc1" && Date.now() - start < 120000,
    "video reached ready within two minutes",
  );
  scanReady.add(Date.now() - start, { flow, portal });
  // A healthy completed scan cannot be retried.
  action(portal, "POST", base, id, "/retry", null, 409);
  return { base, id, size, portal };
}

function grantTarget(v, grant, disposition, stream = false) {
  const base = stream ? "/api/v1/media/videos" : v.base;
  const path = stream ? grant.stream : grant.url;
  const suffix = stream ? "stream" : "content";
  const prefix = base + "/" + v.id + "/" + suffix + "?";
  requireValue(
    typeof path === "string" && path.startsWith(prefix) && path.length <= 512,
    "grant binds only to the expected private path",
  );
  const extra = stream ? "&sid=[A-Za-z0-9_-]{32,128}" : v.portal === "customer" ? "&portal=customer" : "";
  const queryRE = new RegExp("^expires=[0-9]{10}&signature=[0-9a-f]{64}&disposition=" + disposition + extra + "$", "u");
  requireValue(queryRE.test(path.slice(prefix.length)), "grant carries only the expected fields and disposition");
  return {
    origin: stream ? CFG.mediaOrigin : CFG.origins[v.portal],
    path,
    name: base + "/{id}/" + suffix,
    actor: stream ? "media" : v.portal,
    step: "video.grant",
    emptyJar: stream,
  };
}

function slot(f, id) {
  const res = api.post(
    "/api/v1/submissions/" + f.submission_id + "/media",
    { slot: "video", media_id: id },
    {
      portal: "customer",
      flow,
      step: "video.bind",
      name: "/api/v1/submissions/{id}/media",
      parse: true,
    },
  );
  requireValue(res.ok && Array.isArray(res.json?.media), "seller slot update succeeded");
  const active = res.json.media.filter((m) => m.slot === "video" && m.current);
  requireValue(
    id ? active.length === 1 && active[0].id === id && active[0].state === "ready" : !active.length,
    "seller slot matches readback",
  );
}

export function videoLifecycle() {
  const f = requireValue(poolMember(flow, flow), "fresh private video fixture exists");
  authenticated("customer", f.customer);
  const seller = upload("customer", f.submission_id);
  const preview = action("customer", "POST", seller.base, seller.id, "/preview", null);
  const content = grantTarget(seller, preview, "inline"),
    stream = grantTarget(seller, preview, "inline", true);
  range(content, 0, 255, seller.size, "inline");
  range(stream, chunkBytes - 256, chunkBytes + 255, seller.size, "inline");
  const changed = stream.path.replace(
    /signature=([0-9a-f])/u,
    (_m, first) => "signature=" + (first === "0" ? "1" : "0"),
  );
  readVideo({ ...stream, path: changed, step: "video.tamper", expected: 403 });
  const download = action("customer", "POST", seller.base, seller.id, "/download", null);
  requireValue(!download.stream, "customer attachment remains bound to portal cookies");
  range(grantTarget(seller, download, "attachment"), 0, 127, seller.size, "attachment");
  authenticated("customer", f.other);
  readVideo({ ...content, step: "video.wrong-session", expected: 403 });
  authenticated("customer", f.customer);
  slot(f, seller.id);
  action("customer", "POST", seller.base, seller.id, "/remove", null, 409);
  const logout = api.post("/api/v1/auth/portals/customer/logout", null, {
    portal: "customer",
    flow,
    step: "video.revoke",
    name: "/api/v1/auth/portals/{portal}/logout",
    expect: [204],
  });
  requireValue(logout.ok, "grant owner signed out");
  readVideo({ ...stream, step: "video.revoked-stream", expected: 403 });
  requireValue(relogin(), "seller opened a fresh synthetic session");
  slot(f, ""); // Clearing a draft slot marks the private video deleted.

  authenticated("owner");
  recent();
  const staff = upload("admin");
  const unpublished = {
    origin: CFG.mediaOrigin,
    path: "/api/v1/videos/" + staff.id,
    name: "/api/v1/videos/{id}",
    actor: "media",
    emptyJar: true,
    step: "video.unpublished",
  };
  readVideo({ ...unpublished, method: "HEAD", expected: 404 });
  for (const [suffix, disposition] of [
    ["preview", "inline"],
    ["download", "attachment"],
  ]) {
    const grant = action("admin", "POST", staff.base, staff.id, "/" + suffix, null);
    requireValue(!grant.stream, "staff grants are portal-only");
    const privateTarget = grantTarget(staff, grant, disposition);
    range(privateTarget, 0, 127, staff.size, disposition);
    readVideo({ ...privateTarget, expected: 416, headers: { Range: "bytes=" + staff.size + "-" } });
  }
  action("admin", "POST", staff.base, staff.id, "/remove", null, 204);
  const published = playPublished(flow);
  readVideo({ ...published.target, method: "HEAD", step: "video.metadata", expected: 200 });
  readVideo({
    ...published.target,
    step: "video.revalidate",
    expected: 304,
    headers: { "If-None-Match": published.etag },
  });
  readVideo({
    ...published.target,
    step: "video.seek-past-end",
    expected: 416,
    headers: { Range: "bytes=" + published.size + "-" },
  });
  return true;
}
