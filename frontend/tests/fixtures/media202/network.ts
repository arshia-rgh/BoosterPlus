// In-memory MEDIA202 API. Uploads are scripted per file size/conversation so
// every slot state is reached deterministically; nothing leaves the page.
import { fixtureSession } from "../seller-offer/data";
import { customerSession } from "../supplier-shop/data";
import type { Submission } from "../../../app/submissions/model";
import { CONVERSATION, LEGACY_CONVERSATION, NOW, SIZE, V } from "./data";

type Plan = {
  /** Bytes of this request body reported as sent, then the request hangs. */
  loaded?: (size: number) => number;
  /** Response status after the progress event; omitted keeps it pending. */
  respond?: number;
  /** Retry-After header value for the response. */
  retryAfter?: string;
  /** Respond only after this gate opens (see `openGate`). */
  gate?: string;
};

/* Named gates hold a scripted response until the page opens them. */
const gates = new Map<string, () => void>();
const opened = new Set<string>();
function waitGate(name: string): Promise<void> {
  if (opened.has(name)) return Promise.resolve();
  return new Promise((resolve) => {
    gates.set(name, resolve);
  });
}
/** Lets a held scripted response continue (e.g. after a refused save). */
export function openGate(name: string) {
  opened.add(name);
  gates.get(name)?.();
  gates.delete(name);
}
type VideoPlan = {
  id: string;
  state?: "pending" | "rejected";
  missing?: number[];
  reject?: string;
};

/* Video intents by declared size (seller and staff routes). */
const videos = new Map<number, VideoPlan>([
  [SIZE.sellerUploading, { id: V.sellerUploading, missing: [1, 2, 3] }],
  [SIZE.sellerPaused, { id: V.sellerPaused, missing: [1, 2] }],
  [SIZE.sellerStopped, { id: V.sellerStopped, missing: [1, 2] }],
  [SIZE.sellerWaiting, { id: V.sellerWaiting, missing: [1, 2] }],
  [
    SIZE.sellerRejected,
    { id: V.sellerRejected, state: "rejected", reject: "duration" },
  ],
  [SIZE.listingUploading, { id: V.listingUploading, missing: [1, 2, 3] }],
  [SIZE.newsUploading, { id: V.newsUploading, missing: [1, 2, 3] }],
  [SIZE.sellerThrottled, { id: V.sellerThrottled, missing: [1, 2, 3] }],
  [SIZE.resume, { id: V.resume, missing: [1, 2] }],
]);
/* Seller picture intents by conversation id (the slot adapter's scope). */
const pictures = new Map<string, { id: string; finalize: string }>([
  ["uploading", { id: "pic-uploading", finalize: "queued" }],
  ["replacing", { id: "pic-replacing", finalize: "queued" }],
  ["delayed", { id: "pic-delayed", finalize: "scan_failed" }],
]);
/* Inside the sell dialog every picture shares one conversation: by size. */
const picturesBySize = new Map<number, { id: string; finalize: string }>([
  [SIZE.picUploading, { id: "pic-uploading", finalize: "queued" }],
  [SIZE.picReplacing, { id: "pic-replacing", finalize: "queued" }],
  [SIZE.picDelayed, { id: "pic-delayed", finalize: "scan_failed" }],
]);
/* Upload requests by URL fragment. */
const exactly = (bytes: number) => () => bytes;
const plans = new Map<string, Plan>([
  ["/media/pic-uploading/bytes", { loaded: (s) => Math.ceil(s * 0.425) }],
  ["/media/pic-replacing/bytes", { loaded: (s) => Math.ceil(s * 0.305) }],
  ["/media/pic-delayed/bytes", { loaded: (s) => s, respond: 200 }],
  [`/${V.sellerUploading}/chunks/1/`, { loaded: exactly(1_320_000) }],
  [`/${V.sellerPaused}/chunks/1/`, { loaded: exactly(300_000) }],
  [`/${V.sellerStopped}/chunks/1/`, { respond: 400 }],
  [`/${V.listingUploading}/chunks/1/`, { loaded: exactly(1_320_000) }],
  // The news upload is held at 42% until a save has been refused, then
  // continues to the next chunk (MEDIA202 R1: uploads survive a refused save).
  [
    `/${V.newsUploading}/chunks/1/`,
    { loaded: exactly(1_320_000), gate: "news-saved", respond: 200 },
  ],
  [`/${V.newsUploading}/chunks/2/`, { loaded: exactly(2_000_000) }],
  [
    `/${V.sellerThrottled}/chunks/1/`,
    { loaded: exactly(1_320_000), respond: 429, retryAfter: "100" },
  ],
  [`/${V.resume}/chunks/1/`, { loaded: exactly(1_000_000) }],
]);
/* Staff/seller video status reads. */
const status = new Map<string, Record<string, unknown>>([
  [
    V.resume,
    { state: "pending", missing: [1, 2], size: SIZE.resume, purpose: "seller" },
  ],
  [V.newsReady, { state: "ready", duration_ms: 161000, video_codec: "avc1" }],
  [V.newsChecking, { state: "processing", progress: 60 }],
  [V.newsHevc, { state: "ready", duration_ms: 95000, video_codec: "hvc1" }],
  // MEDIA211: about 27 Mbit/s (the owner's phone recording) and 4 Mbit/s.
  [
    V.newsHeavy,
    { state: "ready", duration_ms: 4439, video_codec: "avc1", size: 15004206 },
  ],
  [
    V.newsAdvised,
    {
      state: "ready",
      duration_ms: 161000,
      video_codec: "avc1",
      size: 80_500_000,
    },
  ],
]);
function view(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    purpose: "news",
    state: "pending",
    progress: 0,
    reject_code: "",
    size: 0,
    content_type: "video/mp4",
    container: "mp4",
    duration_ms: 0,
    width: 1920,
    height: 1080,
    video_codec: "",
    expires_at: "",
    ...extra,
  };
}

