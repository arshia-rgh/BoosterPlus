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
  type ReactNode,
} from "react";
import { ErrorNotice, Issues, Text } from "../catalog/controls";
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
  releaseSchema,
  visibleAnswers,
  type Answers,
  type Field,
  type Release,
} from "../catalog/model";
import { answerText } from "./answer-text";
import { APIError, post } from "../identity/api";
import { actionRoute } from "../identity/action-verification";
import {
  MediaSlot,
  useMediaActivity,
  type MediaActivity,
  type MediaSlotItem,
  type SlotPhase,
} from "../media/slot";
import { type SlotKey, type SlotMedia } from "../media/video-model";
import { readResume, resumeHours, videoResumeKey } from "../media/video-upload";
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
import { ownershipStatement, submissionSchema, type Submission } from "./model";
import {
  cachedImageGrant,
  currentMedia,
  sellSlots,
  localizedSellSlots,
  useLegacyScreenshots,
} from "./sell-media";
import { Disclosure } from "../ui/primitives/disclosure";
import { StepList, type StepBack } from "../orders/purchase-steps";
import { useResource } from "../orders/resource";
import { ConsentCheckbox } from "../ui/consent-checkbox";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import "../ui/primitives/surfaces.css";
import "../support/forms/forms.css";
import "./sell.css";

export type SellStep = "account" | "media" | "review";
export const sellPendingMessage =
  "Wait for the current request to finish. To stop an upload, press Cancel on its file.";
export function sellPendingText(t: Translator) {
  return t("submissions:sellDialog.pendingRequest", {
    defaultValue: sellPendingMessage,
  });
}
const steps: readonly { id: SellStep; label: string }[] = [
  { id: "account", label: "Account details" },
  { id: "media", label: "Uploads" },
  { id: "review", label: "Review" },
];
const order = (step: SellStep) => steps.findIndex((s) => s.id === step);
const stepLabel = (step: (typeof steps)[number] | undefined, t: Translator) =>
  step ? t(`sellDialog.steps.${step.id}`, { defaultValue: step.label }) : "";
/** The page's four steps (board SellNew): the game, then the form's three. */
export function SellSteps({
  current,
  back = {},
}: {
  current: "game" | SellStep;
  back?: Partial<Record<"game" | SellStep, StepBack | undefined>>;
}) {
  const { t } = useI18n("submissions");
  const game = t("sellDialog.game", { defaultValue: "Game" });
  const label = (id: "game" | SellStep) =>
    id === "game" ? game : stepLabel(steps[order(id)], t);
  return (
    <StepList
      name={t("sellDialog.sellSteps", { defaultValue: "Sell steps" })}
      labels={[game, ...steps.map((step) => stepLabel(step, t))]}
      current={label(current)}
      back={{
        [game]: back.game,
        [label("account")]: back.account,
        [label("media")]: back.media,
      }}
    />
  );
}
/** The sell form, open at a step of a saved sale. */
export const sellAddress = (slug: string, id: string, step: SellStep) =>
  `/sell/new?${new URLSearchParams({ slug, draft: id, step }).toString()}`;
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

/** A draft whose game has stopped taking submissions stays readable, but
    cannot be sent (card #571). The draft's own release is a snapshot, so the
    live game is read. */
function DraftSalesCheck({
  slug,
  report,
}: {
  slug: string;
  report: (paused: boolean) => void;
}) {
  const { t } = useI18n("submissions");
  const { data, error } = useResource(
    `/catalog/games/${encodeURIComponent(slug)}`,
    releaseSchema,
  );
  const paused = data
    ? data.paused || !data.configuration.intake
    : error instanceof APIError && error.status === 404;
  useEffect(() => {
    report(paused);
    return () => {
      report(false);
    };
  }, [paused, report]);
  return paused ? (
    <Note tone="warning">
      {t("sellDialog.salesPaused", {
        defaultValue:
          "This game is not accepting new submissions right now. Your draft is kept.",
      })}
    </Note>
  ) : null;
}

export type SellAccountDialogProps = {
  /** Release to pin a new draft to (the game's current public release). */
  release: Release | null;
  /** Latest known submission; null before the draft exists. */
  value: Submission | null;
  /** Same-page monotonic request start from useResource, for media freshness. */
  valueRequestedAt?: number | undefined;
  initialStep?: SellStep;
  /** A draft was created; its initial details save has settled. */
  onCreated?: ((value: Submission) => void) | undefined;
  onStep?: ((step: SellStep) => void) | undefined;
  /** A save or media change was stored. */
  onSaved?: ((value: Submission) => void) | undefined;
  /** Back to the game step; nothing is saved yet. */
  onClose: () => void;
  onSubmitted: (value: Submission) => void;
};

