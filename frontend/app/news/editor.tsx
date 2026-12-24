import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { articleKinds, kindLabel } from "./labels";
import { useI18n } from "../i18n/provider";
import {
  resolveLocalizedText,
  localizedText,
  type LocalizedText,
} from "../i18n/message";
import { useEditorLock } from "../ui/editor-lock";
import { PageActions, PageLead } from "../admin/staff-page";
import { rendition, validArtwork } from "../artwork/model";
import { sharedGameArt } from "../shop/artwork";
import { Icon } from "../ui/icon";
import { RefreshIcon } from "../ui/list-rows";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useLocation,
  useParams,
  type Location,
} from "../portal-router";
import { z } from "../validation";
import { Check, ErrorNotice, Select, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { RecordShell } from "../ui/record-shell";
import {
  draftSchema,
  articleDefaults,
  type Definition,
  type Draft,
} from "./model";
import ArtworkUpload from "../artwork/upload";
import { BlocksEditor } from "./blocks";
import {
  type FieldIssue,
  FieldValidation,
  focusValidationTarget,
} from "../ui/form-validation";
import { registerField } from "../shop/validation";
import { ArticleIssues } from "./validation";
import { ArticleHistory } from "./history";
import {
  LifecycleControls,
  PublicationSummary,
  PublishingChecklist,
  RemovalDialog,
  publicationWord,
  usePublicationState,
} from "./publication";
import { SavedPreview } from "./saved-preview";
import { SmallButton } from "./small-button";
import "../shop/shop.css";
import mark from "../ui/primitives/playora-symbol.svg";
import "../ui/leave-prompt.css";
import "../site/content-editor.css";
import "./news.css";
import "./news-editor.css";
export function ArticleEditor() {
  const { id = "" } = useParams();
  return <ArticleSession key={id} id={id} />;
}
function ArticleSession({ id }: { id: string }) {
  const { t } = useI18n("news");
  const resource = useResource(
      `/admin/news/${encodeURIComponent(id)}`,
      draftSchema,
    ),
    identity = useContext(AuthorizedIdentity);
  const [saved, setSaved] = useState<Draft | null>(null),
    [interrupted, setInterrupted] = useState(false),
    [checking, setChecking] = useState(false);
  const wrong =
    !!identity &&
    (identity.session.portal !== "admin" ||
      !identity.session.user ||
      identity.session.mfa_required ||
      !identity.session.capabilities.includes("admin"));
  const lost = wrong || interrupted || denied(resource.error);
  if (lost && saved) setSaved(null);
  else if (!lost && !checking && resource.data && saved !== resource.data)
    setSaved(resource.data);
  const refresh = resource.reload;
  const reload = useCallback(() => {
    if (lost) setChecking(true);
    setInterrupted(false);
    refresh();
  }, [lost, refresh]);
  useEffect(() => {
    const change = (event: Event) => {
      if (sessionEventMatches(event, "admin")) setInterrupted(true);
    };
    window.addEventListener("boosterplus:session-changed", change);
    return () => {
      window.removeEventListener("boosterplus:session-changed", change);
    };
  }, []);
  const back = <BackToArticles />;
  if (checking && resource.loading)
    return (
      <div className="staff-page">
        {back}
        <p className="staff-panel-line" role="status">
          {t("editor.checkingArticleAccess", {
            defaultValue: "Checking article access…",
          })}
        </p>
      </div>
    );
  if (checking && !resource.loading) setChecking(false);
  const missing =
    resource.error instanceof APIError && resource.error.status === 404;
  if (lost)
    return (
      <div className="staff-page">
        {back}
        <Note
          tone="danger"
          action={
            <span className="submit-row">
              {!missing && (
                <Link
                  className="btn"
                  data-variant="secondary"
                  data-size="sm"
                  to="/admin/login"
                >
                  {t("editor.adminSignIn", { defaultValue: "Admin sign-in" })}
                </Link>
              )}
              <SmallButton disabled={resource.loading} onClick={reload}>
                {t("editor.checkArticleAccess", {
                  defaultValue: "Check article access",
                })}
              </SmallButton>
            </span>
          }
        >
          {missing
            ? t("news:copy.thisArticleIsUnavailable", {
                defaultValue: "This article is unavailable",
              })
            : t("editor.articleAccessChangedPrivateDetailsAndUnsaved", {
                defaultValue:
                  "Article access changed. Private details and unsaved drafts have been cleared.",
              })}
        </Note>
      </div>
    );
  const row = resource.data ?? saved;
  return (
    <div className="staff-page">
      {back}
      {resource.loading && !row && (
        <>
          {/* These hold the state line's and Save's places, so nothing moves. */}
          <PageLead wide>{"\u00a0"}</PageLead>
          <PageActions>
            <Button
              type="button"
              className="btn"
              variant="secondary"
              data-edit-entry
              disabled
            >
              {t("editor.saveDraft", { defaultValue: "Save draft" })}
            </Button>
          </PageActions>
          <p className="staff-panel-line" role="status">
            {t("editor.checkingCurrentArticle", {
              defaultValue: "Checking current article…",
            })}
          </p>
        </>
      )}
      {!!resource.error && (
        <Note
          tone="danger"
          action={
            <SmallButton
              disabled={resource.loading}
              onClick={() => {
                retryConnection();
                reload();
              }}
            >
              {t("editor.retryArticle", { defaultValue: "Retry article" })}
            </SmallButton>
          }
        >
          <OwnConnectionNotice>
            {t("editor.articleDetailsAreHiddenWhileTheConnection", {
              defaultValue:
                "Article details are hidden while the connection is unavailable. Your ordinary draft stays in this tab.",
            })}
          </OwnConnectionNotice>
        </Note>
      )}
      {row && (
        <Editor
          row={row}
          changed={reload}
          loading={resource.loading}
          suspended={!!resource.error}
          accessLost={() => {
            setInterrupted(true);
          }}
        />
      )}
    </div>
  );
}
/** The page header's way back, with the list's own filters. */
function BackToArticles() {
  const { t } = useI18n("news");
  const location: Location<unknown> = useLocation();
  const origin =
    z.object({ newsSearch: z.string().max(2048) }).safeParse(location.state)
      .data?.newsSearch ?? "";
  return (
    <PageActions>
      <Link
        className="btn news-editor-back"
        data-variant="quiet"
        to={`/admin/news${origin ? `?${origin}` : ""}`}
      >
        <Icon name="arrow-left" size="sm" directional />
        {t("news:copy.backToArticles", { defaultValue: "Back to articles" })}
      </Link>
    </PageActions>
  );
}
/** The record's small picture: the draft's own cover, or the PLAYORA mark. */
function CoverThumb({ asset }: { asset: string }) {
  const [failed, setFailed] = useState("");
  const own = validArtwork(asset) && !sharedGameArt(asset) && failed !== asset;
  return (
    <span className="news-editor-thumb">
      {own ? (
        <img
          src={rendition(asset, "card", true)}
          alt=""
          width={64}
          height={40}
          onError={() => {
            setFailed(asset);
          }}
        />
      ) : (
        <img src={mark} alt="" width={20} height={20} />
      )}
    </span>
  );
}
const sections = (t: import("../i18n/runtime").Translator) => [
  {
    id: "editor",
    label: t("news:messages.sectionWrite", { defaultValue: "Write" }),
  },
  {
    id: "preview",
    label: t("news:messages.sectionPreview", { defaultValue: "Preview" }),
  },
  {
    id: "publication",
    label: t("news:messages.sectionPublication", {
      defaultValue: "Publication",
    }),
  },
  {
    id: "history",
    label: t("news:messages.sectionHistory", { defaultValue: "History" }),
  },
];
const results = new Map([
  [
    "publish",
    localizedText("news:publication.results.publish", {
      defaultValue: "The article is published.",
    }),
  ],
  [
    "schedule",
    localizedText("news:publication.results.schedule", {
      defaultValue: "The article is scheduled.",
    }),
  ],
  [
    "unschedule",
    localizedText("news:publication.results.unschedule", {
      defaultValue: "The schedule is cancelled.",
    }),
  ],
  [
    "restore",
    localizedText("news:publication.results.restore", {
      defaultValue: "Restored as a private draft.",
    }),
  ],
  [
    "unpublish",
    localizedText("news:publication.results.unpublish", {
      defaultValue: "The article is unpublished.",
    }),
  ],
  [
    "archive",
    localizedText("news:publication.results.archive", {
      defaultValue: "The article is archived.",
    }),
  ],
]);
function Editor({
  row,
  changed,
  loading,
  suspended,
  accessLost,
}: {
  row: Draft;
  changed: () => void;
  loading: boolean;
  suspended: boolean;
  accessLost: () => void;
}) {
  const { t, locale, formatNumber } = useI18n("news");
  // Below 768 the article is for reading (DESIGN §7.4).
  const locked = useEditorLock();
  const initial = articleDefaults(row.definition, row.id);
  const [value, setValue] = useState(initial),
    [saved, setSaved] = useState(row),
    [dirty, setDirty] = useState(
      initial.slug !== row.definition.slug ||
        initial.author !== row.definition.author,
    ),
    [running, setRunning] = useState(""),
    [error, setError] = useState<unknown>(null),
    [status, setStatus] = useState<LocalizedText>(""),
    [at, setAt] = useState(""),
    [confirm, setConfirm] = useState(false),
    [needsTick, setNeedsTick] = useState(false),
    [needsTime, setNeedsTime] = useState(false),
    // The change that waits for its second question.
    [asking, setAsking] = useState<"unpublish" | "archive" | null>(null),
    [lastAction, setLastAction] = useState(""),
    [ready, setReady] = useState("");
  const busy = !!running;
  const [publicationChoice, setPublicationChoice] = useState("now");
  const [validationAttempt, setValidationAttempt] = useState(0);
  const [corrected, setCorrected] = useState<string[]>([]);
  const [correctedErrors, setCorrectedErrors] = useState<string[]>([]);
  const lastPreview = useRef("");
  const [previewed, setPreviewed] = useState("");
  const [previewIssues, setPreviewIssues] = useState<{
    revision: string;
    issues: FieldIssue[];
  }>({ revision: "", issues: [] });
  const previewReady = useCallback((revision: string, issues: FieldIssue[]) => {
    setPreviewed(issues.length ? "" : revision);
    setPreviewIssues((old) =>
      JSON.stringify(old) === JSON.stringify({ revision, issues })
        ? old
        : { revision, issues },
    );
    const fingerprint = JSON.stringify({ revision, issues });
    if (lastPreview.current !== fingerprint) {
      lastPreview.current = fingerprint;
      setCorrected([]);
      if (issues.length) setValidationAttempt((attempt) => attempt + 1);
    }
  }, []);
  const lock = useRef(false),
    alive = useRef(true);
  const location: Location<unknown> = useLocation();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy) && currentLocation.pathname !== nextLocation.pathname,
  );
  const feedback = useRef<HTMLDivElement>(null),
    newer = useRef<HTMLDivElement>(null),
    approval = useRef<HTMLDivElement>(null),
    time = useRef<HTMLDivElement>(null);
  const invalid = error instanceof APIError && error.issues.length > 0;
  // The conflict note above the card says it once the newer version is here.
  const conflict =
    error instanceof APIError && error.code === "article_conflict";
  // After a save the loaded row is the older one until its reload ends.
  const stale = row.version > saved.version;
  const publication = usePublicationState(saved);
  // The header's Save is far from the message above the form's buttons.
  useEffect(() => {
    if (busy) return;
    if (conflict && stale) focusValidationTarget(newer.current);
    else if (error && !invalid && !conflict)
      focusValidationTarget(feedback.current);
    // The pressed button is gone once its change is made.
    else if (status && lastAction !== "draft") feedback.current?.focus();
    // Save turns grey: go on from the message, without moving the page.
    else if (status && document.activeElement?.matches("body, :disabled"))
      feedback.current?.focus({ preventScroll: true });
  }, [error, invalid, conflict, stale, busy, status, lastAction]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty && !busy) return;
    const stop = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", stop);
    return () => {
      window.removeEventListener("beforeunload", stop);
    };
  }, [dirty, busy]);
  const clearFields = (names: string[]) => {
    const add = (fields: string[]) => [...new Set([...fields, ...names])];
    setCorrected(add);
    setCorrectedErrors(add);
  };
  const update = (patch: Partial<Definition>) => {
    setValue({ ...value, ...patch, reviewed: patch.reviewed ?? false });
    setDirty(true);
    setConfirm(false);
    setStatus("");
    clearFields([...Object.keys(patch), "reviewed"]);
  };
  async function mutate(action: string) {
    if (lock.current || loading || suspended || stale) return;
    lock.current = true;
    setRunning(action);
    setLastAction(action);
    setError(null);
    setStatus("");
    try {
      const result = await post(
        `/admin/news/${row.id}/${action}`,
        action === "draft"
          ? {
              version: saved.version,
              definition: articleDefaults(value, row.id),
            }
          : {
              version: saved.version,
              revision_id: saved.revision_id,
              at: action === "schedule" && at ? `${at}:00Z` : "",
            },
        draftSchema,
      );
      if (!alive.current) return;
      setSaved(result);
      setValue(result.definition);
      setDirty(false);
      setConfirm(false);
      setStatus(
        action === "draft"
          ? localizedText("news:messages.savedRevisionNotice", {
              defaultValue: "Saved revision {{version}}.",
              version: result.version,
            })
          : (results.get(action) ?? ""),
      );
      changed();
    } catch (cause) {
      if (!alive.current) return;
      if (cause instanceof APIError && cause.code === "article_conflict")
        changed();
      if (denied(cause)) {
        accessLost();
        return;
      }
      setError(cause);
      setCorrectedErrors([]);
      if (cause instanceof APIError && cause.issues.length) {
        setValidationAttempt((current) => current + 1);
      }
    } finally {
      lock.current = false;
      if (alive.current) setRunning("");
    }
  }
  /** Every publication change needs the tick, and a schedule its time; what is
      missing says so at its own field. */
  const approve = (action: string) => () => {
    const timeless = action === "schedule" && !at;
    setNeedsTick(!confirm);
    setNeedsTime(timeless);
    if (!confirm) approval.current?.querySelector("input")?.focus();
    else if (timeless) time.current?.querySelector("input")?.focus();
    else if (action === "unpublish" || action === "archive") setAsking(action);
    else void mutate(action);
  };
  const scheduleRequest =
    new URLSearchParams(location.search).get("field") === "at"
      ? `${location.key}:${String(validationAttempt)}`
      : "";
  const [shownScheduleRequest, setShownScheduleRequest] = useState("");
  if (shownScheduleRequest !== scheduleRequest) {
    setShownScheduleRequest(scheduleRequest);
    if (scheduleRequest) setPublicationChoice("schedule");
  }
  const issues = [
    ...(error instanceof APIError ? error.issues : []).filter(
      (issue) =>
        !correctedErrors.some(
          (field) => issue.path === field || issue.path.startsWith(`${field}.`),
        ),
    ),
    ...(previewIssues.revision === saved.revision_id
      ? previewIssues.issues
      : []
    ).filter(
      (issue) =>
        !corrected.some(
          (field) => issue.path === field || issue.path.startsWith(`${field}.`),
        ),
    ),
  ];
  const canPublish = publication.publishable && ready === saved.revision_id;
  const lifecycle = !["", "draft", "publish", "schedule"].includes(lastAction);
  const saving = t("editor.saving", { defaultValue: "Saving…" });
  const blocked = loading || suspended || stale || locked;
  const result = (
    <div ref={feedback} tabIndex={-1} className="news-editor-result">
      {!!error && !invalid && !(conflict && stale) && (
        <>
          <ErrorNotice error={error} hideIssues />
          <SmallButton disabled={busy || loading} onClick={changed}>
            {t("editor.refreshCurrentArticle", {
              defaultValue: "Refresh current article",
            })}
          </SmallButton>
        </>
      )}
      {status && (
        <Note tone="success">{resolveLocalizedText(status, t, locale)}</Note>
      )}
    </div>
  );
  return (
    <>
      <PageLead wide>
        {publicationWord(saved, publication.overdue, t, locale)[0]} ·{" "}
        {dirty
          ? t("news:copy.unsavedChanges", { defaultValue: "Unsaved changes" })
          : t("news:messages.savedRevision", {
              defaultValue: "Saved revision {{version}}",
              version: formatNumber(saved.version),
            })}
      </PageLead>
      <PageActions>
        {/* Y6: a shortcut to the form's own Save at its end. */}
        <Button
          type="button"
          className="btn"
          variant="secondary"
          data-edit-entry
          disabled={!dirty || blocked || (busy && running !== "draft")}
          busy={running === "draft"}
          busyLabel={saving}
          onClick={() => {
            void mutate("draft");
          }}
        >
          {t("editor.saveDraft", { defaultValue: "Save draft" })}
        </Button>
      </PageActions>
      {blocker.state === "blocked" && (
        <Dialog
          size="sm"
          role="alertdialog"
          className="leave-prompt"
          aria-labelledby="article-leave-title"
          aria-describedby="article-leave-text"
          initialFocus="heading"
          returnFocus
          onCancel={() => {
            blocker.reset();
          }}
        >
          <h2 id="article-leave-title" tabIndex={-1}>
            {t("editor.leaveThisArticle", {
              defaultValue: "Leave this article?",
            })}
          </h2>
          <p id="article-leave-text">
            {t("editor.unsavedChangesWillBeDiscarded", {
              defaultValue: "Unsaved changes will be discarded.",
            })}
          </p>
          <div className="leave-prompt-actions">
            <button
              type="button"
              className="btn"
              data-variant="primary"
              onClick={() => {
                blocker.reset();
              }}
            >
              {t("editor.keepEditing", { defaultValue: "Keep editing" })}
            </button>
            <button
              type="button"
              className="btn leave-prompt-leave"
              data-variant="secondary"
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              {t("editor.discardAndLeave", {
                defaultValue: "Discard and leave",
              })}
            </button>
          </div>
        </Dialog>
      )}
      {asking && (
        <RemovalDialog
          action={asking}
          state={publication}
          close={() => {
            setAsking(null);
          }}
          confirm={() => {
            setAsking(null);
            void mutate(asking);
          }}
        />
      )}
      {stale && !suspended && (
        <div ref={newer} tabIndex={-1}>
          <Note
            tone="warning"
            title={t("editor.aNewerArticleVersionIsAvailable", {
              defaultValue: "A newer article version is available",
            })}
            action={
              <SmallButton
                disabled={busy || loading}
                onClick={() => {
                  const current = articleDefaults(row.definition, row.id);
                  setValue(current);
                  setSaved(row);
                  setDirty(
                    current.slug !== row.definition.slug ||
                      current.author !== row.definition.author,
                  );
                  setConfirm(false);
                  setError(null);
                  setCorrected([]);
                }}
              >
                {t("news:messages.discardLoad", {
                  defaultValue:
                    "Discard local edits and load revision {{version}}",
                  version: formatNumber(row.version),
                })}
              </SmallButton>
            }
          >
            {t("editor.yourWorkingTextIsPreservedBelowReview", {
              defaultValue:
                "Your edits are still here. Review them before replacing them with the latest saved version.",
            })}
          </Note>
        </div>
      )}
      <FieldValidation.Provider
        value={{
          issues: needsTick
            ? [
                ...issues,
                {
                  path: "confirm",
                  message: t("ui:consentCheckbox.tickThisBoxToContinue", {
                    defaultValue: "Tick this box to continue.",
                  }),
                },
              ]
            : issues,
          register: registerField,
          correct: (field) => {
            clearFields([field]);
          },
        }}
      >
        <div className="ui-card content-editor news-editor" hidden={suspended}>
          <RecordShell
            id={row.id}
            title={t("editor.article", { defaultValue: "Article" })}
            workspace="Admin workspace"
            bare
            pending={suspended}
            status={
              <div className="news-editor-title">
                <CoverThumb asset={value.asset} />
                <div>
                  <h2 className="staff-h3">
                    <bdi>
                      {value.title ||
                        t("news:copy.untitledDraft", {
                          defaultValue: "Untitled draft",
                        })}
                    </bdi>
                  </h2>
                  <p className="staff-small staff-subtle">
                    <bdi>{row.game_name}</bdi>
                    {"\u00a0· "}
                    {t("news:messages.detailsSummary", {
                      defaultValue:
                        "{{kind}}\u00a0· {{author}}\u00a0· {{sources}}",
                      kind: kindLabel(value.kind, t),
                      author:
                        value.author ||
                        t("news:copy.authorNotSet", {
                          defaultValue: "Author not set",
                        }),
                      sources: value.source.trim()
                        ? t("news:copy.sourcesAdded", {
                            defaultValue: "Sources added",
                          })
                        : t("news:copy.sourcesMissing", {
                            defaultValue: "Sources missing",
                          }),
                    })}
                  </p>
                </div>
              </div>
            }
            banner={
              <ArticleIssues issues={issues} attempt={validationAttempt} />
            }
            sections={sections(t)}
          >
            {(section) =>
              section === "editor" ? (
                <div className="content-editor-part" data-editor-region>
                  <fieldset
                    className="content-editor-part"
                    aria-label={t("editor.workingArticle", {
                      defaultValue: "Working article",
                    })}
                    disabled={busy || blocked}
                  >
                    <div className="news-editor-row" data-cols="2-1">
                      <Text
                        name="title"
                        dir="auto"
                        label={t("editor.title", { defaultValue: "Title" })}
                        help={t("editor.upTo160Characters", {
                          defaultValue: "Up to 160 characters.",
                        })}
                        value={value.title}
                        change={(title) => {
                          update({ title });
                        }}
                      />
                      <Select
                        label={t("editor.articleType", {
                          defaultValue: "Article type",
                        })}
                        value={value.kind}
                        options={articleKinds(t)}
                        change={(kind) => {
                          if (
                            kind === "update" ||
                            kind === "patch" ||
                            kind === "guide"
                          )
                            update({ kind });
                        }}
                      />
                    </div>
                    <Text
                      name="slug"
                      label={t("editor.articleURLSlug", {
                        defaultValue: "Article URL slug",
                      })}
                      help={t("editor.filledFromTheTitleWhenBlankOn", {
                        defaultValue:
                          "Filled from the title when blank on save. You can edit it: up to 100 lowercase letters, digits or hyphens, starting with a letter. Changing a published slug keeps the old URL as a redirect.",
                      })}
                      dir="ltr"
                      value={value.slug}
                      change={(slug) => {
                        update({ slug });
                      }}
                    />
                    <Text
                      name="summary"
                      dir="auto"
                      label={t("editor.summary", { defaultValue: "Summary" })}
                      help={t("editor.aShortIntroductionForReadersUpTo", {
                        defaultValue:
                          "A short introduction for readers, up to 600 characters.",
                      })}
                      multiline
                      value={value.summary}
                      change={(summary) => {
                        update({ summary });
                      }}
                    />
                    <div className="news-editor-row">
                      <Text
                        name="author"
                        dir="auto"
                        label={t("editor.authorAttribution", {
                          defaultValue: "Author attribution",
                        })}
                        help={t("editor.publicAuthorCreditShownAfterByUse", {
                          defaultValue:
                            "Public author credit shown after By. Use a person or editorial team, up to 120 characters.",
                        })}
                        value={value.author}
                        change={(author) => {
                          update({ author });
                        }}
                      />
                      <Text
                        name="game_version"
                        label={t("editor.gamePatchVersionOptional", {
                          defaultValue: "Game / patch version (optional)",
                        })}
                        dir="ltr"
                        value={value.game_version}
                        change={(game_version) => {
                          update({ game_version });
                        }}
                      />
                    </div>
                    <Text
                      name="source"
                      dir="auto"
                      label={t("editor.sourcesAndRights", {
                        defaultValue: "Sources and rights",
                      })}
                      help={t(
                        "editor.nameTheArticleSInformationSourcesAndAny",
                        {
                          defaultValue:
                            "Name the article’s information sources and any reuse permission, up to 1,000 characters. For your own writing, say it is original. Cover image credit is entered separately below.",
                        },
                      )}
                      multiline
                      value={value.source}
                      change={(source) => {
                        update({ source });
                      }}
                    />
                    <Text
                      name="source_url"
                      label={t("editor.sourceURLOptional", {
                        defaultValue: "Source URL (optional)",
                      })}
                      dir="ltr"
                      value={value.source_url}
                      change={(source_url) => {
                        update({ source_url });
                      }}
                    />
                    <h3 className="staff-label">
                      {t("editor.cover", { defaultValue: "Cover" })}
                    </h3>
                    <p className="staff-small staff-muted">
                      {t("editor.thisTitleImageAppearsOnNewsCards", {
                        defaultValue:
                          "This title image appears on news cards and at the start of the article. Add separate images inside the article body.",
                      })}
                    </p>
                    <div className="news-media">
                      <ArtworkUpload
                        purpose="cover"
                        name="asset_upload"
                        pathLabel=""
                        pathEntry={false}
                        value={value.asset}
                        change={(asset) => {
                          update({ asset });
                        }}
                        slot={{
                          empty: t("editor.coverImage", {
                            defaultValue: "Cover image",
                          }),
                          removeName: t("editor.removeCoverImage", {
                            defaultValue: "Remove cover image",
                          }),
                          // A description or credit without a cover is refused.
                          remove: () => {
                            update({
                              asset: "",
                              asset_alt: "",
                              asset_source: "",
                            });
                          },
                        }}
                      />
                      <div className="news-media-fields">
                        <Text
                          name="asset"
                          label={t("news:messages.coverPath", {
                            defaultValue: "Cover image path (optional)",
                          })}
                          dir="ltr"
                          value={value.asset}
                          change={(asset) => {
                            update({ asset });
                          }}
                        />
                        <Text
                          name="asset_alt"
                          dir="auto"
                          label={t("editor.coverImageDescription", {
                            defaultValue: "Cover image description",
                          })}
                          help={t(
                            "editor.describeWhatTheImageShowsForReaders",
                            {
                              defaultValue:
                                "Describe what the image shows for readers who cannot see it, up to 300 characters. Required when using a cover.",
                            },
                          )}
                          value={value.asset_alt}
                          change={(asset_alt) => {
                            update({ asset_alt });
                          }}
                        />
                        <Text
                          name="asset_source"
                          dir="auto"
                          label={t("editor.coverImageAttributionRights", {
                            defaultValue: "Cover image attribution / rights",
                          })}
                          help={t("editor.nameTheImageCreatorOrSourceAnd", {
                            defaultValue:
                              "Name the image creator or source and your permission to use it, up to 1,000 characters. Required separately from the article’s sources.",
                          })}
                          value={value.asset_source}
                          change={(asset_source) => {
                            update({ asset_source });
                          }}
                        />
                      </div>
                    </div>
                    <BlocksEditor
                      key={saved.revision_id}
                      scope={row.id}
                      value={value.blocks}
                      change={(blocks) => {
                        update({ blocks });
                      }}
                    />
                    <Check
                      name="reviewed"
                      label={t(
                        "editor.iReviewedAccuracyAttributionAndAllMedia",
                        {
                          defaultValue:
                            "I reviewed accuracy, attribution and all media rights for this revision",
                        },
                      )}
                      value={value.reviewed}
                      change={(reviewed) => {
                        update({ reviewed });
                      }}
                    />
                  </fieldset>
                  {result}
                  <Button
                    type="button"
                    className="btn"
                    disabled={
                      !dirty || blocked || (busy && running !== "draft")
                    }
                    busy={running === "draft"}
                    busyLabel={saving}
                    onClick={() => {
                      void mutate("draft");
                    }}
                  >
                    {t("editor.saveDraft", { defaultValue: "Save draft" })}
                  </Button>
                </div>
              ) : section === "preview" ? (
                <div className="content-editor-part">
                  <h3 className="staff-label">
                    {t("editor.privatePreviewSavedRevision", {
                      defaultValue: "Private preview · saved revision",
                    })}
                  </h3>
                  {!!error && result}
                  <Note tone="info">
                    {dirty
                      ? t("news:messages.privatePreviewDirty", {
                          defaultValue:
                            "This preview does not publish. Save your changes to include them in the preview.",
                        })
                      : t("news:messages.privatePreviewClean", {
                          defaultValue:
                            "This preview does not publish. Only administrators can open this preview.",
                        })}
                  </Note>
                  <SavedPreview
                    id={row.id}
                    revision={saved.revision_id}
                    game={row.game_name}
                    onReady={previewReady}
                  />
                  {previewed === saved.revision_id && (
                    <Note tone="success">
                      {t(
                        "news:copy.savedRevisionPreviewCheckedNoPublicationValidationIssues",
                        {
                          defaultValue:
                            "Saved revision preview checked; no publication validation issues.",
                        },
                      )}
                    </Note>
                  )}
                </div>
              ) : section === "publication" ? (
                <div className="content-editor-part">
                  <h3 className="staff-label">
                    {t("editor.publication", { defaultValue: "Publication" })}
                  </h3>
                  <PublicationSummary
                    saved={saved}
                    overdue={publication.overdue}
                  />
                  <div className="submit-row">
                    <Link
                      className="btn"
                      data-variant="secondary"
                      to="?section=preview"
                      state={location.state}
                    >
                      {t("editor.previewSavedRevision", {
                        defaultValue: "Preview saved revision",
                      })}
                    </Link>
                    <SmallButton
                      variant="quiet"
                      disabled={busy || loading}
                      onClick={changed}
                    >
                      <RefreshIcon />
                      {t("editor.refreshPublicationState", {
                        defaultValue: "Refresh publication state",
                      })}
                    </SmallButton>
                    <Link
                      className="ui-link staff-small news-tasks-link"
                      to="/admin/jobs?kind=news.publish"
                    >
                      {t("editor.reviewArticleBackgroundTasks", {
                        defaultValue: "Review article background tasks",
                      })}
                    </Link>
                  </div>
                  {publication.publishable && (
                    <PublishingChecklist
                      saved={saved}
                      previewed={previewIssues.revision === saved.revision_id}
                      onReady={setReady}
                    />
                  )}
                  {publication.open && !publication.publishable && (
                    <p className="staff-small staff-muted">
                      {t("publication.publishedRevision", {
                        defaultValue:
                          "The published article is revision {{version}}. Save a new revision to publish changes.",
                        version: formatNumber(saved.version),
                      })}
                    </p>
                  )}
                  {dirty && (
                    <Note tone="info">
                      {t("editor.saveYourDraftBeforeMakingAPublication", {
                        defaultValue:
                          "Save your draft before making a publication change.",
                      })}
                    </Note>
                  )}
                  {/* Outside the locked group: its Refresh must stay usable. */}
                  {dirty && result}
                  <fieldset
                    className="content-editor-part"
                    aria-label={t("news:messages.savedRevision", {
                      defaultValue: "Saved revision {{version}}",
                      version: formatNumber(saved.version),
                    })}
                    disabled={blocked || dirty}
                  >
                    <fieldset className="content-editor-part" disabled={busy}>
                      <div ref={approval}>
                        <Check
                          name="confirm"
                          label={t(
                            "editor.iPreviewedAndApproveThisExactSaved",
                            {
                              defaultValue:
                                "I previewed and approve this exact saved revision and publication change",
                            },
                          )}
                          value={confirm}
                          change={(checked) => {
                            setConfirm(checked);
                            setNeedsTick(false);
                          }}
                        />
                      </div>
                      {canPublish && (
                        <>
                          <div className="news-editor-choice">
                            <span className="staff-label" aria-hidden="true">
                              {t("editor.publicationChoice", {
                                defaultValue: "Publication choice",
                              })}
                            </span>
                            <SegmentedControl
                              label={t("editor.publicationChoice", {
                                defaultValue: "Publication choice",
                              })}
                              value={publicationChoice}
                              options={[
                                {
                                  value: "now",
                                  label: t("news:messages.publishNow", {
                                    defaultValue: "Publish now",
                                  }),
                                },
                                {
                                  value: "schedule",
                                  label: t("news:messages.schedule", {
                                    defaultValue: "Schedule",
                                  }),
                                },
                              ]}
                              onChange={(choice) => {
                                setPublicationChoice(choice);
                                setConfirm(false);
                                setNeedsTick(false);
                                setNeedsTime(false);
                                setError(null);
                              }}
                            />
                          </div>
                          {publicationChoice === "schedule" && (
                            <div className="staff-field-narrow" ref={time}>
                              <Text
                                name="at"
                                error={
                                  needsTime
                                    ? t("publication.chooseTime", {
                                        defaultValue: "Choose a date and time.",
                                      })
                                    : undefined
                                }
                                label={t("editor.publishAtUTC", {
                                  defaultValue: "Publish at · UTC",
                                })}
                                type="datetime-local"
                                help={t(
                                  "editor.enterUTCNotYourLocalTimezoneScheduling",
                                  {
                                    defaultValue:
                                      "Enter UTC, not your local timezone. Scheduling replaces any earlier schedule.",
                                  },
                                )}
                                value={at}
                                change={(next) => {
                                  setAt(next);
                                  setNeedsTime(false);
                                }}
                              />
                            </div>
                          )}
                        </>
                      )}
                    </fieldset>
                    {!dirty && !lifecycle && result}
                    {!canPublish ? null : publicationChoice === "now" ? (
                      <Button
                        type="button"
                        className="btn"
                        disabled={busy && running !== "publish"}
                        busy={running === "publish"}
                        busyLabel={t("editor.publishing", {
                          defaultValue: "Publishing…",
                        })}
                        onClick={approve("publish")}
                      >
                        {t("editor.publishSavedRevisionNow", {
                          defaultValue: "Publish saved revision now",
                        })}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        className="btn"
                        disabled={busy && running !== "schedule"}
                        busy={running === "schedule"}
                        busyLabel={saving}
                        onClick={approve("schedule")}
                      >
                        {t("editor.scheduleSavedRevision", {
                          defaultValue: "Schedule saved revision",
                        })}
                      </Button>
                    )}
                    <hr />
                    <LifecycleControls
                      state={publication}
                      disabled={busy}
                      approve={approve}
                    />
                    {!dirty && lifecycle && result}
                  </fieldset>
                </div>
              ) : (
                <>
                  {!!error && result}
                  <ArticleHistory
                    id={row.id}
                    version={saved.version}
                    game={row.game_name}
                  />
                </>
              )
            }
          </RecordShell>
        </div>
      </FieldValidation.Provider>
    </>
  );
}
