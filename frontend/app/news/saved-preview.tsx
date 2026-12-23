import { useEffect } from "react";
import { errorMessage } from "../identity/api";
import { useI18n } from "../i18n/provider";
import { useResource } from "../orders/resource";
import { RegionError } from "../ui/feedback";
import type { FieldIssue } from "../ui/form-validation";
import { ArticleContent } from "./content";
import { previewSchema } from "./model";

/** One immutable revision as readers would see it. */
export function SavedPreview({
  id,
  revision,
  game,
  onReady,
}: {
  id: string;
  revision: string;
  game: string;
  onReady?: (revision: string, issues: FieldIssue[]) => void;
}) {
  const { t, locale } = useI18n("news");
  const r = useResource(
    `/admin/news/${id}/preview?revision=${encodeURIComponent(revision)}`,
    previewSchema,
  );
  useEffect(() => {
    if (r.data && !r.loading && !r.error) onReady?.(revision, r.data.issues);
  }, [r.data, r.loading, r.error, revision, onReady]);
  if (r.error)
    return (
      <RegionError
        error={r.error}
        message={errorMessage(r.error, t, locale)}
        retry={r.reload}
        busy={r.loading}
      />
    );
  if (!r.data)
    return (
      <p className="staff-panel-line" role="status">
        {t("editor.loadingSavedPreview", {
          defaultValue: "Loading saved preview…",
        })}
      </p>
    );
  return (
    <div className="ui-panel news-editor-preview">
      <ArticleContent value={r.data.definition} game={game} privateVideos />
    </div>
  );
}
