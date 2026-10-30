import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, post } from "../identity/api";
import { optimizeVideo } from "./optimize";
import { CHUNK_BYTES } from "./video-model";
import {
  VideoUpload,
  checkVideoFile,
  readResume,
  resumeKey,
  type ChunkRequest,
  type ChunkResult,
  type UploadDeps,
  type UploadPhase,
  type UploadSnapshot,
} from "./video-upload";

vi.mock("./optimize", () => ({ optimizeVideo: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  post: vi.fn(),
}));

const submission = "7244c7b1-9e72-49bb-9af4-e2a5f9f36449";
const id = "cc22e77e-3985-465c-9424-3202268acb00";
const session = {
  user: { id: "seller" },
  portal: "customer",
  mfa_required: false,
  csrf_token: "synthetic-csrf",
  terms_version: "test",
  terms_url: "/terms",
};
const NOW = 1_800_000_000_000;

function header() {
  const bytes = new Uint8Array(24);
  bytes.set([0, 0, 0, 24]);
  bytes.set(new TextEncoder().encode("ftypisom\0\0\x02\0isommp41"), 4);
  return bytes;
}
function video(size: number) {
  const body = new Uint8Array(size);
  body.set(header());
  return new File([body], "skins.mp4", {
    type: "video/mp4",
    lastModified: 1234,
  });
}
function view(state: string, extra: Record<string, unknown> = {}) {
  return { id, purpose: "seller", state, ...extra };
}
function ok(): ChunkResult {
  return { status: 200, retryAfter: null, body: "" };
}
function deps(
  transport: (request: ChunkRequest) => Promise<ChunkResult>,
  online = () => true,
) {
  const sleep = vi.fn<UploadDeps["sleep"]>(() => Promise.resolve());
  const value: UploadDeps = {
    transport: vi.fn(transport),
    sleep,
    now: () => NOW,
    online,
  };
  return value;
}
function settle(
  job: VideoUpload,
  phases: UploadPhase[] = ["ready", "rejected", "stopped"],
) {
  return new Promise<UploadSnapshot>((resolve) => {
    const check = () => {
      const snapshot = job.snapshot();
      if (phases.includes(snapshot.phase)) {
        unsubscribe();
        resolve(snapshot);
      }
    };
    const unsubscribe = job.subscribe(check);
    check();
  });
}
function upload(file: File, value: UploadDeps) {
  return new VideoUpload(
    file,
    {
      purpose: "seller",
      submissionId: submission,
      slot: "video",
      contentType: "video/mp4",
    },
    value,
  );
}
function serverStatus(...states: ReturnType<typeof view>[]) {
  vi.mocked(get).mockImplementation((path) => {
    if (path === "/auth/session") return Promise.resolve(session);
    return Promise.resolve(states.shift() ?? view("ready"));
  });
}

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("hashes and sends one 4 MiB slice at a time, never the whole file", async () => {
  const file = video(CHUNK_BYTES * 2 + 100);
  const slices: [number, number][] = [];
  const slice = file.slice.bind(file);
  vi.spyOn(file, "slice").mockImplementation((start, end) => {
    slices.push([start ?? 0, end ?? file.size]);
    return slice(start, end);
  });
  const whole = vi.fn(() => Promise.reject(new Error("whole file read")));
  Object.defineProperty(file, "arrayBuffer", { value: whole });
  const digest = vi.spyOn(crypto.subtle, "digest");
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("processing")
        : view("pending", { missing: [0, 1, 2] }),
    ),
  );
  serverStatus(view("ready", { duration_ms: 161000 }));
  const value = deps(() => Promise.resolve(ok()));
  const job = upload(file, value);
  job.start();
  const done = await settle(job);

  expect(done.phase).toBe("ready");
  expect(done.percent).toBe(100);
  expect(whole).not.toHaveBeenCalled();
  expect(slices.every(([start, end]) => end - start <= CHUNK_BYTES)).toBe(true);
  expect(digest).toHaveBeenCalledTimes(3);
  for (const call of digest.mock.calls) {
    const data = call[1] as ArrayBuffer;
    expect(data.byteLength).toBeGreaterThan(0);
    expect(data.byteLength).toBeLessThanOrEqual(CHUNK_BYTES);
  }
  const intent = vi.mocked(post).mock.calls[0];
  expect(intent?.[0]).toBe("/media/videos");
  expect(intent?.[1]).toMatchObject({
    purpose: "seller",
    submission_id: submission,
    size: file.size,
    content_type: "video/mp4",
  });
  const body = intent?.[1] as { chunks: string[]; request_key: string };
  expect(body.chunks).toHaveLength(3);
  expect(body.chunks.every((sum) => /^[0-9a-f]{64}$/.test(sum))).toBe(true);
  const sent = vi
    .mocked(value.transport)
    .mock.calls.map(([request]) => [
      request.url,
      request.body.size,
      request.headers["X-CSRF-Token"],
      request.headers["Content-Type"],
      request.timeout,
    ]);
  expect(sent).toEqual([
    [
      `/api/v1/media/videos/${id}/chunks/0/bytes`,
      CHUNK_BYTES,
      "synthetic-csrf",
      "application/octet-stream",
      90000,
    ],
    [
      `/api/v1/media/videos/${id}/chunks/1/bytes`,
      CHUNK_BYTES,
      "synthetic-csrf",
      "application/octet-stream",
      90000,
    ],
    [
      `/api/v1/media/videos/${id}/chunks/2/bytes`,
      100,
      "synthetic-csrf",
      "application/octet-stream",
      90000,
    ],
  ]);
  expect(vi.mocked(post).mock.calls[1]?.[0]).toBe(
    `/media/videos/${id}/finalize`,
  );
  // A finished upload leaves nothing to resume; the filename is never stored.
  expect(
    window.localStorage.getItem(resumeKey(submission, "video")),
  ).toBeNull();
});

