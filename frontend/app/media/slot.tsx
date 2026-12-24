import { mediaMessage } from "./messages";
import { useI18n } from "../i18n/provider";
import {
  useMemo,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { errorMessage } from "../identity/api";
import { Icon } from "../ui/icon";
import { MediaGlyph } from "./glyph";
import {
  ArtworkPictureUpload,
  SellerPictureUpload,
  checkPicture,
} from "./picture-upload";
import {
  PICTURE_TYPES,
  formatDuration,
  formatProgressMB,
  type VideoPurpose,
} from "./video-model";
import {
  VideoUpload,
  checkVideoFile,
  clearResume,
  discardVideo,
  probeVideoDuration,
  readResume,
  resumeHours,
  tooLong,
  unfinishedVideo,
  useUploadJob,
  videoResumeKey,
  type UploadJob,
  type UploadSnapshot,
} from "./video-upload";
import "./slot.css";

/** What the parent currently has saved for this slot. */
export type MediaSlotItem = {
  id: string;
  kind: "image" | "video";
  /** Server state when known (seller `SlotMedia.state`); omitted means ready. */
  state?: string | undefined;
  /** Picture preview or playable video URL (public, signed or local). */
  src?: string | undefined;
  durationMs?: number | undefined;
  size?: number | undefined;
  contentType?: string | undefined;
};

export type MediaSlotAdapter =
  /** Seller slot picture: private media intent in the submission thread. */
  | { kind: "seller-picture"; conversationId: string }
  /** Staff listing picture/thumbnail: admin artwork, purpose account. */
  | { kind: "artwork" }
  /** Chunked video: seller (with submissionId) or staff listing/news. */
  | {
      kind: "video";
      purpose: VideoPurpose;
      submissionId?: string | undefined;
      /** Resume scope without a submission, e.g. the listing or article id. */
      resumeScope?: string | undefined;
      /** Resume key slot name; defaults to "video". */
      slot?: string | undefined;
    };

export type SlotPhase =
  | "empty"
  | "invalid"
  | "preparing"
  | "uploading"
  | "paused"
  | "waiting"
  | "checking"
  | "delayed"
  | "ready"
  | "rejected"
  | "stopped"
  | "removing"
  | "removal_uncertain";

/**
 * - sending: bytes are still being prepared/sent (or paused): closing stops them.
 * - checking: all bytes sent; the server is checking (closing is safe).
 * - blocked: needs a user decision (rejected, stopped, invalid, removal uncertain).
 * - idle: empty or ready.
 */
export type MediaActivity = "idle" | "sending" | "checking" | "blocked";

export function slotActivity(phase: SlotPhase): MediaActivity {
  switch (phase) {
    case "preparing":
    case "uploading":
    case "paused":
    case "waiting":
      return "sending";
    case "checking":
    case "delayed":
    case "removing":
      return "checking";
    case "rejected":
    case "stopped":
    case "invalid":
    case "removal_uncertain":
      return "blocked";
    default:
      return "idle";
  }
}

export type MediaSlotProps = {
  title: string;
  help?: string | undefined;
  /** Small champagne tag such as "Required". */
  tag?: string | undefined;
  adapter: MediaSlotAdapter;
  value: MediaSlotItem | null;
  /** The owner stores the server-confirmed value before bind resolves. A later
   * clear/replacement must not revive the slot's local preview fallback. */
  authoritativeValue?: boolean;
  /** Bind the ready upload ("" clears the slot). Rejecting keeps the old file. */
  bind: (id: string) => Promise<void> | void;
  /** One polite page/dialog live region; the slot renders its own otherwise. */
  announce?: ((message: string) => void) | undefined;
  onActivity?:
    ((activity: MediaActivity, phase: SlotPhase) => void) | undefined;
  /** External validation error, e.g. "Add a profile picture." */
  error?: string | undefined;
  /** Non-blocking staff warning under the title, e.g. a codec note. */
  warning?: string | undefined;
  /** 4:3 pictures, 1:1 card thumbnail, 16:9 staff video in wide editors. */
  aspect?: "4:3" | "1:1" | "16:9";
  readOnly?: boolean;
  /** Admin View action (opens the viewer); receives the View button. */
  onView?: ((opener: HTMLElement) => void) | undefined;
  /** Extra admin actions (Download, ordering…), shown after the slot actions. */
  actions?: ReactNode;
  /** Resolves a preview URL for a saved item without `src` (e.g. a grant). */
  resolvePreview?: ((item: MediaSlotItem) => Promise<string>) | undefined;
  /** Id for the file input, so error summaries can link and focus it. */
  inputId?: string | undefined;
  /** False hides Remove for a ready file (it can still be replaced). */
  removable?: boolean;
  /** Percent of the running upload, for a form's own overall bar. */
  onProgress?: ((percent: number) => void) | undefined;
  /**
   * Draws the slot as the design's upload panel (DESIGN §6.9): centred and
   * dashed, with "Choose file". The value is its file line, e.g.
   * "MP4 or MOV, up to 500 MB", shown after the tag.
   */
  panel?: string | undefined;
  /** A file the owner's own chooser picked: the slot uploads it at once. */
  file?: File | undefined;
  /** The news editor's own words; a saved video can then also be replaced
   * while it is still being checked. */
  labels?:
    | { checking: string; replace: string; remove: string; removeName: string }
    | undefined;
};

type Local = { url: string; durationMs?: number | undefined; name: string };
type Committed = {
  item: MediaSlotItem;
  /** The parent's value id when this upload was bound. */
  over: string | null;
};

function readDataURL(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    };
    reader.onerror = () => {
      resolve("");
    };
    reader.readAsDataURL(file);
  });
}

