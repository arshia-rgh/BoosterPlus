import type { Translator } from "../i18n/runtime";
import { useI18n } from "../i18n/provider";
import { useRef, type ReactNode, type Ref } from "react";
import { APIError, errorMessage } from "../identity/api";
import { Icon, type IconName } from "./icon";
import { PortalLoader } from "./loading";
import { useRecoverFocus } from "./recover-focus";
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

/**
 * A region's loading, empty or error state (design system 2.1). Empty is a
 * small centred card: an icon in a circle, what will appear here, and the
 * one way to start. Loading turns the portal loader in the same card. Error
 * is a danger note with its action beside the words.
 */
export function PanelState({
  title,
  description,
  kind = "loading",
  icon = "package",
  children,
  headingRef,
}: {
  title: string;
  description: string;
  kind?: "loading" | "error" | "empty";
  /** The empty state's icon. */
  icon?: IconName;
  children?: ReactNode;
  /** A page that moves focus here (after removing its last item) passes one. */
  headingRef?: Ref<HTMLHeadingElement> | undefined;
}) {
  return (
    <section className="ui-panel-state" data-kind={kind}>
      {kind === "loading" ? (
        <PortalLoader />
      ) : (
        <span className="ui-state-icon">
          <Icon name={kind === "error" ? "warning" : icon} />
        </span>
      )}
      <div className="ui-state-body">
        <h2 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
          {title}
        </h2>
        <Feedback kind={kind === "error" ? "error" : "status"}>
          {description}
        </Feedback>
      </div>
      {children && <div className="ui-state-actions">{children}</div>}
    </section>
  );
}

/**
 * The sentence for a region that failed to load. A real access problem (a
 * signed-out or forbidden read) keeps its own message; anything else uses the
 * region's plain words, never the generic "unavailable or no access" mapping.
 */
export function regionErrorMessage<T>(
  error: unknown,
  fallback: T,
  t?: Translator,
): T | string {
  return error instanceof APIError && [401, 403].includes(error.status)
    ? errorMessage(error, t)
    : fallback;
}

/**
 * One error for a region that failed to load (design system 2.1): a danger
 * note with its icon, the region's sentence and a small "Try again". It
 * replaces any page banner or extra refresh for the same failure.
 */
export function RegionError({
  error,
  message,
  retry,
  busy = false,
}: {
  error: unknown;
  /** The region's own sentence, e.g. "We couldn't load your wallet." */
  message: ReactNode;
  retry?: (() => void) | undefined;
  busy?: boolean;
}) {
  const { t } = useI18n("ui");
  // A rate-limited read says when it may be tried again.
  const waiting = useRetryPending(
    error instanceof APIError ? error.retryAt : undefined,
  );
  const alert = useRef<HTMLParagraphElement>(null);
  // The wait disables the pressed button: focus goes to the error (#753).
  useRecoverFocus(waiting, () => (waiting ? alert.current : null));
  return (
    <div className="ui-region-error">
      <p role="alert" ref={alert}>
        <Icon name="warning" />
        <span>{regionErrorMessage(error, message, t)}</span>
      </p>
      {retry && (
        <button
          type="button"
          className="btn"
          data-variant="secondary"
          data-size="sm"
          // Busy stays focusable (#637 pattern): a disabled focused button
          // loses focus to the body, and a failed retry would leave it there
          // (#654). Only the rate-limit wait disables (its time is not shown yet: #769).
          disabled={waiting}
          aria-disabled={busy || undefined}
          aria-busy={busy || undefined}
          onClick={() => {
            if (!busy) retry();
          }}
        >
          {t("feedback.tryAgain", { defaultValue: "Try again" })}
        </button>
      )}
    </div>
  );
}
