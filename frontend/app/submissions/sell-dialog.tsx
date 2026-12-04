import { ownError, makeMessage, resolveMessage } from "../shop/messages";
import { localizedText, type LocalizedText } from "../i18n/message";
import { useI18n } from "../i18n/provider";
import { Trans } from "react-i18next";
import type { Translator } from "../i18n/runtime";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, ErrorNotice, Issues, Text } from "../catalog/controls";
import { Input } from "../catalog/dynamic-form";
import {
  changeLinkedChoice,
  linkedChoiceState,
  restoredAutomaticParents,
} from "../catalog/linked-choices";
import {
  conditionFields,
  intakeService,
  matches,
  optionsFor,
  visibleAnswers,
  type Answers,
  type Field,
  type Release,
} from "../catalog/model";
import { selectedLabel } from "../experience/selection-summary";
import { APIError, post } from "../identity/api";
import { actionRoute } from "../identity/action-verification";
import {
  MediaSlot,
  MediaSlotGrid,
  useMediaActivity,
  type MediaActivity,
  type MediaSlotItem,
  type SlotPhase,
} from "../media/slot";
import { PIC_MB, type SlotKey, type SlotMedia } from "../media/video-model";
import { readResume, resumeHours, videoResumeKey } from "../media/video-upload";
import { MediaGlyph } from "../media/glyph";
import { uncertain } from "../support/chat-state";
import { FormDialog, useFormGuard } from "../support/forms/dialog";
import {
  FieldValidation,
  fieldIssueMessage,
  issueField,
  useFormValidation,
  type FieldIssue,
  type RegisteredField,
} from "../ui/form-validation";
import { submissionSchema, type Submission } from "./model";
import {
  GrantedPicture,
  cachedImageGrant,
  currentMedia,
  sellSlots,
  localizedSellSlots,
  useLegacyScreenshots,
} from "./sell-media";
import { Disclosure } from "../ui/primitives/disclosure";
import { FollowingDisclosure } from "../orders/following-disclosure";
import "../support/forms/forms.css";
import "./sell.css";

export type SellStep = "account" | "media" | "review";
export const sellPendingMessage =
  "Wait for the current request to finish. To stop an upload, use Close in the sell form.";
export function sellPendingText(t: Translator) {
  return t("submissions:sellDialog.pendingRequest", {
    defaultValue: sellPendingMessage,
  });
}
const steps: readonly { id: SellStep; label: string }[] = [
  { id: "account", label: "Account" },
  { id: "media", label: "Photos & video" },
  { id: "review", label: "Review" },
];
const order = (step: SellStep) => steps.findIndex((s) => s.id === step);
const stepLabel = (step: (typeof steps)[number] | undefined, t: Translator) =>
  step ? t(`sellDialog.steps.${step.id}`, { defaultValue: step.label }) : "";