function release(url: string | undefined) {
  if (url?.startsWith("blob:") && typeof URL.revokeObjectURL === "function")
    URL.revokeObjectURL(url);
}

const VIDEO_ACCEPT = "video/mp4,video/quicktime,.mp4,.mov";

/** One media slot card (UX §3): auto-uploads on selection; no Upload button. */
export function MediaSlot({
  title,
  help,
  tag,
  adapter,
  value,
  bind,
  announce,
  onActivity,
  error,
  warning,
  aspect = "4:3",
  readOnly = false,
  onView,
  actions,
  resolvePreview,
  inputId,
  removable = true,
  onProgress,
  panel,
  file: picked,
  labels,
  authoritativeValue = false,
}: MediaSlotProps) {
  const { t, locale, formatNumber } = useI18n("media");
  const formatPercent = (value: number) =>
    formatNumber(value, { style: "percent" });
  const language = useRef({ t, locale });
  useLayoutEffect(() => {
    language.current = { t, locale };
  }, [t, locale]);
  const generated = useId();
  const id = inputId ?? generated + "-input";
  const helpId = generated + "-help",
    formatsId = generated + "-formats",
    errorId = generated + "-error",
    warningId = generated + "-warning",
    statusId = generated + "-status";
  const video = adapter.kind === "video";
  const kind = video ? "video" : "image";
  const rootRef = useRef<HTMLElement>(null),
    inputRef = useRef<HTMLInputElement>(null),
    statusRef = useRef<HTMLParagraphElement>(null),
    playerRef = useRef<HTMLVideoElement>(null);
  const [job, setJob] = useState<UploadJob | null>(null);
  const snapshot = useUploadJob(job);
  const [local, setLocal] = useState<Local | null>(null);
  const [committed, setCommitted] = useState<Committed | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const [clientError, setClientError] = useState("");
  const [binding, setBinding] = useState<"idle" | "binding" | "failed">("idle");
  const [bindError, setBindError] = useState<unknown>(null);
  const [removal, setRemoval] = useState<"idle" | "removing" | "uncertain">(
    "idle",
  );
  const [resume, setResume] = useState<{
    id: string;
    percent: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [inline, setInline] = useState(false);
  const [previewFailed, setPreviewFailed] = useState("");
  /** The video source whose first frame has decoded (else glyph + name). */
  const [frame, setFrame] = useState("");
  const [resolved, setResolved] = useState<{ id: string; src: string }>();
  const [ownStatus, setOwnStatus] = useState("");
  const choosing = useRef(0);
  const boundJob = useRef<UploadJob | null>(null);
  const urls = useRef(new Set<string>());
  /* A converted upload previews what customers will get (M211-E-15). */
  const converted = snapshot?.converted;
  const convertedUrl = useMemo(
    () => (converted ? URL.createObjectURL(converted) : undefined),
    [converted],
  );
  useEffect(() => {
    if (convertedUrl) urls.current.add(convertedUrl);
  }, [convertedUrl]);
  const localUrl = convertedUrl ?? local?.url;
  const mounted = useRef(true);
  const jobRef = useRef<UploadJob | null>(null);
  useLayoutEffect(() => {
    jobRef.current = job;
  }, [job]);

  useEffect(() => {
    mounted.current = true;
    const owned = urls.current;
    return () => {
      mounted.current = false;
      // Closing stops local work but keeps the server upload resumable.
      jobRef.current?.dispose();
      for (const url of owned) release(url);
      owned.clear();
    };
  }, []);

  const say = useCallback(
    (message: string) => {
      if (!message) return;
      if (announce) announce(message);
      else setOwnStatus(message);
    },
    [announce],
  );

  /* Current saved item: parent value, or this session's bound upload. */
  const fromValue = value && value.id !== hidden ? value : null;
  let current: MediaSlotItem | null = fromValue;
  if (committed) {
    if (value?.id === committed.item.id)
      current = { ...value, src: value.src ?? committed.item.src };
    else if (!authoritativeValue && (value?.id ?? null) === committed.over)
      current = committed.item;
  }

  /* Reopened draft: offer to continue an unfinished video upload. */
  const resumeKey = video
    ? videoResumeKey({
        purpose: adapter.purpose,
        submissionId: adapter.submissionId,
        resumeScope: adapter.resumeScope,
        slot: adapter.slot ?? "video",
      })
    : "";
  const purpose = video ? adapter.purpose : "seller";
  const hasCurrent = !!current;
  useEffect(() => {
    if (!resumeKey || readOnly || hasCurrent) return;
    const record = readResume(resumeKey, resumeHours(purpose));
    if (!record?.id) return;
    let active = true;
    void unfinishedVideo(purpose, record).then((view) => {
      if (!active) return;
      if (!view) {
        clearResume(resumeKey);
        return;
      }
      const size = record.size;
      const missing = view.missing ?? [];
      const chunk = 4 * 1024 * 1024;
      let left = 0;
      for (const index of missing)
        left += Math.min(chunk, size - index * chunk);
      setResume({
        id: view.id,
        percent: Math.max(
          0,
          Math.min(99, Math.floor(((size - left) / size) * 100)),
        ),
      });
    });
    return () => {
      active = false;
    };
  }, [resumeKey, purpose, readOnly, hasCurrent]);

  /* Preview for a saved item without a URL (e.g. needs a private grant). */
  const needsPreview =
    current && !current.src && resolvePreview ? current : null;
  // Parents pass fresh objects and callbacks each render; one grant per id.
  const previewId = needsPreview?.id ?? "";
  const previewRequest = useRef({
    item: needsPreview,
    resolve: resolvePreview,
  });
  useLayoutEffect(() => {
    previewRequest.current = { item: needsPreview, resolve: resolvePreview };
  });
  useEffect(() => {
    const { item, resolve } = previewRequest.current;
    if (!previewId || !item || !resolve) return;
    if (resolved?.id === previewId) return;
    let active = true;
    resolve(item)
      .then((src) => {
        if (active) setResolved({ id: previewId, src });
      })
      .catch(() => {
        if (active) setPreviewFailed(previewId);
      });
    return () => {
      active = false;
    };
  }, [previewId, resolved?.id]);

  /* Bind once per ready upload. */
  const commit = useCallback(
    async (target: UploadJob, done: UploadSnapshot) => {
      setBinding("binding");
      setBindError(null);
      try {
        await bind(done.id);
        if (!mounted.current || jobRef.current !== target) return;
        setCommitted((previous) => {
          if (previous?.item.src !== localUrl) release(previous?.item.src);
          return {
            item: {
              id: done.id,
              kind,
              state: "ready",
              src: localUrl || undefined,
              durationMs:
                done.view?.duration_ms || local?.durationMs || undefined,
              size: done.total,
            },
            over: value?.id ?? null,
          };
        });
        setHidden(null);
        setLocal(null);
        setJob(null);
        setBinding("idle");
        setInline(false);
        say(
          language.current.t("media:slot.readyNamed", {
            defaultValue: "{{title}} ready",
            title,
          }),
        );
      } catch (cause) {
        if (!mounted.current) return;
        setBinding("failed");
        setBindError(cause);
      }
    },
    [bind, kind, local, localUrl, value?.id, say, title],
  );
  useEffect(() => {
    if (!job || snapshot?.phase !== "ready" || boundJob.current === job) return;
    boundJob.current = job;
    void commit(job, snapshot);
  }, [job, snapshot, commit]);

  /* Display state. */
  let phase: SlotPhase;
  if (removal === "removing") phase = "removing";
  else if (removal === "uncertain") phase = "removal_uncertain";
  else if (job && snapshot) {
    phase =
      snapshot.phase === "ready"
        ? binding === "failed"
          ? "stopped"
          : "checking"
        : snapshot.phase;
  } else if (clientError) phase = "invalid";
  else if (current) {
    const state = current.state ?? "ready";
    phase =
      state === "ready"
        ? "ready"
        : state === "rejected"
          ? "rejected"
          : state === "scan_failed"
            ? "delayed"
            : "checking";
  } else if (resume) phase = "stopped";
  else phase = "empty";
  const replacing = !!job && !!current && current.state !== "rejected";
  const percent = snapshot?.percent ?? resume?.percent ?? 0;
  const activity = slotActivity(phase);

  useEffect(() => {
    onActivity?.(activity, phase);
  }, [activity, phase, onActivity]);
  useEffect(() => {
    onProgress?.(percent);
  }, [percent, onProgress]);

  /* Announce each state change once; progress only at 25 % steps. */
  const optimizing = phase === "preparing" && snapshot?.optimizing === true;
  const step =
    phase === "uploading" || optimizing
      ? Math.floor(percent / 25) * 25
      : undefined;
  const announcement =
    phase === "uploading"
      ? step
        ? t("media:slot.uploadedNamed", {
            defaultValue: "{{title}} {{percent}} uploaded",
            title,
            percent: formatPercent(step / 100),
          })
        : t("media:slot.uploadingNamed", {
            defaultValue: "{{title}}: uploading",
            title,
          })
      : phase === "preparing"
        ? optimizing
          ? step
            ? t("media:slot.optimizedNamed", {
                defaultValue: "{{title}} {{percent}} optimized",
                title,
                percent: formatPercent(step / 100),
              })
            : t("media:slot.optimizingNamed", {
                defaultValue: "{{title}}: optimizing video for streaming",
                title,
              })
          : snapshot?.restarted
            ? "This is a different file. Starting a new upload."
            : t("media:slot.preparingNamed", {
                defaultValue: "{{title}}: preparing video",
                title,
              })
        : phase === "paused"
          ? t("media:slot.pausedNamed", {
              defaultValue: "{{title}}: upload paused",
              title,
            })
          : phase === "waiting"
            ? t("media:slot.waitingNamed", {
                defaultValue: "{{title}}: waiting for connection",
                title,
              })
            : phase === "checking"
              ? t("media:slot.checkingNamed", {
                  defaultValue: "{{title}}: checking file",
                  title,
                })
              : phase === "delayed"
                ? t("media:slot.delayedNamed", {
                    defaultValue: "{{title}}: check delayed",
                    title,
                  })
                : phase === "rejected"
                  ? t("media:slot.rejectedNamed", {
                      defaultValue: "{{title}} not accepted. {{reason}}",
                      title,
                      reason: mediaMessage(snapshot?.message ?? "", t),
                    }).trim()
                  : phase === "stopped"
                    ? t("media:slot.stoppedNamed", {
                        defaultValue: "{{title}}: upload stopped",
                        title,
                      })
                    : phase === "invalid"
                      ? mediaMessage(clientError, t)
                      : phase === "removal_uncertain"
                        ? t("media:slot.removalNamed", {
                            defaultValue: "{{title}}: removal not confirmed",
                            title,
                          })
                        : "";
  const announced = useRef(announcement);
  useEffect(() => {
    if (announcement === announced.current) return;
    announced.current = announcement;
    say(mediaMessage(announcement, t));
  }, [announcement, say, t]);
  const restarted = snapshot?.restarted ?? false;

  /* Keep keyboard focus inside the card when its controls change. */
  const hadFocus = useRef(false);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const active = document.activeElement;
    if (root && active && root.contains(active)) {
      hadFocus.current = true;
      return;
    }
    if (hadFocus.current && (!active || active === document.body)) {
      const input = inputRef.current;
      (input && !input.disabled ? input : statusRef.current)?.focus({
        preventScroll: true,
      });
      return;
    }
    hadFocus.current = false;
  });

  /* Tapping a ready local preview plays it inline with native controls. */
  useEffect(() => {
    if (inline) void playerRef.current?.play().catch(() => undefined);
  }, [inline]);

  /* Selecting a file starts the upload immediately. */
  const stale = (attempt: number) =>
    attempt !== choosing.current || !mounted.current;
  async function choose(file: File | undefined) {
    if (inputRef.current) inputRef.current.value = "";
    if (!file || readOnly) return;
    const attempt = ++choosing.current;
    setClientError("");
    setBindError(null);
    setPreviewFailed("");
    if (video) {
      const checked = await checkVideoFile(file);
      if (stale(attempt)) return;
      if ("error" in checked) {
        setClientError(checked.error);
        return;
      }
      const url = URL.createObjectURL(file);
      urls.current.add(url);
      const durationMs = await probeVideoDuration(url);
      if (stale(attempt)) return;
      if (tooLong(durationMs)) {
        release(url);
        urls.current.delete(url);
        setClientError("Video is longer than 10 min.");
        return;
      }
      start(
        new VideoUpload(file, {
          purpose: adapter.purpose,
          submissionId: adapter.submissionId,
          resumeScope: adapter.resumeScope,
          slot: adapter.slot ?? "video",
          contentType: checked.contentType,
          // Public videos stream without a video CDN (MEDIA211).
          optimize: adapter.purpose !== "seller",
        }),
        { url, durationMs, name: file.name },
      );
      return;
    }
    const problem = checkPicture(file);
    if (problem) {
      setClientError(problem);
      return;
    }
    const url = await readDataURL(file);
    if (stale(attempt)) return;
    start(
      adapter.kind === "artwork"
        ? new ArtworkPictureUpload(file)
        : new SellerPictureUpload(file, adapter.conversationId),
      { url, name: file.name },
    );
  }
  function start(next: UploadJob, preview: Local) {
    const previous = jobRef.current;
    if (previous) void previous.cancel();
    setLocal((old) => {
      if (old && old.url !== committed?.item.src) release(old.url);
      return preview;
    });
    setResume(null);
    setBinding("idle");
    setInline(false);
    boundJob.current = null;
    jobRef.current = next;
    setJob(next);
    next.start();
    // The chooser becomes disabled while uploading; keep focus in the card.
    if (rootRef.current?.contains(document.activeElement))
      statusRef.current?.focus({ preventScroll: true });
  }
  async function cancel(message: string) {
    const target = jobRef.current;
    if (!target) return;
    choosing.current++;
    jobRef.current = null;
    setJob(null);
    setBinding("idle");
    setLocal((old) => {
      if (old && old.url !== committed?.item.src) release(old.url);
      return null;
    });
    say(message);
    await target.cancel();
  }
  async function remove() {
    setClientError("");
    if (jobRef.current) {
      await cancel(
        t("media:slot.removedNamed", {
          defaultValue: "{{title}} removed",
          title,
        }),
      );
      return;
    }
    if (resume) {
      if (resumeKey) clearResume(resumeKey);
      const abandoned = resume.id;
      setResume(null);
      say(
        t("media:slot.removedNamed", {
          defaultValue: "{{title}} removed",
          title,
        }),
      );
      await discardVideo(purpose, abandoned).catch(() => undefined);
      return;
    }
    if (!current) return;
    setRemoval("removing");
    try {
      await bind("");
      if (!mounted.current) return;
      setHidden(current.id);
      setCommitted((previous) => {
        release(previous?.item.src);
        return null;
      });
      setRemoval("idle");
      say(
        t("media:slot.removedNamed", {
          defaultValue: "{{title}} removed",
          title,
        }),
      );
    } catch {
      if (mounted.current) setRemoval("uncertain");
    }
  }

  const begin = useEffectEvent(() => {
    void choose(picked);
  });
  useEffect(() => {
    const timer = setTimeout(() => {
      begin();
    });
    return () => {
      clearTimeout(timer);
    };
  }, []);

  /* Texts and actions per state (UX §3). The status line carries upload
     state only; validation errors show once, under the title. */
  const sending = phase === "uploading" || phase === "preparing";
  const mb =
    video &&
    snapshot &&
    !optimizing &&
    (sending || phase === "paused" || phase === "waiting")
      ? formatProgressMB(snapshot.sent, snapshot.total, t, locale)
      : "";
  const pct = formatPercent(percent / 100);
  let text = "";
  let detail = "";
  switch (phase) {
    case "preparing":
      text = optimizing
        ? t("media:slot.optimizing", {
            defaultValue: "Optimizing for streaming… {{percent}}",
            percent: pct,
          })
        : t("media:slot.preparing", {
            defaultValue: "Preparing video… {{percent}}",
            percent: pct,
          });
      break;
    case "uploading":
      text = snapshot?.throttledUntil
        ? t("media:slot.throttled", {
            defaultValue: "Too many uploads. Continuing shortly · {{percent}}",
            percent: pct,
          })
        : replacing
          ? t("media:slot.replacing", {
              defaultValue: "Replacing… {{percent}}",
              percent: pct,
            })
          : t("media:slot.uploading", {
              defaultValue: "Uploading {{percent}}",
              percent: pct,
            });
      break;
    case "paused":
      text = t("media:slot.paused", {
        defaultValue: "Paused · {{percent}}",
        percent: pct,
      });
      break;
    case "waiting":
      text = t("media:slot.waiting", {
        defaultValue: "Waiting for connection · {{percent}}",
        percent: pct,
      });
      break;
    case "checking":
      text =
        labels?.checking ||
        t("media:copy.checkingFile", { defaultValue: "Checking file" });
      break;
    case "delayed":
      text = t("media:copy.checkDelayedWeLlKeepTrying", {
        defaultValue: "Check delayed. We’ll keep trying.",
      });
      break;
    case "rejected":
      text = t("media:copy.notAccepted", { defaultValue: "Not accepted." });
      detail =
        snapshot?.message ||
        t("media:copy.unsupportedOrDamagedFile", {
          defaultValue: "Unsupported or damaged file.",
        });
      break;
    case "stopped":
      if (binding === "failed") {
        text = t("media:copy.couldnTSaveThisFile", {
          defaultValue: "Couldn’t save this file.",
        });
        detail = errorMessage(bindError, t, locale);
      } else if (resume) {
        text = t("media:slot.stopped", {
          defaultValue: "Upload stopped at {{percent}}.",
          percent: pct,
        });
      } else {
        text = t("media:slot.stopped", {
          defaultValue: "Upload stopped at {{percent}}.",
          percent: pct,
        });
        detail = snapshot?.message ?? "";
      }
      break;
    case "removing":
      text = t("media:copy.removing", { defaultValue: "Removing…" });
      break;
    case "removal_uncertain":
      text = t("media:copy.removalNotConfirmed", {
        defaultValue: "Removal not confirmed.",
      });
      break;
    default:
      break;
  }
  if (restarted && (phase === "preparing" || phase === "uploading"))
    detail = "This is a different file. Starting a new upload.";

  const replaceable = !!labels && phase === "checking" && !job && !!current;
  const choosable =
    !readOnly &&
    removal === "idle" &&
    binding !== "binding" &&
    (phase === "empty" ||
      phase === "invalid" ||
      phase === "ready" ||
      phase === "rejected" ||
      replaceable ||
      (phase === "stopped" && (!!resume || panel !== undefined)));
  const addLabel =
    panel !== undefined
      ? t("media:slot.chooseFile", { defaultValue: "Choose file" })
      : video
        ? t("media:copy.addVideo", { defaultValue: "Add video" })
        : t("media:copy.addPicture", { defaultValue: "Add picture" });
  // A refused new choice keeps the saved file and its actions.
  const actionPhase: SlotPhase =
    phase === "invalid" && current ? "ready" : phase;
  const chooseName =
    actionPhase === "ready" || replaceable
      ? t("media:slot.replaceNamed", {
          defaultValue: "Replace {{title}}",
          title,
        })
      : phase === "rejected"
        ? t("media:slot.anotherNamed", {
            defaultValue: "Choose another file for {{title}}",
            title,
          })
        : phase === "stopped" && resume
          ? t("media:slot.sameNamed", {
              defaultValue: "Choose the same file for {{title}}",
              title,
            })
          : t("media:slot.addNamed", {
              defaultValue: "{{title}}: {{action}}",
              title,
              action: addLabel,
            });
  const message = [
    phase === "invalid" ? mediaMessage(clientError, t) : "",
    error ?? "",
  ]
    .filter((value, index, all) => value && all.indexOf(value) === index)
    .join(" ");
  const invalid = !!message || phase === "rejected";
  const showArea =
    !current && !local && (phase === "empty" || phase === "invalid");

  /* Preview sources. */
  const itemSrc =
    current?.src ??
    (current && resolved?.id === current.id ? resolved.src : undefined);
  const previewSrc = job && !replacing ? localUrl : (itemSrc ?? localUrl);
  const durationMs =
    snapshot?.view?.duration_ms ||
    local?.durationMs ||
    current?.durationMs ||
    undefined;
  const failedPreview = !!previewSrc && previewFailed === previewSrc;
  /* A video without a decodable first frame (synthetic, MOV/HEVC) shows the
     glyph and file name instead of an empty black box. */
  const framed = !video || inline || (!!previewSrc && frame === previewSrc);
  const showMedia = !!previewSrc && !failedPreview;
  const fallback = !showMedia || !framed;

  return (
    <article
      ref={rootRef}
      className="media-slot"
      data-phase={phase}
      data-aspect={aspect}
      data-dragging={dragging || undefined}
      data-invalid={invalid || undefined}
      data-replacing={replacing || undefined}
      data-panel={panel !== undefined || undefined}
      aria-labelledby={generated + "-title"}
      onDragOver={(event) => {
        if (!choosable || !event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setDragging(true);
      }}
      onDragLeave={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next))
          setDragging(false);
      }}
      onDrop={(event) => {
        setDragging(false);
        if (!choosable) return;
        event.preventDefault();
        void choose(event.dataTransfer.files[0]);
      }}
    >
      <input
        ref={inputRef}
        id={id}
        className="media-slot-input"
        type="file"
        accept={video ? VIDEO_ACCEPT : PICTURE_TYPES.join(",")}
        aria-label={chooseName}
        aria-invalid={invalid || undefined}
        aria-describedby={
          [
            panel !== undefined ? formatsId : "",
            help ? helpId : "",
            message ? errorId : "",
            warning ? warningId : "",
            statusId,
          ]
            .filter(Boolean)
            .join(" ") || undefined
        }
        disabled={!choosable}
        onChange={(event) => void choose(event.target.files?.[0])}
      />
      {panel !== undefined && showArea && (
        <Icon name="paperclip" className="media-slot-clip" />
      )}
      <header className="media-slot-head">
        <strong id={generated + "-title"}>{title}</strong>
        {tag && panel === undefined && (
          <span className="media-slot-tag">{tag}</span>
        )}
      </header>
      {panel !== undefined && (
        <p id={formatsId} className="media-slot-formats">
          {[tag, panel].filter(Boolean).join(" · ")}
        </p>
      )}
      {message && (
        <p id={errorId} className="media-slot-error">
          {message}
        </p>
      )}
      {warning && (
        <p id={warningId} className="media-slot-warning">
          {warning}
        </p>
      )}
      {showArea ? (
        panel !== undefined ? (
          <label
            className="btn media-slot-choose"
            data-variant="secondary"
            data-size="sm"
            htmlFor={id}
          >
            {addLabel}
          </label>
        ) : (
          <label className="media-slot-drop media-slot-choose" htmlFor={id}>
            <MediaGlyph kind={video ? "video" : "image"} />
            <span>{addLabel}</span>
          </label>
        )
      ) : (
        <div className="media-slot-preview">
          {showMedia &&
            (video ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption -- MEDIA202 UX §10: uploaded videos have no captions; the slot title and description are the text alternative.
              <video
                ref={playerRef}
                src={previewSrc}
                preload="metadata"
                playsInline
                muted={!inline}
                controls={inline}
                aria-label={t("media:slot.videoNamed", {
                  defaultValue: "{{title}} — video",
                  title,
                })}
                data-frame={framed || undefined}
                onLoadedData={() => {
                  setFrame(previewSrc);
                }}
                onError={() => {
                  setPreviewFailed(previewSrc);
                }}
              />
            ) : (
              <img
                src={previewSrc}
                alt={t("media:slot.previewNamed", {
                  defaultValue: "{{title}} preview",
                  title,
                })}
                onError={() => {
                  setPreviewFailed(previewSrc);
                }}
              />
            ))}
          {fallback && !(video && phase === "ready") && (
            <span className="media-slot-placeholder">
              <MediaGlyph
                kind={
                  phase === "rejected" ? "warning" : video ? "video" : "image"
                }
              />
              {local?.name && phase !== "ready" && (
                <span className="media-slot-filename" title={local.name}>
                  {local.name}
                </span>
              )}
            </span>
          )}
          {video && phase === "ready" && !inline && showMedia && (
            <button
              type="button"
              className="media-slot-play"
              aria-label={t("media:slot.playNamed", {
                defaultValue: "Play {{title}}",
                title,
              })}
              onClick={() => {
                setInline(true);
              }}
            >
              <MediaGlyph kind="play" />
            </button>
          )}
          {video && phase === "ready" && !inline && !showMedia && (
            <span className="media-slot-play" aria-hidden="true">
              <MediaGlyph kind="play" />
            </span>
          )}
          {actionPhase === "ready" && (
            <span className="media-slot-chips">
              {video && durationMs ? (
                <span className="media-slot-chip">
                  {formatDuration(durationMs, locale)}
                </span>
              ) : null}
              {!readOnly && (
                <span className="media-slot-chip" data-ready="true">
                  {t("slot.ready", { defaultValue: "Ready ✓" })}
                </span>
              )}
            </span>
          )}
          {(sending ||
            phase === "paused" ||
            phase === "waiting" ||
            (phase === "stopped" && !bindError)) && (
            <progress
              className="media-slot-progress"
              value={percent}
              max={100}
              aria-label={t("media:slot.progressNamed", {
                defaultValue: "{{title}} upload progress",
                title,
              })}
            />
          )}
          {(phase === "checking" || phase === "removing") && (
            <progress
              className="media-slot-progress"
              aria-label={t("media:slot.checkProgressNamed", {
                defaultValue: "{{title}} check progress",
                title,
              })}
            />
          )}
        </div>
      )}
      {help && (
        <p id={helpId} className="media-slot-help">
          {help}
        </p>
      )}
      <p
        ref={statusRef}
        id={statusId}
        className="media-slot-status"
        tabIndex={-1}
      >
        {text && <span className="media-slot-text">{text}</span>}
        {mb && (
          <>
            {text && " · "}
            <span className="media-slot-detail">{mb}</span>
          </>
        )}
        {detail && (
          <>
            {(text || mb) && " "}
            <span className="media-slot-detail">{mediaMessage(detail, t)}</span>
          </>
        )}
      </p>
      {!readOnly && (
        <div className="media-slot-actions">
          {(phase === "uploading" || phase === "waiting") &&
            video &&
            job?.pause && (
              <button
                type="button"
                className="media-slot-action"
                onClick={() => {
                  job.pause?.();
                }}
              >
                {t("slot.pause", { defaultValue: "Pause" })}
              </button>
            )}
          {phase === "paused" && (
            <button
              type="button"
              className="media-slot-action"
              onClick={() => {
                job?.resume?.();
              }}
            >
              {t("slot.resume", { defaultValue: "Resume" })}
            </button>
          )}
          {(sending || phase === "paused" || phase === "waiting") && (
            <button
              type="button"
              className="media-slot-action"
              onClick={() =>
                void cancel(
                  mediaMessage(
                    replacing ? "Replacement cancelled" : "Upload cancelled",
                    t,
                  ),
                )
              }
            >
              {replacing
                ? t("media:copy.cancelReplacement", {
                    defaultValue: "Cancel replacement",
                  })
                : t("media:copy.cancel", { defaultValue: "Cancel" })}
            </button>
          )}
          {phase === "delayed" && job?.retryCheck && (
            <button
              type="button"
              className="media-slot-action"
              onClick={() => {
                job.retryCheck?.();
              }}
            >
              {t("slot.retryCheck", { defaultValue: "Retry check" })}
            </button>
          )}
          {phase === "stopped" && !resume && (
            <button
              type="button"
              className="media-slot-action"
              onClick={() => {
                if (binding === "failed" && job && snapshot)
                  void commit(job, snapshot);
                else job?.retry();
              }}
            >
              {panel !== undefined
                ? t("slot.tryAgain", { defaultValue: "Try again" })
                : t("slot.retry", { defaultValue: "Retry" })}
            </button>
          )}
          {phase === "stopped" && !resume && panel !== undefined && (
            <label className="media-slot-action media-slot-choose" htmlFor={id}>
              {addLabel}
            </label>
          )}
          {(actionPhase === "ready" || replaceable) && (
            <label className="media-slot-action media-slot-choose" htmlFor={id}>
              {labels?.replace ??
                t("slot.replace", { defaultValue: "Replace" })}
            </label>
          )}
          {phase === "rejected" && (
            <label className="media-slot-action media-slot-choose" htmlFor={id}>
              {t("slot.chooseAnother", { defaultValue: "Choose another" })}
            </label>
          )}
          {phase === "stopped" && resume && (
            <label className="media-slot-action media-slot-choose" htmlFor={id}>
              {t("slot.chooseTheSameFile", {
                defaultValue: "Choose the same file",
              })}
            </label>
          )}
          {replacing &&
            (phase === "checking" ||
              phase === "delayed" ||
              phase === "rejected" ||
              phase === "stopped") && (
              <button
                type="button"
                className="media-slot-action"
                onClick={() =>
                  void cancel(mediaMessage("Replacement cancelled", t))
                }
              >
                {t("slot.cancelReplacement", {
                  defaultValue: "Cancel replacement",
                })}
              </button>
            )}
          {!replacing &&
            (phase === "checking" ||
              phase === "delayed" ||
              (actionPhase === "ready" && removable) ||
              phase === "rejected" ||
              phase === "stopped") && (
              <button
                type="button"
                className="media-slot-action"
                aria-label={labels?.removeName}
                onClick={() => void remove()}
              >
                {labels?.remove ?? t("slot.remove", { defaultValue: "Remove" })}
              </button>
            )}
          {phase === "removal_uncertain" && (
            <button
              type="button"
              className="media-slot-action"
              onClick={() => void remove()}
            >
              {t("slot.retryRemoval", { defaultValue: "Retry removal" })}
            </button>
          )}
          {actionPhase === "ready" && onView && (
            <button
              type="button"
              className="media-slot-action"
              aria-label={t("media:slot.viewNamed", {
                defaultValue: "View {{title}}",
                title,
              })}
              aria-haspopup="dialog"
              onClick={(event) => {
                onView(event.currentTarget);
              }}
            >
              {t("slot.view", { defaultValue: "View" })}
            </button>
          )}
        </div>
      )}
      {!readOnly && actions && (
        <div className="media-slot-actions media-slot-actions-extra">
          {actions}
        </div>
      )}
      {readOnly && (onView || actions) && (
        <div className="media-slot-actions">
          {onView && current && (
            <button
              type="button"
              className="media-slot-action"
              aria-label={t("media:slot.viewNamed", {
                defaultValue: "View {{title}}",
                title,
              })}
              aria-haspopup="dialog"
              onClick={(event) => {
                onView(event.currentTarget);
              }}
            >
              {t("slot.view", { defaultValue: "View" })}
            </button>
          )}
          {actions}
        </div>
      )}
      {!announce && (
        <p className="media-slot-live" role="status">
          {mediaMessage(ownStatus, t)}
        </p>
      )}
    </article>
  );
}

