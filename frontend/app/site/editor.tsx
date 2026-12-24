import { createPortal } from "react-dom";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { OwnConnectionNotice } from "../ui/connection-notice";
import { retryConnection } from "../ui/connection-notice-store";
import { useI18n } from "../i18n/provider";
import { HomeSectionNavigation, useHomeNavigation } from "./home-editor";
import { LocalTime } from "../ui/local-time";
import "./content-editor.css";
import "../ui/leave-prompt.css";
import { ActionFields, rejectInvalidFields } from "../ui/action-fields";
import { boundedTextIssue } from "../ui/editor-validation";
import { StaffLead, Pill } from "../admin/staff-page";
import { RegionError } from "../ui/feedback";
import { StaffRefresh } from "../ui/list-rows";
import { Note } from "../ui/note";
import { Button } from "../ui/primitives";
import { Dialog } from "../ui/primitives/dialog";
import { SegmentedControl } from "../ui/primitives/segmented-control";
import { useContext, useEffect, useState } from "react";
import { Link, useBlocker, useSearchParams } from "../portal-router";
import { z } from "../validation";
import { ErrorNotice, Text, Check } from "../catalog/controls";
import { AuthorizedIdentity } from "../identity/frame";
import { Form } from "../identity/identity";
import { APIError, errorMessage, post } from "../identity/api";
import { useResource } from "../orders/resource";
import { denied } from "../support/chat-state";
import { RecordShell } from "../ui/record-shell";
import { contentSchema, type Content } from "./model";
import { ContentFields, contentData } from "./content-fields";
import { ContentPreview } from "./content-preview";
import { Disclosure } from "../ui/primitives/disclosure";
const historySchema = z.object({
  releases: z.array(contentSchema.extend({ by: z.string() })),
  next: z.string(),
});
const kinds = ["home", "notifications", "legal", "retention"] as const;
const ownerKinds: string[] = ["legal", "retention"];
const labels = new Map<string, string>([
  ["home", "Homepage"],
  ["notifications", "Activity and availability email copy"],
  ["legal", "Account terms and privacy (owner)"],
  ["retention", "Deletion retention policy (owner)"],
]);

export function ContentLead() {
  const { t } = useI18n("site");
  return (
    <StaffLead wide>
      {t("editor.draftChangesStayPrivateLegalAndRetention", {
        defaultValue:
          "Drafts stay private. Legal and retention policies need the owner, and publishing needs a recent authenticator or email check.",
      })}
    </StaffLead>
  );
}

