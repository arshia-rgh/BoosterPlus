import { useCallback, useSyncExternalStore } from "react";
import { z } from "../validation";
import { APIError, get, post, sessionSchema } from "../identity/api";
import { activePortal, portalHeaders, type Portal } from "../identity/portal";
import { retryTime } from "../ui/retry-time";
import { optimizeVideo } from "./optimize";
import {
  RESUME_H,
  VID_BYTES,
  VID_MAX_MS,
  VIDEO_TYPES,
  chunkCount,
  chunkRange,
  rejectMessage,
  sniffVideo,
  videoViewSchema,
  type VideoContentType,
  type VideoPurpose,
  type VideoView,
} from "./video-model";
import { sending } from "../site/chunk-reload";

/** Shared lifecycle of one slot upload (pictures and chunked videos). */
export type UploadPhase =
  | "preparing"
  | "uploading"
  | "paused"
  | "waiting"
  | "checking"
  | "delayed"
  | "ready"
  | "rejected"
  | "stopped";

export type UploadSnapshot = {
  phase: UploadPhase;
  /** Bytes confirmed by the server plus bytes of the chunk in flight. */
  sent: number;
  total: number;
  /** 0–100: hashing progress while preparing, byte progress otherwise. */
  percent: number;
  /** Plain extra reason for rejected/stopped states; never provider details. */
  message: string;
  /** Media id, video id or artwork asset path once known. */
  id: string;
  view?: VideoView | undefined;
  /** Server throttling: the upload continues automatically after this time. */
  throttledUntil?: number | undefined;
  /** An unfinished upload of the same file is being continued. */
  resumed: boolean;
  /** A stored unfinished upload belonged to a different file. */
  restarted: boolean;
  /** Preparing is converting the video for streaming (MEDIA211). */
  optimizing?: boolean | undefined;
  /** The converted file that is uploaded instead of the chosen one. */
  converted?: File | undefined;
};

export interface UploadJob {
  readonly kind: "picture" | "video";
  subscribe(listener: () => void): () => void;
  snapshot(): UploadSnapshot;
  start(): void;
  pause?: () => void;
  resume?: () => void;
  /** Continue after a stop (only the missing work is repeated). */
  retry(): void;
  /** Ask the server to repeat a delayed safety check. */
  retryCheck?: () => void;
  /** Stop and discard the unbound server upload. */
  cancel(): Promise<void>;
  /** Stop local work without discarding (unmount/close); resume stays possible. */
  dispose(): void;
}

export class JobStore {
  private listeners = new Set<() => void>();
  protected state: UploadSnapshot;
  constructor(total: number) {
    this.state = {
      phase: "preparing",
      sent: 0,
      total,
      percent: 0,
      message: "",
      id: "",
      resumed: false,
      restarted: false,
    };
  }
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  snapshot(): UploadSnapshot {
    return this.state;
  }
  protected set(next: Partial<UploadSnapshot>) {
    this.state = { ...this.state, ...next };
    for (const listener of [...this.listeners]) listener();
  }
}

/** Subscribe a component to an upload job (null when idle). */
export function useUploadJob(job: UploadJob | null): UploadSnapshot | null {
  const subscribe = useCallback(
    (listener: () => void) =>
      job
        ? job.subscribe(listener)
        : () => {
            /* No job, nothing to unsubscribe. */
          },
    [job],
  );
  return useSyncExternalStore(
    subscribe,
    () => job?.snapshot() ?? null,
    () => null,
  );
}

export class UploadStop extends Error {
  constructor(
    readonly phase: "rejected" | "stopped",
    message: string,
  ) {
    super(message);
  }
}

export type ChunkRequest = {
  url: string;
  body: Blob;
  headers: Record<string, string>;
  timeout: number;
  signal: AbortSignal;
  progress: (loaded: number) => void;
};
export type ChunkResult = {
  /** 0 for network failure, timeout or abort. */
  status: number;
  retryAfter: string | null;
  body: string;
};
export type ChunkTransport = (request: ChunkRequest) => Promise<ChunkResult>;

