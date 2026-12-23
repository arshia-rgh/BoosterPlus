import { useEffect, useRef, type ReactNode } from "react";
import { Pill } from "../admin/staff-page";
import { errorMessage } from "../identity/api";
import type { Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useResource } from "../orders/resource";
import { Link, useLocation, type Location } from "../portal-router";
import { RegionError } from "../ui/feedback";
import type { FieldIssue } from "../ui/form-validation";
import { Icon } from "../ui/icon";
import type { ListTone } from "../ui/list-rows";
import { useMinuteClock } from "../ui/local-time";
import { Note } from "../ui/note";
import { Dialog } from "../ui/primitives/dialog";
import { stateLabel, upperFirst, utcTime } from "./labels";
import { previewSchema, type Draft } from "./model";

/** What the saved article is to readers and to staff, from the server's facts. */
export function usePublicationState(saved: Draft) {
  const now = useMinuteClock();
  const archived = saved.state === "archived";
  return {
    archived,
    /** Readers can open it, also while a newer revision waits for its time. */
    open: !!saved.current_revision,
    scheduled: !!saved.scheduled_revision,
    // The worker runs just after the minute: a due article gets one to appear.
    overdue:
      now !== null &&
      !!saved.scheduled_at &&
      now - Date.parse(saved.scheduled_at) > 60_000,
    /** The saved revision can be published: it isn't the one readers see. */
    publishable: !archived && saved.revision_id !== saved.current_revision,
  };
}
export type PublicationState = ReturnType<typeof usePublicationState>;

/** The state in a word or two, for the page's line and its pill. */
export function publicationWord(
  saved: Draft,
  overdue: boolean,
  t: Translator,
  locale: string,
): [string, ListTone] {
  if (overdue)
    return [
      t("news:publication.overdue", { defaultValue: "Overdue" }),
      "action",
    ];
  if (saved.state === "draft")
    return [
      t("news:copy.privateDraft", { defaultValue: "Private draft" }),
      "closed",
    ];
  return [
    upperFirst(stateLabel(saved.state, t), locale),
    saved.state === "published"
      ? "done"
      : saved.state === "scheduled"
        ? "working"
        : "closed",
  ];
}

/** The state pill, the revision, and what a schedule means right now. */
export function PublicationSummary({
  saved,
  overdue,
}: {
  saved: Draft;
  overdue: boolean;
}) {
  const { t, locale, formatNumber } = useI18n("news");
  const [word, tone] = publicationWord(saved, overdue, t, locale);
  const time = saved.scheduled_at ? utcTime(saved.scheduled_at, t, locale) : "";
  return (
    <>
      <div className="submit-row">
        <Pill tone={tone}>{word}</Pill>
        <span className="staff-small staff-subtle">
          {t("messages.savedRevision", {
            defaultValue: "Saved revision {{version}}",
            version: formatNumber(saved.version),
          })}
        </span>
      </div>
      {time &&
        (overdue ? (
          <Note
            tone="warning"
            title={t("publication.wasDue", {
              defaultValue:
                "This article was due on {{time}} and isn’t published yet.",
              time,
            })}
          >
            {t("publication.wasDueHelp", {
              defaultValue:
                "Refresh the state and review its background task, publish it now, or cancel and schedule it again.",
            })}
          </Note>
        ) : (
          <Note tone="info">
            {t("publication.scheduledFor", {
              defaultValue:
                "Scheduled for {{time}} · revision {{revision}}. Later working drafts do not replace this scheduled revision.",
              time,
              revision: saved.scheduled_revision.slice(0, 8),
            })}
          </Note>
        ))}
    </>
  );
}

type Group = "details" | "sources" | "cover" | "body" | "review";
/** The checklist line an issue belongs to; an unknown one never hides. */
function issueGroup(path: string): Group {
  if (path.startsWith("blocks")) return "body";
  if (path.startsWith("asset")) return "cover";
  if (path === "reviewed") return "review";
  if (["author", "source", "source_url", "game_version"].includes(path))
    return "sources";
  return "details";
}

/**
 * "Before publishing": the server's own publication checks of the saved
 * revision, and whether it was opened in Preview. Reading them here never
 * counts as that preview.
 */