export default function ContentEditor() {
  const { t } = useI18n("site");
  const owner = useContext(AuthorizedIdentity)?.session.user?.role === "owner";
  const [params, setParams] = useSearchParams();
  const selected = params.get("kind") ?? "home";
  const kind = kinds.find((k) => k === selected) ?? "home";
  // The leave prompt lives beside the card: a phone hides the whole card.
  const [prompts, setPrompts] = useState<HTMLElement | null>(null);
  return (
    <div className="staff-page">
      <section
        className="ui-card content-editor"
        data-editor-region
        aria-label={t("editor.content", { defaultValue: "Content" })}
      >
        <div className="content-editor-kinds">
          <div>
            <span className="staff-label" aria-hidden="true">
              {t("editor.editor", { defaultValue: "Editor" })}
            </span>
            <SegmentedControl
              label={t("editor.editor", { defaultValue: "Editor" })}
              value={kind}
              options={kinds
                .filter((k) => owner || !ownerKinds.includes(k))
                .map((k) => ({
                  value: k,
                  label: t(`editor.kinds.${k}`, {
                    defaultValue: labels.get(k) ?? k,
                  }),
                }))}
              onChange={(k) => {
                if (k !== kind) setParams({ kind: k, section: "editor" });
              }}
            />
          </div>
          {ownerKinds.includes(kind) && (
            <Pill tone="closed">
              {t("editor.owner", { defaultValue: "Owner" })}
            </Pill>
          )}
        </div>
        {!owner && ownerKinds.includes(kind) ? (
          <Note tone="danger">
            {t("editor.onlyTheOwnerCanReviewThisPolicy", {
              defaultValue: "Only the owner can review this policy.",
            })}
          </Note>
        ) : (
          <ContentSession key={kind} kind={kind} prompts={prompts} />
        )}
      </section>
      <div ref={setPrompts} />
    </div>
  );
}
function ContentSession({
  kind,
  prompts,
}: {
  kind: string;
  prompts: HTMLElement | null;
}) {
  const { t, locale } = useI18n("site");
  const resource = useResource(`/admin/site/${kind}`, contentSchema);
  const [saved, setSaved] = useState<Content | null>(null);
  if (denied(resource.error) && saved) setSaved(null);
  else if (resource.data && saved !== resource.data) setSaved(resource.data);
  if (denied(resource.error))
    return (
      <Note
        tone="danger"
        action={
          <Link
            className="btn"
            data-variant="secondary"
            data-size="sm"
            to="/admin/login"
          >
            {t("editor.adminSignIn", { defaultValue: "Admin sign-in" })}
          </Link>
        }
      >
        {errorMessage(resource.error, t, locale)}
      </Note>
    );
  if (!saved)
    return resource.loading ? (
      <p className="staff-panel-line" role="status">
        {t("editor.loadingContent", { defaultValue: "Loading content…" })}
      </p>
    ) : (
      <Note
        tone="danger"
        action={
          <button
            type="button"
            className="btn"
            data-variant="secondary"
            data-size="sm"
            onClick={resource.reload}
          >
            {t("editor.retryContent", { defaultValue: "Retry content" })}
          </button>
        }
      >
        {t("editor.contentIsUnavailable", {
          defaultValue: "Content is unavailable.",
        })}
      </Note>
    );
  return (
    <ContentWorkspace
      latest={saved}
      loading={resource.loading}
      offline={!!resource.error}
      reload={resource.reload}
      prompts={prompts}
    />
  );
}
function ContentWorkspace({
  latest,
  loading,
  offline,
  reload,
  prompts,
}: {
  latest: Content;
  loading: boolean;
  offline: boolean;
  reload: () => void;
  prompts: HTMLElement | null;
}) {
  const { t, locale, formatNumber } = useI18n("site");
  const [saved, setSaved] = useState(latest),
    [dirty, setDirty] = useState(false),
    [busy, setBusy] = useState(false),
    // This Form's own save, through the reload it starts: its busy submit
    // keeps focus, so neither locks it (#637).
    [saving, setSaving] = useState(false),
    [formVersion, setFormVersion] = useState(0),
    [confirm, setConfirm] = useState<number | null>(null),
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
  // Approval is for the exact revision on screen: any edit or newer one ends it.
  // Nothing saved yet is version 0, so "not approved" is null, never 0.
  const approved = confirm === saved.version;
  const reset = () => {
    setConfirm(null);
    setMessage("");
  };
  const discard = () => {
    setSaved(latest);
    setDirty(false);
    setFormVersion((v) => v + 1);
    setConfirm(null);
    setMessage(
      localizedText("site:editor.latestSavedDraftLoadedLocalChangesDiscarded", {
        defaultValue: "Latest saved draft loaded; local changes discarded.",
      }),
    );
  };
  async function publish() {
    if (dirty || stale || offline || loading || busy) return;
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      rejectInvalidFields(
        [
          ...boundedTextIssue("label", label, 1, 64, t, true),
          ...(approved
            ? []
            : [
                {
                  path: "confirm",
                  message: t("ui:consentCheckbox.tickThisBoxToContinue", {
                    defaultValue: "Tick this box to continue.",
                  }),
                },
              ]),
        ],
        t,
      );
      const result = await post(
        `/admin/site/${saved.kind}`,
        { version: saved.version, label, data: saved.data, publish: true },
        contentSchema,
      );
      setSaved(result);
      setConfirm(null);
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
  const small = (
    text: string,
    onClick: () => void,
    disabled: boolean,
    variant = "secondary",
  ) => (
    <button
      type="button"
      className="btn"
      data-variant={variant}
      data-size="sm"
      disabled={disabled}
      onClick={onClick}
    >
      {text}
    </button>
  );
  const discardText = t("editor.discardLocalChangesAndLoadLatestDraft", {
    defaultValue: "Discard local changes and load latest draft",
  });
  return (
    <>
      {blocker.state === "blocked" &&
        prompts &&
        createPortal(
          <Dialog
            size="sm"
            role="alertdialog"
            className="leave-prompt"
            aria-labelledby="content-leave-title"
            aria-describedby="content-leave-text"
            initialFocus="heading"
            returnFocus
            onCancel={() => {
              blocker.reset();
            }}
          >
            <h2 id="content-leave-title" tabIndex={-1}>
              {t("editor.keepYourContentDraft", {
                defaultValue: "Keep your content draft?",
              })}
            </h2>
            <p id="content-leave-text">
              {t("editor.changingEditorsOrLeavingDiscardsUnsavedContent", {
                defaultValue:
                  "Changing editors or leaving discards unsaved content.",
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
                {t("editor.keepEditingContent", {
                  defaultValue: "Keep editing content",
                })}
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
                {t("editor.discardContentDraftAndLeave", {
                  defaultValue: "Discard content draft and leave",
                })}
              </button>
            </div>
          </Dialog>,
          prompts,
        )}
      <div hidden={offline}>
        <RecordShell
          id={saved.kind}
          title={t("editor.content", { defaultValue: "Content" })}
          workspace="Admin workspace"
          headingLevel={2}
          bare
          status={
            <p className="staff-small staff-subtle">
              {t("editor.savedRevision", {
                defaultValue: "{{kind}} · Saved revision {{version}}",
                kind: t(`editor.kinds.${saved.kind}`, {
                  defaultValue: labels.get(saved.kind) ?? saved.kind,
                }),
                version: formatNumber(saved.version),
              })}
            </p>
          }
          banner={
            stale && (
              <Note
                tone="warning"
                action={small(discardText, discard, busy || loading)}
              >
                {t("editor.aNewerSavedRevisionIsAvailableYour", {
                  defaultValue:
                    "A newer saved revision is available. Your local changes are still here. Review before discarding them.",
                })}
              </Note>
            )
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
          {(active) =>
            active === "editor" ? (
              <div
                className="content-editor-part"
                data-stale={stale || undefined}
                onClickCapture={(event) => {
                  // Adding or removing a row edits the draft; opening one,
                  // a tab or a button outside the fields does not.
                  if (
                    event.target instanceof Element &&
                    event.target.closest(
                      'button[type="button"]:not([aria-expanded])',
                    ) &&
                    !event.target.closest("[data-content-navigation]")
                  ) {
                    setDirty(true);
                    reset();
                  }
                }}
                onChangeCapture={() => {
                  setDirty(true);
                  reset();
                }}
              >
                {/* Outside the form, so a locked draft can still be read. */}
                {saved.kind === "home" && (
                  <HomeSectionNavigation navigation={homeNavigation} />
                )}
                <Form
                  key={formVersion}
                  compact
                  title={t("editor.savePrivateDraft", {
                    defaultValue: "Save private draft",
                  })}
                  busyLabel={t("editor.saving", { defaultValue: "Saving…" })}
                  success=""
                  {...(saved.kind === "home"
                    ? { revealField: homeNavigation.reveal }
                    : {})}
                  disabled={((busy || loading) && !saving) || offline || stale}
                  actions={
                    <span
                      className="content-editor-beside"
                      data-content-navigation
                    >
                      <button
                        type="button"
                        className="btn"
                        data-variant="secondary"
                        disabled={busy || loading}
                        onClick={reload}
                      >
                        {t("editor.checkCurrentDraft", {
                          defaultValue: "Check current draft",
                        })}
                      </button>
                      {dirty && (
                        <>
                          <span className="staff-small staff-muted">
                            {t("editor.unsavedChanges", {
                              defaultValue: "Unsaved changes",
                            })}
                          </span>
                          {!stale &&
                            small(
                              discardText,
                              discard,
                              busy || loading,
                              "quiet",
                            )}
                        </>
                      )}
                    </span>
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
                    setMessage("");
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
                      setConfirm(null);
                      setMessage(
                        localizedText("site:editor.draftSaved", {
                          defaultValue: "Draft saved",
                        }),
                      );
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
              </div>
            ) : active === "preview" ? (
              <div className="content-editor-part">
                <h2 className="staff-label">
                  {t("editor.reviewSavedRevision", {
                    defaultValue: "Review saved revision",
                  })}
                </h2>
                {dirty && (
                  <Note tone="info">
                    {t("editor.unsavedChangesAreNotInThisPreview", {
                      defaultValue:
                        "Unsaved changes are not in this preview. Return to Write and save them first.",
                    })}
                  </Note>
                )}
                <ContentPreview content={saved} />
                <h2 className="staff-label" id="content-publish">
                  {t("editor.publishThisExactSavedRevision", {
                    defaultValue: "Publish this exact saved revision",
                  })}
                </h2>
                <ActionFields error={error} busy={busy}>
                  <fieldset
                    className="content-editor-part"
                    aria-labelledby="content-publish"
                    disabled={dirty || stale || (loading && !busy)}
                  >
                    <fieldset className="content-editor-part" disabled={busy}>
                      <div className="staff-field-narrow">
                        <Text
                          name="label"
                          label={t("editor.uniquePublishedVersion", {
                            defaultValue: "Unique published version",
                          })}
                          help={t("editor.versionHint", {
                            defaultValue:
                              "Up to 64 characters. Use a version that hasn’t been used before.",
                          })}
                          dir="ltr"
                          value={label}
                          change={setLabel}
                          maxLength={64}
                        />
                      </div>
                      <Check
                        name="confirm"
                        label={t(
                          "editor.iReviewedTheCompleteContentAndApprove",
                          {
                            defaultValue:
                              "I reviewed the complete content and approve publication.",
                          },
                        )}
                        value={approved}
                        change={(checked) => {
                          setConfirm(checked ? saved.version : null);
                        }}
                      />
                    </fieldset>
                    <ErrorNotice error={error} />
                    <Button
                      type="button"
                      className="btn"
                      busy={busy}
                      busyLabel={t("editor.publishing", {
                        defaultValue: "Publishing…",
                      })}
                      onClick={() => {
                        void publish();
                      }}
                    >
                      {t("editor.publishReviewedContent", {
                        defaultValue: "Publish reviewed content",
                      })}
                    </Button>
                  </fieldset>
                </ActionFields>
              </div>
            ) : (
              <div className="content-editor-part">
                <div className="content-editor-head">
                  <h2 className="staff-label">
                    {t("editor.publishedHistory", {
                      defaultValue: "Published history",
                    })}
                  </h2>
                  <StaffRefresh
                    label={t("editor.refreshPublishedHistory", {
                      defaultValue: "Refresh published history",
                    })}
                    loading={history.loading}
                    reload={history.reload}
                  />
                </div>
                {history.error ? (
                  <RegionError
                    error={history.error}
                    message={errorMessage(history.error, t, locale)}
                    retry={history.reload}
                    busy={history.loading}
                  />
                ) : !history.data ? (
                  <p className="staff-panel-line" role="status">
                    {t("editor.loadingPublishedVersions", {
                      defaultValue: "Loading published versions…",
                    })}
                  </p>
                ) : history.data.releases.length ? (
                  <ol className="content-history">
                    {history.data.releases.map((release) => (
                      <li key={release.release_id} className="ui-panel">
                        <Disclosure
                          summary={
                            <>
                              <span>
                                {t("editor.uniquePublishedVersion", {
                                  defaultValue: "Unique published version",
                                })}{" "}
                                <bdi>{release.label}</bdi>
                              </span>
                              <span className="staff-small staff-subtle">
                                {release.by && (
                                  <>
                                    <bdi>{release.by}</bdi> ·{" "}
                                  </>
                                )}
                                <LocalTime value={release.updated_at} />
                              </span>
                            </>
                          }
                        >
                          <ContentPreview content={release} />
                        </Disclosure>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="staff-panel-line">
                    {t("editor.noPublishedVersions", {
                      defaultValue: "No published versions.",
                    })}
                  </p>
                )}
                {(!!after || !!history.data?.next) && (
                  <div className="staff-pager">
                    {small(
                      t("editor.firstHistoryPage", {
                        defaultValue: "First history page",
                      }),
                      () => {
                        setAfter("");
                      },
                      !after,
                    )}
                    {small(
                      t("editor.nextHistoryPage", {
                        defaultValue: "Next history page",
                      }),
                      () => {
                        setAfter(history.data?.next ?? "");
                      },
                      !history.data?.next || history.loading,
                    )}
                  </div>
                )}
              </div>
            )
          }
        </RecordShell>
        {message && (
          <Note tone="success">{resolveLocalizedText(message, t, locale)}</Note>
        )}
      </div>
      {offline && (
        <Note
          tone="danger"
          action={small(
            t("editor.checkContentAccess", {
              defaultValue: "Check content access",
            }),
            () => {
              retryConnection();
              reload();
            },
            loading,
          )}
        >
          <OwnConnectionNotice>
            {t("editor.contentCouldNotBeRefreshedYourOrdinary", {
              defaultValue:
                "Content could not be refreshed. Your ordinary draft is preserved and hidden until access can be checked.",
            })}
          </OwnConnectionNotice>
        </Note>
      )}
    </>
  );
}