/** One XHR per chunk: the Blob slice streams from disk with byte progress. */
export const xhrTransport: ChunkTransport = (request) =>
  new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = (status: number) => {
      if (settled) return;
      settled = true;
      request.signal.removeEventListener("abort", abort);
      resolve({
        status,
        retryAfter: status ? xhr.getResponseHeader("Retry-After") : null,
        body: status ? xhr.responseText : "",
      });
    };
    const abort = () => {
      xhr.abort();
      finish(0);
    };
    if (request.signal.aborted) {
      finish(0);
      return;
    }
    xhr.open("PUT", request.url);
    for (const [name, value] of Object.entries(request.headers))
      xhr.setRequestHeader(name, value);
    xhr.timeout = request.timeout;
    xhr.upload.onprogress = (event) => {
      request.progress(event.loaded);
    };
    xhr.onload = () => {
      finish(xhr.status);
    };
    xhr.onerror = () => {
      finish(0);
    };
    xhr.ontimeout = () => {
      finish(0);
    };
    xhr.onabort = () => {
      finish(0);
    };
    request.signal.addEventListener("abort", abort, { once: true });
    xhr.send(request.body);
  });

export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (aborted(signal)) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    const stop = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", stop, { once: true });
  });
}

export type UploadDeps = {
  transport: ChunkTransport;
  sleep: (ms: number, signal: AbortSignal) => Promise<void>;
  now: () => number;
  online: () => boolean;
};
export const defaultDeps: UploadDeps = {
  transport: xhrTransport,
  sleep,
  now: () => Date.now(),
  online: () => typeof navigator === "undefined" || navigator.onLine,
};

/** Backoff for network/5xx/503 chunk failures (Retry-After takes precedence). */
export const CHUNK_BACKOFF = [1000, 2000, 4000, 8000, 16000];
const CHUNK_TIMEOUT = 90000;
const MAX_RETRY_WAIT = 120000;

/** Waits until the browser reports a connection, or the run is aborted. */
function waitOnline(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      window.removeEventListener("online", done);
      signal.removeEventListener("abort", stop);
      resolve();
    };
    const stop = () => {
      window.removeEventListener("online", done);
      reject(new DOMException("Aborted", "AbortError"));
    };
    window.addEventListener("online", done);
    signal.addEventListener("abort", stop, { once: true });
  });
}

/** Re-reads the signal after awaits (flow narrowing assumes it unchanged). */
export function aborted(signal: AbortSignal): boolean {
  return signal.aborted;
}

export function hex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
}

/* -------------------------------------------------------------------------- */
/* Resume records: {request_key, size, lastModified} only — never the filename. */

export type ResumeRecord = {
  request_key: string;
  size: number;
  lastModified: number;
  saved_at: number;
  id?: string | undefined;
  percent?: number | undefined;
};
const resumeSchema = z.object({
  request_key: z.string().min(1).max(64),
  size: z.number().int().positive(),
  lastModified: z.number(),
  saved_at: z.number(),
  id: z.string().max(64).optional(),
  percent: z.number().min(0).max(100).optional(),
});
export function resumeKey(scope: string, slot: string): string {
  return `video-upload:${scope}:${slot}`;
}
export function readResume(
  key: string,
  hours: number,
  now = Date.now(),
): ResumeRecord | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = resumeSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || now - parsed.data.saved_at > hours * 3600 * 1000) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}
export function writeResume(key: string, record: ResumeRecord) {
  try {
    window.localStorage.setItem(key, JSON.stringify(record));
  } catch {
    /* Storage unavailable: the upload continues without resume support. */
  }
}
export function clearResume(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* Storage unavailable. */
  }
}

/* -------------------------------------------------------------------------- */
/* Client pre-checks. The server repeats every check. */

