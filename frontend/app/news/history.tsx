import { useEffect, useRef, useState } from "react";
import { errorMessage } from "../identity/api";
import { useI18n } from "../i18n/provider";
import { useResource } from "../orders/resource";
import { localDateTime } from "../ui/data-table";
import { RegionError } from "../ui/feedback";
import { Note } from "../ui/note";
import { actionLabel } from "./labels";
import { historySchema } from "./model";
import { SavedPreview } from "./saved-preview";
import { SmallButton } from "./small-button";

type Open = { version: number; revision: string; label: string };

/** Every saved change of the article; an old revision opens under the list. */
export function ArticleHistory({
  id,
  version,
  game,
}: {
  id: string;
  version: number;
  game: string;
}) {
  const { t, locale, formatNumber } = useI18n("news");
  const [before, setBefore] = useState(0);
  const r = useResource(
    `/admin/news/${id}/history?before=${String(before)}&current=${String(version)}`,
    historySchema,
  );
  const [open, setOpen] = useState<Open | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const opened = open?.version;
  useEffect(() => {
    if (opened !== undefined) heading.current?.focus();
  }, [opened]);
  return (
    <div className="content-editor-part">
      <h3 className="staff-label">
        {t("editor.revisionPublicationHistory", {
          defaultValue: "Revision & publication history",
        })}
      </h3>
      {r.error ? (
        <RegionError
          error={r.error}
          message={errorMessage(r.error, t, locale)}
          retry={r.reload}
          busy={r.loading}
        />
      ) : r.data ? (
        <ol className="content-history" ref={list}>
          {r.data.items.map((v) => {
            const label = t("news:messages.historyEvent", {
              defaultValue: "Revision {{version}} · {{action}} · {{time}}",
              version: formatNumber(v.version),
              action: actionLabel(v.action, t),
              time: localDateTime(v.at, locale),
            });
            return (
              <li
                key={v.version}
                className="ui-panel content-editor-head"
                data-open={opened === v.version || undefined}
              >
                <span>{label}</span>
                <span className="news-history-end">
                  {v.by && (
                    <bdi className="staff-small staff-subtle">{v.by}</bdi>
                  )}
                  {v.revision_id && (
                    <button
                      type="button"
                      className="btn"
                      data-variant="quiet"
                      data-size="sm"
                      data-revision={v.version}
                      aria-current={opened === v.version || undefined}
                      aria-label={t("history.previewRevisionNumber", {
                        defaultValue: "Preview revision {{version}}",
                        version: formatNumber(v.version),
                      })}
                      onClick={() => {
                        setOpen({
                          version: v.version,
                          revision: v.revision_id,
                          label,
                        });
                        // Opening the same row again goes back to it.
                        if (opened === v.version) heading.current?.focus();
                      }}
                    >
                      {t("history.previewRevision", {
                        defaultValue: "Preview revision",
                      })}
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="staff-panel-line" role="status">
          {t("editor.loadingHistory", { defaultValue: "Loading history…" })}
        </p>
      )}
      {(!!r.data?.next || before > 0) && (
        <div className="submit-row">
          {!!r.data?.next && (
            <SmallButton
              onClick={() => {
                setOpen(null);
                setBefore(r.data?.next ?? 0);
              }}
            >
              {t("editor.olderHistory", { defaultValue: "Older history" })}
            </SmallButton>
          )}
          {before > 0 && (
            <SmallButton
              onClick={() => {
                setOpen(null);
                setBefore(0);
              }}
            >
              {t("editor.newestHistory", { defaultValue: "Newest history" })}
            </SmallButton>
          )}
        </div>
      )}
      {open && (
        <section
          className="content-editor-part news-old-revision"
          aria-labelledby="news-old-revision"
        >
          <div className="content-editor-head">
            <h3
              id="news-old-revision"
              className="staff-label"
              ref={heading}
              tabIndex={-1}
            >
              {open.label}
            </h3>
            <SmallButton
              variant="quiet"
              onClick={() => {
                setOpen(null);
                list.current
                  ?.querySelector<HTMLElement>(
                    `[data-revision="${String(open.version)}"]`,
                  )
                  ?.focus();
              }}
            >
              {t("history.closePreview", { defaultValue: "Close preview" })}
            </SmallButton>
          </div>
          <Note tone="info">
            {t("history.notTheCheck", {
              defaultValue:
                "Reading a revision here doesn’t count as the check before publishing.",
            })}
          </Note>
          <SavedPreview id={id} revision={open.revision} game={game} />
        </section>
      )}
    </div>
  );
}
