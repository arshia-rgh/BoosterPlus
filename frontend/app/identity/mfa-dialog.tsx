import { useEffect, useId, useRef, type ReactNode } from "react";
import "./mfa-setup.css";

/** Native modality keeps the surrounding account/sign-in page inert. */
export function MFADialog({
  open = true,
  title,
  closeLabel,
  busy = false,
  dismiss,
  children,
}: {
  open?: boolean;
  title: string;
  closeLabel: string;
  busy?: boolean;
  dismiss: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    if (!element.open) element.showModal();
    heading.current?.focus();
    return () => {
      if (element.open) element.close();
    };
  }, [open, title]);
  return (
    <dialog
      ref={dialog}
      className="mfa-dialog"
      aria-labelledby={id}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
          ),
        ].filter(
          (element) =>
            element.getClientRects().length > 0 && !element.closest("[hidden]"),
        );
        const first = controls.at(0),
          last = controls.at(-1);
        if (!first || !last) {
          event.preventDefault();
          heading.current?.focus();
          return;
        }
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === heading.current)
        ) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) dismiss();
      }}
    >
      <header className="mfa-dialog-heading">
        <h2 id={id} ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <button
          type="button"
          className="mfa-dialog-close"
          aria-label={
            closeLabel === "Close for now"
              ? "Close recovery codes for now"
              : closeLabel
          }
          disabled={busy}
          onClick={dismiss}
        >
          <span className="mfa-dialog-close-text">{closeLabel}</span>{" "}
          <span aria-hidden="true">×</span>
        </button>
      </header>
      {children}
    </dialog>
  );
}