/** Reads only the first 64 bytes. Returns the declared type or a plain error. */
export async function checkVideoFile(
  file: File,
): Promise<{ contentType: VideoContentType } | { error: string }> {
  if (file.size > VID_BYTES) return { error: "Video is larger than 256 MB." };
  if (
    file.size < 12 ||
    (file.type !== "" &&
      !(VIDEO_TYPES as readonly string[]).includes(file.type))
  )
    return { error: "Choose an MP4 or MOV video." };
  let head: Uint8Array;
  try {
    head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  } catch {
    return { error: "This file can't be read. Choose it again." };
  }
  const sniffed = sniffVideo(head);
  if (!sniffed) return { error: "Choose an MP4 or MOV video." };
  const declared = (VIDEO_TYPES as readonly string[]).includes(file.type)
    ? (file.type as VideoContentType)
    : sniffed;
  return { contentType: declared };
}

/**
 * Reads the duration from local metadata when the browser can decode it.
 * Returns undefined when unknown; the server then checks the duration.
 */
export function probeVideoDuration(
  url: string,
  timeout = 4000,
): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(undefined);
      return;
    }
    const video = document.createElement("video");
    let settled = false;
    const finish = (value: number | undefined) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.removeAttribute("src");
      try {
        video.load();
      } catch {
        /* Unsupported in this environment. */
      }
      resolve(value);
    };
    const timer = setTimeout(() => {
      finish(undefined);
    }, timeout);
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      finish(
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.round(video.duration * 1000)
          : undefined,
      );
    };
    video.onerror = () => {
      finish(undefined);
    };
    video.src = url;
  });
}
export function tooLong(durationMs: number | undefined): boolean {
  // Allow container rounding; the server enforces the exact 600 s bound.
  return durationMs !== undefined && durationMs > VID_MAX_MS + 500;
}

/* -------------------------------------------------------------------------- */

export type VideoUploadOptions = {
  purpose: VideoPurpose;
  /** Required for seller videos; forbidden otherwise. */
  submissionId?: string | undefined;
  /** Resume scope when there is no submission (e.g. listing or article id). */
  resumeScope?: string | undefined;
  slot: string;
  contentType: VideoContentType;
  portal?: Portal;
  /** Convert to a light, fast-start MP4 before upload (public staff videos). */
  optimize?: boolean | undefined;
};

export function videoBase(purpose: VideoPurpose): string {
  return purpose === "seller" ? "/media/videos" : "/admin/media/videos";
}
export function videoResumeKey(
  options: Pick<
    VideoUploadOptions,
    "purpose" | "submissionId" | "resumeScope" | "slot"
  >,
): string {
  return resumeKey(
    options.submissionId ?? options.resumeScope ?? options.purpose,
    options.slot,
  );
}
export function resumeHours(purpose: VideoPurpose): number {
  return purpose === "seller" ? RESUME_H.seller : RESUME_H.staff;
}

function stop(message: string): UploadStop {
  return new UploadStop("stopped", message);
}
function rejected(message: string): UploadStop {
  return new UploadStop("rejected", message);
}

function rejectCode(body: string): string {
  try {
    const parsed = z
      .object({
        reject_code: z.string().optional(),
        code: z.string().optional(),
      })
      .safeParse(JSON.parse(body));
    return parsed.success ? (parsed.data.reject_code ?? "") : "";
  } catch {
    return "";
  }
}

/**
 * Chunked, resumable video upload (ENGINEERING_DESIGN §4.5).
 * Hashes and sends one 4 MiB slice at a time; the whole file is never read.
 */
export class VideoUpload extends JobStore implements UploadJob {
  readonly kind = "video";
  private readonly base: string;
  private readonly key: string;
  private readonly portal: Portal;
  private checksums: string[] = [];
  private requestKey = "";
  private view: VideoView | undefined;
  private missing = new Set<number>();
  private run: AbortController | undefined;
  private chunk: AbortController | undefined;
  private csrf = "";
  private conflicts = 0;
  private readonly offline = () => {
    // Abort the chunk in flight immediately; the loop then waits for "online".
    this.chunk?.abort();
  };

  private optimized = false;
  private contentType: VideoContentType;
  /** The chosen file: resume records identify it, not a converted copy. */
  private readonly chosen: File;

  constructor(
    private file: File,
    private readonly options: VideoUploadOptions,
    private readonly deps: UploadDeps = defaultDeps,
  ) {
    super(file.size);
    this.contentType = options.contentType;
    this.chosen = file;
    this.base = videoBase(options.purpose);
    this.key = videoResumeKey(options);
    this.portal = options.portal ?? activePortal();
  }

