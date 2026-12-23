import { z } from "../validation";
import {
  APIError,
  get,
  peopleShown,
  post,
  senderSession,
} from "../identity/api";
import { activePortal, portalHeaders, type Portal } from "../identity/portal";
import { uploadSchema } from "../artwork/model";
import { uploadError } from "./upload-error";
import {
  JobStore,
  UploadStop,
  defaultDeps,
  aborted,
  hex,
  type UploadDeps,
  type UploadJob,
} from "./video-upload";
import { PIC_BYTES, PICTURE_TYPES } from "./video-model";

/** Client pre-check for slot pictures; the server repeats every check. */
export function checkPicture(file: File): string {
  if (!(PICTURE_TYPES as readonly string[]).includes(file.type) || !file.size)
    return "Choose a JPEG, PNG or WebP picture.";
  if (file.size > PIC_BYTES) return "Picture is larger than 4 MB.";
  return "";
}

const mediaSchema = z.object({
  id: z.string(),
  state: z.enum([
    "pending",
    "uploaded",
    "queued",
    "ready",
    "rejected",
    "deleted",
    "scan_failed",
  ]),
  content_type: z.string(),
  size: z.number(),
  expires_at: z.string(),
});
type Media = z.infer<typeof mediaSchema>;

const PUT_RETRIES = [1000, 2000, 4000];

abstract class PictureJob extends JobStore implements UploadJob {
  readonly kind = "picture";
  protected run: AbortController | undefined;
  protected readonly portal: Portal;
  private shown: ReturnType<typeof peopleShown> = [];
  constructor(
    protected readonly file: File,
    protected readonly deps: UploadDeps,
    portal?: Portal,
  ) {
    super(file.size);
    this.portal = portal ?? activePortal();
  }
  start() {
    this.begin();
  }
  retry() {
    this.begin();
  }
  dispose() {
    this.run?.abort();
    this.run = undefined;
  }
  abstract cancel(): Promise<void>;
  protected abstract execute(signal: AbortSignal): Promise<void>;
  protected begin() {
    // An upload is sent later, and again after a refusal: only ever as the
    // person who started it (#862).
    this.shown = peopleShown(this.portal);
    this.run?.abort();
    const run = new AbortController();
    this.run = run;
    this.set({ phase: "uploading", message: "", sent: 0, percent: 0 });
    void this.execute(run.signal).catch((cause: unknown) => {
      if (run.signal.aborted) return;
      if (cause instanceof UploadStop)
        this.set({ phase: cause.phase, message: cause.message });
      else
        this.set({
          phase: "stopped",
          message: cause instanceof APIError ? cause.message : "",
        });
    });
  }
  /** PUT the file with byte progress; network/5xx failures retry briefly. */
  protected async put(
    url: string,
    contentType: string,
    timeout: number,
    signal: AbortSignal,
  ) {
    let csrf = (await senderSession(this.portal, this.shown)).csrf_token;
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      if (aborted(signal)) throw new DOMException("Aborted", "AbortError");
      if (activePortal() !== this.portal)
        throw new UploadStop(
          "stopped",
          "Upload access changed. Refresh this page and try again.",
        );
      this.set({ phase: "uploading" });
      const result = await this.deps.transport({
        url,
        body: this.file,
        headers: {
          ...portalHeaders(url.replace(/^\/api\/v1/, ""), this.portal),
          "Content-Type": contentType,
          "X-CSRF-Token": csrf,
        },
        timeout,
        signal,
        progress: (loaded) => {
          const sent = Math.min(this.file.size, loaded);
          // All bytes sent: the server is checking the picture now.
          this.set({
            sent,
            percent: Math.floor((sent / this.file.size) * 100),
            phase: sent >= this.file.size ? "checking" : "uploading",
          });
        },
      });
      if (aborted(signal)) throw new DOMException("Aborted", "AbortError");
      if (result.status >= 200 && result.status < 300) return result;
      if (result.status === 403 && !refreshed) {
        refreshed = true;
        csrf = (await senderSession(this.portal, this.shown)).csrf_token;
        continue;
      }
      if (
        (result.status === 0 || result.status >= 500) &&
        attempt < PUT_RETRIES.length
      ) {
        await this.deps.sleep(PUT_RETRIES.at(attempt) ?? 4000, signal);
        continue;
      }
      return result;
    }
  }
}

/**
 * Seller slot picture: the existing private media flow (intent, bytes,
 * finalize, scan). The caller binds the ready id to its submission slot.
 */
