import { useI18n } from "../i18n/provider";
import { useId, useRef, useState, type ReactNode } from "react";
import { Dialog } from "../ui/primitives/dialog";
import "./email-recovery-dialog.css";

export function EmailRecoveryDialog({ children }: { children: ReactNode }) {
  const { t } = useI18n("identity");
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
        {t("emailRecoveryDialog.lostAccessToYourEmail", {
          defaultValue: "Lost access to your email?",
        })}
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
          <h2 id={titleId}>
            {t("emailRecoveryDialog.recoverYourAccount", {
              defaultValue: "Recover your account",
            })}
          </h2>
          <button
            type="button"
            className="email-recovery-close"
            onClick={() => dialog.current?.close()}
            aria-label={t("emailRecoveryDialog.closeAccountRecovery", {
              defaultValue: "Close account recovery",
            })}
          >
            {t("emailRecoveryDialog.close", { defaultValue: "Close" })}{" "}
            <span aria-hidden="true">×</span>
          </button>
        </header>
        {children}
      </Dialog>
    </>
  );
}