  start() {
    this.begin();
  }
  resume() {
    if (["paused", "stopped", "waiting"].includes(this.state.phase))
      this.begin();
  }
  retry() {
    this.begin();
  }
  pause() {
    if (!["preparing", "uploading", "waiting"].includes(this.state.phase))
      return;
    this.halt();
    this.set({
      phase: "paused",
      throttledUntil: undefined,
      sent: this.confirmed(),
      percent: this.checksums.length ? this.percentOf(this.confirmed()) : 0,
    });
  }
  retryCheck() {
    const view = this.view;
    if (!view) return;
    this.halt();
    const run = new AbortController();
    this.run = run;
    this.set({ phase: "checking", message: "" });
    void (async () => {
      try {
        await post(
          `${this.base}/${view.id}/retry`,
          {},
          z.unknown(),
          this.portal,
        );
        if (run.signal.aborted) return;
        await this.refresh();
        await this.drive(run.signal);
      } catch (cause) {
        if (!run.signal.aborted) this.fail(cause);
      }
    })();
  }
  async cancel() {
    this.halt();
    clearResume(this.key);
    const view = this.view;
    this.set({ phase: "stopped", message: "" });
    if (view)
      await post(
        `${this.base}/${view.id}/remove`,
        {},
        z.unknown(),
        this.portal,
      ).catch(() => undefined);
  }
  dispose() {
    this.halt();
  }

  private halt() {
    this.run?.abort();
    this.chunk?.abort();
    this.run = undefined;
    if (typeof window !== "undefined")
      window.removeEventListener("offline", this.offline);
  }

  private begin() {
    this.halt();
    const run = new AbortController();
    this.run = run;
    if (typeof window !== "undefined")
      window.addEventListener("offline", this.offline);
    this.set({ message: "", throttledUntil: undefined });
    // The whole run counts as sending, waits and retries too (card #442).
    void sending(this.execute(run.signal)).finally(() => {
      if (this.run === run && typeof window !== "undefined")
        window.removeEventListener("offline", this.offline);
    });
  }

  private async execute(signal: AbortSignal) {
    try {
      if (activePortal() !== this.portal)
        throw stop("Upload access changed. Refresh this page and try again.");
      if (this.options.optimize && !this.optimized) await this.optimize(signal);
      if (aborted(signal)) return;
      if (!this.checksums.length) await this.prepare(signal);
      if (aborted(signal)) return;
      if (this.view) await this.refresh();
      else await this.intent();
      if (aborted(signal)) return;
      await this.drive(signal);
    } catch (cause) {
      if (!aborted(signal)) this.fail(cause);
    }
  }

  /** Sends missing chunks, finalizes, then polls until a terminal state. */
  private async drive(signal: AbortSignal) {
    this.conflicts = 0;
    let finalizations = 0;
    for (;;) {
      if (aborted(signal)) return;
      const view = this.view;
      if (!view) throw stop("");
      if (view.state === "pending") {
        await this.sendMissing(signal);
        if (aborted(signal)) return;
        if (this.view?.state === "pending" && this.missing.size === 0) {
          // Bounded: a server that keeps answering "pending" stops the upload.
          if (++finalizations > 5) throw stop("");
          await this.finalize();
        }
        continue;
      }
      if (view.state === "ready") {
        clearResume(this.key);
        this.set({
          phase: "ready",
          id: view.id,
          view,
          sent: this.file.size,
          percent: 100,
          message: "",
        });
        return;
      }
      if (view.state === "rejected") {
        clearResume(this.key);
        this.set({
          phase: "rejected",
          id: view.id,
          view,
          message: rejectMessage(view.reject_code),
        });
        return;
      }
      await this.poll(signal);
    }
  }