it("resumes with the stored key and sends only the missing chunks", async () => {
  const file = video(CHUNK_BYTES * 2 + 100);
  const key = resumeKey(submission, "video");
  window.localStorage.setItem(
    key,
    JSON.stringify({
      request_key: "11111111-1111-4111-8111-111111111111",
      size: file.size,
      lastModified: 1234,
      saved_at: NOW - 3600 * 1000,
    }),
  );
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [2] }),
    ),
  );
  serverStatus();
  const value = deps(() => Promise.resolve(ok()));
  const job = upload(file, value);
  const progress: number[] = [];
  job.subscribe(() => progress.push(job.snapshot().sent));
  job.start();
  const done = await settle(job);

  expect(done.phase).toBe("ready");
  expect(done.resumed).toBe(true);
  expect(done.restarted).toBe(false);
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    request_key: "11111111-1111-4111-8111-111111111111",
  });
  expect(vi.mocked(value.transport)).toHaveBeenCalledTimes(1);
  expect(vi.mocked(value.transport).mock.calls[0]?.[0].url).toBe(
    `/api/v1/media/videos/${id}/chunks/2/bytes`,
  );
  // Progress starts from the bytes the server already confirmed.
  expect(progress).toContain(CHUNK_BYTES * 2);
});

it("starts a new upload when the stored record belongs to another file", async () => {
  const file = video(1000);
  const key = resumeKey(submission, "video");
  window.localStorage.setItem(
    key,
    JSON.stringify({
      request_key: "11111111-1111-4111-8111-111111111111",
      size: 999,
      lastModified: 1,
      saved_at: NOW,
    }),
  );
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [0] }),
    ),
  );
  serverStatus();
  const job = upload(
    file,
    deps(() => Promise.resolve(ok())),
  );
  job.start();
  const done = await settle(job);
  expect(done.restarted).toBe(true);
  expect(vi.mocked(post).mock.calls[0]?.[1]).not.toMatchObject({
    request_key: "11111111-1111-4111-8111-111111111111",
  });
});

it("backs off on 503 honoring Retry-After and on network failures", async () => {
  const file = video(1000);
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [0] }),
    ),
  );
  serverStatus();
  const results: ChunkResult[] = [
    { status: 503, retryAfter: "3", body: '{"code":"media_busy"}' },
    { status: 0, retryAfter: null, body: "" },
    { status: 502, retryAfter: null, body: "" },
    ok(),
  ];
  const value = deps(() => Promise.resolve(results.shift() ?? ok()));
  const job = upload(file, value);
  job.start();
  expect((await settle(job)).phase).toBe("ready");
  expect(vi.mocked(value.transport)).toHaveBeenCalledTimes(4);
  expect(vi.mocked(value.sleep).mock.calls.map(([ms]) => ms)).toEqual([
    3000, 2000, 4000,
  ]);
});

it("stops after the bounded retries and continues later with Retry", async () => {
  const file = video(1000);
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [0] }),
    ),
  );
  serverStatus(view("pending", { missing: [0] }));
  let failing = true;
  const value = deps(() =>
    Promise.resolve(
      failing ? { status: 500, retryAfter: null, body: "" } : ok(),
    ),
  );
  const job = upload(file, value);
  job.start();
  const stopped = await settle(job);
  expect(stopped.phase).toBe("stopped");
  expect(vi.mocked(value.transport)).toHaveBeenCalledTimes(6);
  expect(vi.mocked(value.sleep).mock.calls.map(([ms]) => ms)).toEqual([
    1000, 2000, 4000, 8000, 16000,
  ]);
  failing = false;
  job.retry();
  expect((await settle(job, ["ready"])).phase).toBe("ready");
  // Retry asks the server which chunks are missing instead of re-creating.
  expect(vi.mocked(get)).toHaveBeenCalledWith(
    `/media/videos/${id}/status`,
    expect.anything(),
    "customer",
  );
});

