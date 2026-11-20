import { useI18n } from "../i18n/provider";
import "./loading.css";

/** Presentation only: callers retain their existing access and error boundaries. */
export function Loading({
  label: suppliedLabel,
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  const { t } = useI18n("ui");
  const label =
    suppliedLabel ??
    t("ui:loading.page", { defaultValue: "Loading your page…" });
  return (
    <div className="playora-loading" data-compact={compact} role="status">
      <span className="ui-visually-hidden">{label}</span>
      <div className="playora-loading-art" aria-hidden="true">
        <span className="playora-loading-orbit" />
        <img src="/brand/playora-symbol.svg" width="64" height="64" alt="" />
      </div>
      <div className="playora-loading-trail" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
