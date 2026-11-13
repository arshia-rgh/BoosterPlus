import { useEffect, useId, useRef, type ReactNode } from "react";
import { Dialog, DialogClose } from "../ui/primitives/dialog";
import "./mfa-setup.css";

/**
 * Dialog for MFA enrollment and recovery codes (DESIGN §6.4, §6.9): header
 * with title and close IconButton, then the body. Native modality keeps the
 * surrounding account/sign-in page inert.
 */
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
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  // The dialog opens first (child effect); a new step focuses its title.
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open, title]);
  return (
    <Dialog
      open={open}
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
      onCancel={() => {
        if (!busy) dismiss();
      }}
    >
      <header className="mfa-dialog-heading">
        <h2 id={id} ref={heading} tabIndex={-1}>
          {title}
        </h2>
        <DialogClose
          className="mfa-dialog-close"
          label={
            closeLabel === "Close for now"
              ? "Close recovery codes for now"
              : closeLabel
          }
          disabled={busy}
          onClick={dismiss}
        />
      </header>
      {children}
    </Dialog>
  );
}
