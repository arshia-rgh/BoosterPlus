import { useId, useRef, useState, type ReactNode } from "react";
import { Dialog } from "../ui/primitives/dialog";
import "./email-recovery-dialog.css";

export function EmailRecoveryDialog({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="email-recovery-trigger"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        Lost access to your email?
      </button>
      <Dialog
        ref={dialog}
        open={open}
        className="email-recovery-dialog"
        aria-labelledby={titleId}
        initialFocus="first-field"
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
      >
        <header className="email-recovery-heading">
          <h2 id={titleId}>Recover your account</h2>
          <button
            type="button"
            className="email-recovery-close"
            onClick={() => dialog.current?.close()}
            aria-label="Close account recovery"
          >
            Close <span aria-hidden="true">×</span>
          </button>
        </header>
        {children}
      </Dialog>
    </>
  );
}
