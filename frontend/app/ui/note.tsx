import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";
import "./note.css";

export type NoteTone = "neutral" | "info" | "warning" | "danger";

const noteIcons: Record<NoteTone, IconName> = {
  neutral: "info",
  info: "info",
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
  children,
}: {
  tone?: NoteTone;
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      className="ui-note"
      data-tone={tone}
      role={tone === "danger" ? "alert" : "status"}
    >
      {/* eslint-disable-next-line security/detect-object-injection -- tone is the closed NoteTone union. */}
      <Icon name={noteIcons[tone]} className="ui-note-icon" />
      <div className="ui-note-body">
        {title && <strong>{title}</strong>}
        <span>{children}</span>
      </div>
      {action}
    </div>
  );
}
