import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import "./note.css";

export type NoteTone = "neutral" | "info" | "success" | "warning" | "danger";

const noteIcons: Record<NoteTone, IconName> = {
  neutral: "info",
  info: "info",
  success: "check",
  warning: "warning",
  danger: "warning",
};

/**
 * A notice (design system 2.1): one sentence that explains a state, an
 * optional bold title, and at most one action that resolves it. Errors are
 * announced (`role="alert"`); everything else is a polite status.
 */
export function Note({
  tone = "neutral",
  title,
  action,
  urgent = tone === "danger",
  // eslint-disable-next-line security/detect-object-injection -- tone is the closed NoteTone union.
  icon = noteIcons[tone],
  children,
}: {
  tone?: NoteTone;
  title?: ReactNode;
  action?: ReactNode;
  /** Announced at once, not when the reader pauses. Errors always are. */
  urgent?: boolean;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <div
      className="ui-note"
      data-tone={tone}
      role={urgent ? "alert" : "status"}
    >
      <Icon name={icon} className="ui-note-icon" />
      <div className="ui-note-body">
        {title && <strong>{title}</strong>}
        <span>{children}</span>
      </div>
      {action}
    </div>
  );
}