/** "Sell your account" stepped form (MEDIA202 UX §2), the page at /sell/new
    (R-081): a new sale, a saved draft and a submission sent back. */
export function SellAccountDialog({
  release,
  value: given,
  valueRequestedAt = 0,
  initialStep = "account",
  onCreated,
  onStep,
  onSaved,
  onClose,
  onSubmitted,
}: SellAccountDialogProps) {
  const { t, i18n, locale, formatNumber } = useI18n("submissions");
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
    [percents, setPercents] = useState<Partial<Record<SlotKey, number>>>({}),
    [salesPaused, setSalesPaused] = useState(false),
    [live, setLive] = useState("");
  const start = current ? initialStep : "account";
  const [step, setStep] = useState<SellStep>(start);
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

  /* Step change: show the step from its start and focus its heading. */
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    if (revealing.current) {
      revealing.current = false;
      callbacks.current.onStep?.(step);
      return;
    }
    const heading = headings.current.get(step);
    heading?.focus({ preventScroll: true });
    const page = heading?.closest(".form-page");
    if (page && page.getBoundingClientRect().top < 0) page.scrollIntoView();
    callbacks.current.onStep?.(step);
  }, [step]);
  /* R2-08: on open, focus the current step heading, unless something other
     than the game step this form replaced already has focus (#618). */
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const active = document.activeElement;
      if (
        !active ||
        active === document.body ||
        active.closest(".sell-chooser")
      )
        headings.current.get(shown.current)?.focus({ preventScroll: true });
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
  const progressReporters = useMemo(() => {
    const result = {} as Record<SlotKey, (percent: number) => void>;
    for (const slot of sellSlots)
      result[slot.key] = (percent) => {
        setPercents((old) =>
          old[slot.key] === percent ? old : { ...old, [slot.key]: percent },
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
  /* The overall bar (board SellNew): every file chosen, those sent first. */
  const sendingSlots = sellSlots.filter((slot) =>
    ["preparing", "uploading", "paused", "waiting"].includes(
      phases[slot.key] ?? "",
    ),
  );
  const sentSlots = sellSlots.filter(
    (slot) =>
      !sendingSlots.includes(slot) &&
      (["checking", "delayed"].includes(phases[slot.key] ?? "") ||
        currentMedia(current?.media ?? [], slot.key)?.state === "ready"),
  );
  const uploadTotal = sendingSlots.length + sentSlots.length;
  const uploadPercent =
    (sentSlots.length * 100 +
      sendingSlots.reduce((sum, slot) => sum + (percents[slot.key] ?? 0), 0)) /
    (uploadTotal || 1);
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
                  "ui:consentCheckbox.tickThisBoxToContinue",
                  {
                    defaultValue: "Tick this box to continue.",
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
        page
        close={onClose}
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
          ownership_statement: created.ownership_statement,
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
            ownership_statement: view.ownership_statement,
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

  function renderSlot(slot: ReturnType<typeof localizedSellSlots>[number]) {
    if (!current) return null;
    return (
      <MediaSlot
        key={slot.key}
        title={slot.title}
        help={slot.help}
        panel={slot.formats}
        tag={
          slot.required
            ? t("sellDialog.required", { defaultValue: "Required" })
            : t("sellDialog.optional", { defaultValue: "Optional" })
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
        onProgress={progressReporters[slot.key]}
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
  // A draft that has left the game step keeps its game; until then Back
  // returns to the tiles (the page's leave prompt asks about typed answers).
  const toGames =
    !current && !busy && !unknown
      ? () => {
          onClose();
        }
      : undefined;
  const back =
    step === "account"
      ? toGames
      : () => {
          setStep(step === "review" ? "media" : "account");
        };
  const footer = (
    <div className="sell-footer">
      <p className="sell-save-status">
        {status === "saving" &&
          t("sellDialog.saving", { defaultValue: "Saving…" })}
        {status === "saved" &&
          t("sellDialog.draftSaved", { defaultValue: "Draft saved" })}
        {status === "failed" && (
          <Trans
            t={t}
            i18n={i18n}
            i18nKey="sellDialog.notSavedRetry"
            defaults="Not saved · <retry>Retry</retry>"
            components={{
              retry: <button type="button" disabled={busy} onClick={retry} />,
            }}
          />
        )}
      </p>
      <div className="sell-actions">
        {back && (
          <button
            type="button"
            className="btn"
            data-variant="quiet"
            disabled={busy}
            onClick={back}
          >
            {t("sellDialog.back", { defaultValue: "Back" })}
          </button>
        )}
        <Button
          busy={busy}
          disabled={
            blockedCreate ||
            (stale && dirty) ||
            (salesPaused && step === "review")
          }
          onClick={() => {
            if (step === "account") void go("media");
            else if (step === "media") void go("review");
            else void submit();
          }}
        >
          {primary}
        </Button>
      </div>
    </div>
  );
  const uploads = sentSlots.length;
  const reviewRows: { key: string; label: ReactNode; value: ReactNode }[] = [
    {
      key: "game",
      label: t("sellDialog.game", { defaultValue: "Game" }),
      value: <bdi>{game}</bdi>,
    },
    {
      key: "title",
      label: t("sellDialog.listingTitle", {
        defaultValue: "Title for your listing",
      }),
      value: <bdi>{title}</bdi>,
    },
    ...[...mainFields, ...optionalFields]
      .filter((field) => answered(values[field.key]))
      .map((field) => ({
        key: `answer.${field.key}`,
        label: <bdi>{field.label}</bdi>,
        value: (
          <bdi>{answerText(field, values[field.key], config, t, locale)}</bdi>
        ),
      })),
    ...(notes.trim()
      ? [
          {
            key: "notes",
            label: t("sellDialog.sellerNotes", {
              defaultValue: "Seller notes",
            }),
            value: <bdi>{notes}</bdi>,
          },
        ]
      : []),
    {
      key: "uploads",
      label: t("sellDialog.steps.media", { defaultValue: "Uploads" }),
      value: t("sellDialog.files", {
        defaultValue_one: "{{countLabel}} file",
        defaultValue_other: "{{countLabel}} files",
        count: uploads,
        countLabel: formatNumber(uploads),
      }),
    },
  ];
  return (
    <FormDialog
      title={t("sellDialog.sellGameAccount", {
        defaultValue: "Sell your {{game}} account",
        game,
      })}
      className="sell-dialog"
      page
      close={onClose}
      header={
        <SellSteps
          current={step}
          back={
            busy
              ? {}
              : {
                  game: toGames && { onClick: toGames },
                  account: {
                    onClick: () => {
                      void go("account");
                    },
                  },
                  media: {
                    onClick: () => {
                      void go("media");
                    },
                  },
                }
          }
        />
      }
    >
      <GuardReporter
        dirty={dirty}
        sending={busy || media.sending}
        uncertain={unknown}
      />
      <div className="ui-card sell-card">
        <p className="sr-only" role="status">
          {live}
        </p>
        {current && !release && state === "draft" && (
          <DraftSalesCheck
            slug={current.submission.slug}
            report={setSalesPaused}
          />
        )}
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
            <h2
              id={generated + "-account"}
              tabIndex={-1}
              ref={(node) => {
                if (node) headings.current.set("account", node);
                else headings.current.delete("account");
              }}
            >
              {t("sellDialog.accountDetails", {
                defaultValue: "Account details",
              })}
            </h2>
            {requested && (
              <section
                className="sell-requested"
                aria-label={t("sellDialog.requestedChanges", {
                  defaultValue: "Requested changes",
                })}
              >
                <h3>
                  {t("sellDialog.requestedChanges", {
                    defaultValue: "Requested changes",
                  })}
                </h3>
                <p dir="auto">{current.note}</p>
              </section>
            )}
            {form.description && (
              <Disclosure
                className="sell-help media-disclosure"
                summary={t("sellDialog.sellingHelp", {
                  defaultValue: "Selling help",
                })}
              >
                <p dir="auto">{form.description}</p>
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
            <fieldset
              disabled={busy || unknown || (stale && dirty)}
              aria-labelledby={generated + "-account"}
            >
              <div className="sell-fields form-grid">
                {[...mainFields, ...optionalFields].map(renderField)}
                <div className="form-wide">
                  <Text
                    name="title"
                    label={t("sellDialog.listingTitleRequired", {
                      defaultValue: "Title for your listing (required)",
                    })}
                    placeholder={t("sellDialog.whatMakesThisAccountStandOut", {
                      defaultValue: "What makes this account stand out",
                    })}
                    // Empty, the page's direction places the placeholder.
                    dir={title ? "auto" : undefined}
                    value={title}
                    change={(next) => {
                      setTitle(next);
                      setDirty(true);
                    }}
                  />
                </div>
                <Text
                  name="ownership_notes"
                  label={t("sellDialog.sellerNotesOptional", {
                    defaultValue: "Seller notes (optional)",
                  })}
                  multiline
                  placeholder={t("sellDialog.anythingABuyerShouldKnow", {
                    defaultValue: "Anything a buyer should know",
                  })}
                  help={t("sellDialog.noLoginDetails", {
                    defaultValue: "Don’t include login details.",
                  })}
                  dir={notes ? "auto" : undefined}
                  value={notes}
                  change={(next) => {
                    setNotes(next);
                    setDirty(true);
                  }}
                />
              </div>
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
            <h2
              id={generated + "-media"}
              tabIndex={-1}
              ref={(node) => {
                if (node) headings.current.set("media", node);
                else headings.current.delete("media");
              }}
            >
              {t("sellDialog.requiredUploads", {
                defaultValue: "Required uploads",
              })}
            </h2>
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
                    <span className="sell-requested-line" dir="auto">
                      {current.note}
                    </span>{" "}
                    <span className="sell-requested-show">
                      {t("sellDialog.show", { defaultValue: "Show" })}
                    </span>
                  </>
                }
              >
                <p dir="auto">{current.note}</p>
              </Disclosure>
            )}
            <p className="quiet">
              {t("sellDialog.hideYourLoginEmailAndRecoveryDetails", {
                defaultValue:
                  "Hide your login, email and recovery details in every upload.",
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
                <div className="sell-uploads">
                  {/* The two required files first, as the board draws them. */}
                  {localizedSellSlots(t, locale)
                    .sort((a, b) => Number(!!b.required) - Number(!!a.required))
                    .map(renderSlot)}
                </div>
                {!!sendingSlots.length && (
                  <div className="sell-upload-total">
                    <progress
                      value={uploadPercent}
                      max={100}
                      aria-labelledby={generated + "-total"}
                    />
                    <span id={generated + "-total"}>
                      {t("sellDialog.uploadingFiles", {
                        defaultValue: "Uploading {{number}} of {{total}}",
                        number: formatNumber(sentSlots.length + 1),
                        total: formatNumber(uploadTotal),
                      })}
                    </span>
                  </div>
                )}
              </>
            )}
          </section>

          <section
            className="sell-step-panel"
            data-sell-step="review"
            hidden={step !== "review"}
            aria-labelledby={generated + "-review"}
          >
            <h2
              id={generated + "-review"}
              tabIndex={-1}
              ref={(node) => {
                if (node) headings.current.set("review", node);
                else headings.current.delete("review");
              }}
            >
              {t("sellDialog.review", { defaultValue: "Review" })}
            </h2>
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
                <table className="sell-review">
                  <thead>
                    <tr>
                      <th scope="col">
                        {t("sellDialog.detail", { defaultValue: "Detail" })}
                      </th>
                      <th scope="col">
                        {t("sellDialog.value", { defaultValue: "Value" })}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviewRows.map((row) => (
                      <tr key={row.key}>
                        <th scope="row">{row.label}</th>
                        <td
                          data-label={t("sellDialog.value", {
                            defaultValue: "Value",
                          })}
                        >
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Note tone="info">
                  {t("sellDialog.reviewNote", {
                    defaultValue:
                      "Our team reviews it and sends a proposal. A {{commission}} seller commission applies when it sells.",
                    commission: formatNumber(0.1, { style: "percent" }),
                  })}
                </Note>
                <FieldValidation value={review}>
                  <ConsentCheckbox
                    name="ownership_declared"
                    label={ownershipStatement(current.ownership_statement, t)}
                    checked={declared}
                    disabled={busy}
                    onChange={(next) => {
                      setDeclared(next);
                      setDirty(true);
                    }}
                  />
                </FieldValidation>
              </>
            )}
          </section>
        </FieldValidation>
        {footer}
      </div>
    </FormDialog>
  );
}