export function PublishingChecklist({
  saved,
  previewed,
  onReady,
}: {
  saved: Draft;
  /** The saved revision was opened in Preview. */
  previewed: boolean;
  onReady: (revision: string) => void;
}) {
  const { t, locale } = useI18n("news");
  const location: Location<unknown> = useLocation();
  const checks = useResource(
    `/admin/news/${saved.id}/preview?revision=${encodeURIComponent(saved.revision_id)}`,
    previewSchema,
  );
  const issues: readonly FieldIssue[] | undefined = checks.data?.issues;
  const ready = !!issues && !issues.length && previewed;
  useEffect(() => {
    onReady(ready ? saved.revision_id : "");
  }, [ready, saved.revision_id, onReady]);
  const names: [Group, string][] = [
    [
      "details",
      t("publication.checks.details", {
        defaultValue: "Title, URL and summary",
      }),
    ],
    [
      "sources",
      t("publication.checks.sources", {
        defaultValue: "Author, sources and rights",
      }),
    ],
    [
      "cover",
      t("publication.checks.cover", {
        defaultValue: "Cover description and rights",
      }),
    ],
    ["body", t("publication.checks.body", { defaultValue: "Article body" })],
    [
      "review",
      t("publication.checks.review", {
        defaultValue: "Accuracy and rights review",
      }),
    ],
  ];
  const rows = names.map(([group, name]) => {
    const issue = issues?.find((v) => issueGroup(v.path) === group);
    return {
      name,
      todo: issue && `?section=editor&field=${encodeURIComponent(issue.path)}`,
    };
  });
  rows.push({
    name: t("publication.checks.preview", {
      defaultValue: "Preview the saved revision",
    }),
    todo: previewed ? undefined : "?section=preview",
  });
  return (
    <section className="ui-panel news-checks" aria-labelledby="news-checks">
      <h3 id="news-checks" className="staff-label">
        {t("publication.beforePublishing", {
          defaultValue: "Before publishing",
        })}
      </h3>
      {checks.error ? (
        <RegionError
          error={checks.error}
          message={errorMessage(checks.error, t, locale)}
          retry={checks.reload}
          busy={checks.loading}
        />
      ) : (
        <ul aria-busy={!issues || undefined}>
          {rows.map(({ name, todo }) => (
            <li key={name} data-done={(issues && !todo) || undefined}>
              {issues && !todo ? (
                <Icon name="check" />
              ) : (
                <span className="news-checks-ring" aria-hidden="true" />
              )}
              {todo ? (
                <Link className="ui-link" to={todo} state={location.state}>
                  {name}
                </Link>
              ) : (
                <span>{name}</span>
              )}
              <span className="staff-small staff-subtle">
                {!issues
                  ? t("publication.checking", { defaultValue: "Checking…" })
                  : todo
                    ? t("publication.toDo", { defaultValue: "To do" })
                    : t("publication.done", { defaultValue: "Done" })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Only the changes that fit the article's state; every one needs the tick. */
export function LifecycleControls({
  state,
  disabled,
  approve,
}: {
  state: PublicationState;
  disabled: boolean;
  approve: (action: string) => () => void;
}) {
  const { t } = useI18n("news");
  const button = (
    action: string,
    label: string,
    variant: "secondary" | "destructive" = "secondary",
  ) => (
    <button
      type="button"
      className="btn"
      data-variant={variant}
      disabled={disabled}
      onClick={approve(action)}
    >
      {label}
    </button>
  );
  return (
    <>
      <h3 className="staff-label">
        {t("editor.lifecycleScheduleControls", {
          defaultValue: "Lifecycle & schedule controls",
        })}
      </h3>
      <p className="staff-small staff-muted">
        {t("editor.unpublishingOrArchivingRemovesPublicReadingSearch", {
          defaultValue:
            "Unpublishing or archiving removes public reading, search and sitemap access. Old URLs only redirect while an article is published.",
        })}
      </p>
      <div className="submit-row">
        {state.scheduled &&
          button(
            "unschedule",
            t("editor.cancelScheduledPublication", {
              defaultValue: "Cancel scheduled publication",
            }),
          )}
        {state.open &&
          button(
            "unpublish",
            t("editor.unpublishArticle", { defaultValue: "Unpublish article" }),
          )}
        {state.archived
          ? button(
              "restore",
              t("news:copy.restoreAsPrivateDraft", {
                defaultValue: "Restore as private draft",
              }),
            )
          : button(
              "archive",
              state.open
                ? t("news:copy.archiveAndRemovePublicArticle", {
                    defaultValue: "Archive and remove public article",
                  })
                : t("publication.archiveArticle", {
                    defaultValue: "Archive article",
                  }),
              "destructive",
            )}
      </div>
    </>
  );
}

/** Asks once more before readers lose the article or it leaves the list. */
export function RemovalDialog({
  action,
  state,
  close,
  confirm,
}: {
  action: "unpublish" | "archive";
  state: PublicationState;
  close: () => void;
  confirm: () => void;
}) {
  const { t } = useI18n("news");
  const keep = useRef<HTMLButtonElement>(null);
  const unpublish = action === "unpublish";
  let text: ReactNode;
  if (unpublish)
    text = t("publication.unpublishText", {
      defaultValue:
        "Readers can no longer open it, and it leaves search and the sitemap. You can publish it again.",
    });
  else if (state.open)
    text = t("publication.archivePublicText", {
      defaultValue:
        "Readers can no longer open it, and it leaves search and the sitemap. You can restore it as a private draft.",
    });
  else if (state.scheduled)
    text = t("publication.archiveScheduledText", {
      defaultValue:
        "Its schedule is cancelled, and it leaves the list of working articles. You can restore it as a private draft.",
    });
  else
    text = t("publication.archiveText", {
      defaultValue:
        "It leaves the list of working articles. You can restore it as a private draft.",
    });
  return (
    <Dialog
      size="sm"
      role="alertdialog"
      title={
        unpublish
          ? t("publication.unpublishTitle", {
              defaultValue: "Unpublish this article?",
            })
          : t("publication.archiveTitle", {
              defaultValue: "Archive this article?",
            })
      }
      closeLabel={t("ui:detailDialog.close", { defaultValue: "Close" })}
      aria-describedby="news-removal-text"
      initialFocus={keep}
      returnFocus
      onCancel={close}
    >
      <p id="news-removal-text" className="staff-muted">
        {text}
      </p>
      <div className="leave-prompt-actions news-removal-actions">
        <button
          ref={keep}
          type="button"
          className="btn"
          data-variant="quiet"
          onClick={close}
        >
          {unpublish
            ? t("publication.keepPublished", { defaultValue: "Keep published" })
            : t("publication.keepArticle", { defaultValue: "Keep article" })}
        </button>
        <button
          type="button"
          className="btn"
          data-variant="destructive"
          onClick={confirm}
        >
          {unpublish
            ? t("editor.unpublishArticle", {
                defaultValue: "Unpublish article",
              })
            : t("publication.archiveArticle", {
                defaultValue: "Archive article",
              })}
        </button>
      </div>
    </Dialog>
  );
}