/** Responsive slot layout: 2 × 2 when wide enough, compact rows otherwise. */
export function MediaSlotGrid({
  children,
  label,
}: {
  children: ReactNode;
  label?: string | undefined;
}) {
  return (
    <div
      className="media-slot-grid"
      role={label ? "group" : undefined}
      aria-label={label}
    >
      <div className="media-slot-grid-items">{children}</div>
    </div>
  );
}

/**
 * Aggregates several slots for close/leave guards:
 * `sending` (bytes still to send: confirm before closing),
 * `checking` (bytes sent; closing is safe), `blocked` (needs a decision).
 */
export function useMediaActivity({
  guardUnload = false,
}: { guardUnload?: boolean } = {}) {
  const [activity, setActivity] = useState<ReadonlyMap<string, MediaActivity>>(
    () => new Map(),
  );
  const reporters = useRef(new Map<string, (value: MediaActivity) => void>());
  const report = useCallback((key: string) => {
    let reporter = reporters.current.get(key);
    if (!reporter) {
      reporter = (value: MediaActivity) => {
        setActivity((previous) =>
          previous.get(key) === value
            ? previous
            : new Map(previous).set(key, value),
        );
      };
      reporters.current.set(key, reporter);
    }
    return reporter;
  }, []);
  const values = [...activity.values()];
  const sending = values.includes("sending");
  const checking = values.includes("checking");
  const blocked = values.includes("blocked");
  useEffect(() => {
    if (!guardUnload || !sending) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [guardUnload, sending]);
  return {
    activity,
    sending,
    checking,
    blocked,
    busy: sending || checking,
    report,
  };
}