it("waits for Retry-After on 429 and surfaces throttling", async () => {
  const file = video(1000);
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [0] }),
    ),
  );
  serverStatus();
  const results: ChunkResult[] = [
    { status: 429, retryAfter: "5", body: "" },
    ok(),
  ];
  const value = deps(() => Promise.resolve(results.shift() ?? ok()));
  const throttled: (number | undefined)[] = [];
  vi.mocked(value.sleep).mockImplementation(() => {
    throttled.push(job.snapshot().throttledUntil);
    return Promise.resolve();
  });
  const job = upload(file, value);
  job.start();
  const done = await settle(job);
  expect(done.phase).toBe("ready");
  expect(throttled[0]).toBe(NOW + 5000);
  expect(done.throttledUntil).toBeUndefined();
});

it("stops on 422, asks for another file and forgets the resume record", async () => {
  const file = video(1000);
  vi.mocked(post).mockResolvedValue(view("pending", { missing: [0] }));
  serverStatus();
  const value = deps(() =>
    Promise.resolve({
      status: 422,
      retryAfter: null,
      body: '{"code":"media_invalid","reject_code":"format"}',
    }),
  );
  const job = upload(file, value);
  job.start();
  const done = await settle(job);
  expect(done.phase).toBe("rejected");
  expect(done.message).toBe("Unsupported or damaged file.");
  expect(vi.mocked(value.transport)).toHaveBeenCalledTimes(1);
  expect(vi.mocked(value.sleep)).not.toHaveBeenCalled();
  expect(readResume(resumeKey(submission, "video"), 24, NOW)).toBeNull();
});

it("refreshes the server view on 409 instead of resending", async () => {
  const file = video(1000);
  vi.mocked(post).mockResolvedValue(view("pending", { missing: [0] }));
  serverStatus(view("processing", { progress: 40 }), view("ready"));
  const value = deps(() =>
    Promise.resolve({ status: 409, retryAfter: null, body: "" }),
  );
  const job = upload(file, value);
  job.start();
  expect((await settle(job)).phase).toBe("ready");
  expect(vi.mocked(value.transport)).toHaveBeenCalledTimes(1);
  expect(
    vi.mocked(post).mock.calls.some(([path]) => path.endsWith("/finalize")),
  ).toBe(false);
});

it("reports byte progress from the chunk in flight", async () => {
  const file = video(CHUNK_BYTES + 1000);
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [0, 1] }),
    ),
  );
  serverStatus();
  const value = deps((request) => {
    request.progress(request.body.size / 2);
    return Promise.resolve(ok());
  });
  const job = upload(file, value);
  const seen: number[] = [];
  job.subscribe(() => {
    const snapshot = job.snapshot();
    if (snapshot.phase === "uploading") seen.push(snapshot.percent);
  });
  job.start();
  await settle(job);
  expect(seen).toContain(Math.floor((CHUNK_BYTES / 2 / file.size) * 100));
  expect(seen).toContain(Math.floor(((CHUNK_BYTES + 500) / file.size) * 100));
  expect(
    seen.every(
      (percent, index) => index === 0 || percent >= (seen[index - 1] ?? 0),
    ),
  ).toBe(true);
});

it("pauses by aborting the chunk and resumes from the server's missing list", async () => {
  const file = video(1000);
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [0] }),
    ),
  );
  serverStatus(view("pending", { missing: [0] }));
  let calls = 0;
  const value = deps(
    (request) =>
      new Promise<ChunkResult>((resolve) => {
        calls++;
        if (calls > 1) {
          resolve(ok());
          return;
        }
        request.signal.addEventListener("abort", () => {
          resolve({ status: 0, retryAfter: null, body: "" });
        });
      }),
  );
  const job = upload(file, value);
  job.start();
  await settle(job, ["uploading"]);
  await vi.waitFor(() => {
    expect(calls).toBe(1);
  });
  job.pause();
  expect(job.snapshot().phase).toBe("paused");
  job.resume();
  expect((await settle(job, ["ready"])).phase).toBe("ready");
  expect(calls).toBe(2);
});

it("waits for a connection while offline and continues automatically", async () => {
  const file = video(1000);
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("ready")
        : view("pending", { missing: [0] }),
    ),
  );
  serverStatus();
  let online = false;
  const value = deps(
    () => Promise.resolve(ok()),
    () => online,
  );
  const job = upload(file, value);
  job.start();
  expect((await settle(job, ["waiting"])).phase).toBe("waiting");
  expect(vi.mocked(value.transport)).not.toHaveBeenCalled();
  online = true;
  window.dispatchEvent(new Event("online"));
  expect((await settle(job, ["ready"])).phase).toBe("ready");
});