/** Minimal XMLHttpRequest for chunk/picture PUTs (progress, hang or status). */
class ScriptedRequest {
  status = 0;
  responseText = "";
  timeout = 0;
  upload: { onprogress: ((event: { loaded: number }) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;
  private url = "";
  private done = false;
  private headers = new Map<string, string>();
  open(_method: string, url: string) {
    this.url = url;
  }
  setRequestHeader() {
    /* Headers are not inspected by this fixture. */
  }
  getResponseHeader(name: string) {
    return this.headers.get(name.toLowerCase()) ?? null;
  }
  abort() {
    if (this.done) return;
    this.done = true;
    this.status = 0;
    this.onabort?.();
  }
  send(body: Blob) {
    const key = [...plans.keys()].find((fragment) =>
      this.url.includes(fragment),
    );
    const plan: Plan = key ? (plans.get(key) ?? {}) : { respond: 404 };
    setTimeout(() => {
      if (this.done) return;
      if (plan.loaded)
        this.upload.onprogress?.({ loaded: plan.loaded(body.size) });
      const respond = plan.respond;
      if (respond === undefined) return;
      const finish = () => {
        setTimeout(() => {
          if (this.done) return;
          this.done = true;
          this.status = respond;
          this.responseText = "{}";
          if (plan.retryAfter) this.headers.set("retry-after", plan.retryAfter);
          this.onload?.();
        }, 20);
      };
      if (plan.gate) void waitGate(plan.gate).then(finish);
      else finish();
    }, 40);
  }
}

/** Global connection state for the "Waiting for connection" slot. */
export const connection = { offline: false };

export type Options = {
  /** Customer views read a signed-out session unless they upload. */
  signedIn: boolean;
  account?: unknown;
  /** Video download grant behaviour: ok, hang (Preparing…) or fail. */
  download: string;
  /** The sell dialog's draft: slot binds update it in memory. */
  draft?: Submission | undefined;
  /** Slot whose removal is never confirmed (bind "" answers 503). */
  uncertainRemoval?: string | undefined;
};

export function installNetwork(options: Options) {
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    get: () => !connection.offline,
  });
  window.XMLHttpRequest = ScriptedRequest as unknown as typeof XMLHttpRequest;
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = new URL(
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url,
      location.href,
    );
    if (url.origin !== location.origin || !url.pathname.startsWith("/api/v1/"))
      return original(input, init);
    const path = url.pathname.slice("/api/v1".length),
      method = init?.method ?? "GET",
      body = (
        typeof init?.body === "string" ? JSON.parse(init.body) : {}
      ) as Record<string, unknown>;
    const send = (data: unknown, code = 200) =>
      Promise.resolve(
        new Response(JSON.stringify(data), {
          status: code,
          headers: { "Content-Type": "application/json" },
        }),
      );
    const session = /^\/auth\/portals\/(\w+)\/session$/.exec(path);
    if (session) {
      const portal = session[1];
      if (portal === "admin")
        return send({ ...fixtureSession, capabilities: ["admin", "owner"] });
      return send(
        options.signedIn
          ? customerSession
          : { ...customerSession, user: null, capabilities: [] },
      );
    }
    /* Seller picture: intent, bytes (XHR), finalize, scan. */
    if (path === "/media" && method === "POST") {
      const plan =
        picturesBySize.get(Number(body.size)) ??
        pictures.get(String(body.conversation_id));
      if (!plan) return send({ code: "not_found" }, 404);
      return send({
        id: plan.id,
        state: "pending",
        content_type: body.content_type,
        size: body.size,
        expires_at: "",
      });
    }
    const picture = /^\/media\/(pic-[a-z]+)(\/finalize)?$/.exec(path);
    if (picture) {
      const plan = [...pictures.values()].find((p) => p.id === picture[1]);
      return send({
        id: picture[1],
        state: plan?.finalize ?? "queued",
        content_type: "image/png",
        size: 1,
        expires_at: "",
      });
    }
    /* Chunked video intents (seller /media/videos, staff /admin/media/videos). */
    if (/^(?:\/admin)?\/media\/videos$/.test(path) && method === "POST") {
      const plan = videos.get(Number(body.size));
      if (!plan) return send({ code: "invalid_request" }, 422);
      return send(
        view(plan.id, {
          purpose: body.purpose,
          state: plan.state ?? "pending",
          missing: plan.missing ?? [],
          reject_code: plan.reject ?? "",
          size: body.size,
        }),
      );
    }
    const videoStatus =
      /^(?:\/admin)?\/media\/videos\/([0-9a-f-]+)\/status$/.exec(path);
    if (videoStatus) {
      const id = videoStatus[1] ?? "";
      const known = status.get(id);
      return known
        ? send(view(id, known))
        : send(view(id, { state: "pending", missing: [1, 2, 3] }));
    }
    /* Private grants: previews play; downloads follow ?download=. */
    const videoGrant =
      /^(?:\/admin)?\/media\/videos\/([0-9a-f-]+)\/(preview|download)$/.exec(
        path,
      );
    if (videoGrant && method === "POST") {
      const [, id = "", action] = videoGrant;
      const scope = path.startsWith("/admin") ? "/admin" : "";
      if (action === "download" && options.download === "hang")
        return new Promise<Response>(() => {
          /* Never answers: the button keeps showing Preparing…. */
        });
      if (action === "download" && options.download === "fail")
        return send({ code: "internal_error" }, 503);
      return send({
        url: `/api/v1${scope}/media/videos/${id}/content?expires=1&signature=fixture`,
      });
    }
    const imageGrant = /^(\/admin)?\/media\/([^/]+)\/grant$/.exec(path);
    if (imageGrant && method === "POST")
      return send({
        url: `/api/v1${imageGrant[1] ?? ""}/media/${imageGrant[2] ?? ""}/content?expires=1&signature=fixture`,
      });
    if (/\/(remove|retry|finalize)$/.test(path) && method === "POST")
      return send({});
    /* Sell dialog: binding a slot stores the ready upload on the draft. */
    const bind = /^\/submissions\/([^/]+)\/media$/.exec(path);
    if (bind && method === "POST" && options.draft) {
      const draft = options.draft;
      const slot = typeof body.slot === "string" ? body.slot : "";
      const media = typeof body.media_id === "string" ? body.media_id : "";
      if (!media && slot === options.uncertainRemoval)
        return send({ code: "internal_error" }, 503);
      draft.media = draft.media.filter(
        (item) => item.slot !== slot || !item.current,
      );
      if (media)
        draft.media.push({
          slot: slot as Submission["media"][number]["slot"],
          kind: slot === "video" ? "video" : "image",
          id: media,
          current: true,
          state: "ready",
          size: 1258291,
          content_type: slot === "video" ? "video/mp4" : "image/png",
          bound_at: NOW,
        });
      draft.submission = {
        ...draft.submission,
        version: draft.submission.version + 1,
      };
      return send(structuredClone(draft));
    }
    /* Legacy screenshots are detected from the submission thread. */
    const thread = /\/conversations\/([^/]+)\/messages$/.exec(path);
    if (thread)
      return send({
        messages:
          thread[1] === LEGACY_CONVERSATION
            ? [
                {
                  purpose: "message",
                  id: "legacy-message",
                  sequence: 1,
                  sender_label: "Seller",
                  sender_role: "customer",
                  visibility: "public",
                  body: "Screenshots of my account",
                  attachments: ["legacy-attachment"],
                  created_at: NOW,
                },
              ]
            : [],
        next: 0,
        latest: thread[1] === CONVERSATION ? 0 : 1,
      });
    if (/^\/accounts\/[0-9a-f-]+$/.test(path) && options.account)
      return send(options.account);
    if (path === "/games") return send({ games: [], next: "" });
    // The sell form reads the live game before it lets a draft be sent.
    if (path.startsWith("/catalog/games/") && options.draft)
      return send(options.draft.offer);
    return send({ code: "not_found" }, 404);
  };
  return original;
}
