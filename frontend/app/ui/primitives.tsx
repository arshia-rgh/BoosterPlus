import { useI18n } from "../i18n/provider";
import { type ReactNode, type ComponentProps, type KeyboardEvent } from "react";
import "./primitives.css";
import { PortalLoader } from "./loading";
import type { ListTone } from "./list-rows";
/** The idle and busy labels of one button, in one grid cell so its size stays.
    The button itself needs the `ui-button` class. */
export function ButtonLabels({
  busy,
  busyLabel,
  children,
}: {
  busy: boolean | undefined;
  busyLabel: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <span
        className="ui-button-label"
        data-visible={!busy}
        aria-hidden={busy || undefined}
      >
        {children}
      </span>
      {busy !== undefined && (
        // The ring and its words share the label's grid cell, so the width
        // stays; with no busy words the button keeps its own label (#637).
        // That second copy of children is aria-hidden while idle; children
        // must stay free of ids and effects.
        <span
          className="ui-button-label ui-button-busy"
          data-visible={busy}
          aria-hidden={!busy}
        >
          <PortalLoader className="ui-button-loader" />
          <span className="ui-button-busy-text">{busyLabel ?? children}</span>
        </span>
      )}
    </>
  );
}
/** For buttons that save: one held Enter is one press. They keep focus while
    busy, so once saved the next repeat would press them again, whatever they
    then say (#865). Others, such as "Move up", may repeat. */
export function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.repeat && event.key === "Enter") event.preventDefault();
}
export function Button({
  variant = "primary",
  className = "",
  type = "button",
  disabled,
  busy,
  busyLabel,
  children,
  onClick,
  onKeyDown,
  ...props
}: ComponentProps<"button"> & {
  variant?: "primary" | "secondary" | "text" | "destructive";
  busy?: boolean;
  busyLabel?: ReactNode;
}) {
  // Busy stays focusable (aria-disabled, not disabled) and ignores clicks,
  // including a form's implicit submission (DESIGN §6.1).
  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      aria-disabled={busy ? true : props["aria-disabled"]}
      aria-busy={busy || undefined}
      onKeyDown={(event) => {
        if (busy !== undefined) ignoreHeldEnter(event);
        onKeyDown?.(event);
      }}
      onClick={(event) => {
        if (busy) {
          // A disabled button sent no click to its parents either.
          event.preventDefault();
          event.stopPropagation();
        } else onClick?.(event);
      }}
      className={`ui-button ${className}`}
      data-variant={variant}
    >
      <ButtonLabels busy={busy} busyLabel={busyLabel}>
        {children}
      </ButtonLabels>
    </button>
  );
}
const badgeTones = {
  neutral: "closed",
  info: "working",
  positive: "done",
  warning: "action",
  danger: "problem",
} as const satisfies Record<string, ListTone>;
export function StatusBadge({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "positive" | "warning" | "danger" | "info";
  children: ReactNode;
}) {
  // The same status pill as list rows (design system 2.1).
  // eslint-disable-next-line security/detect-object-injection -- tone is the closed badge-tone union.
  const listTone = badgeTones[tone];
  return (
    <span className="ui-status-badge list-pill" data-tone={listTone}>
      {children}
    </span>
  );
}
/** Decorative geometry never substitutes for the accessible loading status. */
export function Skeleton({
  label: suppliedLabel,
  lines = 3,
}: {
  label?: string;
  lines?: number;
}) {
  const { t } = useI18n("ui");
  const label =
    suppliedLabel ??
    t("ui:primitives.loadingContent", { defaultValue: "Loading content…" });
  const count = Number.isFinite(lines)
    ? Math.min(6, Math.max(1, Math.floor(lines)))
    : 3;
  return (
    <div
      className="ui-skeleton"
      role={label ? "status" : undefined}
      aria-hidden={label ? undefined : true}
    >
      {label && <span className="ui-visually-hidden">{label}</span>}
      <div aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  );
}
export function TableRegion({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Named overflow region supports keyboard scrolling, including iOS; focus and arrow behavior are browser-tested.
    <div
      className={`ui-table-region ${className}`}
      role="region"
      aria-label={label}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The named scroll region must receive keyboard focus; its table keeps native table semantics.
      tabIndex={0}
      onKeyDown={(event) => {
        if (
          event.target !== event.currentTarget ||
          !["ArrowLeft", "ArrowRight"].includes(event.key)
        )
          return;
        event.preventDefault();
        event.currentTarget.scrollBy({
          left: event.key === "ArrowRight" ? 80 : -80,
        });
      }}
    >
      {children}
    </div>
  );
}
