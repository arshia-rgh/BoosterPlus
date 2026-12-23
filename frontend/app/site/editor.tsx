import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { useI18n } from "../i18n/provider";
import { useHomeNavigation } from "./home-editor";
import { EditorLock } from "../ui/editor-lock";
import { LocalTime } from "../ui/local-time";
import "../ui/secondary.css";
import "./content-editor.css";
import { ActionFields } from "../ui/action-fields";
import { useContext, useEffect, useRef, useState } from "react";
import { Link, useBlocker, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { Action, ErrorNotice, Text, Check } from "../catalog/controls";
import { AuthorizedIdentity } from "../identity/frame";
import { Form } from "../identity/identity";
import { APIError, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { RecordShell } from "../ui/record-shell";
import { contentSchema, type Content } from "./model";
import { ContentFields, contentData } from "./content-fields";
import { ContentPreview } from "./content-preview";
import { Disclosure } from "../ui/primitives/disclosure";
const historySchema = z.object({
  releases: z.array(contentSchema),
  next: z.string(),
});
const kinds = ["home", "notifications", "legal", "retention"] as const;
const labels = new Map<string, string>([
  ["home", "Homepage"],
  ["notifications", "Activity and availability email copy"],
  ["legal", "Account terms and privacy (owner)"],
  ["retention", "Deletion retention policy (owner)"],
]);
export default function ContentEditor() {
  const { t } = useI18n("site");
  const owner = useContext(AuthorizedIdentity)?.session.user?.role === "owner";
  const [params, setParams] = useSearchParams();
  const selected = params.get("kind") ?? "home";
  const kind = kinds.find((k) => k === selected) ?? "home";
  return (
    <section className="content-editor">
      {/* R-084: the h1 "Site content" comes first (the page header); then
          the editor choice as a segmented control, and the policy as muted
          help under it. */}
      <div
        className="content-editor-kinds"
        role="group"
        aria-label={t("editor.editor", { defaultValue: "Editor" })}
        aria-describedby="content-editor-help"
      >
        {kinds
          .filter((k) => owner || !["legal", "retention"].includes(k))
          .map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={k === kind}
              onClick={() => {
                if (k !== kind) setParams({ kind: k, section: "editor" });
              }}
            >
              {t(`editor.kinds.${k}`, { defaultValue: labels.get(k) ?? k })}
            </button>
          ))}
      </div>
      <p id="content-editor-help" className="content-editor-help">
        {t("editor.draftChangesStayPrivateLegalAndRetention", {
          defaultValue:
            "Drafts stay private. Legal and retention policies need the owner, and publishing needs a recent authenticator or email check.",
        })}
      </p>
      {!owner && ["legal", "retention"].includes(kind) ? (
        <p role="alert">
          {t("editor.onlyTheOwnerCanReviewThisPolicy", {
            defaultValue: "Only the owner can review this policy.",
          })}
        </p>
      ) : (
        <ContentSession key={kind} kind={kind} />
      )}
    </section>
  );
}
function ContentSession({ kind }: { kind: string }) {
  const { t } = useI18n("site");
  const resource = useResource(`/admin/site/${kind}`, contentSchema);
  const [saved, setSaved] = useState<Content | null>(null);
  if (denied(resource.error) && saved) setSaved(null);
  else if (resource.data && saved !== resource.data) setSaved(resource.data);
  if (denied(resource.error))
    return (
      <>
        <ErrorNotice error={resource.error} />
        <Link to="/admin/login">
          {t("editor.adminSignIn", { defaultValue: "Admin sign-in" })}
        </Link>
      </>
    );
  return (
    <>
      <ErrorNotice error={resource.error} />
      {!saved ? (
        <>
          <p role="status">
            {resource.loading
              ? t("editor.loadingContent", { defaultValue: "Loading content…" })
              : t("editor.contentIsUnavailable", {
                  defaultValue: "Content is unavailable.",
                })}
          </p>
          <Action disabled={resource.loading} onClick={resource.reload}>
            {t("editor.retryContent", { defaultValue: "Retry content" })}
          </Action>
        </>
      ) : (
        <ContentWorkspace
          key={kind}
          latest={saved}
          loading={resource.loading}
          offline={!!resource.error}
          reload={resource.reload}
        />
      )}
    </>
  );
}
function ContentWorkspace({
  latest,
  loading,
  offline,
  reload,
}: {
  latest: Content;
  loading: boolean;
  offline: boolean;
  reload: () => void;
}) {
  const { t, locale, formatNumber } = useI18n("site");
  const [saved, setSaved] = useState(latest),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    // This Form's own save, through the reload it starts: its busy submit
    // keeps focus, so neither locks it (#637).
    [saving, setSaving] = useState(false),
    [formVersion, setFormVersion] = useState(0),
    [previewed, setPreviewed] = useState(0),
    [confirm, setConfirm] = useState(false),
    [label, setLabel] = useState(""),
    [message, setMessage] = useState<LocalizedText>(""),
    [error, setError] = useState<unknown>(null),
    [after, setAfter] = useState("");
  // The save's reload has finished once loading falls back.
  const [wasLoading, setWasLoading] = useState(loading);
  if (wasLoading !== loading) {
    setWasLoading(loading);
    if (!loading) setSaving(false);
  }
  const homeNavigation = useHomeNavigation();
  const history = useResource(
    `/admin/site/${saved.kind}/history?after=${encodeURIComponent(after)}`,
    historySchema,
  );
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        new URLSearchParams(currentLocation.search).get("kind") !==
          new URLSearchParams(nextLocation.search).get("kind")),
  );
  const prompt = useRef<HTMLElement>(null);
  useEffect(() => {
    if (blocker.state === "blocked") prompt.current?.focus();
  }, [blocker.state]);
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
  const stale = latest.version !== saved.version;
  async function publish() {
    if (
      dirty ||
      stale ||
      offline ||
      loading ||
      busy ||
      !confirm ||
      previewed !== saved.version ||
      !label.trim()
    )
      return;
    setBusy(true);
    setError(null);
    try {
      const result = await post(
        `/admin/site/${saved.kind}`,
        { version: saved.version, label, data: saved.data, publish: true },
        contentSchema,
      );
      setSaved(result);
      setPreviewed(0);
      setConfirm(false);
      setLabel("");
      setMessage(
        localizedText("site:editor.reviewedContentPublished", {
          defaultValue: "Reviewed content published.",
        }),
      );
      reload();
      history.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {blocker.state === "blocked" && (
        <section
          role="alert"
          ref={prompt}
          tabIndex={-1}
          className="catalog-section"
        >
          <h3>
            {t("editor.keepYourContentDraft", {
              defaultValue: "Keep your content draft?",
            })}
          </h3>
          <p>
            {t("editor.changingEditorsOrLeavingDiscardsUnsavedContent", {
              defaultValue:
                "Changing editors or leaving discards unsaved content.",
            })}
          </p>
          <div className="catalog-actions">
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              {t("editor.keepEditingContent", {
                defaultValue: "Keep editing content",
              })}
            </Action>
            <Action
              variant="destructive"
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              {t("editor.discardContentDraftAndLeave", {
                defaultValue: "Discard content draft and leave",
              })}
            </Action>
          </div>
        </section>
      )}
      <div hidden={offline} className="secondary-workspace">
        <RecordShell
          id={saved.kind}
          title={t("editor.content", { defaultValue: "Content" })}
          workspace="Admin workspace"
          headingLevel={2}
          bare
          status={
            <p>
              {t("editor.savedRevision", {
                defaultValue: "{{kind}} · Saved revision {{version}}",
                kind: t(`editor.kinds.${saved.kind}`, {
                  defaultValue: labels.get(saved.kind) ?? saved.kind,
                }),
                version: formatNumber(saved.version),
              })}
              {dirty
                ? t("editor.unsavedStatus", {
                    defaultValue: " · Unsaved changes",
                  })
                : saved.kind === "home"
                  ? t("editor.savedStatus", { defaultValue: " · Draft saved" })
                  : ""}
            </p>
          }
          sections={[
            {
              id: "editor",
              label: t("editor.write", { defaultValue: "Write" }),
            },
            {
              id: "preview",
              label: t("editor.previewPublish", {
                defaultValue: "Preview & publish",
              }),
            },
            {
              id: "history",
              label: t("editor.history", { defaultValue: "History" }),
            },
          ]}
          keepMounted={["editor"]}
        >
          {(active) => (
            <>
              {active === "editor" && (
                <>
                  <div className="catalog-actions">
                    <Action
                      variant="secondary"
                      disabled={busy || loading}
                      onClick={reload}
                    >
                      {t("editor.checkCurrentDraft", {
                        defaultValue: "Check current draft",
                      })}
                    </Action>
                    {stale && (
                      <p role="alert">
                        {t("editor.aNewerSavedRevisionIsAvailableYour", {
                          defaultValue:
                            "A newer saved revision is available. Your local changes are still here. Review before discarding them.",
                        })}
                      </p>
                    )}
                    {(stale || dirty) && (
                      <Action
                        disabled={busy || loading}
                        onClick={() => {
                          setSaved(latest);
                          setDirty(false);
                          setFormVersion((v) => v + 1);
                          setPreviewed(0);
                          setConfirm(false);
                          setMessage(
                            localizedText(
                              "site:editor.latestSavedDraftLoadedLocalChangesDiscarded",
                              {
                                defaultValue:
                                  "Latest saved draft loaded; local changes discarded.",
                              },
                            ),
                          );
                        }}
                      >
                        {t("editor.discardLocalChangesAndLoadLatestDraft", {
                          defaultValue:
                            "Discard local changes and load latest draft",
                        })}
                      </Action>
                    )}
                  </div>
                  <div
                    className={
                      saved.kind === "home" ? "home-editor-form" : undefined
                    }
                    onClickCapture={(event) => {
                      if (
                        event.target instanceof Element &&
                        event.target.closest('button[type="button"]') &&
                        !event.target.closest("[data-content-navigation]")
                      ) {
                        setDirty(true);
                        setPreviewed(0);
                        setConfirm(false);
                      }
                    }}
                    onChangeCapture={(event) => {
                      if (
                        event.target instanceof Element &&
                        event.target.closest("[data-content-navigation]")
                      )
                        return;
                      setDirty(true);
                      setPreviewed(0);
                      setConfirm(false);
                      setMessage("");
                    }}
                  >
                    <EditorLock>
                      <Form
                        key={formVersion}
                        title={t("editor.savePrivateDraft", {
                          defaultValue: "Save private draft",
                        })}
                        submitPosition={saved.kind === "home" ? "start" : "end"}
                        {...(saved.kind === "home"
                          ? { revealField: homeNavigation.reveal }
                          : {})}
                        disabled={
                          saved.kind === "home" &&
                          (((busy || loading) && !saving) || offline || stale)
                        }
                        submit={async (data) => {
                          // A press during this save's own reload does nothing:
                          // the save already succeeded (#637).
                          if (saving && loading) return;
                          if (busy || loading || offline || stale)
                            throw new APIError(
                              t(
                                "editor.checkTheCurrentDraftBeforeSavingYourChanges",
                                {
                                  defaultValue:
                                    "Check the current draft before saving; your changes remain here.",
                                },
                              ),
                            );
                          setBusy(true);
                          setSaving(true);
                          try {
                            const result = await post(
                              `/admin/site/${saved.kind}`,
                              {
                                version: saved.version,
                                label: "",
                                data: contentData(saved.kind, data, t, locale),
                                publish: false,
                              },
                              contentSchema,
                            );
                            setSaved(result);
                            setDirty(false);
                            setPreviewed(0);
                            setConfirm(false);
                            reload();
                            history.reload();
                          } catch (cause) {
                            setSaving(false);
                            throw cause;
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        <fieldset disabled={busy || loading || stale}>
                          <ContentFields
                            kind={saved.kind}
                            content={saved}
                            homeNavigation={homeNavigation}
                          />
                        </fieldset>
                      </Form>
                    </EditorLock>
                  </div>
                </>
              )}
              {active === "preview" && (
                <>
                  <h2 className="section-heading">
                    {t("editor.reviewSavedRevision", {
                      defaultValue: "Review saved revision",
                    })}
                  </h2>
                  {dirty && (
                    <p>
                      {t("editor.unsavedChangesAreNotInThisPreview", {
                        defaultValue:
                          "Unsaved changes are not in this preview. Return to Write and save them first.",
                      })}
                    </p>
                  )}
                  <ContentPreview content={saved} />
                  <ActionFields error={error} busy={busy}>
                    <ErrorNotice error={error} />
                    <EditorLock>
                      <fieldset disabled={dirty || stale || busy || loading}>
                        <legend>
                          {t("editor.publishThisExactSavedRevision", {
                            defaultValue: "Publish this exact saved revision",
                          })}
                        </legend>
                        <Check
                          name="reviewed"
                          label={t("editor.iReviewedThisSavedContentPreview", {
                            defaultValue:
                              "I reviewed this saved content preview",
                          })}
                          value={previewed === saved.version}
                          change={(checked) => {
                            setPreviewed(checked ? saved.version : 0);
                            setConfirm(false);
                          }}
                        />
                        <Text
                          name="label"
                          label={t("editor.uniquePublishedVersion", {
                            defaultValue: "Unique published version",
                          })}
                          value={label}
                          change={(v) => {
                            setLabel(v);
                            setConfirm(false);
                          }}
                          maxLength={64}
                        />
                        <Check
                          name="confirm"
                          label={t(
                            "editor.iReviewedTheCompleteContentAndApprove",
                            {
                              defaultValue:
                                "I reviewed the complete content and approve publication.",
                            },
                          )}
                          value={confirm}
                          change={setConfirm}
                        />
                        <Action
                          variant="primary"
                          disabled={
                            !confirm ||
                            previewed !== saved.version ||
                            !label.trim()
                          }
                          onClick={() => {
                            void publish();
                          }}
                        >
                          {t("editor.publishReviewedContent", {
                            defaultValue: "Publish reviewed content",
                          })}
                        </Action>
                      </fieldset>
                    </EditorLock>
                  </ActionFields>
                </>
              )}
              {active === "history" && (
                <>
                  <h2 className="section-heading">
                    {t("editor.publishedHistory", {
                      defaultValue: "Published history",
                    })}
                  </h2>
                  <ErrorNotice error={history.error} />
                  <Action
                    variant="secondary"
                    disabled={history.loading}
                    onClick={history.reload}
                  >
                    {t("editor.refreshPublishedHistory", {
                      defaultValue: "Refresh published history",
                    })}
                  </Action>
                  {history.loading && (
                    <p role="status">
                      {t("editor.loadingPublishedVersions", {
                        defaultValue: "Loading published versions…",
                      })}
                    </p>
                  )}
                  {history.data?.releases.length === 0 && (
                    <p>
                      {t("editor.noPublishedVersions", {
                        defaultValue: "No published versions.",
                      })}
                    </p>
                  )}
                  {history.data?.releases.map((release) => (
                    <Disclosure
                      key={release.release_id}
                      summary={
                        <>
                          {release.label} ·{" "}
                          <LocalTime value={release.updated_at} />
                        </>
                      }
                    >
                      <ContentPreview content={release} />
                    </Disclosure>
                  ))}
                  <div className="catalog-actions">
                    <Action
                      disabled={!after}
                      onClick={() => {
                        setAfter("");
                      }}
                    >
                      {t("editor.firstHistoryPage", {
                        defaultValue: "First history page",
                      })}
                    </Action>
                    <Action
                      disabled={!history.data?.next || history.loading}
                      onClick={() => {
                        setAfter(history.data?.next ?? "");
                      }}
                    >
                      {t("editor.nextHistoryPage", {
                        defaultValue: "Next history page",
                      })}
                    </Action>
                  </div>
                </>
              )}
            </>
          )}
        </RecordShell>
      </div>
      {offline && (
        <p role="alert">
          <OwnConnectionNotice>
            {t("editor.contentCouldNotBeRefreshedYourOrdinary", {
              defaultValue:
                "Content could not be refreshed. Your ordinary draft is preserved and hidden until access can be checked.",
            })}
          </OwnConnectionNotice>
        </p>
      )}
      {offline && (
        <Action
          disabled={loading}
          onClick={() => {
            retryConnection();
            reload();
          }}
        >
          {t("editor.checkContentAccess", {
            defaultValue: "Check content access",
          })}
        </Action>
      )}
      <ErrorNotice error={error} />
      {message && (
        <p role="status">{resolveLocalizedText(message, t, locale)}</p>
      )}
    </>
  );
}
