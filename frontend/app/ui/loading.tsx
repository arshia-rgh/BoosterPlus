import { useI18n } from "../i18n/provider";
import "./loading.css";

/**
 * The loader (design system 2.1): the split-portal ring from the logo, its
 * jade and champagne halves turning together. Decorative; the status words
 * are visually hidden beside it.
 */
export function PortalLoader({ className }: { className?: string }) {
  return (
    <svg
      className={className ? `portal-loader ${className}` : "portal-loader"}
      viewBox="0 0 60 60"
      aria-hidden="true"
      focusable="false"
    >
      <g className="playora-loading-orbit">
        <path
          className="portal-loader-play"
          d="M43 4A30 30 0 0 0 7 51L19 39A14 14 0 0 1 34 18Z"
        />
        <path
          className="portal-loader-ora"
          d="M51 10 39 22A14 14 0 0 1 23 44L11 56A30 30 0 0 0 51 10Z"
        />
      </g>
    </svg>
  );
}

/** Presentation only: callers retain their existing access and error boundaries. */
export function Loading({
  label: suppliedLabel,
  compact = false,
  showLabel = true,
}: {
  label?: string;
  compact?: boolean;
  /** False where the surrounding heading already says what is waiting. */
  showLabel?: boolean;
}) {
  const { t } = useI18n("ui");
  const label =
    suppliedLabel ??
    t("ui:loading.page", { defaultValue: "Loading your page…" });
  return (
    <div className="playora-loading" data-compact={compact} role="status">
      <PortalLoader />
      <span
        className={showLabel ? "playora-loading-label" : "ui-visually-hidden"}
      >
        {label}
      </span>
    </div>
  );
}
