import type { Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { type ReactNode, type Ref } from "react";
import { APIError, errorMessage } from "../identity/api";
import { Icon } from "./icon";
import { useRetryPending } from "./retry-button";
import "./feedback.css";

/** Stable, in-context feedback. Do not dismiss results on a timer. */
export function Feedback({
  children,
  kind = "status",
  feedbackRef,
}: {
  children: ReactNode;
  kind?: "status" | "error";
  feedbackRef?: Ref<HTMLParagraphElement>;
}) {
  return (
    <p
      className="ui-feedback"
      data-kind={kind}
      ref={feedbackRef}
      tabIndex={-1}
      role={kind === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}

export function PanelState({
  title,
  description,
  kind = "loading",
  children,
}: {
  title: string;
  description: string;
  kind?: "loading" | "error" | "empty";
  children?: ReactNode;
}) {
  return (
    <section className="ui-panel-state" data-kind={kind}>
      {kind === "error" ? (
        <Icon name="warning-circle" size="lg" className="ui-state-icon" />
      ) : (
        <span className="ui-state-symbol" aria-hidden="true">
          {kind === "loading" ? "···" : "○"}
        </span>
      )}
      <div>
        <h2>{title}</h2>
        <Feedback kind={kind === "error" ? "error" : "status"}>
          {description}
        </Feedback>
        {children && <div className="ui-state-actions">{children}</div>}
      </div>
    </section>
  );
}

/**
 * The sentence for a region that failed to load. A real access problem (a
 * signed-out or forbidden read) keeps its own message; anything else uses the
 * region's plain words, never the generic "unavailable or no access" mapping.
 */
export function regionErrorMessage(
  error: unknown,
  fallback: string,
  t?: Translator,
): string {
  return error instanceof APIError && [401, 403].includes(error.status)
    ? errorMessage(error, t)
    : fallback;
}

/**
 * One PanelState error for a region that failed to load (DESIGN §6.6): a
 * warning-circle icon, plain words in --danger and "Try again". It replaces
 * any page banner or extra refresh for the same failure.
 */
export function RegionError({
  error,
  message,
  retry,
  busy = false,
}: {
  error: unknown;
  /** The region's own sentence, e.g. "We couldn't load your wallet." */
  message: string;
  retry?: (() => void) | undefined;
  busy?: boolean;
}) {
  const { t } = useI18n("ui");
  // A rate-limited read says when it may be tried again.
  const waiting = useRetryPending(
    error instanceof APIError ? error.retryAt : undefined,
  );
  return (
    <div className="ui-region-error">
      <p role="alert">
        <Icon name="warning-circle" />
        <span>{regionErrorMessage(error, message, t)}</span>
      </p>
      {retry && (
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          disabled={busy || waiting}
          onClick={retry}
        >
          {t("feedback.tryAgain", { defaultValue: "Try again" })}
        </button>
      )}
    </div>
  );
}