export function sellStep(value: string | null): SellStep | null {
  return value === "account" || value === "media" || value === "review"
    ? value
    : null;
}
function answered(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/**
 * Where a reopened draft continues (UX §2.6, MEDIA202 R1-15): Account when
 * its details are incomplete or staff requested changes; Photos & video when
 * a required file is missing or an upload is unfinished; otherwise Review.
 */
export function draftStep(value: Submission): SellStep {
  if (value.submission.state !== "draft") return "account";
  const intake = value.offer.configuration.intake;
  if (!value.submission.title.trim() || !intake) return "account";
  const service = intakeService(intake);
  const values = visibleAnswers(service, value.answers, "order");
  const incomplete = service.fields.some(
    (field) =>
      matches(field.visible_when, values, service.fields) &&
      (field.required ||
        (!!field.required_when &&
          matches(field.required_when, values, service.fields))) &&
      !answered(values[field.key]),
  );
  if (incomplete) return "account";
  const requiredReady = sellSlots
    .filter((slot) => slot.required)
    .every((slot) => currentMedia(value.media, slot.key)?.state === "ready");
  const unfinished =
    value.media.some((item) => item.current && item.state !== "ready") ||
    !!readResume(
      videoResumeKey({
        purpose: "seller",
        submissionId: value.submission.id,
        slot: "video",
      }),
      resumeHours("seller"),
    );
  return !requiredReady || unfinished ? "media" : "review";
}

const REQUIRED = "This field is required.";
type RequiredMediaKey = "profile" | "video";
function requiredMediaMessage(key: RequiredMediaKey) {
  return key === "profile"
    ? localizedText("submissions:sellDialog.addProfilePicture", {
        defaultValue: "Add a profile picture.",
      })
    : localizedText("submissions:sellDialog.addSkinsVideo", {
        defaultValue: "Add a video of your Elite and higher skins.",
      });
}
function requiredMediaKey(path: string): RequiredMediaKey | null {
  return path === "media.profile"
    ? "profile"
    : path === "media.video"
      ? "video"
      : null;
}
const PERMISSION =
  "I control this account and have authority to submit it for review";
const choicesRestored =
  "Categories match your saved choices. Use Limit choices to narrow them.";

function newest(a: Submission | null, b: Submission | null) {
  if (!a) return b;
  if (!b) return a;
  return a.submission.version > b.submission.version ? a : b;
}
type MediaSnapshot = { view: Submission; requestedAt: number };
type ConfirmedMedia = ReadonlyMap<
  string,
  ReadonlyMap<
    SlotKey,
    {
      media: readonly SlotMedia[];
      acknowledgedAt: number;
    }
  >
>;
/** Only a snapshot started strictly after an acknowledgement can supersede it.
 * Bind replies cannot order other slots: they share the submission revision. */
function withConfirmedMedia(
  snapshot: MediaSnapshot,
  confirmed: ConfirmedMedia,
): Submission {
  const slots = new Map(
    [...(confirmed.get(snapshot.view.submission.id) ?? [])].filter(
      ([, value]) => value.acknowledgedAt >= snapshot.requestedAt,
    ),
  );
  if (!slots.size) return snapshot.view;
  return {
    ...snapshot.view,
    media: [
      ...snapshot.view.media.filter((item) => !slots.has(item.slot)),
      ...Array.from(slots.values()).flatMap((value) => value.media),
    ],
  };
}

function slotItem(item: SlotMedia | undefined): MediaSlotItem | null {
  return item
    ? {
        id: item.id,
        kind: item.kind,
        state: item.state,
        size: item.size,
        contentType: item.content_type,
        durationMs: item.duration_ms,
      }
    : null;
}
const sellerPreview = (item: MediaSlotItem) => cachedImageGrant(item.id, false);

/** Reports the dialog's close/leave guards from inside FormDialog. */
function GuardReporter({
  dirty,
  sending,
  uncertain: unknown,
}: {
  dirty: boolean;
  sending: boolean;
  uncertain: boolean;
}) {
  useFormGuard(dirty, sending, unknown);
  return null;
}

/**
 * R-081: every wrong field carries its own message and the first one takes
 * focus, so the summary stays out of the way. A compact count appears only
 * with four or more failures; an issue with no field on screen still shows
 * its message here.
 */
function SellIssues({
  issues,
  shown,
  fields,
  titleEmpty,
}: {
  issues: readonly FieldIssue[];
  /** The same issues with display text; `issues` keeps the required sentinel. */
  shown: readonly FieldIssue[];
  fields: readonly RegisteredField[];
  /** An empty title is a missing answer, though its message says more. */
  titleEmpty: boolean;
}) {
  const { t } = useI18n("submissions");
  const placed = issues.filter((issue) => issueField(issue.path, fields));
  const loose = shown.filter((issue) => !issueField(issue.path, fields));
  const answers = placed.every(
    (issue) =>
      issue.message === REQUIRED || (issue.path === "title" && titleEmpty),
  );
  return (
    <>
      {placed.length >= 4 && (
        <p role="alert" className="sell-issue-count">
          {answers
            ? t("sellDialog.fieldsNeedAnswer", {
                defaultValue: "{{count, number}} fields need an answer",
                count: placed.length,
              })
            : t("sellDialog.fieldsNeedAttention", {
                defaultValue: "{{count, number}} fields need attention",
                count: placed.length,
              })}
        </p>
      )}
      <Issues issues={loose} />
    </>
  );
}

function Stepper({
  step,
  furthest,
  reachable,
  go,
}: {
  step: SellStep;
  furthest: number;
  reachable: (step: SellStep) => boolean;
  go: (step: SellStep) => void;
}) {
  const { t, formatNumber } = useI18n("submissions");
  const index = order(step);
  return (
    <nav
      className="sell-stepper"
      aria-label={t("sellDialog.sellSteps", { defaultValue: "Sell steps" })}
    >
      <ol className="sell-stepper-list">
        {steps.map((item, i) => {
          const current = item.id === step;
          const done = !current && i < Math.max(furthest, index);
          const content = (
            <>
              <span className="sell-step-mark" aria-hidden="true">
                {done ? "✓" : formatNumber(i + 1)}
              </span>
              <span>{stepLabel(item, t)}</span>
            </>
          );
          return (
            <li
              key={item.id}
              aria-current={current ? "step" : undefined}
              data-done={done || undefined}
            >
              {!current && reachable(item.id) ? (
                <button
                  type="button"
                  className="sell-step"
                  onClick={() => {
                    go(item.id);
                  }}
                >
                  {content}
                </button>
              ) : (
                <span className="sell-step">{content}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="sell-stepper-compact">
        <p>
          {t("sellDialog.stepPosition", {
            defaultValue: "Step {{number}} of {{total}} · {{label}}",
            number: formatNumber(index + 1),
            total: formatNumber(steps.length),
            label: stepLabel(steps.at(index), t),
          })}
        </p>
        <span className="sell-stepper-bar" aria-hidden="true">
          {steps.map((item, i) => (
            <span key={item.id} data-on={i <= index || undefined} />
          ))}
        </span>
      </div>
    </nav>
  );
}

const reviewUploadLabel = new Map(
  Object.entries({
    invalid: "File not added",
    preparing: "Preparing file",
    uploading: "Uploading",
    paused: "Paused",
    waiting: "Waiting for connection",
    checking: "Checking file",
    delayed: "Check delayed",
    removing: "Removing",
    removal_uncertain: "Removal not confirmed",
    stopped: "Upload stopped",
    rejected: "Not accepted.",
  } satisfies Record<Exclude<SlotPhase, "ready" | "empty">, string>),
);

/** Review both required files and any optional screenshots the seller chose. */
function ReviewMedia({
  value,
  phases,
  previews,
  visible,
}: {
  value: Submission;
  phases: Partial<Record<SlotKey, SlotPhase>>;
  /** Local previews of files chosen in this session (blob or data URLs). */
  previews: Partial<Record<SlotKey, string>>;
  visible: boolean;
}) {
  const { t, locale } = useI18n("submissions");
  return (
    <ul className="sell-review-media">
      {localizedSellSlots(t, locale).map((slot) => {
        const item = currentMedia(value.media, slot.key);
        const phase = phases[slot.key];
        if (!slot.required && !item && (!phase || phase === "empty"))
          return null;
        const ready = item?.state === "ready";
        const state =
          (reviewUploadLabel.has(phase ?? "empty")
            ? t(`sellDialog.uploadState.${phase ?? "empty"}`, {
                defaultValue: reviewUploadLabel.get(phase ?? "empty"),
              })
            : undefined) ??
          (ready
            ? t("sellDialog.ready", { defaultValue: "Ready ✓" })
            : item?.state === "rejected"
              ? t("sellDialog.notAccepted", { defaultValue: "Not accepted." })
              : item
                ? t("sellDialog.checkingFile", {
                    defaultValue: "Checking file",
                  })
                : t("sellDialog.required", { defaultValue: "Required" }));
        return (
          <li
            key={slot.key}
            data-ready={
              (!reviewUploadLabel.has(phase ?? "empty") && ready) || undefined
            }
          >
            <span className="sell-review-thumb">
              <ReviewThumb
                kind={slot.kind}
                id={ready ? item.id : ""}
                local={ready ? previews[slot.key] : undefined}
                visible={visible}
              />
            </span>
            <span className="sell-review-label">{slot.title}</span>
            <span className="sell-review-state">
              {phase === "invalid" && ready
                ? t("sellDialog.previousFileKept", {
                    defaultValue: "Previous file kept",
                  })
                : state}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A ready item's real thumbnail (R1-03): the local file from this session,
 * otherwise the seller's own preview grant; the glyph only when neither exists.
 */
function ReviewThumb({
  kind,
  id,
  local,
  visible,
}: {
  kind: "image" | "video";
  id: string;
  local: string | undefined;
  visible: boolean;
}) {
  const [failed, setFailed] = useState("");
  if (id && local && failed !== local)
    return kind === "image" ? (
      <img
        src={local}
        alt=""
        onError={() => {
          setFailed(local);
        }}
      />
    ) : (
      <video
        src={local}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        tabIndex={-1}
        onError={() => {
          setFailed(local);
        }}
      />
    );
  if (id && kind === "image" && visible)
    return <GrantedPicture id={id} admin={false} alt="" />;
  return <MediaGlyph kind={kind} />;
}

export type SellAccountDialogProps = {
  /** Release to pin a new draft to (the game's current public release). */
  release: Release | null;
  /** Latest known submission; null before the draft exists. */
  value: Submission | null;
  /** Same-page monotonic request start from useResource, for media freshness. */
  valueRequestedAt?: number | undefined;
  suspended?: boolean | undefined;
  initialStep?: SellStep;
  /** A draft was created; its initial details save has settled. */
  onCreated?: ((value: Submission) => void) | undefined;
  onStep?: ((step: SellStep) => void) | undefined;
  /** A save or media change was stored. */
  onSaved?: ((value: Submission) => void) | undefined;
  /** Closed; `value` is the draft when one exists. */
  onClose: (value: Submission | null) => void;
  onSubmitted: (value: Submission) => void;
  /** R-081: `/sell/new` shows the form as the page, not a modal. */
  page?: boolean | undefined;
};

/** "Sell your account" stepped form (MEDIA202 UX §2): a page at /sell/new
    (R-081), a modal when editing a submission. */
export function SellAccountDialog({
  release,
  value: given,
  valueRequestedAt = 0,
  initialStep = "account",
  suspended = false,
  onCreated,
  onStep,
  onSaved,
  onClose,
  onSubmitted,
  page = false,
}: SellAccountDialogProps) {
  const { t, i18n, locale, formatNumber } = useI18n("submissions");
  // D2: on the /sell/new page the steps sit directly under the page h1, so
  // they are h2 (h3 inside the dialog, under its h2 title), keeping the look.
  const Step = page ? "h2" : "h3";
  const stepClass = page ? "section-heading" : undefined;
  const Sub = page ? "h3" : "h4";
  const subClass = page ? "subsection-heading" : undefined;
  const callbacks = useRef({ onCreated, onStep, onSaved, onSubmitted });
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useLayoutEffect(() => {
    callbacks.current = { onCreated, onStep, onSaved, onSubmitted };
  });
  const [saved, setSaved] = useState<MediaSnapshot | null>(() =>
    given ? { view: given, requestedAt: valueRequestedAt } : null,
  );
  const [confirmed, setConfirmed] = useState<ConfirmedMedia>(() => new Map());
  const confirmedRef = useRef(confirmed);
  const snapshot = useMemo((): MediaSnapshot | null => {
    if (!given) return saved;
    if (!saved || saved.view.submission.id !== given.submission.id)
      return { view: given, requestedAt: valueRequestedAt };
    const latest = newest(given, saved.view) ?? given;
    const mediaSource =
      valueRequestedAt > saved.requestedAt
        ? { view: given, requestedAt: valueRequestedAt }
        : saved;
    return {
      view: { ...latest, media: mediaSource.view.media },
      requestedAt: mediaSource.requestedAt,
    };
  }, [given, valueRequestedAt, saved]);
  const current = useMemo(
    () => (snapshot ? withConfirmedMedia(snapshot, confirmed) : null),
    [snapshot, confirmed],
  );
  const currentRef = useRef(current);
  const snapshotRef = useRef(snapshot);
  useLayoutEffect(() => {
    currentRef.current = current;
    snapshotRef.current = snapshot;
  }, [current, snapshot]);
  const rememberSaved = useCallback(
    (view: Submission, requestedAt?: number) => {
      const previous = currentRef.current;
      const latest =
        previous?.submission.id === view.submission.id
          ? (newest(previous, view) ?? view)
          : view;
      const base =
        snapshotRef.current?.view.submission.id === view.submission.id
          ? snapshotRef.current
          : null;
      // A bind only acknowledges its own slot; a complete save/read has a known
      // request-start time and may supersede older confirmations.
      const mediaSource =
        requestedAt !== undefined && (!base || requestedAt >= base.requestedAt)
          ? { view, requestedAt }
          : (base ?? { view, requestedAt: 0 });
      const next = {
        view: { ...latest, media: mediaSource.view.media },
        requestedAt: mediaSource.requestedAt,
      };
      const merged = withConfirmedMedia(next, confirmedRef.current);
      snapshotRef.current = next;
      currentRef.current = merged;
      setSaved(next);
      return merged;
    },
    [],
  );
  const mediaRequests = useRef(new Map<string, Promise<void>>());
  const offer = current?.offer ?? release;
  const form = offer?.configuration.intake;
  const restoreParents = (value: Submission | null) =>
    value?.offer.configuration.intake
      ? restoredAutomaticParents(
          intakeService(value.offer.configuration.intake),
          value.answers,
        )
      : new Set<string>();
  const [title, setTitle] = useState(given?.submission.title ?? ""),
    [answers, setAnswers] = useState<Answers>(given?.answers ?? {}),
    [notes, setNotes] = useState(given?.ownership_notes ?? ""),
    [declared, setDeclared] = useState(given?.ownership_declared ?? false),
    [dirty, setDirty] = useState(false),
    [baseVersion, setBaseVersion] = useState(given?.submission.version ?? 0),
    [automaticParents, setAutomaticParents] = useState<ReadonlySet<string>>(
      () => restoreParents(given),
    ),
    [choiceNotice, setChoiceNotice] = useState<LocalizedText>(() =>
      restoreParents(given).size ? choicesRestored : "",
    );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [unknown, setUnknown] = useState(false),
    [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">(
      "idle",
    ),
    [issues, setIssues] = useState<FieldIssue[]>([]),
    [attempted, setAttempted] = useState(false),
    [extra, setExtra] = useState<FieldIssue[]>([]),
    [mediaAsked, setMediaAsked] = useState(false),
    [phases, setPhases] = useState<Partial<Record<SlotKey, SlotPhase>>>({}),
    [previews, setPreviews] = useState<Partial<Record<SlotKey, string>>>({}),
    [live, setLive] = useState("");
  const start = current ? initialStep : "account";
  const [step, setStep] = useState<SellStep>(start);
  const [furthest, setFurthest] = useState(order(start));
  const [requestKey] = useState(() => crypto.randomUUID());
  const lock = useRef(false),
    last = useRef<"account" | "submit">("account"),
    headings = useRef(new Map<SellStep, HTMLHeadingElement>()),
    summary = useRef<HTMLDivElement>(null),
    focusSummary = useRef(false);
  const generated = useId();
  const mediaInput = (key: RequiredMediaKey) => generated + "-" + key;
  const media = useMediaActivity();
  const legacy = useLegacyScreenshots(current?.conversation_id ?? "", false);
  const id = current?.submission.id ?? "";
  const state = current?.submission.state ?? "draft";
  const announce = useCallback((message: string) => {
    setLive(message);
  }, []);

  function reset(value: Submission) {
    setTitle(value.submission.title);
    setAnswers(value.answers);
    setAutomaticParents(restoreParents(value));
    setChoiceNotice(restoreParents(value).size ? choicesRestored : "");
    setNotes(value.ownership_notes);
    setDeclared(value.ownership_declared);
    setBaseVersion(value.submission.version);
    setDirty(false);
    setIssues([]);
  }
  const stale = !!current && current.submission.version > baseVersion;
  if (stale && !dirty && !busy) reset(current);

  /* Validation: step-1 fields reveal their step before focusing. */
  const shown = useRef(step);
  const revealing = useRef(false);
  // Keep the required sentinel stable for answer filtering; translate only its display.
  const shownIssues = useMemo(
    () =>
      issues.map((issue) =>
        issue.message === REQUIRED
          ? {
              ...issue,
              message: t("sellDialog.requiredField", {
                defaultValue: "This field is required.",
              }),
            }
          : issue,
      ),
    [issues, t],
  );
  const validation = useFormValidation(
    shownIssues,
    (name) => {
      setIssues((old) => {
        const next = old.filter((issue) => issue.path !== name);
        return next.length === old.length ? old : next;
      });
    },
    (target) => {
      const owner = sellStep(
        target.closest("[data-sell-step]")?.getAttribute("data-sell-step") ??
          null,
      );
      if (owner && owner !== shown.current) {
        // The validator focuses the invalid field; the step change must not
        // move focus back to its heading.
        revealing.current = true;
        setStep(owner);
      }
    },
    !busy,
  );

  /* Step change: scroll the body to the top and focus the step heading. */
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    if (revealing.current) {
      revealing.current = false;
      callbacks.current.onStep?.(step);
      return;
    }
    const heading = headings.current.get(step);
    const body = heading?.closest(".form-dialog-body");
    if (body) body.scrollTop = 0;
    heading?.focus({ preventScroll: true });
    callbacks.current.onStep?.(step);
  }, [step]);
  /* R2-08: on open, focus the current step heading (after the native modal
     has run its own initial focus, which would land on Close). */
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const heading = headings.current.get(shown.current);
      const dialog = heading?.closest("dialog");
      const active = document.activeElement;
      // Only replace the native initial focus (Close, the dialog itself or
      // nothing). A close prompt, a field or any other control that already
      // has focus keeps it.
      const initial =
        !active ||
        active === document.body ||
        active === dialog ||
        (active instanceof HTMLElement &&
          active.matches(".form-dialog-title > button"));
      if (heading && initial) heading.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    if (!focusSummary.current) return;
    focusSummary.current = false;
    const frame = requestAnimationFrame(() => {
      summary.current?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  });

  /* Media slot reporters and binders, stable per slot. */
  const report = media.report;
  const reporters = useMemo(() => {
    const result = {} as Record<
      SlotKey,
      (activity: MediaActivity, phase: SlotPhase) => void
    >;
    for (const slot of sellSlots)
      result[slot.key] = (activity, phase) => {
        report(slot.key)(activity);
        setPhases((old) =>
          old[slot.key] === phase ? old : { ...old, [slot.key]: phase },
        );
      };
    return result;
  }, [report]);
  const previewReporters = useMemo(() => {
    const result = {} as Record<SlotKey, (src: string | undefined) => void>;
    for (const slot of sellSlots)
      result[slot.key] = (src) => {
        setPreviews((old) =>
          old[slot.key] === src ? old : { ...old, [slot.key]: src },
        );
      };
    return result;
  }, []);
  const binders = useMemo(() => {
    const result = {} as Record<SlotKey, (media: string) => Promise<void>>;
    for (const slot of sellSlots)
      result[slot.key] = (mediaID) => {
        const key = `${id}:${slot.key}`;
        const route = actionRoute();
        const active = () =>
          mounted.current && currentRef.current?.submission.id === id;
        const run = async () => {
          if (!active() || actionRoute() !== route)
            throw ownError(
              new APIError(
                "This sell form changed. Reopen the submission before uploading.",
              ),
              makeMessage(
                "submissions:sellDialog.thisSellFormChangedReopenTheSubmission",
                {
                  defaultValue:
                    "This sell form changed. Reopen the submission before uploading.",
                },
              ),
            );
          const view = await post(
            `/submissions/${encodeURIComponent(id)}/media`,
            { slot: slot.key, media_id: mediaID },
            submissionSchema,
          );
          if (!active() || view.submission.id !== id)
            throw ownError(
              new APIError(
                "This sell form changed. Reopen the submission before uploading.",
              ),
              makeMessage(
                "submissions:sellDialog.thisSellFormChangedReopenTheSubmission",
                {
                  defaultValue:
                    "This sell form changed. Reopen the submission before uploading.",
                },
              ),
            );
          const slots = new Map(confirmedRef.current.get(id));
          slots.set(slot.key, {
            media: view.media.filter((item) => item.slot === slot.key),
            acknowledgedAt: performance.now(),
          });
          const next = new Map(confirmedRef.current);
          next.set(id, slots);
          confirmedRef.current = next;
          setConfirmed(next);
          const merged = rememberSaved(view);
          setExtra((old) =>
            old.filter((issue) => issue.path !== `media.${slot.key}`),
          );
          setStatus("saved");
          callbacks.current.onSaved?.(merged);
        };
        // Different slots bind concurrently. A later replacement/removal of
        // this slot must wait for its earlier mutation to settle successfully.
        const previous = mediaRequests.current.get(key);
        const request = previous ? previous.then(run) : run();
        mediaRequests.current.set(key, request);
        void request
          .finally(() => {
            if (mediaRequests.current.get(key) === request)
              mediaRequests.current.delete(key);
          })
          .catch(() => undefined);
        return request;
      };
    return result;
  }, [id, rememberSaved]);

  const requiredMedia = (["profile", "video"] as const).map((key) => {
    const item = currentMedia(current?.media ?? [], key);
    const activity = media.activity.get(key) ?? "idle";
    const ready = item?.state === "ready";
    const pending =
      activity === "sending" ||
      activity === "checking" ||
      (!!item && !ready && item.state !== "rejected");
    return { key, ready, pending, missing: !ready && !pending };
  });
  const missingMedia = requiredMedia.filter((item) => item.missing);
  const requiredReady = requiredMedia.every((item) => item.ready);
  const uploadsPending =
    media.sending ||
    media.checking ||
    requiredMedia.some((item) => item.pending);
  const [optionalMediaOpen, setOptionalMediaOpen] = useState(false);
  const hasOptionalMedia = sellSlots.some(
    (slot) =>
      !slot.required &&
      (currentMedia(current?.media ?? [], slot.key) ||
        (phases[slot.key] && phases[slot.key] !== "empty")),
  );
  useEffect(() => {
    if (hasOptionalMedia && step === "media") setOptionalMediaOpen(true);
  }, [hasOptionalMedia, step]);
  const unaccepted = Object.values(phases).some(
    (phase) =>
      phase === "rejected" ||
      phase === "stopped" ||
      phase === "removal_uncertain",
  );
  const blockers: FieldIssue[] = attempted
    ? [
        ...missingMedia.map(({ key }) => ({
          path: `media.${key}`,
          message: requiredMediaMessage(key),
        })),
        ...(uploadsPending
          ? [
              {
                path: "media.uploads",
                message: localizedText(
                  "submissions:sellDialog.waitForUploadsToFinish",
                  {
                    defaultValue: "Wait for uploads to finish.",
                  },
                ),
              },
            ]
          : []),
        ...(unaccepted
          ? [
              {
                path: "media.files",
                message: localizedText(
                  "submissions:sellDialog.removeOrReplaceFilesThatWerenTAccepted",
                  {
                    defaultValue:
                      "Remove or replace files that weren’t accepted.",
                  },
                ),
              },
            ]
          : []),
        ...(!declared
          ? [
              {
                path: "ownership_declared",
                message: localizedText(
                  "submissions:sellDialog.confirmYouControlThisAccount",
                  {
                    defaultValue: "Confirm you control this account.",
                  },
                ),
              },
            ]
          : []),
        ...extra.filter(
          (issue) =>
            issue.path !== "ownership_declared" &&
            !requiredMedia.some(
              ({ key, missing, pending }) =>
                issue.path === `media.${key}` && (missing || pending),
            ),
        ),
      ]
    : [];
  const reviewIssues = blockers.filter(
    (issue) => issue.path === "ownership_declared",
  );
  const review = useFormValidation(
    reviewIssues,
    () => undefined,
    undefined,
    false,
  );
  function mediaError(key: RequiredMediaKey) {
    if (requiredMedia.some((item) => item.key === key && item.pending))
      return undefined;
    return (mediaAsked || attempted) &&
      missingMedia.some((item) => item.key === key)
      ? fieldIssueMessage(requiredMediaMessage(key), t, locale)
      : fieldIssueMessage(
          extra.find((issue) => issue.path === `media.${key}`)?.message ?? "",
          t,
          locale,
        ) || undefined;
  }

  if (!offer || !form)
    return (
      <FormDialog
        title={t("sellDialog.sellYourAccount", {
          defaultValue: "Sell your account",
        })}
        page={page}
        close={() => {
          onClose(current);
        }}
      >
        <p>
          {t("sellDialog.thePinnedIntakeFormIsUnavailableContact", {
            defaultValue: "This sell form is unavailable. Contact support.",
          })}
        </p>
      </FormDialog>
    );
  const config = offer.configuration;
  const service = intakeService(form),
    values = visibleAnswers(service, answers, "order");
  const game = current?.submission.game || config.name;

  function validateAccount() {
    const invalid: FieldIssue[] = [];
    if (!title.trim() || Array.from(title).length > 120 || title.includes("\0"))
      invalid.push({
        path: "title",
        message: makeMessage(
          "submissions:sellDialog.enterAnAccountTitleOf1120Characters",
          {
            defaultValue: "Enter an account title of 1–120 characters.",
          },
        ),
      });
    // Drafts save without required answers, so Continue checks them here: each
    // missing answer gets its inline note and the first one receives focus.
    for (const field of service.fields)
      if (
        matches(field.visible_when, values, service.fields) &&
        (field.required ||
          (!!field.required_when &&
            matches(field.required_when, values, service.fields))) &&
        !answered(values[field.key])
      )
        invalid.push({ path: field.key, message: REQUIRED });
    if (Array.from(notes).length > 2000 || notes.includes("\0"))
      invalid.push({
        path: "ownership_notes",
        message: makeMessage(
          "submissions:sellDialog.keepAccountNotesWithin2000Characters",
          {
            defaultValue: "Keep account notes within 2,000 characters.",
          },
        ),
      });
    return invalid;
  }
  /** Whether an intake issue still applies to the current answers. */
  function stillApplies(issue: FieldIssue, current: Answers): boolean {
    const field = service.fields.find((item) => item.key === issue.path);
    if (!field) return true;
    if (!matches(field.visible_when, current, service.fields)) return false;
    if (issue.message !== REQUIRED) return true;
    const required =
      field.required ||
      (!!field.required_when &&
        matches(field.required_when, current, service.fields));
    return required && !answered(current[field.key]);
  }
  function failed(cause: unknown) {
    setError(cause);
    setStatus("failed");
    announce(t("sellDialog.notSaved", { defaultValue: "Not saved" }));
  }
  /** Step 1: create the draft once, then store changed details. */
  async function saveAccount(): Promise<boolean> {
    if (lock.current || (stale && dirty)) return false;
    const invalid = validateAccount();
    setIssues(invalid);
    if (invalid.length) return false;
    if (current && !dirty) return true;
    if (!current && (!release || release.paused)) return false;
    lock.current = true;
    last.current = "account";
    setBusy(true);
    setError(null);
    setStatus("saving");
    const route = actionRoute();
    const active = () => mounted.current && actionRoute() === route;
    let created = current;
    try {
      if (!created && release) {
        const requestedAt = performance.now();
        created = await post(
          "/submissions",
          {
            request_key: requestKey,
            slug: release.slug,
            release_id: release.id,
            title,
          },
          submissionSchema,
        );
        if (!active()) return false;
        setUnknown(false);
        created = rememberSaved(created, requestedAt);
        setBaseVersion(created.submission.version);
        if (!Object.keys(values).length && !notes && !declared) {
          setDirty(false);
          setStatus("saved");
          announce(t("sellDialog.draftSaved", { defaultValue: "Draft saved" }));
          return true;
        }
      }
      if (!created) return false;
      const editRequestedAt = performance.now();
      const edited = await post(
        `/submissions/${encodeURIComponent(created.submission.id)}/edit`,
        {
          version:
            created === current ? baseVersion : created.submission.version,
          title,
          answers: values,
          ownership_notes: notes,
          ownership_declared: declared,
        },
        submissionSchema,
      );
      if (!active()) return false;
      const stored = rememberSaved(edited, editRequestedAt);
      reset(stored);
      setStatus("saved");
      announce(t("sellDialog.draftSaved", { defaultValue: "Draft saved" }));
      callbacks.current.onSaved?.(stored);
      return true;
    } catch (cause) {
      if (!active()) return false;
      failed(cause);
      if (cause instanceof APIError) setIssues([...cause.issues]);
      if (!created) setUnknown((previous) => previous || uncertain(cause));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
      // Address changes cancel API bootstraps. Notify only after the whole
      // save settles, including an edit failure, while still in this form.
      if (!current && created && active())
        callbacks.current.onCreated?.(created);
    }
  }
  function moveTo(target: SellStep) {
    setStep(target);
    setFurthest((old) => Math.max(old, order(target)));
  }
  function askMedia(key: RequiredMediaKey) {
    setMediaAsked(true);
    moveTo("media");
    requestAnimationFrame(() => {
      document.getElementById(mediaInput(key))?.focus();
    });
  }
  async function go(target: SellStep) {
    if (target === step || busy) return;
    if (step === "account" && order(target) > 0 && !(await saveAccount()))
      return;
    const firstMissing = missingMedia[0];
    if (step === "media" && target === "review" && firstMissing) {
      askMedia(firstMissing.key);
      return;
    }
    moveTo(target);
  }
  function focusOwnership() {
    const checkbox = review.fields.find(
      (field) => field.name === "ownership_declared",
    );
    if (checkbox) review.focus(checkbox);
  }

  async function submit() {
    if (lock.current || !current) return;
    setAttempted(true);
    setExtra([]);
    const blocked = !requiredReady || uploadsPending || unaccepted || !declared;
    if (blocked) {
      if (!declared && requiredReady && !uploadsPending && !unaccepted) {
        focusOwnership();
      } else {
        focusSummary.current = true;
        setLive(
          t("sellDialog.checkTheHighlightedDetailsBeforeContinuing2", {
            defaultValue: "Check the highlighted details before continuing.",
          }),
        );
      }
      return;
    }
    if (stale && dirty) return;
    lock.current = true;
    last.current = "submit";
    setBusy(true);
    setError(null);
    setStatus("saving");
    try {
      let view = current;
      let version = baseVersion;
      if (dirty) {
        const editRequestedAt = performance.now();
        view = await post(
          `/submissions/${encodeURIComponent(id)}/edit`,
          {
            version,
            title,
            answers: values,
            ownership_notes: notes,
            ownership_declared: declared,
          },
          submissionSchema,
        );
        version = view.submission.version;
        view = rememberSaved(view, editRequestedAt);
        reset(view);
      }
      const submitRequestedAt = performance.now();
      view = await post(
        `/submissions/${encodeURIComponent(id)}/submit`,
        { version, note: "" },
        submissionSchema,
      );
      view = rememberSaved(view, submitRequestedAt);
      reset(view);
      setAttempted(false);
      setStatus("saved");
      callbacks.current.onSubmitted(view);
    } catch (cause) {
      setStatus("failed");
      announce(t("sellDialog.notSaved", { defaultValue: "Not saved" }));
      const all = cause instanceof APIError ? cause.issues : [];
      const local = all.filter(
        (issue) =>
          issue.path.startsWith("media") || issue.path === "ownership_declared",
      );
      const others = all.filter((issue) => !local.includes(issue));
      if (local.length) {
        setExtra(
          local.map((issue) => {
            const key = requiredMediaKey(issue.path);
            return key
              ? { path: issue.path, message: requiredMediaMessage(key) }
              : issue;
          }),
        );
        if (local.some((issue) => issue.path === "ownership_declared")) {
          setDeclared(false);
          setDirty(true);
        }
        if (
          local.every((issue) => issue.path === "ownership_declared") &&
          !others.length
        )
          focusOwnership();
        else focusSummary.current = true;
      }
      if (others.length || !local.length) setError(cause);
      setIssues([...others]);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function retry() {
    if (last.current === "submit") void submit();
    else void go(step === "account" ? "media" : step);
  }
  function focusBlocker(issue: FieldIssue) {
    const requiredKey = requiredMediaKey(issue.path);
    if (requiredKey) {
      askMedia(requiredKey);
      return;
    }
    if (issue.path.startsWith("media")) {
      setOptionalMediaOpen(true);
      moveTo("media");
      return;
    }
    const field = review.fields.find((item) => item.name === issue.path);
    if (field) review.focus(field);
  }

  // Keep fields that affect another answer beside required questions.
  const drivers = new Set(
    service.fields.flatMap((field) => [
      ...conditionFields(field.visible_when),
      ...conditionFields(field.required_when),
    ]),
  );
  for (const rule of service.rules) {
    for (const key of [rule.from, rule.to, ...conditionFields(rule.when)]) {
      if (key) drivers.add(key);
    }
  }
  const visibleFields = service.fields.filter((field) =>
    matches(field.visible_when, values, service.fields),
  );
  const mainFields: Field[] = [],
    optionalFields: Field[] = [];
  for (const field of visibleFields) {
    const fields =
      field.required || field.required_when || drivers.has(field.key)
        ? mainFields
        : optionalFields;
    fields.push(field);
  }
  const hasOptionalError = issues.some(
    (issue) =>
      issue.path === "ownership_notes" ||
      optionalFields.some(
        (field) =>
          issue.path === field.key || issue.path.startsWith(field.key + "."),
      ),
  );
  function renderField(field: Field) {
    return (
      <Input
        key={field.key}
        config={config}
        field={field}
        value={values[field.key]}
        required={
          field.required ||
          (!!field.required_when &&
            matches(field.required_when, values, service.fields))
        }
        error={undefined}
        choiceState={linkedChoiceState(
          service,
          config,
          field,
          values,
          automaticParents,
          t,
        )}
        change={(next) => {
          const changed = changeLinkedChoice(
            service,
            answers,
            field.key,
            next,
            automaticParents,
            t,
          );
          const nextValues = visibleAnswers(service, changed.answers, "order");
          setAnswers(nextValues);
          setAutomaticParents(changed.automatic);
          setChoiceNotice(changed.noticeMessage);
          validation.correct(field.key);
          // M203-02: the summary never keeps a problem for a
          // field that is now hidden, or a missing-answer note
          // for a field that is no longer required.
          setIssues((old) => {
            const next = old.filter((issue) => stillApplies(issue, nextValues));
            return next.length === old.length ? old : next;
          });
          setDirty(true);
        }}
      />
    );
  }

  function renderSlot(slot: (typeof sellSlots)[number]) {
    if (!current) return null;
    return (
      <MediaSlot
        key={slot.key}
        title={slot.title}
        help={slot.help}
        tag={
          slot.required
            ? t("sellDialog.required", { defaultValue: "Required" })
            : undefined
        }
        adapter={
          slot.kind === "video"
            ? { kind: "video", purpose: "seller", submissionId: id }
            : {
                kind: "seller-picture",
                conversationId: current.conversation_id,
              }
        }
        value={slotItem(currentMedia(current.media, slot.key))}
        authoritativeValue
        bind={binders[slot.key]}
        announce={announce}
        onActivity={reporters[slot.key]}
        onPreview={previewReporters[slot.key]}
        error={
          slot.key === "profile" || slot.key === "video"
            ? mediaError(slot.key)
            : undefined
        }
        inputId={
          slot.key === "profile" || slot.key === "video"
            ? mediaInput(slot.key)
            : undefined
        }
        resolvePreview={slot.kind === "image" ? sellerPreview : undefined}
        removable={!(slot.required && state === "needs_information")}
      />
    );
  }

  const primary =
    step === "account"
      ? unknown
        ? t("sellDialog.checkTheSameSubmissionRequest", {
            defaultValue: "Check the same submission request",
          })
        : t("sellDialog.saveAndAddPhotos", {
            defaultValue: "Save and add photos",
          })
      : step === "media"
        ? t("sellDialog.reviewSubmission", {
            defaultValue: "Review submission",
          })
        : state === "needs_information"
          ? t("sellDialog.resubmitForReview", {
              defaultValue: "Resubmit for review",
            })
          : t("sellDialog.submitForReview", {
              defaultValue: "Submit for review",
            });
  const blockedCreate = !current && (!release || release.paused);
  const requested = state === "needs_information" && !!current?.note;
  const footer = (
    <div className="sell-footer">
      <div className="form-actions sell-actions">
        {step !== "account" && (
          <button
            type="button"
            className="button secondary"
            disabled={busy}
            onClick={() => {
              setStep(step === "review" ? "media" : "account");
            }}
          >
            {t("sellDialog.back", { defaultValue: "Back" })}
          </button>
        )}
        <button
          type="button"
          className="button"
          disabled={busy || blockedCreate || (stale && dirty)}
          onClick={() => {
            if (step === "account") void go("media");
            else if (step === "media") void go("review");
            else void submit();
          }}
        >
          {primary}
        </button>
      </div>
      <p className="sell-save-status">
        {status === "saving" &&
          t("sellDialog.saving", { defaultValue: "Saving…" })}
        {status === "saved" &&
          t("sellDialog.draftSaved", { defaultValue: "Draft saved" })}
        {status === "failed" && (
          <>
            <Trans
              t={t}
              i18n={i18n}
              i18nKey="sellDialog.notSavedRetry"
              defaults="Not saved · <retry>Retry</retry>"
              components={{
                retry: (
                  <button
                    type="button"
                    className="chat-text-button"
                    disabled={busy}
                    onClick={retry}
                  />
                ),
              }}
            />
          </>
        )}
      </p>
    </div>
  );
  return (
    <FormDialog
      title={t("sellDialog.sellGameAccount", {
        defaultValue: "Sell your {{game}} account",
        game,
      })}
      className="sell-dialog"
      page={page}
      suspended={suspended}
      close={() => {
        onClose(current);
      }}
      confirm={{
        dirty: {
          title: t("sellDialog.discardUnsavedChanges", {
            defaultValue: "Discard unsaved changes?",
          }),
          body: t("sellDialog.yourSavedDraftStays", {
            defaultValue: "Your saved draft stays.",
          }),
          stay: t("sellDialog.returnToForm", {
            defaultValue: "Return to form",
          }),
          leave: t("sellDialog.discardChanges", {
            defaultValue: "Discard changes",
          }),
        },
        ...(!busy && {
          busy: {
            title: t("sellDialog.uploadInProgress", {
              defaultValue: "Upload in progress",
            }),
            body: t("sellDialog.closingStopsItYouCanContinueLater", {
              defaultValue:
                "Closing stops it. You can continue later by choosing the same file.",
            }),
            stay: t("sellDialog.keepUploading", {
              defaultValue: "Keep uploading",
            }),
            leave: t("sellDialog.stopAndClose", {
              defaultValue: "Stop and close",
            }),
          },
        }),
        uncertain: {
          title: t("sellDialog.creationWasNotConfirmed", {
            defaultValue: "Submission not confirmed",
          }),
          body: t("sellDialog.keepThisPageOpenAndRetryTo", {
            defaultValue:
              "Keep this page open and retry to recover the same submission.",
          }),
          stay: t("sellDialog.returnToForm", {
            defaultValue: "Return to form",
          }),
          leave: t("sellDialog.closeAnyway", { defaultValue: "Close anyway" }),
        },
      }}
      header={
        <Stepper
          step={step}
          furthest={furthest}
          reachable={(target) =>
            !busy &&
            (target === "account" || (!!current && order(target) <= furthest))
          }
          go={(target) => {
            void go(target);
          }}
        />
      }
      footer={footer}
    >
      <GuardReporter
        dirty={dirty}
        sending={busy || media.sending}
        uncertain={unknown}
      />
      <p className="sr-only" role="status">
        {live}
      </p>
      <FieldValidation value={validation}>
        <ErrorNotice error={error} hideIssues />
        <SellIssues
          issues={issues}
          shown={shownIssues}
          fields={validation.fields}
          titleEmpty={!title.trim()}
        />

        <section
          className="sell-step-panel"
          data-sell-step="account"
          hidden={step !== "account"}
          aria-labelledby={generated + "-account"}
        >
          <Step
            className={stepClass}
            id={generated + "-account"}
            tabIndex={-1}
            ref={(node) => {
              if (node) headings.current.set("account", node);
              else headings.current.delete("account");
            }}
          >
            {t("sellDialog.account", { defaultValue: "Account" })}
          </Step>
          {!requested && (
            <p>
              {t("sellDialog.describeYourAccountThenAddYourProfile", {
                defaultValue:
                  "Describe your account, then add your profile screenshot and skins video for private review.",
              })}
            </p>
          )}
          {requested && (
            <section
              className="sell-requested"
              aria-label={t("sellDialog.requestedChanges", {
                defaultValue: "Requested changes",
              })}
            >
              <Sub className={subClass}>
                {t("sellDialog.requestedChanges", {
                  defaultValue: "Requested changes",
                })}
              </Sub>
              <p>{current.note}</p>
            </section>
          )}
          {form.description && (
            <Disclosure
              className="sell-help media-disclosure"
              summary={t("sellDialog.sellingHelp", {
                defaultValue: "Selling help",
              })}
            >
              <p>{form.description}</p>
            </Disclosure>
          )}
          {stale && dirty && (
            <section role="alert">
              <p>
                {t("sellDialog.thisSubmissionChangedSinceYouStartedEditing", {
                  defaultValue:
                    "This submission changed since you started editing. Your draft is still here; compare it with the latest record before continuing.",
                })}
              </p>
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  reset(current);
                }}
              >
                {t("sellDialog.discardThisDraftAndLoadCurrentDetails", {
                  defaultValue: "Discard this draft and load current details",
                })}
              </button>
            </section>
          )}
          {choiceNotice && (
            <p role="status">
              {choiceNotice === choicesRestored
                ? t("sellDialog.choicesRestored", {
                    defaultValue:
                      "Categories match your saved choices. Use Limit choices to narrow them.",
                  })
                : resolveMessage(choiceNotice, t, locale)}
            </p>
          )}
          <fieldset disabled={busy || unknown || (stale && dirty)}>
            <legend className="sr-only">
              {t("sellDialog.accountDetails", {
                defaultValue: "Account details",
              })}
            </legend>
            <div className="seller-intake-fields form-grid">
              <Text
                name="title"
                label={t("sellDialog.accountTitleRequired", {
                  defaultValue: "Account title (required)",
                })}
                value={title}
                help={t("sellDialog.onlyYouAndOurTeamSeeThis", {
                  defaultValue: "Only you and our team see this.",
                })}
                change={(next) => {
                  setTitle(next);
                  setDirty(true);
                }}
              />
              {mainFields.map(renderField)}
            </div>
            <FollowingDisclosure
              className="sell-optional-details media-disclosure"
              summary={t("sellDialog.optionalDetails", {
                defaultValue: "Optional details",
              })}
              open={
                requested ||
                optionalFields.some((field) =>
                  answered(current?.answers[field.key] ?? field.default),
                ) ||
                !!current?.ownership_notes.trim() ||
                hasOptionalError
              }
            >
              <div className="seller-intake-fields form-grid">
                {optionalFields.map(renderField)}
                <Text
                  name="ownership_notes"
                  label={t("sellDialog.notesOptional", {
                    defaultValue: "Notes (optional)",
                  })}
                  multiline
                  value={notes}
                  help={t("sellDialog.anythingABuyerShouldKnowNoLogin", {
                    defaultValue:
                      "Anything a buyer should know. No login details.",
                  })}
                  change={(next) => {
                    setNotes(next);
                    setDirty(true);
                  }}
                />
              </div>
            </FollowingDisclosure>
          </fieldset>
          {unknown && (
            <p role="status">
              {t("sellDialog.creationWasNotConfirmedKeepThisPage", {
                defaultValue:
                  "We couldn’t confirm your submission was saved. Keep this page open and retry to recover the same submission. You can’t change the game until then.",
              })}
            </p>
          )}
          {blockedCreate && release?.paused && (
            <p>
              {t("sellDialog.thisGameIsNotAcceptingNewSubmissions", {
                defaultValue:
                  "This game is not accepting new submissions right now.",
              })}
            </p>
          )}
        </section>

        <section
          className="sell-step-panel"
          data-sell-step="media"
          hidden={step !== "media"}
          aria-labelledby={generated + "-media"}
        >
          <Step
            className={stepClass}
            id={generated + "-media"}
            tabIndex={-1}
            ref={(node) => {
              if (node) headings.current.set("media", node);
              else headings.current.delete("media");
            }}
          >
            {t("sellDialog.photosVideo", { defaultValue: "Photos & video" })}
          </Step>
          {requested && (
            <Disclosure
              className="sell-requested sell-requested-compact"
              summary={
                <>
                  <strong>
                    {t("sellDialog.requestedChanges", {
                      defaultValue: "Requested changes",
                    })}
                  </strong>{" "}
                  <span className="sell-requested-line">{current.note}</span>{" "}
                  <span className="sell-requested-show">
                    {t("sellDialog.show", { defaultValue: "Show" })}
                  </span>
                </>
              }
            >
              <p>{current.note}</p>
            </Disclosure>
          )}
          <p>
            {t("sellDialog.hideYourLoginEmailAndRecoveryDetails", {
              defaultValue:
                "Hide your login, email and recovery details in every upload.",
            })}
          </p>
          <p className="quiet">
            {t("sellDialog.pictureFormats", {
              defaultValue: "Pictures: JPEG, PNG or WebP, up to {{size}} MB.",
              size: formatNumber(PIC_MB),
            })}
          </p>
          {legacy && (
            <p className="quiet">
              {t("sellDialog.earlierScreenshotsStayInMessages", {
                defaultValue: "Earlier screenshots stay in Messages.",
              })}
            </p>
          )}
          {current && (
            <>
              <div className="sell-required-uploads">
                <MediaSlotGrid
                  label={t("sellDialog.requiredUploads", {
                    defaultValue: "Required uploads",
                  })}
                >
                  {localizedSellSlots(t, locale)
                    .filter((slot) => slot.required)
                    .map(renderSlot)}
                </MediaSlotGrid>
              </div>
              <Disclosure
                className="sell-optional-media media-disclosure"
                summary={t("sellDialog.optionalScreenshots", {
                  defaultValue: "Optional screenshots",
                })}
                open={optionalMediaOpen}
                onToggle={setOptionalMediaOpen}
              >
                <MediaSlotGrid
                  label={t("sellDialog.optionalUploads", {
                    defaultValue: "Optional uploads",
                  })}
                >
                  {localizedSellSlots(t, locale)
                    .filter((slot) => !slot.required)
                    .map(renderSlot)}
                </MediaSlotGrid>
              </Disclosure>
            </>
          )}
        </section>

        <section
          className="sell-step-panel"
          data-sell-step="review"
          hidden={step !== "review"}
          aria-labelledby={generated + "-review"}
        >
          <Step
            className={stepClass}
            id={generated + "-review"}
            tabIndex={-1}
            ref={(node) => {
              if (node) headings.current.set("review", node);
              else headings.current.delete("review");
            }}
          >
            {t("sellDialog.review", { defaultValue: "Review" })}
          </Step>
          {blockers.some((issue) => issue.path !== "ownership_declared") && (
            <div
              ref={summary}
              tabIndex={-1}
              role="alert"
              className="catalog-issues sell-blockers"
            >
              <p>
                {t("sellDialog.checkTheHighlightedDetailsBeforeContinuing", {
                  defaultValue:
                    "Check the highlighted details before continuing:",
                })}
              </p>
              <ul className="ui-validation-summary">
                {blockers.map((issue, index) => (
                  <li key={`${issue.path}:${String(index)}`}>
                    {issue.path === "media.uploads" ? (
                      fieldIssueMessage(issue.message, t, locale)
                    ) : (
                      <a
                        href={`#${
                          issue.path === "ownership_declared"
                            ? (review.fields.find(
                                (field) => field.name === issue.path,
                              )?.id ?? generated + "-review")
                            : issue.path === "media.profile"
                              ? mediaInput("profile")
                              : issue.path === "media.video"
                                ? mediaInput("video")
                                : generated + "-media"
                        }`}
                        onClick={(event) => {
                          event.preventDefault();
                          focusBlocker(issue);
                        }}
                      >
                        {fieldIssueMessage(issue.message, t, locale)}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {current && (
            <>
              <section
                className="sell-review-block"
                aria-label={t("sellDialog.account", {
                  defaultValue: "Account",
                })}
              >
                <div className="sell-review-head">
                  <Sub className={subClass}>
                    {t("sellDialog.account", { defaultValue: "Account" })}
                  </Sub>
                  <button
                    type="button"
                    className="chat-text-button"
                    aria-label={t("sellDialog.editAccount", {
                      defaultValue: "Edit account",
                    })}
                    disabled={busy}
                    onClick={() => {
                      setStep("account");
                    }}
                  >
                    {t("sellDialog.edit", { defaultValue: "Edit" })}
                  </button>
                </div>
                <dl>
                  <div>
                    <dt>
                      {t("sellDialog.accountTitle", {
                        defaultValue: "Account title",
                      })}
                    </dt>
                    <dd>{title}</dd>
                  </div>
                  {visibleFields
                    .filter((field) => answered(values[field.key]))
                    .map((field) => (
                      <div key={field.key}>
                        <dt>{field.label}</dt>
                        <dd>
                          {selectedLabel(
                            values[field.key],
                            optionsFor(field, config),
                            t,
                            locale,
                          ) ||
                            t("sellDialog.noSkinGroups", {
                              defaultValue: "No skin groups",
                            })}
                        </dd>
                      </div>
                    ))}
                  {notes.trim() && (
                    <div>
                      <dt>
                        {t("sellDialog.notes", { defaultValue: "Notes" })}
                      </dt>
                      <dd>{notes}</dd>
                    </div>
                  )}
                </dl>
              </section>
              <section
                className="sell-review-block"
                aria-label={t("sellDialog.photosVideo", {
                  defaultValue: "Photos & video",
                })}
              >
                <div className="sell-review-head">
                  <Sub className={subClass}>
                    {t("sellDialog.photosVideo", {
                      defaultValue: "Photos & video",
                    })}
                  </Sub>
                  <button
                    type="button"
                    className="chat-text-button"
                    aria-label={t("sellDialog.editPhotosVideo", {
                      defaultValue: "Edit photos & video",
                    })}
                    disabled={busy}
                    onClick={() => {
                      setStep("media");
                    }}
                  >
                    {t("sellDialog.edit", { defaultValue: "Edit" })}
                  </button>
                </div>
                <ReviewMedia
                  value={current}
                  phases={phases}
                  previews={previews}
                  visible={step === "review"}
                />
              </section>
              <p>
                {t("sellDialog.yourDetailsStayPrivateDuringReviewIf", {
                  defaultValue:
                    "Your details stay private during review. If approved, you’ll receive a sale proposal to accept before your account is listed.",
                })}
              </p>
              <FieldValidation value={review}>
                <Check
                  name="ownership_declared"
                  label={t("sellDialog.ownershipPermission", {
                    defaultValue: PERMISSION,
                  })}
                  value={declared}
                  disabled={busy}
                  change={(next) => {
                    setDeclared(next);
                    setDirty(true);
                  }}
                />
              </FieldValidation>
            </>
          )}
        </section>
      </FieldValidation>
    </FormDialog>
  );
}
