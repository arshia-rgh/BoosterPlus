import { readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { pause, request } from "./client.mjs";
import { clip } from "../k6/lib/core/video-fixture.js";

export async function seedPublicVideo(cfg, staff) {
  const bytes = await readFile(new URL("../" + clip.path, import.meta.url));
  if (bytes.length !== clip.size || createHash("sha256").update(bytes).digest("hex") !== clip.sha256)
    throw new Error("Synthetic playback fixture does not match the reviewed MP4");
  const base = "/api/v1/admin/media/videos";
  await staff.recent();
  const view = await staff.call("POST", base, {
    request_key: randomUUID(),
    purpose: "news",
    size: bytes.length,
    content_type: "video/mp4",
    chunks: [clip.sha256],
  });
  if (!/^[a-f0-9-]{36}$/.test(view.id) || view.purpose !== "news" || view.state !== "pending")
    throw new Error("Staff video intent was not created");
  const route = base + "/" + view.id;
  await request(cfg, staff.origin + route + "/chunks/0/bytes", {
    method: "PUT",
    body: bytes,
    expect: [204],
    localAddress: staff.identity.client_ip,
    headers: {
      "content-type": "application/octet-stream",
      origin: staff.origin,
      "x-csrf-token": staff.csrf,
      cookie: [...staff.cookies].map(([k, v]) => k + "=" + v).join("; "),
    },
  });
  let state = await staff.call("POST", route + "/finalize");
  const deadline = Date.now() + 120000;
  while (state.state === "processing" && Date.now() < deadline) {
    await pause(2000);
    state = await staff.call("GET", route + "/status");
  }
  if (state.state !== "ready" || state.id !== view.id || state.size !== clip.size || state.video_codec !== "avc1")
    throw new Error("Synthetic article clip did not reach verified ready state");
  return { id: view.id, path: "/api/v1/videos/" + view.id, size: clip.size };
}