  /** One conversion per job; the converted file replaces the chosen one. */
  private async optimize(signal: AbortSignal) {
    this.set({ phase: "preparing", percent: 0, sent: 0, optimizing: true });
    const converted = await optimizeVideo(this.file, signal, (percent) => {
      this.set({ percent });
    });
    if (aborted(signal)) return;
    this.optimized = true;
    if (converted) {
      this.file = converted;
      this.contentType = "video/mp4";
    }
    this.set({
      optimizing: false,
      total: this.file.size,
      percent: 0,
      converted: converted ?? undefined,
    });
  }

  private async prepare(signal: AbortSignal) {
    const count = chunkCount(this.file.size);
    if (this.file.size < 1 || this.file.size > VID_BYTES || count < 1)
      throw rejected("Too large.");
    this.set({ phase: "preparing", percent: 0, sent: 0 });
    const head = new Uint8Array(await this.read(0, 64));
    if (!sniffVideo(head)) throw rejected("Unsupported or damaged file.");
    const sums: string[] = [];
    for (let index = 0; index < count; index++) {
      if (aborted(signal)) return;
      const [start, end] = chunkRange(this.file.size, index);
      // One slice at a time: peak memory is a single 4 MiB chunk.
      const buffer = await this.read(start, end);
      sums.push(hex(await crypto.subtle.digest("SHA-256", buffer)));
      this.set({ percent: Math.floor(((index + 1) / count) * 100) });
    }
    if (aborted(signal)) return;
    this.checksums = sums;
  }

  private async read(start: number, end: number): Promise<ArrayBuffer> {
    try {
      return await this.file.slice(start, end).arrayBuffer();
    } catch {
      throw rejected("This file changed or can't be read. Choose it again.");
    }
  }

  private async intent() {
    const hours = resumeHours(this.options.purpose);
    const stored = readResume(this.key, hours, this.deps.now());
    if (this.file !== this.chosen) {
      // Each conversion yields new bytes, so an earlier attempt can't be
      // continued; remove its pending upload so it doesn't hold the staff
      // quota, and start fresh without a "different file" note (M211-E-12).
      if (stored?.id)
        await post(
          `${this.base}/${stored.id}/remove`,
          {},
          z.unknown(),
          this.portal,
        ).catch(() => undefined);
      this.newKey();
      this.set({ resumed: false, restarted: false });
      this.accept(await this.createIntent());
      return;
    }
    const same =
      !!stored &&
      stored.size === this.chosen.size &&
      stored.lastModified === this.chosen.lastModified;
    if (same) this.requestKey = stored.request_key;
    else this.newKey();
    this.set({ resumed: same, restarted: !!stored && !same });
    try {
      this.accept(await this.createIntent());
    } catch (cause) {
      // The same key with different checksums: the file changed. Start anew.
      if (same && cause instanceof APIError && cause.status === 409) {
        this.newKey();
        this.set({ resumed: false, restarted: true });
        this.accept(await this.createIntent());
        return;
      }
      throw cause;
    }
  }

  private newKey() {
    this.requestKey = crypto.randomUUID();
    writeResume(this.key, {
      request_key: this.requestKey,
      size: this.chosen.size,
      lastModified: this.chosen.lastModified,
      saved_at: this.deps.now(),
    });
  }

  private createIntent(): Promise<VideoView> {
    return post(
      this.base,
      {
        request_key: this.requestKey,
        purpose: this.options.purpose,
        ...(this.options.purpose === "seller" && this.options.submissionId
          ? { submission_id: this.options.submissionId }
          : {}),
        size: this.file.size,
        content_type: this.contentType,
        chunks: this.checksums,
      },
      videoViewSchema,
      this.portal,
    );
  }

  private accept(view: VideoView) {
    this.view = view;
    this.missing = new Set(
      view.state === "pending"
        ? (view.missing ?? []).filter(
            (index) => index >= 0 && index < this.checksums.length,
          )
        : [],
    );
    const sent = view.state === "pending" ? this.confirmed() : this.file.size;
    this.set({
      id: view.id,
      view,
      sent,
      percent: this.percentOf(sent),
    });
    if (view.state === "pending")
      writeResume(this.key, {
        request_key: this.requestKey,
        size: this.chosen.size,
        lastModified: this.chosen.lastModified,
        saved_at:
          readResume(
            this.key,
            resumeHours(this.options.purpose),
            this.deps.now(),
          )?.saved_at ?? this.deps.now(),
        id: view.id,
        percent: this.percentOf(sent),
      });
  }