it("checks only the first 64 bytes before hashing", async () => {
  const file = video(CHUNK_BYTES + 10);
  const slices: [number, number][] = [];
  const slice = file.slice.bind(file);
  vi.spyOn(file, "slice").mockImplementation((start, end) => {
    slices.push([start ?? 0, end ?? file.size]);
    return slice(start, end);
  });
  expect(await checkVideoFile(file)).toEqual({ contentType: "video/mp4" });
  expect(slices).toEqual([[0, 64]]);
  expect(
    await checkVideoFile(
      new File([new Uint8Array(100)], "notes.mp4", { type: "video/mp4" }),
    ),
  ).toEqual({ error: "Choose an MP4 or MOV video." });
  expect(
    await checkVideoFile(new File(["x"], "a.webm", { type: "video/webm" })),
  ).toEqual({ error: "Choose an MP4 or MOV video." });
  const large = video(64);
  Object.defineProperty(large, "size", { value: 257 * 1024 * 1024 });
  expect(await checkVideoFile(large)).toEqual({
    error: "Video is larger than 256 MB.",
  });
});

it("uploads the converted public video and replaces, never resumes, an earlier converted attempt (MEDIA211)", async () => {
  const chosen = new File([video(CHUNK_BYTES + 500)], "phone.mov", {
    type: "video/quicktime",
    lastModified: 4321,
  });
  const converted = video(2000);
  const flags: boolean[] = [];
  const stale = "0b4f2f0e-7a51-4d44-9e2a-2b1c4f0f8a11";
  window.localStorage.setItem(
    resumeKey("article", "video-1"),
    JSON.stringify({
      request_key: "11111111-2222-4333-8444-555555555555",
      size: chosen.size,
      lastModified: chosen.lastModified,
      saved_at: NOW,
      id: stale,
      percent: 40,
    }),
  );
  vi.mocked(optimizeVideo).mockImplementation((_file, _signal, progress) => {
    progress(50);
    return Promise.resolve(converted);
  });
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("processing", { purpose: "news" })
        : view("pending", { purpose: "news", missing: [0] }),
    ),
  );
  serverStatus(view("ready", { purpose: "news", duration_ms: 8000 }));
  const job = new VideoUpload(
    chosen,
    {
      purpose: "news",
      resumeScope: "article",
      slot: "video-1",
      contentType: "video/quicktime",
      optimize: true,
    },
    deps(() => Promise.resolve(ok())),
  );
  job.subscribe(() => {
    flags.push(job.snapshot().optimizing === true);
  });
  job.start();
  const done = await settle(job);

  expect(done.phase).toBe("ready");
  expect(done.converted).toBe(converted);
  expect(done.restarted).toBe(false);
  expect(flags).toContain(true);
  expect(done.optimizing).toBe(false);
  const calls = vi.mocked(post).mock.calls;
  // The earlier pending attempt is removed so it doesn't hold the staff quota.
  expect(calls[0]?.[0]).toBe(`/admin/media/videos/${stale}/remove`);
  expect(calls[1]?.[0]).toBe("/admin/media/videos");
  expect(calls[1]?.[1]).toMatchObject({
    purpose: "news",
    size: converted.size,
    content_type: "video/mp4",
  });
  expect(calls[1]?.[1]).not.toMatchObject({
    request_key: "11111111-2222-4333-8444-555555555555",
  });
});

it("keeps the chosen file when conversion is unavailable, and never converts seller videos", async () => {
  vi.mocked(optimizeVideo).mockResolvedValue(null);
  vi.mocked(post).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/finalize")
        ? view("processing")
        : view("pending", { missing: [0] }),
    ),
  );
  serverStatus(view("ready", { duration_ms: 8000 }));
  const chosen = video(3000);
  const job = new VideoUpload(
    chosen,
    {
      purpose: "news",
      resumeScope: "a",
      slot: "v",
      contentType: "video/mp4",
      optimize: true,
    },
    deps(() => Promise.resolve(ok())),
  );
  job.start();
  expect((await settle(job)).phase).toBe("ready");
  expect(vi.mocked(post).mock.calls[0]?.[1]).toMatchObject({
    size: chosen.size,
  });
  vi.mocked(optimizeVideo).mockClear();
  serverStatus(view("ready", { duration_ms: 8000 }));
  const seller = upload(
    video(3000),
    deps(() => Promise.resolve(ok())),
  );
  seller.start();
  expect((await settle(seller)).phase).toBe("ready");
  expect(vi.mocked(optimizeVideo)).not.toHaveBeenCalled();
});
