import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import "./detail-dialog.css";
import { useRecordNavigationBlocked } from "./record-drafts";

/** A focused workspace detail. Closing retains its mounted draft and data. */
export function WorkspaceDialog({
  open,
  title,
  onClose,
  children,
  busy = false,
  returnFocus,
  fallbackFocus,
  description,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  busy?: boolean;
  returnFocus?: RefObject<HTMLElement | null>;
  fallbackFocus?: RefObject<HTMLElement | null>;
  description?: ReactNode;
}) {
  const navigationBlocked = useRecordNavigationBlocked();
  const resumeFocus = useRef<HTMLElement | null>(null);
  const originFocus = useRef<Element | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const label = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!open) {
      originFocus.current = null;
      resumeFocus.current = null;
      return;
    }
    if (navigationBlocked || !element) return;
    originFocus.current ??= document.activeElement;
    const previous = originFocus.current;
    const preferred = returnFocus?.current;
    const fallback = fallbackFocus?.current;
    element.showModal();
    const resume = resumeFocus.current;
    if (resume?.isConnected && element.contains(resume)) resume.focus();
    else heading.current?.focus();
    return () => {
      const focused = document.activeElement;
      resumeFocus.current =
        focused instanceof HTMLElement && element.contains(focused)
          ? focused
          : null;
      if (element.open) element.close();
      const target = preferred ?? previous;
      if (
        target instanceof HTMLElement &&
        target.isConnected &&
        target !== document.body &&
        target !== document.documentElement &&
        !target.matches(":disabled") &&
        !target.closest("[hidden], [inert], dialog:not([open])")
      )
        target.focus();
      else if (fallback?.isConnected) fallback.focus();
    };
  }, [open, navigationBlocked, returnFocus, fallbackFocus]);
  useEffect(() => {
    const element = dialog.current;
    if (!open || !busy || navigationBlocked || !element?.open) return;
    const focused = document.activeElement;
    // Disabling the submitted action can leave native dialog focus on body.
    // Keep keyboard scrolling available without moving a valid focus target.
    if (
      focused === document.body ||
      focused === element ||
      (focused instanceof HTMLElement &&
        element.contains(focused) &&
        focused.matches(":disabled"))
    )
      body.current?.focus({ preventScroll: true });
  }, [open, busy, navigationBlocked]);
  return (
    <dialog
      ref={dialog}
      className="workspace-detail-dialog"
      aria-labelledby={label}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header className="workspace-detail-header">
        <h2 ref={heading} id={label} tabIndex={-1}>
          {title}
        </h2>
        <button
          type="button"
          className="button secondary"
          disabled={busy}
          onClick={onClose}
          aria-label={`Close ${title}`}
        >
          Close
        </button>
      </header>
      <div
        ref={body}
        className="workspace-detail-body"
        role="region"
        aria-labelledby={label}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keep the named dialog content keyboard-scrollable while its actions are disabled.
        tabIndex={busy ? 0 : -1}
      >
        {description}
        {children}
      </div>
    </dialog>
  );
}