  private async refresh() {
    const view = this.view;
    if (!view) return;
    this.accept(
      await get(`${this.base}/${view.id}/status`, videoViewSchema, this.portal),
    );
  }

  private confirmed(): number {
    let missing = 0;
    for (const index of this.missing) {
      const [start, end] = chunkRange(this.file.size, index);
      missing += end - start;
    }
    return this.file.size - missing;
  }
  private percentOf(bytes: number): number {
    return this.file.size
      ? Math.min(100, Math.floor((bytes / this.file.size) * 100))
      : 0;
  }

  private async sendMissing(signal: AbortSignal) {
    while (this.view?.state === "pending" && this.missing.size) {
      if (aborted(signal)) return;
      const next = Math.min(...this.missing);
      const sent = await this.sendChunk(next, signal);
      if (aborted(signal)) return;
      if (sent) {
        this.missing.delete(next);
        const confirmed = this.confirmed();
        this.set({ sent: confirmed, percent: this.percentOf(confirmed) });
        const stored = readResume(
          this.key,
          resumeHours(this.options.purpose),
          this.deps.now(),
        );
        if (stored)
          writeResume(this.key, {
            ...stored,
            percent: this.percentOf(confirmed),
          });
      }
    }
  }

  private async session(force = false) {
    if (this.csrf && !force) return;
    this.csrf = (
      await get("/auth/session", sessionSchema, this.portal)
    ).csrf_token;
  }

  /** Returns true when the chunk was stored; false after a status refresh. */
  private async sendChunk(index: number, signal: AbortSignal) {
    const view = this.view;
    if (!view) return false;
    const [start, end] = chunkRange(this.file.size, index);
    const url = `/api/v1${this.base}/${view.id}/chunks/${String(index)}/bytes`;
    let attempt = 0;
    let csrfRefreshed = false;
    await this.session();
    for (;;) {
      if (aborted(signal)) return false;
      if (!this.deps.online()) {
        this.set({ phase: "waiting" });
        await waitOnline(signal);
        continue;
      }
      if (activePortal() !== this.portal)
        throw stop("Upload access changed. Refresh this page and try again.");
      this.set({ phase: "uploading" });
      const chunk = new AbortController();
      this.chunk = chunk;
      const abort = () => {
        chunk.abort();
      };
      signal.addEventListener("abort", abort, { once: true });
      const base = this.confirmed();
      const result = await this.deps
        .transport({
          url,
          body: this.file.slice(start, end),
          headers: {
            ...portalHeaders(this.base, this.portal),
            "Content-Type": "application/octet-stream",
            "X-CSRF-Token": this.csrf,
          },
          timeout: CHUNK_TIMEOUT,
          signal: chunk.signal,
          progress: (loaded) => {
            const sent = Math.min(this.file.size, base + loaded);
            this.set({ sent, percent: this.percentOf(sent) });
          },
        })
        .finally(() => {
          signal.removeEventListener("abort", abort);
          if (this.chunk === chunk) this.chunk = undefined;
        });
      if (aborted(signal)) return false;
      const { status } = result;
      if (status >= 200 && status < 300) return true;
      const wait = retryTime(result.retryAfter, this.deps.now());
      const delay =
        wait === undefined ? undefined : Math.max(0, wait - this.deps.now());
      if (status === 0 && !this.deps.online()) continue;
      if (status === 0 || status === 408 || status >= 500) {
        if (attempt >= CHUNK_BACKOFF.length) throw stop("");
        const backoff = CHUNK_BACKOFF.at(attempt) ?? 16000;
        attempt++;
        await this.deps.sleep(
          Math.min(MAX_RETRY_WAIT, delay ?? backoff),
          signal,
        );
        continue;
      }
      if (status === 429) {
        if (
          attempt >= CHUNK_BACKOFF.length ||
          delay === undefined ||
          delay > MAX_RETRY_WAIT
        )
          throw stop("Too many uploads right now. Try again later.");
        attempt++;
        this.set({ throttledUntil: this.deps.now() + delay });
        await this.deps.sleep(delay, signal);
        this.set({ throttledUntil: undefined });
        continue;
      }
      if (status === 409) {
        // Already finalized or state moved on: the server view decides.
        if (++this.conflicts > 5) throw stop("");
        await this.refresh();
        return false;
      }
      if (status === 422) {
        clearResume(this.key);
        throw rejected(rejectMessage(rejectCode(result.body)));
      }
      if (status === 413) {
        clearResume(this.key);
        throw rejected("Too large.");
      }
      if (status === 403 && !csrfRefreshed) {
        csrfRefreshed = true;
        await this.session(true);
        continue;
      }
      if (status === 401)
        throw stop("Your sign-in has expired. Sign in again, then retry.");
      if (status === 403)
        throw stop("Upload access changed. Refresh this page and try again.");
      if (status === 404) {
        clearResume(this.key);
        this.view = undefined;
        this.missing.clear();
        throw stop(
          "This upload is no longer available. Choose the video again.",
        );
      }
      throw stop("");
    }
  }

