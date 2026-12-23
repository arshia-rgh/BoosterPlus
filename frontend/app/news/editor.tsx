import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { fieldIssueMessage } from "../ui/form-validation";
import {
  articleKinds,
  kindLabel,
  stateLabel,
  actionLabel,
  upperFirst,
} from "./labels";
import { useI18n } from "../i18n/provider";
import {
  resolveLocalizedText,
  localizedText,
  type LocalizedText,
} from "../i18n/message";
import { useEditorLock } from "../ui/editor-lock";
import { ArticleGroup } from "./editor-group";
import { Loading } from "../ui/loading";
import ArtworkUpload from "../artwork/upload";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  Link,
  useBlocker,
  useLocation,
  useParams,
  type Location,
} from "../portal-router";
import { z } from "../validation";
import { Action, Check, ErrorNotice, Select, Text } from "../catalog/controls";
import { APIError, post } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { sessionEventMatches } from "../identity/portal";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { RecordShell } from "../ui/record-shell";
import {
  draftSchema,
  previewSchema,
  historySchema,
  articleDefaults,
  type Definition,
  type Draft,
} from "./model";
import { BlocksEditor } from "./blocks";
import { type FieldIssue, FieldValidation } from "../ui/form-validation";
import { registerField } from "../shop/validation";
import { ArticleIssues } from "./validation";
import { ArticleContent } from "./content";
import "../orders/admin-workspace.css";
import "../shop/shop.css";
import "./news.css";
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
  if (checking && resource.loading)
    return (
      <Loading
        compact
        label={t("editor.checkingArticleAccess", {
          defaultValue: "Checking article access…",
        })}
      />
    );
  if (checking && !resource.loading) setChecking(false);
  if (lost)
    return (
      <section role="alert">
        <p>
          {t("editor.articleAccessChangedPrivateDetailsAndUnsaved", {
            defaultValue:
              "Article access changed. Private details and unsaved drafts have been cleared.",
          })}
        </p>
        <Link to="/admin/login">
          {t("editor.adminSignIn", { defaultValue: "Admin sign-in" })}
        </Link>
        <Action disabled={resource.loading} onClick={reload}>
          {t("editor.checkArticleAccess", {
            defaultValue: "Check article access",
          })}
        </Action>
      </section>
    );
  const row = resource.data ?? saved;
  return (
    <>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("editor.checkingCurrentArticle", {
            defaultValue: "Checking current article…",
          })}
        </p>
      )}
      {!!resource.error && (
        <section>
          <p>
            <OwnConnectionNotice>
              {t("editor.articleDetailsAreHiddenWhileTheConnection", {
                defaultValue:
                  "Article details are hidden while the connection is unavailable. Your ordinary draft stays in this tab.",
              })}
            </OwnConnectionNotice>
          </p>
          <Action
            disabled={resource.loading}
            onClick={() => {
              retryConnection();
              reload();
            }}
          >
            {t("editor.retryArticle", { defaultValue: "Retry article" })}
          </Action>
        </section>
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
    </>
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
  const { t, locale, formatNumber, formatDate } = useI18n("news");
  // Below 768 the article is for reading (DESIGN §7.4).
  const locked = useEditorLock();
  const initial = articleDefaults(row.definition, row.id);
  const [value, setValue] = useState(initial),
    [saved, setSaved] = useState(row),
    [dirty, setDirty] = useState(
      initial.slug !== row.definition.slug ||
        initial.author !== row.definition.author,
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    [status, setStatus] = useState<LocalizedText>(""),
    [at, setAt] = useState(""),
    [confirm, setConfirm] = useState(false);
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
  const prompt = useRef<HTMLElement>(null);
  useEffect(() => {
    if (blocker.state === "blocked") prompt.current?.focus();
  }, [blocker.state]);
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
  const stale = row.version !== saved.version;
  async function mutate(action: string) {
    if (lock.current || loading || suspended || stale) return;
    lock.current = true;
    setBusy(true);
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
          : localizedText("news:messages.actionSaved", {
              defaultValue: "Article {{action}} action saved.",
              action: localizedText(`news:actions.${action}`, {
                defaultValue: action,
              }),
            }),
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
      if (alive.current) setBusy(false);
    }
  }
  const scheduleRequest =
    new URLSearchParams(location.search).get("field") === "at"
      ? `${location.key}:${String(validationAttempt)}`
      : "";
  const [shownScheduleRequest, setShownScheduleRequest] = useState("");
  if (shownScheduleRequest !== scheduleRequest) {
    setShownScheduleRequest(scheduleRequest);
    if (scheduleRequest) setPublicationChoice("schedule");
  }
  const origin =
    z.object({ newsSearch: z.string().max(2048) }).safeParse(location.state)
      .data?.newsSearch ?? "";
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
  return (
    <div className="news-editor">
      {blocker.state === "blocked" && (
        <section role="alert" tabIndex={-1} ref={prompt}>
          <h2>
            {t("editor.leaveThisArticle", {
              defaultValue: "Leave this article?",
            })}
          </h2>
          <p>
            {t("editor.unsavedChangesWillBeDiscarded", {
              defaultValue: "Unsaved changes will be discarded.",
            })}
          </p>
          <Action
            onClick={() => {
              blocker.reset();
            }}
          >
            {t("editor.keepEditing", { defaultValue: "Keep editing" })}
          </Action>
          <Action
            variant="destructive"
            disabled={busy}
            onClick={() => {
              blocker.proceed();
            }}
          >
            {t("editor.discardAndLeave", { defaultValue: "Discard and leave" })}
          </Action>
        </section>
      )}
      <FieldValidation.Provider
        value={{
          issues,
          register: registerField,
          correct: (field) => {
            clearFields([field]);
          },
        }}
      >
        <div hidden={suspended}>
          <ArticleIssues issues={issues} attempt={validationAttempt} />
          <RecordShell
            id={row.id}
            title={t("editor.article", { defaultValue: "Article" })}
            workspace="Admin workspace"
            compactReference
            pending={suspended}
            status={
              <>
                <strong>
                  {value.title ||
                    t("news:copy.untitledDraft", {
                      defaultValue: "Untitled draft",
                    })}
                </strong>
                <span>{row.game_name}</span>
                <span>
                  {upperFirst(stateLabel(saved.state, t), locale)} ·{" "}
                  {dirty
                    ? t("news:copy.unsavedChanges", {
                        defaultValue: "Unsaved changes",
                      })
                    : t("news:messages.savedRevision", {
                        defaultValue: "Saved revision {{version}}",
                        version: formatNumber(saved.version),
                      })}
                </span>
              </>
            }
            back={{
              to: `/admin/news${origin ? `?${origin}` : ""}`,
              label: t("news:copy.backToArticles", {
                defaultValue: "Back to articles",
              }),
            }}
            sections={sections(t)}
          >
            {(section) => (
              <>
                <ErrorNotice error={error} />
                {error != null && (
                  <Action
                    variant="secondary"
                    disabled={busy || loading}
                    onClick={changed}
                  >
                    {t("editor.refreshCurrentArticle", {
                      defaultValue: "Refresh current article",
                    })}
                  </Action>
                )}
                {status && (
                  <p role="status">{resolveLocalizedText(status, t, locale)}</p>
                )}
                {stale && (
                  <section role="alert">
                    <h2 className="section-heading">
                      {t("editor.aNewerArticleVersionIsAvailable", {
                        defaultValue: "A newer article version is available",
                      })}
                    </h2>
                    <p>
                      {t("editor.yourWorkingTextIsPreservedBelowReview", {
                        defaultValue:
                          "Your edits are still here. Review them before replacing them with the latest saved version.",
                      })}
                    </p>
                    <Action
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
                    </Action>
                  </section>
                )}
                {section === "editor" && (
                  <fieldset
                    data-editor-region
                    disabled={busy || loading || stale || locked}
                  >
                    <legend>
                      {t("editor.workingArticle", {
                        defaultValue: "Working article",
                      })}
                    </legend>
                    <div className="catalog-actions">
                      {/* Y6: a shortcut to the form's own Save at its end. */}
                      <Action
                        variant="secondary"
                        disabled={!dirty}
                        onClick={() => {
                          void mutate("draft");
                        }}
                      >
                        {t("editor.saveDraft", { defaultValue: "Save draft" })}
                      </Action>
                    </div>
                    <Text
                      name="title"
                      label={t("editor.title", { defaultValue: "Title" })}
                      help={t("editor.upTo160Characters", {
                        defaultValue: "Up to 160 characters.",
                      })}
                      value={value.title}
                      change={(title) => {
                        update({ title });
                      }}
                    />
                    <BlocksEditor
                      key={saved.revision_id}
                      scope={row.id}
                      value={value.blocks}
                      change={(blocks) => {
                        update({ blocks });
                      }}
                    />
                    <ArticleGroup
                      title={t("editor.articleDetails", {
                        defaultValue: "Article details",
                      })}
                      summary={t("news:messages.detailsSummary", {
                        defaultValue: "{{kind}} · {{author}} · {{sources}}",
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
                          : t("news:copy.sourcesNeeded", {
                              defaultValue: "Sources needed",
                            }),
                      })}
                      problems={issues
                        .filter((issue) =>
                          [
                            "slug",
                            "kind",
                            "summary",
                            "author",
                            "source",
                            "source_url",
                            "game_version",
                          ].includes(issue.path),
                        )
                        .map((issue) => JSON.stringify(issue))
                        .join("|")}
                    >
                      <Text
                        name="slug"
                        label={t("editor.articleURLSlug", {
                          defaultValue: "Article URL slug",
                        })}
                        help={t("editor.filledFromTheTitleWhenBlankOn", {
                          defaultValue:
                            "Filled from the title when blank on save. You can edit it: up to 100 lowercase letters, digits or hyphens, starting with a letter. Changing a published slug keeps the old URL as a redirect.",
                        })}
                        value={value.slug}
                        change={(slug) => {
                          update({ slug });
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
                      <Text
                        name="summary"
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
                      <Text
                        name="author"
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
                        name="source"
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
                        value={value.source_url}
                        change={(source_url) => {
                          update({ source_url });
                        }}
                      />
                      <Text
                        name="game_version"
                        label={t("editor.gamePatchVersionOptional", {
                          defaultValue: "Game / patch version (optional)",
                        })}
                        value={value.game_version}
                        change={(game_version) => {
                          update({ game_version });
                        }}
                      />
                    </ArticleGroup>
                    <ArticleGroup
                      title={t("editor.cover", { defaultValue: "Cover" })}
                      summary={
                        value.asset
                          ? t(
                              "news:copy.imageAddedDescriptionAndRightsRequired",
                              {
                                defaultValue:
                                  "Image added · description and rights required",
                              },
                            )
                          : t("news:copy.noCoverImage", {
                              defaultValue: "No cover image",
                            })
                      }
                      problems={issues
                        .filter((issue) => issue.path.startsWith("asset"))
                        .map((issue) => JSON.stringify(issue))
                        .join("|")}
                    >
                      <p>
                        {t("editor.thisTitleImageAppearsOnNewsCards", {
                          defaultValue:
                            "This title image appears on news cards and at the start of the article. Add separate images inside the article body.",
                        })}
                      </p>
                      <ArtworkUpload
                        purpose="cover"
                        pathLabel={t("news:messages.coverPath", {
                          defaultValue: "Cover image path (optional)",
                        })}
                        value={value.asset}
                        change={(asset) => {
                          update({ asset });
                        }}
                      />
                      <Text
                        name="asset_alt"
                        label={t("editor.coverImageDescription", {
                          defaultValue: "Cover image description",
                        })}
                        help={t("editor.describeWhatTheImageShowsForReaders", {
                          defaultValue:
                            "Describe what the image shows for readers who cannot see it, up to 300 characters. Required when using a cover.",
                        })}
                        value={value.asset_alt}
                        change={(asset_alt) => {
                          update({ asset_alt });
                        }}
                      />
                      <Text
                        name="asset_source"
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
                    </ArticleGroup>
                    <div data-news-field="reviewed" tabIndex={-1}>
                      <Check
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
                      {issues
                        .filter((v) => v.path === "reviewed")
                        .map((v) => (
                          <p className="field-error" key={v.path}>
                            {fieldIssueMessage(v.message, t, locale)}
                          </p>
                        ))}
                    </div>
                    <Action
                      variant="primary"
                      disabled={!dirty}
                      onClick={() => {
                        void mutate("draft");
                      }}
                    >
                      {t("editor.saveArticleDraft", {
                        defaultValue: "Save article draft",
                      })}
                    </Action>
                  </fieldset>
                )}
                {section === "preview" && (
                  <>
                    <h2 className="section-heading">
                      {t("editor.privatePreviewSavedRevision", {
                        defaultValue: "Private preview · saved revision",
                      })}
                    </h2>
                    <p>
                      {dirty
                        ? t("news:messages.privatePreviewDirty", {
                            defaultValue:
                              "This preview does not publish. Save your changes to include them in the preview.",
                          })
                        : t("news:messages.privatePreviewClean", {
                            defaultValue:
                              "This preview does not publish. Only administrators can open this preview.",
                          })}
                    </p>
                    <SavedPreview
                      id={row.id}
                      revision={saved.revision_id}
                      onReady={previewReady}
                    />
                  </>
                )}
                {section === "publication" && (
                  <section className="news-publication">
                    <h2 className="section-heading">
                      {t("editor.publication", { defaultValue: "Publication" })}
                    </h2>
                    <Action
                      variant="secondary"
                      disabled={busy || loading}
                      onClick={changed}
                    >
                      {t("editor.refreshPublicationState", {
                        defaultValue: "Refresh publication state",
                      })}
                    </Action>
                    <Link to="/admin/jobs?kind=news.publish">
                      {t("editor.reviewArticleBackgroundTasks", {
                        defaultValue: "Review article background tasks",
                      })}
                    </Link>
                    <p>
                      {t("editor.publishTheSavedRevisionAfterPreviewingIts", {
                        defaultValue:
                          "Publish the saved revision after previewing its content.",
                      })}
                    </p>
                    {saved.scheduled_at && (
                      <p role="status">
                        {t("news:messages.scheduledStatus", {
                          defaultValue:
                            "Scheduled for {{time}} · revision {{revision}}. Later working drafts do not replace this scheduled revision. Job: {{state}}. If overdue or failed, refresh, review Background tasks, or cancel and schedule again. Publication is confirmed only by the published state.",
                          time:
                            locale === "en"
                              ? saved.scheduled_at
                              : formatDate(saved.scheduled_at, {
                                  dateStyle: "medium",
                                  timeStyle: "long",
                                  timeZone: "UTC",
                                }),
                          revision: saved.scheduled_revision.slice(0, 8),
                          state: stateLabel(
                            row.schedule_state || "checking",
                            t,
                          ),
                        })}
                      </p>
                    )}
                    <p>
                      {previewed === saved.revision_id
                        ? t(
                            "news:copy.savedRevisionPreviewCheckedNoPublicationValidationIssues",
                            {
                              defaultValue:
                                "Saved revision preview checked; no publication validation issues.",
                            },
                          )
                        : t(
                            "news:copy.openPreviewToReviewThisExactSavedRevisionAndResolveItsPublicationChecklist",
                            {
                              defaultValue:
                                "Open Preview to review this exact saved revision and resolve its publication checklist.",
                            },
                          )}
                    </p>
                    <Link to="?section=preview" state={location.state}>
                      {t("editor.previewSavedRevision", {
                        defaultValue: "Preview saved revision",
                      })}
                    </Link>
                    <fieldset
                      className="catalog-item"
                      disabled={busy || loading || dirty || stale || locked}
                    >
                      <legend>
                        {t("news:messages.savedRevision", {
                          defaultValue: "Saved revision {{version}}",
                          version: formatNumber(saved.version),
                        })}
                      </legend>
                      <Check
                        label={t("editor.iPreviewedAndApproveThisExactSaved", {
                          defaultValue:
                            "I previewed and approve this exact saved revision and publication change",
                        })}
                        value={confirm}
                        change={setConfirm}
                      />
                      <fieldset className="news-publication-choice">
                        <legend>
                          {t("editor.publicationChoice", {
                            defaultValue: "Publication choice",
                          })}
                        </legend>
                        <label>
                          <input
                            type="radio"
                            name="publication-choice"
                            value="now"
                            checked={publicationChoice === "now"}
                            onChange={() => {
                              setPublicationChoice("now");
                            }}
                          />{" "}
                          {t("news:messages.publishNow", {
                            defaultValue: "Publish now",
                          })}
                        </label>
                        <label>
                          <input
                            type="radio"
                            name="publication-choice"
                            value="schedule"
                            checked={publicationChoice === "schedule"}
                            onChange={() => {
                              setPublicationChoice("schedule");
                            }}
                          />{" "}
                          {t("news:messages.schedule", {
                            defaultValue: "Schedule",
                          })}
                        </label>
                      </fieldset>
                      <div
                        className="catalog-actions"
                        hidden={publicationChoice !== "now"}
                      >
                        <Action
                          variant="primary"
                          disabled={
                            !confirm ||
                            previewed !== saved.revision_id ||
                            saved.state === "archived"
                          }
                          onClick={() => {
                            void mutate("publish");
                          }}
                        >
                          {t("editor.publishSavedRevisionNow", {
                            defaultValue: "Publish saved revision now",
                          })}
                        </Action>
                      </div>
                      <div hidden={publicationChoice !== "schedule"}>
                        <Text
                          name="at"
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
                          change={setAt}
                        />
                        <Action
                          variant="primary"
                          disabled={
                            !confirm ||
                            !at ||
                            previewed !== saved.revision_id ||
                            saved.state === "archived"
                          }
                          onClick={() => {
                            void mutate("schedule");
                          }}
                        >
                          {t("editor.scheduleSavedRevision", {
                            defaultValue: "Schedule saved revision",
                          })}
                        </Action>
                      </div>
                      <ArticleGroup
                        title={t("editor.lifecycleScheduleControls", {
                          defaultValue: "Lifecycle & schedule controls",
                        })}
                        summary={t("news:messages.lifecycleSummary", {
                          defaultValue: "{{state}} · {{schedule}}",
                          state:
                            saved.state === "published"
                              ? t("news:copy.publishedArticle", {
                                  defaultValue: "Published article",
                                })
                              : saved.state === "archived"
                                ? t("news:copy.archivedArticle", {
                                    defaultValue: "Archived article",
                                  })
                                : t("news:copy.privateDraft", {
                                    defaultValue: "Private draft",
                                  }),
                          schedule: saved.scheduled_revision
                            ? t("news:messages.publicationScheduled", {
                                defaultValue: "Publication scheduled",
                              })
                            : t("news:messages.noActiveSchedule", {
                                defaultValue: "No active schedule",
                              }),
                        })}
                      >
                        <p>
                          {t(
                            "editor.unpublishingOrArchivingRemovesPublicReadingSearch",
                            {
                              defaultValue:
                                "Unpublishing or archiving removes public reading, search and sitemap access. Old URLs only redirect while an article is published.",
                            },
                          )}
                        </p>
                        <div className="catalog-actions">
                          <Action
                            disabled={!confirm || !saved.scheduled_revision}
                            onClick={() => {
                              void mutate("unschedule");
                            }}
                          >
                            {t("editor.cancelScheduledPublication", {
                              defaultValue: "Cancel scheduled publication",
                            })}
                          </Action>
                          <Action
                            disabled={
                              !confirm ||
                              (!saved.current_revision &&
                                !saved.scheduled_revision)
                            }
                            onClick={() => {
                              void mutate("unpublish");
                            }}
                          >
                            {t("editor.unpublishArticle", {
                              defaultValue: "Unpublish article",
                            })}
                          </Action>
                          <Action
                            disabled={!confirm}
                            onClick={() => {
                              void mutate(
                                saved.state === "archived"
                                  ? "restore"
                                  : "archive",
                              );
                            }}
                          >
                            {saved.state === "archived"
                              ? t("news:copy.restoreAsPrivateDraft", {
                                  defaultValue: "Restore as private draft",
                                })
                              : t("news:copy.archiveAndRemovePublicArticle", {
                                  defaultValue:
                                    "Archive and remove public article",
                                })}
                          </Action>
                        </div>
                      </ArticleGroup>
                    </fieldset>
                    {dirty && (
                      <p>
                        {t("editor.saveYourDraftBeforeMakingAPublication", {
                          defaultValue:
                            "Save your draft before making a publication change.",
                        })}
                      </p>
                    )}
                  </section>
                )}
                {section === "history" && (
                  <ArticleHistory id={row.id} version={saved.version} />
                )}
              </>
            )}
          </RecordShell>
        </div>
      </FieldValidation.Provider>
    </div>
  );
}
function SavedPreview({
  id,
  revision,
  onReady,
}: {
  id: string;
  revision: string;
  onReady?: (revision: string, issues: FieldIssue[]) => void;
}) {
  const { t } = useI18n("news");
  const r = useResource(
    `/admin/news/${id}/preview?revision=${encodeURIComponent(revision)}`,
    previewSchema,
  );
  useEffect(() => {
    if (r.data && !r.loading && !r.error) onReady?.(revision, r.data.issues);
  }, [r.data, r.loading, r.error, revision, onReady]);
  return (
    <>
      <ErrorNotice error={r.error} />
      {r.loading && (
        <p role="status">
          {t("editor.loadingSavedPreview", {
            defaultValue: "Loading saved preview…",
          })}
        </p>
      )}
      {!!r.error && (
        <Action onClick={r.reload}>
          {t("editor.retryPreview", { defaultValue: "Retry preview" })}
        </Action>
      )}
      {r.data && (
        <>
          {!onReady && <ArticleIssues issues={r.data.issues} />}
          <ArticleContent value={r.data.definition} privateVideos />
        </>
      )}
    </>
  );
}
function ArticleHistory({ id, version }: { id: string; version: number }) {
  const { t, locale, formatNumber, formatDate } = useI18n("news");
  const [before, setBefore] = useState(0);
  const r = useResource(
    `/admin/news/${id}/history?before=${String(before)}&current=${String(version)}`,
    historySchema,
  );
  const [revision, setRevision] = useState("");
  return (
    <>
      <h2 className="section-heading">
        {t("editor.revisionPublicationHistory", {
          defaultValue: "Revision & publication history",
        })}
      </h2>
      <ErrorNotice error={r.error} />
      {r.loading && (
        <p role="status">
          {t("editor.loadingHistory", { defaultValue: "Loading history…" })}
        </p>
      )}
      {!!r.error && (
        <Action onClick={r.reload}>
          {t("editor.retryHistory", { defaultValue: "Retry history" })}
        </Action>
      )}
      <ol className="news-history">
        {r.data?.items.map((v) => (
          <li key={v.version}>
            {t("news:messages.historyEvent", {
              defaultValue: "Revision {{version}} · {{action}} · {{time}}",
              version: formatNumber(v.version),
              action: actionLabel(v.action, t),
              time:
                locale === "en"
                  ? v.at
                  : formatDate(v.at, {
                      dateStyle: "medium",
                      timeStyle: "long",
                      timeZone: "UTC",
                    }),
            })}
            {v.revision_id && (
              <Action
                onClick={() => {
                  setRevision(v.revision_id);
                }}
              >
                {t("news:messages.previewEvent", {
                  defaultValue: "Preview revision from event {{version}}",
                  version: formatNumber(v.version),
                })}
              </Action>
            )}
          </li>
        ))}
      </ol>
      <div className="catalog-actions">
        {r.data?.next && (
          <Action
            onClick={() => {
              setBefore(r.data?.next ?? 0);
            }}
          >
            {t("editor.olderHistory", { defaultValue: "Older history" })}
          </Action>
        )}
        {before > 0 && (
          <Action
            onClick={() => {
              setBefore(0);
            }}
          >
            {t("editor.newestHistory", { defaultValue: "Newest history" })}
          </Action>
        )}
      </div>
      {revision && <SavedPreview id={id} revision={revision} />}
    </>
  );
}