export class SellerPictureUpload extends PictureJob {
  private item: Media | undefined;
  private readonly requestKey = crypto.randomUUID();
  constructor(
    file: File,
    private readonly conversationId: string,
    deps: UploadDeps = defaultDeps,
    portal?: Portal,
  ) {
    super(file, deps, portal);
  }
  retryCheck = () => {
    const item = this.item;
    if (!item) return;
    this.run?.abort();
    const run = new AbortController();
    this.run = run;
    this.set({ phase: "checking", message: "" });
    void post(`/media/${item.id}/retry`, {}, z.unknown(), this.portal)
      .then(() => {
        this.item = { ...item, state: "queued" };
        return this.poll(run.signal);
      })
      .catch((cause: unknown) => {
        if (!run.signal.aborted)
          this.set({
            phase: "delayed",
            message: cause instanceof APIError ? cause.message : "",
          });
      });
  };
  async cancel() {
    this.dispose();
    const item = this.item;
    this.set({ phase: "stopped", message: "" });
    if (item)
      await post(
        `/media/${item.id}/remove`,
        {},
        z.unknown(),
        this.portal,
      ).catch(() => undefined);
  }
  protected async execute(signal: AbortSignal) {
    if (!this.item) {
      const digest = await crypto.subtle.digest(
        "SHA-256",
        await this.file.arrayBuffer(),
      );
      if (aborted(signal)) return;
      this.item = await post(
        "/media",
        {
          request_key: this.requestKey,
          conversation_id: this.conversationId,
          visibility: "public",
          checksum: hex(digest),
          size: this.file.size,
          content_type: this.file.type,
        },
        mediaSchema,
        this.portal,
      );
      this.set({ id: this.item.id });
    }
    if (aborted(signal)) return;
    if (this.item.state === "pending" || this.item.state === "uploaded") {
      // Matches the existing attachment flow: re-sending identical
      // checksummed bytes before finalize is accepted by the server.
      const result = await this.put(
        `/api/v1/media/${this.item.id}/bytes`,
        "application/octet-stream",
        60000,
        signal,
      );
      if (result.status < 200 || result.status >= 300) {
        const error = uploadError(result.status);
        throw new UploadStop(
          result.status === 422 || result.status === 413
            ? "rejected"
            : "stopped",
          result.status === 413
            ? "Too large."
            : result.status === 422
              ? "Unsupported or damaged file."
              : error.message,
        );
      }
      if (aborted(signal)) return;
      this.item = await post(
        `/media/${this.item.id}/finalize`,
        {},
        mediaSchema,
        this.portal,
      );
    }
    await this.poll(signal);
  }
  private async poll(signal: AbortSignal) {
    for (;;) {
      const item = this.item;
      if (!item || signal.aborted) return;
      if (item.state === "ready") {
        this.set({
          phase: "ready",
          id: item.id,
          sent: this.file.size,
          percent: 100,
        });
        return;
      }
      if (item.state === "rejected" || item.state === "deleted") {
        this.set({
          phase: "rejected",
          id: item.id,
          message: "Failed the safety check.",
        });
        return;
      }
      this.set({
        phase: item.state === "scan_failed" ? "delayed" : "checking",
        sent: this.file.size,
        percent: 100,
      });
      await this.deps.sleep(
        item.state === "scan_failed" ? 10000 : 1500,
        signal,
      );
      try {
        this.item = await get(`/media/${item.id}`, mediaSchema, this.portal);
      } catch (cause) {
        if (cause instanceof APIError && [401, 403, 404].includes(cause.status))
          throw cause;
      }
    }
  }
}

/**
 * Staff listing picture: the existing admin artwork upload (purpose account).
 * The server checks synchronously; `id` becomes the artwork asset path.
 */
export class ArtworkPictureUpload extends PictureJob {
  // The same id is reused on retry so a lost response recovers its result.
  private readonly uploadId = crypto.randomUUID();
  constructor(file: File, deps: UploadDeps = defaultDeps) {
    super(file, deps, "admin");
  }
  cancel() {
    // Unreferenced artwork is never published; nothing to discard.
    this.dispose();
    this.set({ phase: "stopped", message: "" });
    return Promise.resolve();
  }
  protected async execute(signal: AbortSignal) {
    const query = new URLSearchParams({
      purpose: "account",
      focus_x: "50",
      focus_y: "50",
    });
    const result = await this.put(
      `/api/v1/admin/artwork/${this.uploadId}/bytes?${query.toString()}`,
      this.file.type,
      65000,
      signal,
    );
    if (aborted(signal)) return;
    if (result.status >= 200 && result.status < 300) {
      let asset = "";
      try {
        asset = uploadSchema.parse(JSON.parse(result.body)).asset;
      } catch {
        throw new UploadStop("stopped", "");
      }
      this.set({
        phase: "ready",
        id: asset,
        sent: this.file.size,
        percent: 100,
      });
      return;
    }
    const messages: Record<number, ["rejected" | "stopped", string]> = {
      401: ["stopped", "Your admin session ended. Sign in again, then retry."],
      403: ["stopped", "Admin verification is required. Verify, then retry."],
      409: ["stopped", "This upload is still processing. Retry in a moment."],
      413: ["rejected", "Too large."],
      415: ["rejected", "Unsupported or damaged file."],
      422: ["rejected", "Failed the safety check."],
      429: ["stopped", "Too many uploads right now. Wait, then retry."],
    };
    const [phase, message] = messages[result.status] ?? ["stopped", ""];
    throw new UploadStop(phase, message);
  }
}