  private async finalize() {
    const view = this.view;
    if (!view) return;
    try {
      this.accept(
        await post(
          `${this.base}/${view.id}/finalize`,
          {},
          videoViewSchema,
          this.portal,
        ),
      );
    } catch (cause) {
      if (cause instanceof APIError && cause.status === 409) {
        if (++this.conflicts > 5) throw stop("");
        await this.refresh();
        return;
      }
      throw cause;
    }
  }

  /** Polls status every 3 s, backing off to 10 s, until the state changes. */
  private async poll(signal: AbortSignal) {
    let delay = 3000;
    const state = this.view?.state;
    for (;;) {
      const view = this.view;
      if (!view || view.state !== state) return;
      this.set({
        phase: view.state === "scan_failed" ? "delayed" : "checking",
        sent: this.file.size,
        percent: 100,
      });
      await this.deps.sleep(delay, signal);
      delay = Math.min(10000, delay + 1750);
      try {
        await this.refresh();
      } catch (cause) {
        if (cause instanceof APIError && [401, 403, 404].includes(cause.status))
          throw cause;
        // Checking continues on the server; keep trying quietly.
        delay = 10000;
      }
    }
  }

  private fail(cause: unknown) {
    this.halt();
    if (cause instanceof UploadStop) {
      this.set({
        phase: cause.phase,
        message: cause.message,
        throttledUntil: undefined,
      });
      return;
    }
    if (cause instanceof APIError) {
      let message = cause.message;
      if (cause.code === "media_limited")
        message =
          "Upload limit reached. Remove an unfinished video or try later.";
      else if (cause.code === "media_capacity")
        message = "Video storage is busy. Try again later.";
      else if (cause.code === "media_conflict")
        message = "This upload changed. Choose the video again.";
      else if (cause.status === 422) {
        clearResume(this.key);
        this.set({
          phase: "rejected",
          message: "Unsupported or damaged file.",
          throttledUntil: undefined,
        });
        return;
      }
      this.set({ phase: "stopped", message, throttledUntil: undefined });
      return;
    }
    this.set({ phase: "stopped", message: "", throttledUntil: undefined });
  }
}

/** Server view for a stored unfinished upload (reopened draft), if still pending. */
export async function unfinishedVideo(
  purpose: VideoPurpose,
  record: ResumeRecord,
  portal: Portal = activePortal(),
): Promise<VideoView | null> {
  if (!record.id) return null;
  try {
    const view = await get(
      `${videoBase(purpose)}/${record.id}/status`,
      videoViewSchema,
      portal,
    );
    return view.state === "pending" ? view : null;
  } catch {
    return null;
  }
}

/** Best-effort discard of an unbound upload (e.g. an abandoned resume record). */
export async function discardVideo(
  purpose: VideoPurpose,
  id: string,
  portal: Portal = activePortal(),
) {
  await post(`${videoBase(purpose)}/${id}/remove`, {}, z.unknown(), portal);
}
